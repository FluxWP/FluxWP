<?php
/**
 * What the site already has: which page is the home, contact, about or donation page, which important pages are
 * missing, and the organisation's details as they stand on the site. Reads only.
 *
 * Used to suggest where a page of a preset goes, to fill in an empty profile from the site's own data, and by
 * the AI tool flxk_site_gaps.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type SitePage array{id:int,title:string,slug:string,status:string,filled:bool,parent:int,template:string,content:string}
 * @phpstan-type PageChoice array{key:string,title:string,purpose:string,mode:string,pageId:int,page:string,reason:string}
 */
final class FLXK_Site_Service {

	/** Pages that are looked at; a site with more has them by name or option anyway. */
	private const MAX_PAGES = 300;

	/** Pages the screen can choose from. */
	public const MAX_CHOICES = 100;

	/** Names people give these pages, as slugs; other scripts as they are written. */
	private const WORDS = array(
		'home'    => array( 'ana-sayfa', 'anasayfa', 'home', 'home-page', 'homepage', 'startseite', 'inicio', 'accueil', 'pagina-inicial', 'главная', 'ホーム', '首页', 'الرئيسية' ),
		'about'   => array( 'hakkimizda', 'hakkinda', 'biz-kimiz', 'kurumsal', 'about', 'about-us', 'who-we-are', 'uber-uns', 'ueber-uns', 'sobre-nosotros', 'quienes-somos', 'a-propos', 'qui-sommes-nous', 'sobre-nos', 'quem-somos', 'о-нас', '会社概要', '私たちについて', '关于我们', 'من-نحن' ),
		'contact' => array( 'iletisim', 'bize-ulasin', 'contact', 'contact-us', 'kontakt', 'contacto', 'contactez-nous', 'contato', 'fale-conosco', 'контакты', 'お問い合わせ', '联系我们', 'اتصل-بنا', 'تواصل-معنا' ),
		'donate'  => array( 'bagis', 'bagis-yap', 'bagis-yapin', 'online-bagis', 'donate', 'donation', 'donations', 'spenden', 'spende', 'donar', 'dona', 'faire-un-don', 'don', 'doar', 'doacao', 'doacoes', 'пожертвовать', 'пожертвования', '寄付', '捐款', '捐赠', 'تبرع', 'تبرع-الآن' ),
		'privacy' => array( 'gizlilik', 'gizlilik-politikasi', 'kvkk', 'kvkk-aydinlatma-metni', 'aydinlatma-metni', 'privacy', 'privacy-policy', 'datenschutz', 'datenschutzerklarung', 'politica-de-privacidad', 'politique-de-confidentialite', 'politica-de-privacidade', 'политика-конфиденциальности', 'プライバシーポリシー', '隐私政策', 'سياسة-الخصوصية' ),
		'cookies' => array( 'cerez-politikasi', 'cerezler', 'cookies', 'cookie-policy', 'cookie-richtlinie', 'politica-de-cookies', 'politique-de-cookies', 'политика-cookie', 'クッキーポリシー', 'cookie-政策', 'سياسة-ملفات-تعريف-الارتباط' ),
		'shop'    => array( 'magaza', 'shop', 'store', 'tienda', 'boutique', 'loja', 'магазин', 'ショップ', '商店', 'المتجر' ),
		'blog'    => array( 'blog', 'haberler', 'yazilar', 'news', 'noticias', 'actualites', 'блог', 'ブログ', '博客', 'المدونة' ),
	);

	/** Options that name a page themselves. */
	private const OPTIONS = array(
		'home'    => 'page_on_front',
		'blog'    => 'page_for_posts',
		'privacy' => 'wp_page_for_privacy_policy',
		'shop'    => 'woocommerce_shop_page_id',
	);

	/** Blocks and section types that give a page away. */
	private const SIGNS = array(
		'contact' => '/"type":"contact"|wp:flx-?forms|\[flxf?_form|contact-form/',
		'donate'  => '/"type":"donate"|wp:flxb?\/(?:donat|bagis)|\[flxb_/',
	);

