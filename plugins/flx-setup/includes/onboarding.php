<?php
/**
 * Setup wizard: opens once when FluxWP Panel is first activated and can be skipped.
 *
 * The screen is React (packages/modules/src/setup/wizard, module "flxk-wizard", registered in flux-ui.php) and reads
 * and writes through GraphQL (FLXK_Wizard_Service, includes/graphql/wizard.php). On a new site Flux GraphQL is not
 * there yet: FLXK_Wizard_Prepare installs it and opens the same address again. This class holds what the wizard
 * offers (packages, presets, colours, pages) and what each step does.
 *
 * State: option flxk_onboarding = pending | done | skipped. FluxWP Panel › Setup wizard opens it at any time.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

final class FLXK_Onboarding {

	const PAGE = 'flx-setup-wizard';

	public static function init(): void {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 20 );
		add_action( 'admin_init', array( __CLASS__, 'maybe_redirect' ), 20 );
	}

	/** Sihirbazın "Sayfalar" sekmesindeki sayfalar: anahtar => [başlık, içerik]. */
	private static function page_defs(): array {
		$p = static function ( $text ) {
			return '<!-- wp:paragraph --><p>' . esc_html( $text ) . '</p><!-- /wp:paragraph -->';
		};
		return (array) apply_filters(
			'flxk_onboarding_pages',
			array(
				'blog'    => array( __( 'Blog', 'flx-setup' ), '' ),
				'about'   => array( __( 'About us', 'flx-setup' ), $p( __( 'Tell visitors who you are and what you do.', 'flx-setup' ) ) ),
				'contact' => array( _x( 'Contact', 'context_ac58193b5653', 'flx-setup' ), $p( __( 'Add your address, phone and e-mail here.', 'flx-setup' ) ) ),
				'faq'     => array( __( 'FAQ', 'flx-setup' ), $p( __( 'Add common questions and their answers here.', 'flx-setup' ) ) ),
			)
		);
	}

	public static function cap(): string {
		return (string) apply_filters( 'flxk_onboarding_cap', 'install_plugins' );
	}

	public static function url(): string {
		return admin_url( 'admin.php?page=' . self::PAGE );
	}

	public static function menu(): void {
		add_submenu_page( FLXU_Admin::SLUG, __( 'Setup wizard', 'flx-setup' ), __( 'Setup wizard', 'flx-setup' ), self::cap(), self::PAGE, array( __CLASS__, 'page' ), 1 );
	}

	/** The wizard; without a working Flux GraphQL, the page that prepares it. */
	public static function page(): void {
		if ( function_exists( 'flx_admin_screen_render' ) && flx_admin_screen_render() ) {
			return;
		}
		require_once FLXK_DIR . 'includes/onboarding-prepare.php';
		FLXK_Wizard_Prepare::render();
	}

	/** Etkinleştirmeden hemen sonra bir kez sihirbaza götürür. */
	public static function maybe_redirect(): void {
		if ( ! get_transient( 'flxk_onboarding_redirect' ) ) {
			return;
		}
		if ( wp_doing_ajax() || is_network_admin() || ! current_user_can( self::cap() ) || 'pending' !== get_option( 'flxk_onboarding' ) ) {
			return;
		}
		delete_transient( 'flxk_onboarding_redirect' );
		wp_safe_redirect( self::url() );
		exit;
	}

	/* ------------------------------------------------------------------ */
	/* Veri                                                                */
	/* ------------------------------------------------------------------ */

	/**
	 * "Neyle başlayalım?" ekranının kartları. Her kart bir ya da birkaç paketi birlikte seçer.
	 * art: ekran görüntüsü yerine gösterilecek görsel (boşsa ilk paketin ekran görüntüsü).
	 * solo: diğerlerinden bağımsız seçilir. Solo olmayan kartlardan (site türü) aynı anda yalnız biri seçilir.
	 * FluxWP teması kart olarak gösterilmez, her kurulumda gelir (ön ayar, renk ve sayfalar ona bağlı).
	 */
	private static function core(): array {
		$items = array(
			array(
				'key'   => 'admin',
				'slugs' => array( 'flx-admin' ),
				'name'  => __( 'Admin theme', 'flx-setup' ),
				'desc'  => __( 'Flux Admin: a redesigned admin panel with a command palette, mobile menu and light/dark mode.', 'flx-setup' ),
				'art'   => '',
				'solo'  => true,
			),
			array(
				'key'   => 'store',
				'slugs' => array( 'flx-commerce' ),
				'name'  => __( 'Store', 'flx-setup' ),
				'desc'  => __( 'Flux Commerce: sales dashboard, customers, reports and bank transfer with receipts.', 'flx-setup' ),
				'art'   => '',
			),
			array(
				'key'   => 'charity',
				'slugs' => array( 'flx-donate', 'flx-certificates' ),
				'name'  => __( 'Nonprofit and donations', 'flx-setup' ),
				'desc'  => __( 'Flux Donate and Flux Certificates: donation types, a one-page checkout and a certificate in every donor\'s name.', 'flx-setup' ),
				'art'   => FLXK_URL . 'assets/onboarding/art/charity.svg',
			),
		);
		return array_values( (array) apply_filters( 'flxk_onboarding_core', $items ) );
	}

	/** Başlangıç kartlarındaki tüm paketler. */
	private static function core_slugs(): array {
		$out = array();
		foreach ( self::core() as $c ) {
			$out = array_merge( $out, (array) ( $c['slugs'] ?? array() ) );
		}
		return $out;
	}

	/**
	 * Eklenti adımının kategorileri; her biri ayrı ekran. Sunucu kategori bildirdiyse onlar (sırası ve TR/EN adlarıyla)
	 * ve paketlerin sunucudaki kategorisi kullanılır. Kategorisi olmayan paket "Diğer"e düşer. Sunucu kategori
	 * bildirmediyse tek bir "Eklentiler" ekranı gösterilir.
	 */
	private static function groups(): array {
		$remote = FLXU_Updater::categories();
		if ( $remote ) {
			usort(
				$remote,
				static function ( $a, $b ) {
					return array( $a['order'], $a['key'] ) <=> array( $b['order'], $b['key'] );
				}
			);
			$pick = static function ( array $t ): string {
				$lang = self::lang();
				return (string) ( $t[ $lang ] ?? ( $t['en'] ?? ( $t ? reset( $t ) : '' ) ) );
			};
			$g = array();
			foreach ( $remote as $c ) {
				if ( 'other' === $c['key'] ) {
					continue;
				}
				$g[] = array( 'key' => $c['key'], 'name' => $pick( $c['name'] ), 'lead' => $pick( $c['lead'] ), 'slugs' => array(), 'remote' => true );
			}
			$g   = array_values( (array) apply_filters( 'flxk_onboarding_groups', $g ) );
			$g[] = array( 'key' => 'other', 'name' => __( 'Other', 'flx-setup' ), 'lead' => __( 'Other FluxWP packages.', 'flx-setup' ), 'slugs' => array() );
			return $g;
		}
		return array( array( 'key' => 'other', 'name' => __( 'Plugins', 'flx-setup' ), 'lead' => __( 'FluxWP packages.', 'flx-setup' ), 'slugs' => array() ) );
	}

	private static function group_of( string $slug, array $groups, string $remote = '' ): string {
		if ( '' !== $remote ) {
			foreach ( $groups as $g ) {
				if ( $g['key'] === $remote ) {
					return $remote;
				}
			}
		}
		foreach ( $groups as $g ) {
			if ( in_array( $slug, (array) $g['slugs'], true ) ) {
				return (string) $g['key'];
			}
		}
		return 'other';
	}

	/**
	 * Sihirbazda gösterilmeyen katalog paketleri: sunucunun private dediği her paket, kendisi, ön ayarlar, geçiş araçları.
	 * Filtre: flxk_onboarding_hidden.
	 */
	private static function hidden( string $slug, array $p = array() ): bool {
		if ( isset( $p['public'] ) && ! $p['public'] ) {
			return true;
		}
		$list = (array) apply_filters( 'flxk_onboarding_hidden', array( 'flx-setup', 'flx-migrate' ) );
		return in_array( $slug, $list, true ) || 0 === strpos( $slug, 'flx-preset-' );
	}

	private static function plugins( array $catalog, array $rows ): array {
		$state = array();
		foreach ( $rows as $r ) {
			$state[ $r['slug'] ] = $r;
		}
		$lang   = self::lang();
		$out    = array();
		$core   = self::core_slugs();
		$groups = self::groups();
		foreach ( $catalog as $slug => $p ) {
			if ( 'plugin' !== $p['type'] || self::hidden( $slug, $p ) ) {
				continue;
			}
			$icons = FLXU_Updater::icons( $slug );
			$out[] = array(
				'slug'    => $slug,
				'name'    => $p['name'],
				'version' => $p['version'],
				// Açıklama, öneri, sıra ve önizleme güncelleme sunucusundan (sitenin dilinde, yoksa İngilizce).
				'desc'    => (string) ( $p['desc'][ $lang ] ?? ( $p['desc']['en'] ?? '' ) ),
				'rec'     => ! empty( $p['rec'] ),
				'icon'    => (string) ( $icons['svg'] ?? ( $icons['1x'] ?? '' ) ),
				'thumb'   => (string) ( $p['shots'][ $lang ] ?? ( $p['shots']['en'] ?? '' ) ),
				'active'  => ! empty( $state[ $slug ]['active'] ),
				'core'    => in_array( $slug, $core, true ),
				'group'   => self::group_of( $slug, $groups, (string) ( $p['category'] ?? '' ) ),
				'order'   => isset( $p['order'] ) ? (int) $p['order'] : 9999,
			);
		}
		usort(
			$out,
			static function ( $a, $b ) {
				return array( $a['order'], $a['name'] ) <=> array( $b['order'], $b['name'] );
			}
		);
		return $out;
	}

	/**
	 * Ön ayar seçenekleri: kurulu ön ayarlar, katalogdaki flx-preset-* eklentileri, FluxWP temasının demo ön ayarı, Boş.
	 */
	private static function presets( array $catalog ): array {
		$out = array();
		foreach ( flxk_presets() as $id => $p ) {
			if ( empty( $p['error'] ) ) {
				$out[ $id ] = array(
					'id'      => $id,
					'name'    => (string) $p['name'],
					'desc'    => (string) ( $p['description'] ?? '' ),
					'package' => '',
				);
			}
		}
		if ( ! isset( $out['flux-demo'] ) && ( isset( $catalog['fluxwp'] ) || wp_get_theme( 'fluxwp' )->exists() ) ) {
			$out['flux-demo'] = array(
				'id'      => 'flux-demo',
				'name'    => __( 'FluxWP demo', 'flx-setup' ),
				'desc'    => __( 'Sample home page, products and menus.', 'flx-setup' ),
				'package' => '',
			);
		}
		if ( isset( $out['flux-demo'] ) ) {
			$out['flux-demo']['theme'] = true; // FluxWP temasıyla gelir; tema seçilmezse gösterilmez.
		}
		foreach ( $catalog as $slug => $p ) {
			if ( 0 !== strpos( $slug, 'flx-preset-' ) || 'plugin' !== $p['type'] ) {
				continue;
			}
			$id = substr( $slug, strlen( 'flx-preset-' ) );
			if ( ! isset( $out[ $id ] ) ) {
				$out[ $id ] = array(
					'id'      => $id,
					'name'    => preg_replace( '/\s*Preset$/i', '', (string) $p['name'] ),
					'desc'    => '',
					'package' => $slug,
				);
			} else {
				$out[ $id ]['package'] = $slug;
			}
		}
		$out['blank'] = array(
			'id'      => 'blank',
			'name'    => __( 'Blank', 'flx-setup' ),
			'desc'    => __( 'Theme and colour only', 'flx-setup' ),
			'package' => '',
		);
		return array_values( (array) apply_filters( 'flxk_onboarding_presets', $out, $catalog ) );
	}

	/** FluxWP temasının stil varyasyonları (tema kuruluysa dosyadan, değilse bilinen liste). */
	private static function styles(): array {
		$fallback = array(
			array( 'antrasit', __( 'Anthracite', 'flx-setup' ), '#1F2937', '#111827', '#3B82F6', '#F2EEE7', '#F8F5F0', '#E6E0D6', '#111827' ),
			array( 'mavi', __( 'Blue', 'flx-setup' ), '#2563EB', '#1D4ED8', '#F59E0B', '#EFF6FF', '#F8FAFC', '#E2E8F0', '#0F172A' ),
			array( 'petrol', __( 'Teal', 'flx-setup' ), '#0F766E', '#115E59', '#F59E0B', '#ECFDF9', '#F7FAFA', '#E2E8F0', '#0B2F2C' ),
			array( 'indigo', __( 'Indigo', 'flx-setup' ), '#4338CA', '#3730A3', '#F59E0B', '#EEF2FF', '#F7F8FE', '#E0E7FF', '#1E1B4B' ),
			array( 'orman', __( 'Forest', 'flx-setup' ), '#0E7A56', '#0A5A40', '#6DBE45', '#EAF5EE', '#F5FAF6', '#DCE9E0', '#14324A' ),
		);
		$out   = array();
		$theme = wp_get_theme( 'fluxwp' );
		if ( $theme->exists() ) {
			foreach ( (array) glob( $theme->get_stylesheet_directory() . '/styles/*.json' ) as $f ) {
				$j = json_decode( (string) file_get_contents( $f ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions
				$c = array();
				foreach ( (array) ( $j['settings']['color']['palette'] ?? array() ) as $row ) {
					if ( isset( $row['slug'], $row['color'] ) ) {
						$c[ $row['slug'] ] = $row['color'];
					}
				}
				if ( empty( $c['primary'] ) ) {
					continue;
				}
				$key         = basename( $f, '.json' );
				$out[ $key ] = array( $key, (string) ( $j['title'] ?? $key ), $c['primary'], $c['primary-dark'] ?? $c['primary'], $c['leaf'] ?? $c['primary'], $c['mint'] ?? '#F2EEE7', $c['mint-soft'] ?? '#F8F5F0', $c['line'] ?? '#E6E0D6', $c['ink'] ?? '#111827' );
			}
		}
		$list = $out ? $out : $fallback;
		$keys  = array( 'key', 'name', 'p', 'pd', 'l', 'm', 'ms', 'sl', 'ink' );
		$moods = array(
			'antrasit' => __( 'Calm and serious; fits anything.', 'flx-setup' ),
			'mavi'     => __( 'Trustworthy, corporate.', 'flx-setup' ),
			'petrol'   => __( 'Quiet and modern.', 'flx-setup' ),
			'indigo'   => __( 'Lively; tech and education.', 'flx-setup' ),
			'orman'    => __( 'Nature; for nonprofits and foundations.', 'flx-setup' ),
		);
		$res   = array();
		foreach ( $list as $row ) {
			$r         = array_combine( $keys, array_values( $row ) );
			$r['desc'] = $moods[ $r['key'] ] ?? '';
			$res[]     = $r;
		}
		usort(
			$res,
			static function ( $a, $b ) {
				$order = array( 'antrasit', 'mavi', 'petrol', 'indigo', 'orman' );
				$ia    = array_search( $a['key'], $order, true );
				$ib    = array_search( $b['key'], $order, true );
				return array( false === $ia ? 99 : $ia, $a['name'] ) <=> array( false === $ib ? 99 : $ib, $b['name'] );
			}
		);
		return $res;
	}

	private static function lang(): string {
		return 0 === strpos( determine_locale(), 'tr' ) ? 'tr' : 'en';
	}

	/** Bitince önerilen işler (yalnız seçilip kurulan paketler için). */
	private static function next_steps(): array {
		return array(
			array( 'flx-mail', __( 'Connect e-mail', 'flx-setup' ), __( 'Without SMTP, receipts and notifications are not delivered.', 'flx-setup' ), __( 'Flux Mail › Settings', 'flx-setup' ), admin_url( 'admin.php?page=flxi-ayarlar' ) ),
			array( 'flx-admin', __( 'Upload your logo', 'flx-setup' ), __( 'Used in the admin and in e-mails.', 'flx-setup' ), __( 'Settings › Admin theme', 'flx-setup' ), admin_url( 'options-general.php?page=flx-admin' ) ),
			array( 'flx-ai', __( 'Add an AI key', 'flx-setup' ), __( 'Needed for assistants and AI tools.', 'flx-setup' ), __( 'Flux AI & MCP › Settings', 'flx-setup' ), admin_url( 'admin.php?page=flx-ai-settings' ) ),
		);
	}

	/**
	 * Everything the wizard shows. Asks the update server when the package list is old.
	 *
	 * @return array<string,mixed>
	 */
	public static function data(): array {
		$catalog = FLXU_Updater::instance()->catalog();
		$status  = FLXU_Updater::status();
		$pages   = array();
		foreach ( self::page_defs() as $key => $d ) {
			$pages[] = array( 'key' => $key, 'title' => $d[0] );
		}
		$next = array();
		foreach ( self::next_steps() as $n ) {
			$next[] = array(
				'slug'  => $n[0],
				'title' => $n[1],
				'text'  => $n[2],
				'where' => $n[3],
				'url'   => $n[4],
				'icon'  => (string) ( FLXU_Updater::icons( $n[0] )['svg'] ?? '' ),
			);
		}
		return array(
			'packages'   => self::plugins( $catalog, FLXU_Admin::rows( $catalog ) ),
			'core'       => self::core(),
			'groups'     => self::groups(),
			'presets'    => self::presets( $catalog ),
			'styles'     => self::styles(),
			'theme'      => isset( $catalog['fluxwp'] ) || wp_get_theme( 'fluxwp' )->exists(),
			'theme_icon' => (string) ( FLXU_Updater::icons( 'fluxwp' )['svg'] ?? '' ),
			'legal'      => flxk_legal_urls(),
			'usage'      => flxk_telemetry_enabled(),
			'terms'      => ! empty( flxk_terms_accepted() ),
			'pages'      => $pages,
			'offline'    => ! $catalog,
			'error'      => $catalog ? '' : (string) ( $status['error'] ?? '' ),
			'next'       => $next,
		);
	}

	/**
	 * Bir sihirbaz adımı (ad, slogan, logo, sayfalar, tema, renk, ön ayar, onay, bitir/atla).
	 * Yetki denetimi çağıranda (cap()); FLXK_Wizard_Service buradan geçer.
	 *
	 * @return array<string,mixed> ok, lines, pages?
	 */
	public static function run( string $kind, string $value ): array {
		switch ( $kind ) {
			case 'name':
				if ( '' !== $value && current_user_can( 'manage_options' ) ) {
					update_option( 'blogname', $value );
				}
				return self::ok( sprintf( /* translators: %s: site name */ __( 'Site name: %s', 'flx-setup' ), get_bloginfo( 'name' ) ) );

			case 'tagline':
				if ( current_user_can( 'manage_options' ) ) {
					update_option( 'blogdescription', $value );
				}
				return self::ok( sprintf( /* translators: %s: tagline */ __( 'Tagline: %s', 'flx-setup' ), $value ) );

			case 'logo':
				$id = absint( $value );
				if ( ! $id || 'attachment' !== get_post_type( $id ) || ! current_user_can( 'edit_theme_options' ) ) {
					return self::fail( __( 'Could not set the logo.', 'flx-setup' ) );
				}
				set_theme_mod( 'custom_logo', $id );
				if ( ! get_option( 'site_icon' ) ) {
					update_option( 'site_icon', $id );
				}
				return self::ok( __( 'Logo set.', 'flx-setup' ) );

			case 'pages':
				if ( ! current_user_can( 'publish_pages' ) ) {
					return self::fail( __( 'You are not allowed to create pages.', 'flx-setup' ) );
				}
				$defs  = self::page_defs();
				$made  = array();
				$lines = array();
				foreach ( array_filter( array_map( 'sanitize_key', explode( ',', $value ) ) ) as $key ) {
					if ( ! isset( $defs[ $key ] ) ) {
						continue;
					}
					list( $title, $content ) = $defs[ $key ];
					$existing = get_page_by_path( sanitize_title( $title ) );
					$id       = $existing ? (int) $existing->ID : (int) wp_insert_post(
						array(
							'post_type'    => 'page',
							'post_status'  => 'publish',
							'post_title'   => $title,
							'post_content' => $content,
						)
					);
					if ( ! $id ) {
						$lines[] = array( 'ok' => false, 'text' => $title );
						continue;
					}
					if ( 'blog' === $key && ! get_option( 'page_for_posts' ) ) {
						update_option( 'page_for_posts', $id );
					}
					$made[]  = $title;
					$lines[] = array( 'ok' => true, 'text' => sprintf( /* translators: %s: page title */ __( 'Page: %s', 'flx-setup' ), $title ) );
				}
				return array(
					'ok'    => true,
					'lines' => $lines ? $lines : array( array( 'ok' => true, 'text' => __( 'No new pages.', 'flx-setup' ) ) ),
					'pages' => self::count_pages(),
				);

			case 'theme':
				$theme = wp_get_theme( 'fluxwp' );
				if ( ! $theme->exists() ) {
					return self::fail( __( 'The FluxWP theme is not installed.', 'flx-setup' ) );
				}
				if ( 'fluxwp' !== get_stylesheet() && 'fluxwp' !== get_template() ) {
					if ( ! current_user_can( 'switch_themes' ) ) {
						return self::fail( __( 'You are not allowed to switch themes.', 'flx-setup' ) );
					}
					switch_theme( 'fluxwp' );
				}
				return self::ok( __( 'FluxWP theme is active.', 'flx-setup' ) );

			case 'style':
				return self::apply_style( $value );

			case 'preset':
				if ( 'blank' === $value || '' === $value ) {
					return self::ok( __( 'No preset applied (Blank).', 'flx-setup' ) );
				}
				if ( ! current_user_can( flxk_cap() ) ) {
					return self::fail( __( 'You are not allowed to apply presets.', 'flx-setup' ) );
				}
				flxk_presets( true );
				if ( flxk_state( $value ) ) {
					return self::ok( __( 'The preset is already applied.', 'flx-setup' ) );
				}
				$p = flxk_get_preset( $value );
				if ( ! $p ) {
					return self::fail( __( 'Preset not found. If the package is installed, apply it under Appearance › Presets.', 'flx-setup' ) );
				}
				$res = flxk_apply_preset( $value, flxk_site_is_fresh() ? 'apply' : 'fill' );
				if ( is_wp_error( $res ) ) {
					return self::fail( $res->get_error_message() );
				}
				$q = array_values( array_diff( (array) get_option( 'flxk_install_queue', array() ), array( $value ) ) );
				update_option( 'flxk_install_queue', $q, false );
				/* translators: %s: preset name */
				return self::ok( sprintf( __( '%s preset applied.', 'flx-setup' ), $p['name'] ), array( 'pages' => self::count_pages() ) );

			case 'consent':
				// value: "1" kullanım verisi izni, "0" yok. Şartlar onayı bu adımla kaydedilir.
				flxk_accept_terms();
				flxk_set_telemetry( '1' === $value );
				return self::ok( '1' === $value ? __( 'Usage data consent saved.', 'flx-setup' ) : __( 'Usage data will not be sent.', 'flx-setup' ) );

			case 'done':
			case 'skip':
				update_option( 'flxk_onboarding', 'done' === $kind ? 'done' : 'skipped', false );
				delete_transient( 'flxk_onboarding_redirect' );
				return self::ok( 'done' === $kind ? __( 'Setup finished.', 'flx-setup' ) : __( 'Wizard skipped.', 'flx-setup' ) );
		}
		return self::fail( __( 'Unknown action.', 'flx-setup' ) );
	}

	/** Stil varyasyonunu kullanıcı global stiline yazar (Site Düzenleyici › Stiller'de seçmekle aynı). */
	private static function apply_style( string $key ): array {
		if ( '' === $key ) {
			return self::ok( __( 'Colour unchanged.', 'flx-setup' ) );
		}
		if ( ! current_user_can( 'edit_theme_options' ) ) {
			return self::fail( __( 'You are not allowed to edit the appearance.', 'flx-setup' ) );
		}
		if ( ! class_exists( 'WP_Theme_JSON_Resolver' ) || ! wp_theme_has_theme_json() ) {
			return self::fail( __( 'The active theme does not support colour styles.', 'flx-setup' ) );
		}
		$file = get_stylesheet_directory() . '/styles/' . sanitize_file_name( $key ) . '.json';
		$var  = is_readable( $file ) ? json_decode( (string) file_get_contents( $file ), true ) : null; // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( ! is_array( $var ) ) {
			/* translators: %s: style key */
			return self::fail( sprintf( __( 'The theme has no %s colour style.', 'flx-setup' ), $key ) );
		}
		$user = WP_Theme_JSON_Resolver::get_user_data_from_wp_global_styles( wp_get_theme(), true );
		if ( empty( $user['ID'] ) ) {
			return self::fail( __( 'Could not create the global styles record.', 'flx-setup' ) );
		}
		$json = array(
			'version'                     => (int) ( $var['version'] ?? 3 ),
			'isGlobalStylesUserThemeJSON' => true,
			'title'                       => (string) ( $var['title'] ?? $key ),
			'settings'                    => (array) ( $var['settings'] ?? array() ),
			'styles'                      => (array) ( $var['styles'] ?? array() ),
		);
		wp_update_post(
			array(
				'ID'           => (int) $user['ID'],
				'post_content' => wp_slash( (string) wp_json_encode( $json ) ),
			)
		);
		if ( method_exists( 'WP_Theme_JSON_Resolver', 'clean_cached_data' ) ) {
			WP_Theme_JSON_Resolver::clean_cached_data();
		}
		if ( function_exists( 'wp_clean_theme_json_cache' ) ) {
			wp_clean_theme_json_cache();
		}
		/* translators: %s: style name */
		return self::ok( sprintf( __( 'Colour style: %s', 'flx-setup' ), $json['title'] ) );
	}

	private static function count_pages(): int {
		return (int) wp_count_posts( 'page' )->publish;
	}

	private static function ok( string $text, array $extra = array() ): array {
		return array(
			'ok'    => true,
			'lines' => array(
				array(
					'ok'   => true,
					'text' => $text,
				),
			),
		) + $extra;
	}

	private static function fail( string $text ): array {
		return array(
			'ok'    => false,
			'lines' => array(
				array(
					'ok'   => false,
					'text' => $text,
				),
			),
		);
	}
}

FLXK_Onboarding::init();
