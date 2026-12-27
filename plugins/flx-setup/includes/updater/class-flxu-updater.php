<?php
/**
 * Güncelleme sunucusuyla konuşan katman.
 *
 * - Sunucudan katalog alır (slug → son sürüm).
 * - WordPress'in update_plugins / update_themes verisine ekler.
 * - Bu paketleri wordpress.org'a giden istekten çıkarır (isim sızmasın, çakışma olmasın).
 * - Sunucuya giden isteklere site anahtarını başlık olarak ekler.
 */

defined( 'ABSPATH' ) || exit;

final class FLXU_Updater {

	const CATALOG_TRANSIENT = 'flxu_catalog';
	const STATUS_OPTION     = 'flxu_status';
	const SETTINGS_OPTION   = 'flxu_settings';
	const SLUGS_OPTION      = 'flxu_known_slugs';
	const CATALOG_TTL       = HOUR_IN_SECONDS;

	/** @var self|null */
	private static $instance = null;

	/** Güncellemelerden sonra yeni sürümleri sunucuya bildiren tek seferlik cron. */
	const REPORT_HOOK = 'flxu_report_versions';

	/** @var array|null İstek içi önbellek. */
	private $catalog = null;

	/** "Şimdi kontrol et" sürerken true: /v1/check gövdesine fresh gider, sunucu 5 dk önbelleği beklemeden yeniden doğrular. */
	private $fresh = false;

	/**
	 * Sayfa çizilirken (menü rozeti, Paketler ekranının PHP ön yüklemesi) sunucuya gidilmez: önbellek
	 * yoksa son bilinen katalog kullanılır, tazeleme ekranın arka plandaki kontrolüne kalır.
	 *
	 * @var bool
	 */
	public static $offline = false;

	/**
	 * Fonksiyonu sunucuya gitmeden çalıştırır (bkz. $offline).
	 *
	 * @template T
	 * @param callable():T $fn Fonksiyon.
	 * @return T
	 */
	public static function offline( callable $fn ) {
		$was           = self::$offline;
		self::$offline = true;
		try {
			return $fn();
		} finally {
			self::$offline = $was;
		}
	}