	/**
	 * What a page of a preset can be for ("purpose").
	 *
	 * @return list<string>
	 */
	public static function purposes(): array {
		return array_keys( self::WORDS );
	}

	/* ---------- Pages ---------- */

	/**
	 * Pages of the site.
	 *
	 * @return list<SitePage>
	 */
	public static function pages(): array {
		$out = array();
		foreach ( get_posts(
			array(
				'post_type'      => 'page',
				'post_status'    => array( 'publish', 'private', 'draft', 'pending', 'future' ),
				'posts_per_page' => self::MAX_PAGES,
				'orderby'        => array( 'menu_order' => 'ASC', 'title' => 'ASC' ),
				'no_found_rows'  => true,
			)
		) as $p ) {
			if ( 'draft' === $p->post_status && '' !== FLXK_Val::str( get_post_meta( $p->ID, '_flxk_run', true ) ) ) {
				continue; // A page an interrupted run has begun.
			}
			$out[] = array(
				'id'       => $p->ID,
				'title'    => $p->post_title,
				'slug'     => urldecode( $p->post_name ),
				'status'   => $p->post_status,
				'filled'   => '' !== trim( $p->post_content ),
				'parent'   => $p->post_parent,
				'template' => FLXK_Val::str( get_page_template_slug( $p ) ),
				'content'  => $p->post_content,
			);
		}
		return $out;
	}

	/** A name as it is compared: "Hakkımızda" → "hakkimizda", "О нас" → "о-нас". */
	private static function norm( string $s ): string {
		$s = remove_accents( mb_strtolower( str_replace( array( 'İ', 'I', 'ı' ), array( 'i', 'i', 'i' ), wp_strip_all_tags( $s ) ) ) );
		return trim( (string) preg_replace( '/[^\p{L}\p{N}]+/u', '-', $s ), '-' );
	}

	/** How well a name fits a purpose: 4 exactly, 2 contains it, 0 not. */
	private static function fits( string $purpose, string $name ): int {
		$name = self::norm( $name );
		if ( '' === $name ) {
			return 0;
		}
		$best = 0;
		foreach ( self::WORDS[ $purpose ] ?? array() as $word ) {
			if ( $name === $word ) {
				return 4;
			}
			if ( mb_strlen( $word ) >= 5 && str_contains( '-' . $name . '-', '-' . $word . '-' ) ) {
				$best = 2;
			}
		}
		return $best;
	}

	/**
	 * The page of the site that serves a purpose.
	 *
	 * @param string         $purpose One of the keys of WORDS.
	 * @param list<SitePage> $pages   Pages.
	 * @return array{page:SitePage,reason:string}|null
	 */
	public static function match( string $purpose, array $pages ): ?array {
		$option = self::OPTIONS[ $purpose ] ?? '';
		$set    = '' === $option || ( 'home' === $purpose && 'page' !== get_option( 'show_on_front' ) ) ? 0 : FLXK_Val::int( get_option( $option ) );
		$best   = null;
		$top    = 1;
		foreach ( $pages as $p ) {
			if ( $set && $p['id'] === $set ) {
				return array( 'page' => $p, 'reason' => __( 'chosen in the site\'s settings', 'flx-setup' ) );
			}
			$slug   = self::fits( $purpose, $p['slug'] );
			$title  = self::fits( $purpose, $p['title'] );
			$score  = max( $slug, $title );
			$reason = $title >= $slug ? __( 'by its name', 'flx-setup' ) : __( 'by its address', 'flx-setup' );
			if ( $score < 2 && '' !== $p['template'] && self::fits( $purpose, (string) preg_replace( '/^page-|\.php$/', '', $p['template'] ) ) ) {
				$score  = 2;
				$reason = __( 'by its layout', 'flx-setup' );
			}
			if ( $score < 2 && isset( self::SIGNS[ $purpose ] ) && ! $p['parent'] && preg_match( self::SIGNS[ $purpose ], $p['content'] ) && $p['id'] !== FLXK_Val::int( get_option( 'page_on_front' ) ) ) {
				$score  = 2;
				$reason = __( 'by what is on it', 'flx-setup' );
			}
			if ( $score ) {
				$score = 4 * $score + ( 'publish' === $p['status'] ? 2 : 0 ) + ( $p['parent'] ? 0 : 1 );
			}
			if ( $score > $top ) {
				$top  = $score;
				$best = array( 'page' => $p, 'reason' => $reason );
			}
		}
		return $best;
	}