	public static function instance(): self {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	private function __construct() {
		add_filter( 'pre_set_site_transient_update_plugins', array( $this, 'inject_plugins' ), 20 );
		add_filter( 'pre_set_site_transient_update_themes', array( $this, 'inject_themes' ), 20 );
		// Okurken de korur: bazı eklentiler (ör. flx-forms'un wp.org koruması) kendi kaydını response'tan siler.
		add_filter( 'site_transient_update_plugins', array( $this, 'keep_plugins' ), PHP_INT_MAX );
		add_filter( 'plugins_api', array( $this, 'plugins_api' ), 20, 3 );
		add_filter( 'http_request_args', array( $this, 'http_request_args' ), 20, 2 );
		add_filter( 'upgrader_source_selection', array( $this, 'fix_source_dir' ), 20, 4 );
		add_filter( 'auto_update_plugin', array( $this, 'auto_update' ), 20, 2 );
		add_filter( 'auto_update_theme', array( $this, 'auto_update' ), 20, 2 );
		add_action( 'requests-requests.before_redirect', array( $this, 'before_redirect' ), 10, 2 );
		add_action( 'upgrader_process_complete', array( $this, 'after_upgrade' ), 10, 2 );
		add_action( self::REPORT_HOOK, array( $this, 'report_versions' ) );
		add_filter( 'flx_system_checks', array( $this, 'system_checks' ) );
		add_filter( 'flx_system_checks_versions', array( $this, 'system_check_versions' ) );
	}

	/* ------------------------------------------------------------------ */
	/* Ayarlar                                                             */
	/* ------------------------------------------------------------------ */

	public static function settings(): array {
		$s = get_site_option( self::SETTINGS_OPTION, array() );
		return wp_parse_args(
			is_array( $s ) ? $s : array(),
			array(
				'server' => '',
				'key'    => '',
				'auto'   => 0,
				'health' => 1,
			)
		);
	}

	public static function server(): string {
		if ( defined( 'FLX_UPDATE_SERVER' ) && FLX_UPDATE_SERVER ) {
			return untrailingslashit( (string) FLX_UPDATE_SERVER );
		}
		$s      = self::settings();
		$server = (string) $s['server'];
		if ( '' === $server ) {
			$server = FLXU_DEFAULT_SERVER;
		}
		return untrailingslashit( $server );
	}

	public static function key(): string {
		if ( defined( 'FLX_UPDATE_KEY' ) && FLX_UPDATE_KEY ) {
			return (string) FLX_UPDATE_KEY;
		}
		return (string) self::settings()['key'];
	}

	public static function key_from_config(): bool {
		return defined( 'FLX_UPDATE_KEY' ) && FLX_UPDATE_KEY;
	}

	/* ------------------------------------------------------------------ */
	/* Katalog                                                             */
	/* ------------------------------------------------------------------ */

	/**
	 * Sunucudaki paketler: slug => {type, name, version, package, ...}.
	 * Hata olursa son başarılı katalog döner (o da yoksa boş dizi).
	 */
	public function catalog( bool $force = false ): array {
		if ( ! $force && null !== $this->catalog ) {
			return $this->catalog;
		}
		$cached = get_site_transient( self::CATALOG_TRANSIENT );
		if ( ! $force && is_array( $cached ) ) {
			$this->catalog = self::without_retired( $cached );
			return $this->catalog;
		}
		if ( ! $force && self::$offline ) {
			// İstek içi önbelleğe yazılmaz: aynı istekte sonra gelen gerçek kontrol sunucuya gider.
			$last = get_site_option( 'flxu_catalog_last', array() );
			return self::without_retired( is_array( $last ) ? $last : array() );
		}

		$fresh = $this->fetch_catalog( $force );
		if ( is_array( $fresh ) ) {
			$fresh = self::without_retired( $fresh );
			set_site_transient( self::CATALOG_TRANSIENT, $fresh, self::CATALOG_TTL );
			update_site_option( self::SLUGS_OPTION, array_keys( $fresh ) );
			$this->catalog = $fresh;
			return $fresh;
		}

		// Sunucuya ulaşılamadı: kısa süre tekrar deneme, eldekiyle devam et.
		$fallback = get_site_option( 'flxu_catalog_last', array() );
		$fallback = self::without_retired( is_array( $fallback ) ? $fallback : array() );
		set_site_transient( self::CATALOG_TRANSIENT, $fallback, 10 * MINUTE_IN_SECONDS );
		$this->catalog = $fallback;
		return $fallback;
	}

	/**
	 * Başka pakete katılan ya da emekli edilen paketler: sunucu eski release'leri hâlâ listelese de
	 * katalogda görünmez, kurulmaz. `flx-updater` FluxWP Panel'e (flx-setup), `flx-roles` Flux Admin'e (1.20.0) katıldı.
	 * Filtre: `flxk_retired_slugs`.
	 */
	public static function retired_slugs(): array {
		return self::slug_list( (array) apply_filters( 'flxk_retired_slugs', array( 'flx-updater', 'flx-roles' ) ) );
	}

	private static function without_retired( array $catalog ): array {
		return array_diff_key( $catalog, array_flip( self::retired_slugs() ) );
	}

	/**
	 * Açık kaynakların kataloglarını toplayıp birleştirir. Hata veren kaynağın son iyi kataloğu kullanılır.
	 *
	 * @return array|null Hiçbir kaynak yanıt vermediyse ve eldeki veri yoksa null.
	 */
	private function fetch_catalog( bool $force = false ): ?array {
		$cache = get_site_option( FLXU_Sources::CACHE, array() );
		$cache = is_array( $cache ) ? $cache : array();
		$parts = array();
		$any   = false;
		foreach ( FLXU_Sources::all() as $src ) {
			if ( empty( $src['enabled'] ) ) {
				continue;
			}
			// Sunucu bizi geri çevirdiyse (durduruldu, bölge, anahtar) bildirdiği süre dolmadan yeniden sormayız; elle kontrol bekletmez.
			$cat = ( 'github' !== $src['type'] && ! $force && self::backing_off( FLXU_Sources::status( $src['id'] ) ) )
				? null
				: ( 'github' === $src['type'] ? FLXU_Sources::fetch_github( $src ) : $this->fetch_server( $src ) );
			if ( is_array( $cat ) ) {
				$any                 = true;
				$cache[ $src['id'] ] = $cat;
				$parts[ $src['id'] ] = $cat;
			} elseif ( isset( $cache[ $src['id'] ] ) && is_array( $cache[ $src['id'] ] ) ) {
				$parts[ $src['id'] ] = $cache[ $src['id'] ];
			}
		}
		if ( ! $any ) {
			return null;
		}
		update_site_option( FLXU_Sources::CACHE, $cache );
		$out = FLXU_Sources::merge( $parts );
		update_site_option( 'flxu_catalog_last', $out );
		/** Katalog tazelendi (ikon önbelleği burada eksik/yeni ikonları indirir). */
		do_action( 'flxu_catalog_updated', $out );
		return $out;
	}

	/**
	 * Bu sitenin sunucuya özel kurulum kimliği (rastgele, yalnız o sunucuya gider).
	 * Sunucu panelden "Anahtar ver" denince anahtarı yalnız bu kimlikle gelen isteğe teslim eder.
	 */
	public static function install_id( string $host ): string {
		$ids = get_site_option( 'flxu_install_ids', array() );
		$ids = is_array( $ids ) ? $ids : array();
		if ( empty( $ids[ $host ] ) || ! preg_match( '/^[a-f0-9]{40}$/', (string) $ids[ $host ] ) ) {
			$ids[ $host ] = bin2hex( random_bytes( 20 ) );
			update_site_option( 'flxu_install_ids', $ids );
		}
		return (string) $ids[ $host ];
	}

	/** Sunucunun teslim ettiği anahtarı kaynağa kaydeder (anahtarı boş olan kaynağa). */
	private static function save_assigned_key( array $src, string $key ): bool {
		if ( ! preg_match( '/^[A-Za-z0-9_-]{20,128}$/', $key ) ) {
			return false;
		}
		if ( ! empty( $src['main'] ) ) {
			if ( self::key_from_config() || '' !== self::key() ) {
				return false;
			}
			$set        = self::settings();
			$set['key'] = $key;
			update_site_option( self::SETTINGS_OPTION, $set );
			return true;
		}
		$list = get_site_option( FLXU_Sources::OPTION, array() );
		foreach ( (array) $list as $i => $s ) {
			if ( is_array( $s ) && ( $s['id'] ?? '' ) === $src['id'] && '' === (string) ( $s['key'] ?? '' ) ) {
				$list[ $i ]['key'] = $key;
				update_site_option( FLXU_Sources::OPTION, $list );
				return true;
			}
		}
		return false;
	}

	const CATEGORIES_OPTION = 'flxu_categories';

	/** Dil => metin (sunucunun TR/EN alanları). */
	private static function texts( $v ): array {
		$out = array();
		foreach ( is_array( $v ) ? $v : array() as $lang => $s ) {
			if ( is_string( $s ) && '' !== trim( $s ) && preg_match( '/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,2}$/D', (string) $lang ) ) {
				$out[ $lang ] = sanitize_text_field( $s );
			}
		}
		return $out;
	}

	/** Sunucunun medya adresleri (ikon: svg, pastel; önizleme: tr, en); yalnız o sunucunun kendi host'unda olanlar. */
	private static function media_list( $v, string $host, array $keys ): array {
		$out = array();
		foreach ( $keys as $k ) {
			$u = is_array( $v ) ? (string) ( $v[ $k ] ?? '' ) : '';
			$parts = wp_parse_url( $u );
			if ( is_array( $parts ) && 'https' === ( $parts['scheme'] ?? '' ) && strtolower( (string) ( $parts['host'] ?? '' ) ) === $host && empty( $parts['user'] ) && empty( $parts['pass'] ) ) {
				$out[ $k ] = esc_url_raw( $u, array( 'https' ) );
			}
		}
		return $out;
	}

	/** Gallery images remain on the trusted updater host; preserve regional locale keys. */
	private static function gallery( $value, string $host ): array {
		$out = array();
		foreach ( is_array( $value ) ? $value : array() as $locale => $urls ) {
			if ( ! preg_match( '/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,2}$/D', (string) $locale ) || ! is_array( $urls ) ) { continue; }
			foreach ( array_slice( $urls, 0, 12 ) as $url ) {
				$parts = is_string( $url ) ? wp_parse_url( $url ) : false;
				if ( is_array( $parts ) && 'https' === ( $parts['scheme'] ?? '' ) && strtolower( $parts['host'] ?? '' ) === $host && empty( $parts['user'] ) && empty( $parts['pass'] ) ) { $out[ $locale ][] = esc_url_raw( $url, array( 'https' ) ); }
			}
		}
		return $out;
	}

	/**
	 * Ana sunucunun bildirdiği paket kategorileri (sihirbazın eklenti ekranları). Her biri:
	 * key, order, name {tr,en}, lead {tr,en}. Sunucu göndermezse eldeki liste silinmez.
	 *
	 * @param mixed $list Sunucu yanıtındaki categories.
	 */
	private static function save_categories( $list ): void {
		if ( ! is_array( $list ) ) {
			return;
		}
		$text = static function ( $v ): array {
			$out = array();
			foreach ( is_array( $v ) ? $v : array( 'en' => $v ) as $lang => $s ) {
				if ( is_string( $s ) && preg_match( '/^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,2}$/D', (string) $lang ) ) {
					$out[ $lang ] = sanitize_text_field( $s );
				}
			}
			return $out;
		};
		$out = array();
		foreach ( $list as $c ) {
			$key = is_array( $c ) ? sanitize_key( (string) ( $c['key'] ?? '' ) ) : '';
			if ( '' === $key ) {
				continue;
			}
			$out[ $key ] = array(
				'key'   => $key,
				'order' => (int) ( $c['order'] ?? 0 ),
				'name'  => $text( $c['name'] ?? $key ),
				'lead'  => $text( $c['lead'] ?? '' ),
			);
		}
		update_site_option( self::CATEGORIES_OPTION, array_values( $out ) );
	}

	/** Kaydedilmiş sunucu kategorileri (boşsa sihirbaz yerleşik listeyi kullanır). */
	public static function categories(): array {
		$list = get_site_option( self::CATEGORIES_OPTION, array() );
		return is_array( $list ) ? $list : array();
	}

	/**
	 * FluxWP güncelleme protokolünü konuşan bir sunucunun kataloğu.
	 *
	 * @return array|null Başarısızsa null; durum kaynak durumuna (ana sunucuda flxu_status'a da) yazılır.
	 */
	public function fetch_server( array $src, bool $retry = true ): ?array {
		$is_main = ! empty( $src['main'] );
		$status  = function ( bool $ok, string $error, string $site = '', int $count = 0, string $reason = '', int $retry = 0 ) use ( $src, $is_main ) {
			if ( $is_main ) {
				$this->set_status( $ok, $error, $site, $reason, $retry );
			}
			FLXU_Sources::set_status( $src['id'], $ok, $error, $count, $reason, $retry );
		};
		$key  = (string) $src['key'];
		$host = FLXU_Sources::host( $src );
		$headers = array(
			'Content-Type' => 'application/json',
			'Accept'       => 'application/json',
		);
		if ( '' !== $key ) {
			$headers['X-FluxWP-Site-Key'] = $key;
		}
		$args = array(
			'timeout'     => 15,
			// Gövdede kurulum kimliği var: sunucu adresi başka yere yönlendiriyorsa oraya gitmez.
			'redirection' => 0,
			'headers'     => $headers,
			'body'        => wp_json_encode( $this->check_body( $host ) ),
		);
		$url     = untrailingslashit( (string) $src['url'] ) . '/v1/check';
		$started = microtime( true );
		$res     = wp_remote_post( $url, $args );
		// Hızlı düşen bağlantı hatası (DNS, bağlantı sıfırlandı) bir kez daha denenir. Zaman aşımı yeniden denenmez: sayfa iki kat beklemez.
		if ( is_wp_error( $res ) && microtime( true ) - $started < 5 ) {
			usleep( 500000 );
			$res = wp_remote_post( $url, $args );
		}

		if ( is_wp_error( $res ) ) {
			/* translators: %s: error message */
			$error = sprintf( __( 'Could not reach the server: %s', 'flx-setup' ), $res->get_error_message() );
			// Geçici ağ hatası: son başarılı katalog elde ve yakın zamanda bağlıysa site bağlı sayılır, uyarı gösterilir.
			$prev  = self::status();
			$cache = get_site_option( FLXU_Sources::CACHE, array() );
			$last  = (int) ( $prev['ok_at'] ?? ( ! empty( $prev['ok'] ) ? ( $prev['checked'] ?? 0 ) : 0 ) );
			if ( $is_main && ! empty( $prev['ok'] ) && is_array( $cache ) && ! empty( $cache[ $src['id'] ] ) && time() - $last < DAY_IN_SECONDS ) {
				$warn = sprintf(
					/* translators: %s: error message */
					__( 'The update server did not answer this time (%s). The last known package list is shown; it is checked again in a few minutes.', 'flx-setup' ),
					rtrim( $res->get_error_message(), '.' )
				);
				$this->set_status( true, $warn, (string) ( $prev['site'] ?? '' ), '', 0, true, $last );
				FLXU_Sources::set_status( $src['id'], false, $error );
				return null;
			}
			$status( false, $error );
			return null;
		}

		$code = (int) wp_remote_retrieve_response_code( $res );
		$body = json_decode( (string) wp_remote_retrieve_body( $res ), true );

		// Sunucu yöneticisi bu siteye anahtar verdiyse (anahtarsız erişim kapalıyken 401 ile de gelir): kaydet ve anahtarla yeniden sor.
		if ( $retry && '' === $key && is_array( $body ) && ! empty( $body['assigned_key'] ) && self::save_assigned_key( $src, (string) $body['assigned_key'] ) ) {
			$src['key'] = (string) $body['assigned_key'];
			return $this->fetch_server( $src, false );
		}

		if ( 200 !== $code || ! is_array( $body ) || empty( $body['ok'] ) ) {
			$reason = is_array( $body ) ? sanitize_key( (string) ( $body['code'] ?? '' ) ) : '';
			$retry  = self::retry_at( $res, $code, $reason );
			$msg    = self::block_message( $reason, $code, '' !== $key, $retry, $host );
			if ( '' === $msg ) {
				if ( 401 === $code && '' === $key ) {
					$msg = __( 'This server does not serve updates without a key; enter a site key.', 'flx-setup' );
				} elseif ( 401 === $code || 403 === $code ) {
					$msg = __( 'Invalid site key. Try it with "Test an existing key" in the update server panel (/admin).', 'flx-setup' );
				} else {
					/* translators: %d: HTTP status code */
					$msg = sprintf( __( 'The server returned an unexpected response (HTTP %d).', 'flx-setup' ), $code );
				}
			}
			$status( false, $msg, '', 0, $reason, $retry );
			return null;
		}

		$out = array();
		foreach ( (array) ( $body['packages'] ?? array() ) as $slug => $p ) {
			if ( ! is_array( $p ) || ! preg_match( '/^[a-z0-9-]{1,64}$/', (string) $slug ) || empty( $p['version'] ) || empty( $p['package'] ) ) {
				continue;
			}
			// İndirme adresi yalnız bu sunucunun kendi host'unda olabilir.
			if ( strtolower( (string) wp_parse_url( $p['package'], PHP_URL_HOST ) ) !== $host ) {
				continue;
			}
			// İmzalı paket: adresteki slug/sürüm bildirilenle aynı olmalı (eski imzalı sürümü yeni diye sunup geri indirme olmasın).
			if ( ! FLXU_Signature::matches( (string) $p['package'], (string) $slug, (string) $p['version'] ) ) {
				continue;
			}
			$out[ $slug ] = array(
				'slug'             => (string) $slug,
				'type'             => 'theme' === ( $p['type'] ?? '' ) ? 'theme' : 'plugin',
				'name'             => sanitize_text_field( (string) ( $p['name'] ?? $slug ) ),
				'version'          => sanitize_text_field( (string) $p['version'] ),
				'package'          => esc_url_raw( (string) $p['package'] ),
				'requires'         => sanitize_text_field( (string) ( $p['requires'] ?? '' ) ),
				'tested'           => sanitize_text_field( (string) ( $p['tested'] ?? '' ) ),
				'requires_php'     => sanitize_text_field( (string) ( $p['requires_php'] ?? '' ) ),
				'requires_plugins' => self::slug_list( $p['requires_plugins'] ?? array() ),
				'changelog'        => wp_kses_post( (string) ( $p['changelog'] ?? '' ) ),
				'released'         => sanitize_text_field( (string) ( $p['released'] ?? '' ) ),
				'versions'         => $this->clean_versions( (array) ( $p['versions'] ?? array() ), $host, (string) $slug ),
				// Sunucunun bildirdiği görünürlük ve sihirbaz yeri. Eski sunucular göndermez: public sayılır, kategori boş.
				'public'           => ! isset( $p['public'] ) || ! empty( $p['public'] ),
				'category'         => sanitize_key( (string) ( $p['category'] ?? '' ) ),
				'order'            => isset( $p['order'] ) && is_numeric( $p['order'] ) ? (int) $p['order'] : null,
				'rec'              => ! empty( $p['rec'] ),
				'desc'             => self::texts( $p['desc'] ?? array() ),
				'icons'            => self::media_list( $p['icons'] ?? array(), $host, array( 'svg', 'pastel' ) ),
				'shots'            => self::media_list( $p['shots'] ?? array(), $host, array_keys( self::texts( $p['shots'] ?? array() ) ) ),
				'gallery'          => self::gallery( $p['gallery'] ?? array(), $host ),
				'website'          => self::texts( $p['website'] ?? array() ),
			);
		}
		if ( $is_main ) {
			self::save_categories( $body['categories'] ?? null );
		}

		if ( ! empty( $body['key_disabled'] ) ) {
			$status( true, __( 'The site key is disabled on the server; only public packages are available.', 'flx-setup' ), '', count( $out ) );
			return $out;
		}
		$status( true, '', ! empty( $body['public'] ) ? '' : (string) ( $body['site'] ?? '' ), count( $out ) );
		return $out;
	}

	/**
	 * /v1/check gövdesi. Güncelleme için gereken: paketler, FluxWP Panel sürümü, kurulum kimliği ve site adresi
	 * (zorunlu kayıt; sunucu ülkeyi IP'den bulur, IP'yi saklamaz). WordPress/PHP sürümü, saat dilimi ve dil yalnız
	 * kullanım verisi izni varsa eklenir.
	 */
	private function check_body( string $host ): array {
		$body = array(
			'updater'  => FLXU_VERSION,
			'install'  => self::install_id( $host ),
			'packages' => $this->installed_versions(),
			'site'     => home_url( '/' ),
			'usage'    => function_exists( 'flxk_telemetry_enabled' ) && flxk_telemetry_enabled(),
		);
		if ( $this->fresh ) {
			$body['fresh'] = true;
		}
		if ( $body['usage'] ) {
			$body += array(
				'wp'     => get_bloginfo( 'version' ),
				'php'    => PHP_VERSION,
				'tz'     => (string) get_option( 'timezone_string' ),
				'locale' => get_locale(),
			);
		}
		return $body;
	}

	/** @param mixed $list Dizi ya da virgüllü metin ("Requires Plugins" biçimi). */
	public static function slug_list( $list ): array {
		if ( is_string( $list ) ) {
			$list = explode( ',', $list );
		}
		$out = array();
		foreach ( (array) $list as $s ) {
			$s = strtolower( trim( (string) $s ) );
			if ( preg_match( '/^[a-z0-9][a-z0-9-]{0,63}$/', $s ) ) {
				$out[] = $s;
			}
		}
		return array_values( array_unique( $out ) );
	}

	/**
	 * Paketin gerekli eklentileri: sunucunun bildirdiği (yeni release'ler) + kuruluysa
	 * eklentinin kendi "Requires Plugins" başlığı (sunucu eskiyse ya da eski release'te yoksa).
	 */
	public static function requires_plugins( string $slug, array $p = array() ): array {
		$out = (array) ( $p['requires_plugins'] ?? array() );
		if ( 'theme' === ( $p['type'] ?? 'plugin' ) ) {
			// Tema: style.css'teki "Requires Plugins" (WP_Theme bu başlığı okumaz).
			$css = get_theme_root( $slug ) . '/' . $slug . '/style.css';
			if ( is_readable( $css ) ) {
				$data = get_file_data( $css, array( 'RequiresPlugins' => 'Requires Plugins' ), 'theme' );
				$out  = array_merge( $out, self::slug_list( (string) $data['RequiresPlugins'] ) );
			}
		} else {
			$files = self::plugin_files();
			if ( isset( $files[ $slug ] ) ) {
				$data = get_plugins()[ $files[ $slug ] ] ?? array();
				$out  = array_merge( $out, self::slug_list( (string) ( $data['RequiresPlugins'] ?? '' ) ) );
			}
		}
		return array_values( array_diff( array_unique( $out ), array( $slug ) ) );
	}

	/** Sunucunun verdiği eski sürümler: yalnız o sunucunun host'undaki indirme adresleri. */
	private function clean_versions( array $list, string $host, string $slug = '' ): array {
		$out = array();
		foreach ( $list as $v ) {
			if ( ! is_array( $v ) || empty( $v['version'] ) || empty( $v['package'] ) ) {
				continue;
			}
			if ( strtolower( (string) wp_parse_url( $v['package'], PHP_URL_HOST ) ) !== $host ) {
				continue;
			}
			if ( ! FLXU_Signature::matches( (string) $v['package'], $slug, (string) $v['version'] ) ) {
				continue;
			}
			$out[] = array(
				'version'  => sanitize_text_field( (string) $v['version'] ),
				'released' => sanitize_text_field( (string) ( $v['released'] ?? '' ) ),
				'package'  => esc_url_raw( (string) $v['package'] ),
			);
		}
		return array_slice( $out, 0, 20 );
	}

	/** Sunucunun geri çevirme nedenleri (FluxWP güncelleme sunucusu 1.10+ hata gövdesindeki `code`). */
	const BLOCK_CODES = array( 'paused', 'region_blocked', 'public_disabled', 'key_disabled' );

	/** Engelde yeniden deneme beklemesi (sunucu Retry-After vermediyse). */
	const BLOCK_WAIT = HOUR_IN_SECONDS;

	/**
	 * Bir sonraki deneme zamanı (unix). 503/429 için Retry-After (saniye ya da HTTP tarihi, 1 dk–1 gün),
	 * bilinen engellerde varsayılan bekleme; diğer hatalarda 0 (normal döngü).
	 *
	 * @param array|WP_Error $res wp_remote_* yanıtı.
	 */
	public static function retry_at( $res, int $code, string $reason ): int {
		$wait = 0;
		if ( 503 === $code || 429 === $code ) {
			$h = trim( (string) wp_remote_retrieve_header( $res, 'retry-after' ) );
			if ( '' !== $h && ctype_digit( $h ) ) {
				$wait = (int) $h;
			} elseif ( '' !== $h && false !== ( $t = strtotime( $h ) ) ) {
				$wait = $t - time();
			}
			if ( $wait <= 0 ) {
				$wait = self::BLOCK_WAIT;
			}
		} elseif ( in_array( $reason, self::BLOCK_CODES, true ) ) {
			$wait = self::BLOCK_WAIT;
		}
		return $wait > 0 ? time() + max( MINUTE_IN_SECONDS, min( DAY_IN_SECONDS, $wait ) ) : 0;
	}

	/** Durum kaydı bir engel bildiriyor ve bekleme süresi dolmadıysa true. */
	public static function backing_off( array $status ): bool {
		return empty( $status['ok'] ) && ! empty( $status['retry'] ) && (int) $status['retry'] > time();
	}

	/**
	 * Sunucunun bildirdiği engel için kullanıcıya gösterilecek açıklama. Bilinmeyen kod için boş metin.
	 */
	public static function block_message( string $reason, int $code, bool $has_key, int $retry = 0, string $host = '' ): string {
		$when = $retry > time()
			/* translators: %s: date and time */
			? ' ' . sprintf( __( 'Next attempt: %s.', 'flx-setup' ), wp_date( get_option( 'date_format' ) . ' ' . get_option( 'time_format' ), $retry ) )
			: '';
		$mail = self::support_email( $host );
		if ( '' !== $mail && '' !== $reason ) {
			/* translators: %s: e-mail address */
			$when .= ' ' . sprintf( __( 'Support and feedback: %s', 'flx-setup' ), $mail );
		}
		switch ( $reason ) {
			case 'paused':
				return __( 'Update distribution is temporarily paused on the server. Nothing is wrong with your site; updates will resume when distribution is turned back on.', 'flx-setup' ) . $when;
			case 'region_blocked':
				return ( $has_key
					? __( 'The update server does not accept requests from this site\'s country. Contact the server administrator for access.', 'flx-setup' )
					: __( 'The update server does not accept keyless requests from this site\'s country. Enter a site key or contact the server administrator.', 'flx-setup' ) ) . $when;
			case 'public_disabled':
				return __( 'This server has turned off keyless updates. Enter a site key to keep receiving packages.', 'flx-setup' ) . $when;
			case 'key_disabled':
				return __( 'The site key is disabled on the server and keyless updates are off, so no packages are available. Ask the server administrator to re-enable the key.', 'flx-setup' ) . $when;
		}
		if ( 503 === $code || 429 === $code ) {
			/* translators: %d: HTTP status code */
			return sprintf( __( 'The server cannot respond right now (HTTP %d).', 'flx-setup' ), $code ) . $when;
		}
		return '';
	}

	/**
	 * Durumun gösterilecek metni. Engel nedeni biliniyorsa o anki dilde yeniden üretilir
	 * (kontrol cron'da ya da başka dilde çalışmış olabilir), değilse kayıtlı hata.
	 */
	public static function status_message( array $status, bool $has_key, string $host = '' ): string {
		$reason = (string) ( $status['code'] ?? '' );
		if ( in_array( $reason, self::BLOCK_CODES, true ) ) {
			return self::block_message( $reason, 0, $has_key, (int) ( $status['retry'] ?? 0 ), $host );
		}
		return (string) ( $status['error'] ?? '' );
	}

	/**
	 * Engel mesajlarındaki destek adresi: yalnız resmi FluxWP sunucusu için (başka sunucuyu başkası yönetir).
	 * `flxk_support_email` filtresiyle değiştirilir ya da boş dönülerek gizlenir.
	 */
	public static function support_email( string $host ): string {
		$official = strtolower( (string) wp_parse_url( FLXU_DEFAULT_SERVER, PHP_URL_HOST ) );
		$mail     = '' !== $host && strtolower( $host ) === $official ? 'info@fluxwp.com' : '';
		return sanitize_email( (string) apply_filters( 'flxk_support_email', $mail, $host ) );
	}

	/** Durumdaki engel nedeninin kısa başlığı (kart, eklenti satırı). Engel yoksa boş. */
	public static function block_title( array $status ): string {
		switch ( (string) ( $status['code'] ?? '' ) ) {
			case 'paused':
				return __( 'Distribution paused', 'flx-setup' );
			case 'region_blocked':
				return __( 'Blocked in this region', 'flx-setup' );
			case 'public_disabled':
				return __( 'Site key required', 'flx-setup' );
			case 'key_disabled':
				return __( 'Site key disabled', 'flx-setup' );
		}
		return '';
	}

	/**
	 * @param bool $stale Sunucu bu kez yanıt vermedi; son bilinen katalog gösteriliyor (ok kalır, error uyarıdır).
	 * @param int  $ok_at Son başarılı kontrol zamanı (0: şimdi, ok ise).
	 */
	private function set_status( bool $ok, string $error, string $site = '', string $code = '', int $retry = 0, bool $stale = false, int $ok_at = 0 ): void {
		$prev = self::status();
		update_site_option(
			self::STATUS_OPTION,
			array(
				'ok'      => $ok,
				'error'   => $error,
				'site'    => $site,
				'code'    => $code,
				'retry'   => $retry,
				'stale'   => $stale,
				'ok_at'   => $ok && ! $stale ? time() : ( $ok_at ? $ok_at : (int) ( $prev['ok_at'] ?? 0 ) ),
				'checked' => time(),
			)
		);
	}

	public static function status(): array {
		$s = get_site_option( self::STATUS_OPTION, array() );
		return is_array( $s ) ? $s : array();
	}

	/* ------------------------------------------------------------------ */
	/* Kurulu paketler                                                     */
	/* ------------------------------------------------------------------ */

	/** slug => plugin dosyası (ör. flx-forms => flx-forms/flx-forms.php). */
	public static function plugin_files(): array {
		if ( ! function_exists( 'get_plugins' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}
		$out = array();
		foreach ( get_plugins() as $file => $data ) {
			$dir = dirname( $file );
			if ( '.' !== $dir && ! isset( $out[ $dir ] ) ) {
				$out[ $dir ] = $file;
			}
		}
		return $out;
	}

	/** Bilinen FluxWP paketlerinin kurulu sürümleri (sunucunun durum sayfası için). */
	private function installed_versions(): array {
		$known   = (array) get_site_option( self::SLUGS_OPTION, array() );
		$known[] = 'flx-setup';
		$out     = array();
		$files   = self::plugin_files();
		$plugins = get_plugins();
		foreach ( $files as $slug => $file ) {
			if ( in_array( $slug, $known, true ) ) {
				$out[ $slug ] = (string) ( $plugins[ $file ]['Version'] ?? '' );
			}
		}
		foreach ( wp_get_themes() as $stylesheet => $theme ) {
			if ( in_array( $stylesheet, $known, true ) ) {
				$out[ $stylesheet ] = (string) $theme->get( 'Version' );
			}
		}
		return $out;
	}

	/* ------------------------------------------------------------------ */
	/* WordPress güncelleme verisi                                         */
	/* ------------------------------------------------------------------ */

	private function force_requested(): bool {
		global $pagenow;
		return is_admin() && 'update-core.php' === $pagenow && isset( $_GET['force-check'] ); // phpcs:ignore WordPress.Security.NonceVerification
	}

	/**
	 * Paket logosu stili: `gradient` (varsayılan) ya da `pastel`. Flux Admin › Görünüm › Paket logoları,
	 * Flux Admin yoksa `flx_logo_style` filtresi.
	 */
	public static function logo_style(): string {
		$v = function_exists( 'flxa_logo_style' ) ? flxa_logo_style() : (string) apply_filters( 'flx_logo_style', 'gradient' );
		return 'pastel' === $v ? 'pastel' : 'gradient';
	}

	/**
	 * Package icons come only from the updater's GitHub mirror.
	 * Missing metadata leaves the standard placeholder. Explicit filters may customize existing server icons.
	 */
	public static function icons( string $slug ): array {
		$icons  = array();
		$slug   = sanitize_key( $slug );
		$url    = '';
		$pastel = 'pastel' === self::logo_style();
		$cat    = '' !== $slug ? get_site_option( 'flxu_catalog_last', array() ) : array();
		$remote = is_array( $cat ) ? (array) ( $cat[ $slug ]['icons'] ?? array() ) : array();
		if ( $pastel && ! empty( $remote['pastel'] ) ) {
			$url = (string) $remote['pastel'];
		} elseif ( ! empty( $remote['svg'] ) ) {
			$url = (string) $remote['svg'];

		}
		if ( $url && class_exists( 'FLXU_Icon_Cache' ) ) {
			$url = FLXU_Icon_Cache::url( $slug, $pastel && ! empty( $remote['pastel'] ) ? 'pastel' : 'svg', $url );
		}
		if ( $url ) {
			$icons = array(
				'svg' => $url,
				'1x'  => $url,
				'2x'  => $url,
			);
		}
		// Missing server metadata stays a generic placeholder; installed-package filters do not reintroduce local fallbacks.
		return $icons ? (array) apply_filters( 'flxu_package_icons', $icons, $slug ) : array();
	}

	public function inject_plugins( $transient ) {
		if ( ! is_object( $transient ) ) {
			$transient = new stdClass();
		}
		$catalog = $this->catalog( $this->force_requested() );
		if ( ! $catalog ) {
			return $transient;
		}
		$files   = self::plugin_files();
		$plugins = get_plugins();

		foreach ( $catalog as $slug => $p ) {
			if ( 'plugin' !== $p['type'] || ! isset( $files[ $slug ] ) ) {
				continue;
			}
			$file      = $files[ $slug ];
			$installed = (string) ( $transient->checked[ $file ] ?? ( $plugins[ $file ]['Version'] ?? '' ) );
			$item      = (object) array(
				'id'            => ( $p['source_url'] ?? self::server() ) . '/' . $slug,
				'slug'          => $slug,
				'plugin'        => $file,
				'new_version'   => $p['version'],
				'url'           => $p['source_url'] ?? self::server(),
				'package'       => $p['package'],
				'requires'      => $p['requires'],
				'tested'        => $p['tested'],
				'requires_php'  => $p['requires_php'],
				'icons'         => self::icons( $slug ),
				'banners'       => array(),
				'compatibility' => new stdClass(),
			);
			// wordpress.org'dan aynı isimle gelmiş bir kayıt varsa sil.
			unset( $transient->response[ $file ], $transient->no_update[ $file ] );
			if ( $installed && version_compare( $p['version'], $installed, '>' ) ) {
				$transient->response[ $file ] = $item;
			} else {
				$transient->no_update[ $file ] = $item;
			}
		}
		return $transient;
	}

	/**
	 * Okunan update_plugins verisinde bizim paketimiz response'tan silinmişse geri koy.
	 * Ağ isteği yapmaz: yalnız önbellekteki katalog kullanılır.
	 */
	public function keep_plugins( $value ) {
		if ( ! is_object( $value ) ) {
			return $value;
		}
		$catalog = $this->catalog;
		if ( null === $catalog ) {
			$catalog = get_site_transient( self::CATALOG_TRANSIENT );
			if ( ! is_array( $catalog ) ) {
				$catalog = get_site_option( 'flxu_catalog_last', array() );
			}
		}
		if ( ! is_array( $catalog ) || ! $catalog ) {
			return $value;
		}
		$catalog = self::without_retired( $catalog );
		if ( ! isset( $value->response ) || ! is_array( $value->response ) ) {
			$value->response = array();
		}
		$files   = self::plugin_files();
		$plugins = null;
		foreach ( $catalog as $slug => $p ) {
			if ( 'plugin' !== ( $p['type'] ?? '' ) || ! isset( $files[ $slug ] ) || empty( $p['package'] ) ) {
				continue;
			}
			$file = $files[ $slug ];
			if ( isset( $value->response[ $file ] ) ) {
				continue;
			}
			if ( null === $plugins ) {
				$plugins = get_plugins();
			}
			$installed = (string) ( $plugins[ $file ]['Version'] ?? '' );
			if ( $installed && version_compare( (string) $p['version'], $installed, '>' ) ) {
				$value->response[ $file ] = (object) array(
					'id'            => ( $p['source_url'] ?? self::server() ) . '/' . $slug,
					'slug'          => $slug,
					'plugin'        => $file,
					'new_version'   => $p['version'],
					'url'           => $p['source_url'] ?? self::server(),
					'package'       => $p['package'],
					'requires'      => $p['requires'] ?? '',
					'tested'        => $p['tested'] ?? '',
					'requires_php'  => $p['requires_php'] ?? '',
					'icons'         => self::icons( $slug ),
					'banners'       => array(),
					'compatibility' => new stdClass(),
				);
				unset( $value->no_update[ $file ] );
			}
		}
		return $value;
	}

	public function inject_themes( $transient ) {
		if ( ! is_object( $transient ) ) {
			$transient = new stdClass();
		}
		$catalog = $this->catalog( $this->force_requested() );
		if ( ! $catalog ) {
			return $transient;
		}
		foreach ( $catalog as $slug => $p ) {
			if ( 'theme' !== $p['type'] ) {
				continue;
			}
			$theme = wp_get_theme( $slug );
			if ( ! $theme->exists() ) {
				continue;
			}
			$installed = (string) ( $transient->checked[ $slug ] ?? $theme->get( 'Version' ) );
			$item      = array(
				'theme'        => $slug,
				'new_version'  => $p['version'],
				'url'          => $p['source_url'] ?? self::server(),
				'package'      => $p['package'],
				'requires'     => $p['requires'],
				'requires_php' => $p['requires_php'],
			);
			unset( $transient->response[ $slug ], $transient->no_update[ $slug ] );
			if ( $installed && version_compare( $p['version'], $installed, '>' ) ) {
				$transient->response[ $slug ] = $item;
			} else {
				$transient->no_update[ $slug ] = $item;
			}
		}
		return $transient;
	}

	/** Eklentiler ekranındaki "Ayrıntıları görüntüle" penceresi. */
	public function plugins_api( $result, $action, $args ) {
		if ( 'plugin_information' !== $action || empty( $args->slug ) ) {
			return $result;
		}
		$catalog = $this->catalog();
		$p       = $catalog[ $args->slug ] ?? null;
		if ( ! $p || 'plugin' !== $p['type'] ) {
			return $result;
		}
		$changelog = $p['changelog'] ? $p['changelog'] : '<p>' . esc_html__( 'No notes for this version.', 'flx-setup' ) . '</p>';
		return (object) array(
			'name'          => $p['name'],
			'slug'          => $p['slug'],
			'version'       => $p['version'],
			'author'        => 'FluxWP',
			'requires'      => $p['requires'],
			'tested'        => $p['tested'],
			'requires_php'  => $p['requires_php'],
			'last_updated'  => $p['released'],
			'download_link' => $p['package'],
			'sections'      => array(
				'changelog' => $changelog,
			),
			'icons'         => self::icons( $p['slug'] ),
			'banners'       => array(),
		);
	}

	/* ------------------------------------------------------------------ */
	/* HTTP                                                                */
	/* ------------------------------------------------------------------ */

	public function http_request_args( $args, $url ) {
		$host = strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) );

		// Sunucuya giden indirme isteklerine o sunucunun site anahtarı (anahtar yalnız kendi host'una gider).
		if ( $host && 'api.wordpress.org' !== $host ) {
			$key = self::key_for( (string) $url );
			if ( null !== $key ) {
				if ( '' !== $key ) {
					$args['headers']                      = isset( $args['headers'] ) && is_array( $args['headers'] ) ? $args['headers'] : array();
					$args['headers']['X-FluxWP-Site-Key'] = $key;
				}
				return $args;
			}
		}

		// wordpress.org güncelleme isteğinden FluxWP paketlerini çıkar.
		if ( 'api.wordpress.org' === $host && isset( $args['body'] ) && is_array( $args['body'] ) ) {
			$known = (array) get_site_option( self::SLUGS_OPTION, array() );
			$known[] = 'flx-setup';
			if ( false !== strpos( $url, '/plugins/update-check/' ) && ! empty( $args['body']['plugins'] ) ) {
				$data = json_decode( $args['body']['plugins'], true );
				if ( is_array( $data ) && isset( $data['plugins'] ) ) {
					foreach ( array_keys( $data['plugins'] ) as $file ) {
						if ( in_array( dirname( $file ), $known, true ) ) {
							unset( $data['plugins'][ $file ] );
						}
					}
					$data['active']           = array_values( array_filter( (array) ( $data['active'] ?? array() ), static function ( $f ) use ( $known ) {
						return ! in_array( dirname( $f ), $known, true );
					} ) );
					$args['body']['plugins'] = wp_json_encode( $data );
				}
			} elseif ( false !== strpos( $url, '/themes/update-check/' ) && ! empty( $args['body']['themes'] ) ) {
				$data = json_decode( $args['body']['themes'], true );
				if ( is_array( $data ) && isset( $data['themes'] ) ) {
					foreach ( $known as $slug ) {
						unset( $data['themes'][ $slug ] );
					}
					$args['body']['themes'] = wp_json_encode( $data );
				}
			}
		}
		return $args;
	}