	/**
	 * What a page of a preset is for; '' when it is none of the usual pages.
	 *
	 * @param array<string,mixed> $item Content item.
	 * @param array<string,mixed> $wp   "wp" part of the preset.
	 */
	private static function purpose( array $item, array $wp ): string {
		$given = FLXK_Val::str( $item['purpose'] ?? '' );
		if ( isset( self::WORDS[ $given ] ) ) {
			return $given;
		}
		$key = FLXK_Val::str( $item['key'] ?? '' );
		foreach ( self::OPTIONS as $purpose => $option ) {
			if ( '@page:' . $key === ( $wp[ $option ] ?? '' ) ) {
				return $purpose;
			}
		}
		$top  = 0;
		$best = '';
		foreach ( array_keys( self::WORDS ) as $purpose ) {
			$score = max( self::fits( $purpose, FLXK_Val::str( $item['slug'] ?? $key ) ), self::fits( $purpose, FLXK_Val::str( $item['title'] ?? '' ) ) );
			if ( $score > $top ) {
				$top  = $score;
				$best = $purpose;
			}
		}
		return $best;
	}

	/** Purposes in words. */
	public static function label( string $purpose ): string {
		$names = array(
			'home'    => __( 'Home page', 'flx-setup' ),
			'about'   => __( 'About page', 'flx-setup' ),
			'contact' => __( 'Contact page', 'flx-setup' ),
			'donate'  => __( 'Donation page', 'flx-setup' ),
			'privacy' => __( 'Privacy page', 'flx-setup' ),
			'cookies' => __( 'Cookie page', 'flx-setup' ),
			'shop'    => __( 'Shop page', 'flx-setup' ),
			'blog'    => __( 'Blog page', 'flx-setup' ),
		);
		return $names[ $purpose ] ?? '';
	}