	/**
	 * Adresin ait olduğu sunucunun site anahtarı ('' anahtarsız sunucu, null tanınmayan adres). Kaynağın kendisi
	 * düz http değilse http adrese anahtar verilmez.
	 */
	private static function key_for( string $url ): ?string {
		$host   = strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) );
		$scheme = strtolower( (string) wp_parse_url( $url, PHP_URL_SCHEME ) );
		foreach ( '' !== $host ? FLXU_Sources::all() : array() as $src ) {
			if ( 'server' !== $src['type'] || FLXU_Sources::host( $src ) !== $host ) {
				continue;
			}
			return 'https' === $scheme || strtolower( (string) wp_parse_url( (string) $src['url'], PHP_URL_SCHEME ) ) === $scheme ? (string) $src['key'] : '';
		}
		return null;
	}

	/**
	 * WordPress yönlendirmeyi izlerken bütün başlıkları yeni adrese de gönderir. Site anahtarı yalnız ait olduğu
	 * sunucuya gider.
	 *
	 * @param string $location Yeni adres.
	 * @param array  $headers  Gönderilecek başlıklar (referansla).
	 */
	public function before_redirect( $location, &$headers ): void {
		foreach ( array_keys( $headers ) as $name ) {
			if ( 0 === strcasecmp( (string) $name, 'X-FluxWP-Site-Key' ) && (string) self::key_for( (string) $location ) !== (string) $headers[ $name ] ) {
				unset( $headers[ $name ] );
			}
		}
	}

	/**
	 * Zip'teki klasör adı slug'dan farklıysa düzelt (ör. GitHub'ın "repo-abc123" klasörü).
	 */
	public function fix_source_dir( $source, $remote_source, $upgrader, $hook_extra = array() ) {
		global $wp_filesystem;
		if ( is_wp_error( $source ) || ! $wp_filesystem ) {
			return $source;
		}
		$slug = '';
		if ( ! empty( $hook_extra['plugin'] ) ) {
			$slug = dirname( $hook_extra['plugin'] );
		} elseif ( ! empty( $hook_extra['theme'] ) ) {
			$slug = $hook_extra['theme'];
		}
		$catalog = $this->catalog();
		if ( '' === $slug || '.' === $slug || ! isset( $catalog[ $slug ] ) ) {
			return $source;
		}
		$current = basename( untrailingslashit( $source ) );
		if ( $current === $slug ) {
			return $source;
		}
		$target = trailingslashit( $remote_source ) . $slug;
		if ( $wp_filesystem->move( $source, $target, true ) ) {
			return trailingslashit( $target );
		}
		return new WP_Error( 'flxu_rename', __( 'Could not rename the package folder.', 'flx-setup' ) );
	}

	public function auto_update( $update, $item ) {
		if ( empty( self::settings()['auto'] ) ) {
			return $update;
		}
		$slug    = isset( $item->theme ) ? $item->theme : ( $item->slug ?? '' );
		$catalog = $this->catalog();
		return ( $slug && isset( $catalog[ $slug ] ) ) ? true : $update;
	}

	public function after_upgrade( $upgrader, $extra ): void {
		if ( ! isset( $extra['type'] ) || ! in_array( $extra['type'], array( 'plugin', 'theme' ), true ) ) {
			return;
		}
		$files = array_merge( (array) ( $extra['plugins'] ?? array() ), (array) ( $extra['plugin'] ?? array() ) );
		if ( in_array( plugin_basename( FLXK_FILE ), $files, true ) ) {
			// Panelin yeni sürümü katalogda başka alanlar isteyebilir.
			delete_site_transient( self::CATALOG_TRANSIENT );
		}
		// Katalog kurulu sürümlere bağlı değildir, saklanır: her paketten sonra silinseydi on paketlik güncelleme
		// kataloğu on kez indirirdi. Yeni sürümler sunucuya hepsi bitince bir kez bildirilir.
		if ( ! wp_next_scheduled( self::REPORT_HOOK ) ) {
			wp_schedule_single_event( time() + 3 * MINUTE_IN_SECONDS, self::REPORT_HOOK );
		}
	}

	public function report_versions(): void {
		$this->catalog( true );
	}

	/** "Şimdi kontrol et": katalog + WP güncelleme verisi yenilenir. */
	public function check_now(): void {
		$this->fresh = true;
		try {
			$this->check_now_run();
		} finally {
			$this->fresh = false;
		}
	}

	private function check_now_run(): void {
		delete_site_transient( self::CATALOG_TRANSIENT );
		$this->catalog = null;
		delete_site_transient( 'update_plugins' );
		delete_site_transient( 'update_themes' );
		if ( ! function_exists( 'wp_update_plugins' ) ) {
			require_once ABSPATH . 'wp-includes/update.php';
		}
		wp_update_plugins();
		wp_update_themes();
		// Paketler ekranı WordPress çekirdeği ve çevirileri de gösterir.
		if ( function_exists( 'wp_version_check' ) ) {
			wp_version_check( array(), true );
		}
		// wp.org'a ulaşılamazsa WP filtreyi çağırmayabilir; katalog yine de tazelensin. Filtre bu çağrıda
		// sunucuya zaten sorduysa ikinci kez sorulmaz (yavaş sunucuda kontrol süresi iki katına çıkıyordu).
		if ( null === $this->catalog ) {
			$this->catalog( true );
		}
	}

	/* ------------------------------------------------------------------ */
	/* Sistem kontrolü                                                     */
	/* ------------------------------------------------------------------ */

	public function system_checks( $checks ) {
		$checks   = is_array( $checks ) ? $checks : array();
		$page     = admin_url( 'admin.php?page=flx-setup-settings' );
		$status   = self::status();
		$source   = 'FluxWP Panel';

		if ( empty( $status['checked'] ) ) {
			$st  = 'info';
			$msg = __( 'Not checked yet.', 'flx-setup' );
		} elseif ( empty( $status['ok'] ) ) {
			$st  = 'paused' === ( $status['code'] ?? '' ) ? 'warning' : 'error';
			$msg = self::status_message( $status, '' !== self::key(), (string) wp_parse_url( self::server(), PHP_URL_HOST ) );
		} else {
			$st = 'ok';
			/* translators: %s: human time diff */
			$msg = sprintf( __( 'Server connection works. Last check: %s.', 'flx-setup' ), flx_time_ago( (int) $status['checked'] ) );
			if ( '' === self::key() ) {
				$msg .= ' ' . __( 'No key: only public packages are available.', 'flx-setup' );
			}
		}
		$checks[] = array(
			'id'           => 'flxu.server',
			'source'       => $source,
			'group'        => 'Config',
			'label'        => __( 'Update server', 'flx-setup' ),
			'status'       => $st,
			'message'      => $msg,
			'action_url'   => $page,
			'action_label' => __( 'Check now', 'flx-setup' ),
		);

		foreach ( FLXU_Sources::failing() as $i => $f ) {
			$checks[] = array(
				'id'           => 'flxu.source.' . $i,
				'source'       => $source,
				'group'        => 'Config',
				/* translators: %s: source name */
				'label'        => sprintf( __( 'Update source: %s', 'flx-setup' ), $f['name'] ),
				'status'       => 'warning',
				'message'      => $f['error'],
				'action_url'   => $page . '#flxu-sources',
				'action_label' => __( 'Sources', 'flx-setup' ),
			);
		}

		$pending = FLXU_Admin::rows( $this->catalog() );
		$names   = array();
		foreach ( $pending as $row ) {
			if ( 'update' === $row['state'] ) {
				$names[] = $row['name'] . ' ' . $row['latest'];
			}
		}
		if ( $names ) {
			$checks[] = array(
				'id'           => 'flxu.updates',
				'source'       => $source,
				'group'        => 'Plugins',
				'label'        => __( 'FluxWP package updates', 'flx-setup' ),
				'status'       => 'warning',
				/* translators: %s: comma separated package list */
				'message'      => sprintf( __( 'Waiting for update: %s', 'flx-setup' ), implode( ', ', $names ) ),
				'action_url'   => admin_url( 'admin.php?page=flx-setup' ),
				'action_label' => __( 'Updates', 'flx-setup' ),
			);
		}
		return $checks;
	}

	public function system_check_versions( $versions ) {
		$versions                    = is_array( $versions ) ? $versions : array();
		$versions['flx-setup'] = FLXU_VERSION;
		return $versions;
	}
}