	/**
	 * Where each page of a preset that is made of sections would go, as a suggestion: the person decides. A page
	 * with content is never offered to be replaced by itself.
	 *
	 * @param array<string,mixed>                    $p      The preset, start chosen.
	 * @param array<string,array{mode:string,id:int}> $chosen Choices made so far.
	 * @return list<PageChoice>
	 */
	public static function choices( string $preset, array $p, array $chosen = array() ): array {
		$pages   = self::pages();
		$by_id   = array_column( $pages, null, 'id' );
		$records = FLXK_Sections_Service::records( $preset );
		$wp      = FLXK_Val::arr( $p['wp'] ?? array() );
		$used    = array();
		$out     = array();
		foreach ( FLXK_Val::rows( $p['content'] ?? array() ) as $item ) {
			if ( 'page' !== ( $item['type'] ?? '' ) || ! FLXK_Sections_Service::handles( $item ) ) {
				continue;
			}
			$key     = FLXK_Val::str( $item['key'] ?? '' );
			$purpose = self::purpose( $item, $wp );
			$record  = $records[ 'page:' . $key ] ?? null;
			$mode    = 'new';
			$id      = 0;
			$reason  = '';
			if ( null !== $record && isset( $by_id[ $record['id'] ] ) ) {
				$mode   = 'skip' === $record['mode'] ? 'skip' : 'update';
				$id     = $record['id'];
				$reason = 'skip' === $mode ? __( 'you kept your own page last time', 'flx-setup' ) : __( 'this preset made or filled it', 'flx-setup' );
			} else {
				$found = '' === $purpose ? null : self::match( $purpose, $pages );
				if ( null === $found ) {
					foreach ( $pages as $page ) { // Another page with the same address.
						if ( $page['slug'] === FLXK_Val::str( $item['slug'] ?? $key ) ) {
							$found = array( 'page' => $page, 'reason' => __( 'by its address', 'flx-setup' ) );
						}
					}
				}
				if ( null !== $found && ! isset( $used[ $found['page']['id'] ] ) ) {
					$id     = $found['page']['id'];
					$mode   = $found['page']['filled'] ? 'skip' : 'replace';
					$reason = $found['reason'];
				}
			}
			if ( isset( $chosen[ $key ] ) ) {
				$mode = $chosen[ $key ]['mode'];
				$id   = 'new' === $mode ? $id : ( $chosen[ $key ]['id'] ? $chosen[ $key ]['id'] : $id );
			}
			$used[ $id ] = true;
			$out[]       = array(
				'key'     => $key,
				'title'   => FLXK_Val::str( $item['title'] ?? null, $key ),
				'purpose' => self::label( $purpose ),
				'mode'    => $mode,
				'pageId'  => isset( $by_id[ $id ] ) ? $id : 0,
				'page'    => $by_id[ $id ]['title'] ?? '',
				'reason'  => $reason,
			);
		}
		return $out;
	}

	/**
	 * Pages the person can choose from.
	 *
	 * @return list<array{id:int,title:string,path:string,status:string}>
	 */
	public static function choosable(): array {
		$out = array();
		foreach ( array_slice( self::pages(), 0, self::MAX_CHOICES ) as $p ) {
			$title = trim( $p['title'] );
			$out[] = array(
				'id'     => $p['id'],
				'title'  => '' !== $title ? $title : __( '(no title)', 'flx-setup' ),
				'path'   => '/' . $p['slug'] . '/',
				'status' => $p['status'],
			);
		}
		return $out;
	}

	/* ---------- Own details ---------- */

	/**
	 * Organisation details as they stand on the site, for the profile fields that are empty.
	 *
	 * @return array<string,array{value:string|int,source:string}> By profile path.
	 */
	public static function details(): array {
		$out  = array();
		$have = flxk_profile_all();
		$put  = static function ( string $path, $value, string $source ) use ( &$out, $have ): void {
			$old = flxk_path_get( $have, $path );
			if ( '' !== FLXK_Val::str( $value ) && '0' !== FLXK_Val::str( $value ) && ! isset( $out[ $path ] ) && ( null === $old || '' === $old || 0 === $old ) ) {
				$out[ $path ] = array( 'value' => is_int( $value ) ? $value : FLXK_Val::str( $value ), 'source' => $source );
			}
		};
		$put( 'name', wp_specialchars_decode( FLXK_Val::str( get_option( 'blogname' ) ), ENT_QUOTES ), __( 'site name', 'flx-setup' ) );
		$tagline = wp_specialchars_decode( FLXK_Val::str( get_option( 'blogdescription' ) ), ENT_QUOTES );
		if ( ! in_array( $tagline, array( 'Just another WordPress site', __( 'Just another WordPress site' ) ), true ) ) { // phpcs:ignore WordPress.WP.I18n.MissingArgDomain
			$put( 'tagline', $tagline, __( 'tagline', 'flx-setup' ) );
		}
		$logo = FLXK_Val::int( get_theme_mod( 'custom_logo' ) );
		if ( $logo && wp_get_attachment_url( $logo ) ) {
			$put( 'logo', $logo, __( 'site logo', 'flx-setup' ) );
		}
		$icon = FLXK_Val::int( get_option( 'site_icon' ) );
		if ( $icon && wp_get_attachment_url( $icon ) ) {
			$put( 'icon', $icon, __( 'site icon', 'flx-setup' ) );
		}
		foreach ( self::documents() as $source => $html ) {
			self::read_contacts( $html, $source, $put );
		}
		$address = array_filter( array_map( static fn( string $o ): string => trim( FLXK_Val::str( get_option( 'woocommerce_store_' . $o ) ) ), array( 'address', 'address_2', 'postcode', 'city' ) ) );
		if ( count( $address ) > 1 ) {
			$put( 'address', implode( ', ', $address ), __( 'shop address', 'flx-setup' ) );
		}
		$put( 'email', sanitize_email( FLXK_Val::str( get_option( 'woocommerce_email_from_address' ) ) ), __( 'sender of the shop emails', 'flx-setup' ) );
		return $out;
	}

	/**
	 * Places where a site shows how to reach it, the best first: source => HTML.
	 *
	 * @return array<string,string>
	 */
	private static function documents(): array {
		$out   = array();
		$pages = self::pages();
		foreach ( array( 'contact', 'home', 'about' ) as $purpose ) {
			$found = self::match( $purpose, $pages );
			if ( null !== $found && 'publish' === $found['page']['status'] ) {
				/* translators: %s: page title */
				$out[ sprintf( __( 'page "%s"', 'flx-setup' ), $found['page']['title'] ) ] = $found['page']['content'];
			}
		}
		$parts = '';
		foreach ( get_posts( array( 'post_type' => 'wp_template_part', 'post_status' => 'publish', 'posts_per_page' => 20, 'no_found_rows' => true ) ) as $part ) {
			$parts .= $part->post_content;
		}
		$out[ __( 'header and footer', 'flx-setup' ) ] = $parts;
		$menus = '';
		foreach ( get_posts( array( 'post_type' => 'wp_navigation', 'post_status' => 'publish', 'posts_per_page' => 20, 'no_found_rows' => true ) ) as $nav ) {
			$menus .= $nav->post_content;
		}
		foreach ( wp_get_nav_menus() as $menu ) {
			foreach ( FLXK_Val::arr( wp_get_nav_menu_items( $menu ) ) as $item ) {
				$menus .= $item instanceof WP_Post ? ' href="' . esc_url_raw( FLXK_Val::str( $item->url ?? '' ) ) . '"' : '';
			}
		}
		$out[ __( 'menu', 'flx-setup' ) ] = $menus;
		$widgets = '';
		foreach ( FLXK_Val::arr( get_option( 'widget_block', array() ) ) as $w ) {
			$widgets .= FLXK_Val::str( FLXK_Val::arr( $w )['content'] ?? '' );
		}
		$out[ __( 'widgets', 'flx-setup' ) ] = $widgets;
		return $out;
	}

	/**
	 * Addresses in links: phone, email, WhatsApp, map and social profiles.
	 *
	 * @param callable(string,string|int,string): void $put Takes a detail.
	 */
	private static function read_contacts( string $html, string $source, callable $put ): void {
		if ( '' === $html || ! preg_match_all( '#(?:href=\\\\?["\']|"(?:url|href)":\s*")((?:tel:|mailto:|https?:)[^"\'\\\\]+)#i', str_replace( '\/', '/', $html ), $m ) ) {
			return;
		}
		$social = array(
			'instagram' => '#^https?://(?:www\.)?instagram\.com/(?!p/|reel/|explore/)[\w.]+/?#i',
			'facebook'  => '#^https?://(?:www\.|tr-tr\.|m\.)?facebook\.com/(?!sharer|share|dialog|tr\b)[\w.\-/]+#i',
			'x'         => '#^https?://(?:www\.)?(?:x|twitter)\.com/(?!intent|share|home)\w+/?$#i',
			'youtube'   => '#^https?://(?:www\.)?youtube\.com/(?:@|c/|channel/|user/)[\w\-.]+#i',
			'linkedin'  => '#^https?://(?:[a-z]+\.)?linkedin\.com/(?:company|in|school)/[\w\-%]+#i',
			'tiktok'    => '#^https?://(?:www\.)?tiktok\.com/@[\w.]+/?$#i',
			'telegram'  => '#^https?://t\.me/(?!share)\w+/?$#i',
		);
		foreach ( $m[1] as $url ) {
			$url = html_entity_decode( $url, ENT_QUOTES, 'UTF-8' );
			if ( 0 === stripos( $url, 'tel:' ) ) {
				$put( 'phone', trim( rawurldecode( substr( $url, 4 ) ) ), $source );
			} elseif ( 0 === stripos( $url, 'mailto:' ) ) {
				$put( 'email', sanitize_email( rawurldecode( (string) strtok( substr( $url, 7 ), '?' ) ) ), $source );
			} elseif ( preg_match( '#^https?://(?:wa\.me/|(?:api|web)\.whatsapp\.com/send/?\?phone=)\+?(\d{8,15})#i', $url, $n ) ) {
				$put( 'whatsapp', '+' . $n[1], $source );
			} elseif ( preg_match( '#^https?://(?:maps\.app\.goo\.gl/|goo\.gl/maps/|(?:www\.)?google\.[a-z.]+/maps(?!/embed)|maps\.google\.)#i', $url ) ) {
				$put( 'map_url', esc_url_raw( $url ), $source );
			} else {
				foreach ( $social as $name => $pattern ) {
					if ( preg_match( $pattern, $url ) ) {
						$put( 'social.' . $name, esc_url_raw( $url ), $source );
					}
				}
			}
		}
	}

	/* ---------- Gaps ---------- */

	/**
	 * Important pages that are missing, empty, not published or without what they are for, each with a change
	 * that would close the gap.
	 *
	 * @return array{gaps:list<array<string,mixed>>,ok:list<array{purpose:string,page_id:int,title:string,url:string}>,next:string}
	 */
	public static function gaps(): array {
		$pages    = self::pages();
		$gaps     = array();
		$ok       = array();
		$sections = FLXK_Section_Merge::ready();
		$donates  = ! flxk_inactive_plugins( array( 'plugins' => array( 'flx-donate' ) ) );
		foreach ( array( 'home', 'about', 'contact', 'privacy', 'cookies', 'donate' ) as $purpose ) {
			$found = self::match( $purpose, $pages );
			$page  = $found['page'] ?? null;
			$why   = '';
			$text  = null === $page ? '' : trim( wp_strip_all_tags( FLXK_Val::str( preg_replace( '/<!--.*?-->/s', '', $page['content'] ) ) ) );
			if ( null === $page ) {
				if ( 'home' === $purpose ) {
					$why = 'page' === get_option( 'show_on_front' ) ? '' : 'The home page shows the latest posts; there is no page for it.';
				} elseif ( 'donate' === $purpose ) {
					$why = $donates ? 'Donations are on (Flux Donate), but no page asks for them.' : 'There is no donation page. Only needed when the organisation takes donations; ask first.';
				} else {
					$why = 'There is no such page.';
				}
			} elseif ( 'publish' !== $page['status'] ) {
				$why = 'The page is there but not published (' . $page['status'] . ').';
			} elseif ( ! $page['filled'] && ! ( 'home' === $purpose ) ) {
				$why = 'The page is published but empty.';
			} elseif ( 'contact' === $purpose && ! preg_match( '/tel:|mailto:|wa\.me|@[\w\-]+\.\w|"type":"contact"/', $page['content'] ) && ! preg_match( self::SIGNS['contact'], $page['content'] ) ) {
				$why = 'The page has no phone, email or form.';
			} elseif ( 'donate' === $purpose && ! preg_match( self::SIGNS['donate'], $page['content'] ) && ! preg_match( '/"type":"bank"|TR\d{2}[ \d]{20,}|wp:woocommerce/', $page['content'] ) ) {
				$why = 'The page has no donation form and no bank details.';
			} elseif ( 'privacy' === $purpose && mb_strlen( $text ) < 400 && ! str_contains( $page['content'], 'wp:flx/section' ) ) {
				$why = 'The text is very short for a privacy page.';
			}
			if ( '' === $why ) {
				if ( null !== $page ) {
					$ok[] = array( 'purpose' => $purpose, 'page_id' => $page['id'], 'title' => $page['title'], 'url' => FLXK_Val::str( get_permalink( $page['id'] ) ) );
				}
				continue;
			}
			$gap = array( 'purpose' => $purpose, 'why' => $why );
			if ( null !== $page ) {
				$gap += array( 'page_id' => $page['id'], 'title' => $page['title'], 'status' => $page['status'] );
			}
			if ( $sections ) {
				$rows = self::proposal( $purpose );
				if ( null === $page ) {
					$gap['patch'] = array(
						'format'  => FLXK_FORMAT,
						'content' => array( array( 'type' => 'page', 'key' => self::WORDS[ $purpose ][0], 'title' => self::label( $purpose ), 'template' => 'page-full', 'sections' => $rows ) ),
					);
				} elseif ( 'publish' === $page['status'] || ! $page['filled'] ) {
					$gap['ops'] = array_map( static fn( array $row ): array => array( 'op' => 'add', 'at' => 'end' ) + $row, $page['filled'] ? array_slice( $rows, 1 ) : $rows );
				}
			}
			$gaps[] = array_filter( $gap, static fn( $v ): bool => array() !== $v );
		}
		return array(
			'gaps' => $gaps,
			'ok'   => $ok,
			'next' => 'Write the real texts with the person first: the texts in `patch` and `ops` only show the shape. New page: flxk_preset_patch_preview, then flxk_preset_patch_apply. Existing page: flxbk_section_read, flxbk_section_preview, then flxbk_section_patch. Privacy and cookie texts are legal texts: ask the person to have them checked.',
		);
	}

	/**
	 * Sections that make up a page of this purpose, with texts that say what belongs there.
	 *
	 * @return list<array<string,mixed>>
	 */
	private static function proposal( string $purpose ): array {
		$head = static fn( string $intro ): array => array( 'key' => 'head', 'type' => 'page-head', 'data' => array( 'heading' => self::label( $purpose ), 'intro' => $intro ) );
		$text = static fn( string $key, string $look, string ...$titles ): array => array( 'key' => $key, 'type' => 'text', 'look' => $look, 'data' => array( 'items' => array_map( static fn( string $t ): array => array( 'title' => $t, 'body' => '…' ), array_values( $titles ) ) ) );
		switch ( $purpose ) {
			case 'home':
				return array(
					array( 'key' => 'intro', 'type' => 'hero', 'data' => array( 'heading' => '…', 'intro' => '…' ) ),
					array( 'key' => 'work', 'type' => 'cards', 'data' => array( 'heading' => '…', 'items' => array( array( 'title' => '…', 'text' => '…' ) ) ) ),
				);
			case 'contact':
				return array( $head( '…' ), array( 'key' => 'contact', 'type' => 'contact', 'data' => array( 'heading' => '…' ) ) );
			case 'donate':
				return array( $head( '…' ), array( 'key' => 'form', 'type' => 'donate', 'data' => array( 'heading' => '…' ) ), array( 'key' => 'bank', 'type' => 'bank', 'data' => array( 'heading' => '…' ) ) );
			case 'privacy':
				return array( $head( '…' ), $text( 'policy', 'legal', 'Which data, why, how long', 'Who else sees it', 'Rights and how to use them' ) );
			case 'cookies':
				return array( $head( '…' ), $text( 'policy', 'legal', 'Which cookies and what for', 'How to change the choice' ) );
		}
		return array( $head( '…' ), $text( 'story', 'narrow', 'Who we are', 'What we do' ) );
	}
}
