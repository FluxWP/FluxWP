<?php
/**
 * Canlı güvenlik kontrolü: sitenin kendi alan adının dışarıdan görünen güvenlik ayarları (site kendini denetler).
 * Yalnız okur (GET / POST sorgusu / DNS / TLS el sıkışması); hiçbir şeyi değiştirmez, giriş denemez.
 *
 *  - TLS: sertifikanın güvenilirliği ve bitişine kalan gün, eski TLS 1.0 / 1.1, http → https yönlendirmesi.
 *  - Başlıklar: HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, çerçeve koruması, CSP,
 *    sürüm gösteren Server / X-Powered-By, Secure işaretsiz çerez.
 *  - Açıkta kalmaması gereken dosyalar (.git, .env, wp-config yedekleri, debug.log, docker-compose …) ve dizin listesi.
 *  - WordPress yüzeyi: REST kullanıcı listesi, ?author=1 taraması, xmlrpc.php, wp-login.php, kurulum ekranı,
 *    readme.html, GraphQL şema sorgusu ve girişsiz kullanıcı listesi.
 *  - DNS / e-posta (alan adının kökünde): SPF, DMARC, DKIM, CAA, MX.
 *
 * Kayıt: option `flxseo_live` (autoload kapalı) = array( host, time, ms, error, rows, findings ).
 * Satır: array( id, status ok|warn|bad|info, detail ). Etiket gösterimde çevrilir (flxseo_live_labels()).
 * Uyarı ve sorun satırları Site denetimi önerilerine bulgu olarak girer.
 *
 * Adres yalnız home_url()'den gelir; istekler yine flx_safe_remote_request() ile, yönlendirme izlenmeden.
 * Başka alan adlarını dışarıdan denetlemek için repo kökündeki scripts/live-check.sh kullanılır.
 * Hostinger'da dig/openssl CLI yok: DNS dns_get_record(), TLS stream_socket_client().
 *
 * Filtreler: `flxseo_live_paths` (açıkta dosya yolları), `flxseo_live_dkim_selectors`, `flxseo_live_rows` (satırlar).
 *
 * @package flx-seo
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Bu sitenin alan adı (küçük harf). */
function flxseo_live_own_host() {
	return strtolower( (string) wp_parse_url( home_url(), PHP_URL_HOST ) );
}

/** Yerel/test adresi mi (dış kontrol anlamsız). */
function flxseo_live_is_local( $host ) {
	return (bool) preg_match( '/^(localhost|127\.|10\.|192\.168\.|\[?::1)|\.(local|test|localhost|invalid|example)$/', (string) $host );
}

/** Canlı kontrol yapılabilir mi (yerel/test adresinde dışarıdan bakılamaz). */
function flxseo_live_available() {
	$own = flxseo_live_own_host();
	return '' !== $own && ! flxseo_live_is_local( $own );
}

/** @return array<string, mixed> Son kontrol; yoksa boş dizi. */
function flxseo_live_store() {
	$s = get_option( 'flxseo_live', array() );
	return is_array( $s ) ? $s : array();
}

/* ---------------------------------------------------------------------------
 * Katalog: satır etiketleri, grup, bulgu eşlemesi
 * ------------------------------------------------------------------------- */

/** Kontrol grupları. */
function flxseo_live_groups() {
	return array(
		'tls'     => __( 'Connection (TLS)', 'flx-seo' ),
		'headers' => __( 'HTTP headers', 'flx-seo' ),
		'files'   => __( 'Exposed files', 'flx-seo' ),
		'wp'      => __( 'WordPress surface', 'flx-seo' ),
		'dns'     => __( 'DNS and email', 'flx-seo' ),
	);
}

/**
 * Satır kimliği → array( grup, etiket, bulgu kimliği, uyarıda öncelik, sorunda öncelik ).
 * Yol satırları (`path:/.env`) ve DNS satırları kimliğin önekinden çözülür.
 *
 * @return array<string, array{0: string, 1: string, 2: string, 3: string, 4: string}>
 */
function flxseo_live_checks() {
	return array(
		'reach'         => array( 'tls', __( 'Home page', 'flx-seo' ), 'live-unreachable', 'high', 'high' ),
		'cert'          => array( 'tls', __( 'Certificate', 'flx-seo' ), 'live-cert', 'high', 'critical' ),
		'tls10'         => array( 'tls', __( 'Old TLS 1.0', 'flx-seo' ), 'live-old-tls', 'medium', 'medium' ),
		'tls11'         => array( 'tls', __( 'Old TLS 1.1', 'flx-seo' ), 'live-old-tls', 'medium', 'medium' ),
		'https'         => array( 'tls', __( 'http → https', 'flx-seo' ), 'live-http-redirect', 'high', 'high' ),
		'hsts'          => array( 'headers', 'Strict-Transport-Security', 'has-hsts', 'medium', 'medium' ),
		'nosniff'       => array( 'headers', 'X-Content-Type-Options', 'x-content-type-options', 'low', 'low' ),
		'referrer'      => array( 'headers', 'Referrer-Policy', 'referrer-policy', 'low', 'low' ),
		'permissions'   => array( 'headers', 'Permissions-Policy', 'permissions-policy', 'low', 'low' ),
		'frame'         => array( 'headers', __( 'Clickjacking protection', 'flx-seo' ), 'clickjacking-mitigation', 'medium', 'medium' ),
		'csp'           => array( 'headers', 'Content-Security-Policy', 'csp-xss', 'low', 'low' ),
		'server'        => array( 'headers', 'Server', 'live-version-header', 'low', 'low' ),
		'powered'       => array( 'headers', 'X-Powered-By', 'live-version-header', 'low', 'low' ),
		'cookies'       => array( 'headers', __( 'Cookies', 'flx-seo' ), 'live-cookie-secure', 'low', 'low' ),
		'path'          => array( 'files', '', 'live-exposed-file', 'critical', 'critical' ),
		'listing'       => array( 'files', '', 'live-dir-listing', 'medium', 'medium' ),
		'rest-users'    => array( 'wp', __( 'User list (REST)', 'flx-seo' ), 'live-rest-users', 'medium', 'medium' ),
		'author'        => array( 'wp', __( 'Author scan (?author=1)', 'flx-seo' ), 'live-author-scan', 'low', 'low' ),
		'xmlrpc'        => array( 'wp', 'xmlrpc.php', 'live-xmlrpc', 'medium', 'medium' ),
		'login'         => array( 'wp', 'wp-login.php', 'live-wp-login', 'low', 'low' ),
		'install'       => array( 'wp', __( 'Install screen', 'flx-seo' ), 'live-install-open', 'critical', 'critical' ),
		'readme'        => array( 'wp', 'readme.html', 'live-readme', 'low', 'low' ),
		'gql-schema'    => array( 'wp', __( 'GraphQL schema query', 'flx-seo' ), 'live-graphql-introspection', 'low', 'low' ),
		'gql-users'     => array( 'wp', __( 'GraphQL user list', 'flx-seo' ), 'live-graphql-users', 'medium', 'medium' ),
		'spf'           => array( 'dns', 'SPF', 'live-spf', 'medium', 'medium' ),
		'dmarc'         => array( 'dns', 'DMARC', 'live-dmarc', 'low', 'medium' ),
		'dkim'          => array( 'dns', 'DKIM', 'live-dkim', 'low', 'low' ),
		'caa'           => array( 'dns', 'CAA', 'live-caa', 'low', 'low' ),
		'mx'            => array( 'dns', 'MX', 'live-mx', 'medium', 'medium' ),
	);
}

/** Satırın katalog kaydı (yol satırları `path:` / `listing:` önekli). */
function flxseo_live_check_of( $row_id ) {
	$c   = flxseo_live_checks();
	$key = (string) $row_id;
	if ( 0 === strpos( $key, 'path:' ) ) {
		$e    = $c['path'];
		$e[1] = substr( $key, 5 );
		return $e;
	}
	if ( 0 === strpos( $key, 'listing:' ) ) {
		$e    = $c['listing'];
		$e[1] = substr( $key, 8 );
		return $e;
	}
	return $c[ $key ] ?? array( 'wp', $key, '', 'low', 'low' );
}

/* ---------------------------------------------------------------------------
 * İstekler
 * ------------------------------------------------------------------------- */

/**
 * Tek istek: yönlendirme izlenmez, gövde 64 KB ile sınırlı. Bu sitenin adresi flx_safe_* içinde de serbest.
 *
 * @return array{code: int, headers: array<string, string>, cookies: list<string>, location: string, body: string}|null Yanıt yoksa null.
 */
function flxseo_live_req( $url, $method = 'GET', $body = null, $type = '' ) {
	$args = array(
		'method'              => $method,
		'timeout'             => 8,
		'sslverify'           => false, // Sertifika ayrıca denetlenir; geçersiz sertifikada diğer kontroller de görünsün.
		'user-agent'          => 'Mozilla/5.0 (compatible; FluxSEO-LiveCheck/' . FLXSEO_VERSION . ')',
		'limit_response_size' => 65536,
		'headers'             => $type ? array( 'Content-Type' => $type ) : array(),
	);
	if ( null !== $body ) {
		$args['body'] = $body;
	}
	$r = flx_safe_remote_request( $url, $args, 0 );
	if ( is_wp_error( $r ) ) {
		return null;
	}
	$raw = wp_remote_retrieve_headers( $r );
	$all = $raw instanceof \WpOrg\Requests\Utility\CaseInsensitiveDictionary ? $raw->getAll() : (array) $raw;
	$h   = array();
	foreach ( $all as $k => $v ) {
		$h[ strtolower( (string) $k ) ] = is_array( $v ) ? implode( ', ', array_map( 'strval', $v ) ) : (string) $v;
	}
	$cookies = array();
	if ( is_object( $raw ) && method_exists( $raw, 'getValues' ) ) {
		$cookies = array_map( 'strval', (array) $raw->getValues( 'set-cookie' ) );
	} elseif ( isset( $h['set-cookie'] ) ) {
		$cookies = array( $h['set-cookie'] );
	}
	return array(
		'code'     => (int) wp_remote_retrieve_response_code( $r ),
		'headers'  => $h,
		'cookies'  => $cookies,
		'location' => (string) ( $h['location'] ?? '' ),
		'body'     => (string) wp_remote_retrieve_body( $r ),
	);
}

/**
 * TLS el sıkışması. $ip denetlenmiş adrestir (diğer alan adları); bu sitede boş, ad çözülür.
 *
 * @param array<string, mixed> $ssl Ek stream bağlam seçenekleri.
 * @return array{ok: bool, cert: array<string, mixed>|null, error: string}
 */
function flxseo_live_tls( $host, $ip, array $ssl = array(), $timeout = 6 ) {
	$target = '' !== $ip ? ( false !== strpos( $ip, ':' ) ? '[' . $ip . ']' : $ip ) : $host;
	$ctx    = stream_context_create(
		array(
			'ssl' => $ssl + array(
				'peer_name'         => $host,
				'SNI_enabled'       => true,
				'capture_peer_cert' => true,
				'verify_peer'       => false,
				'verify_peer_name'  => false,
			),
		)
	);
	$errno  = 0;
	$errstr = '';
	$fp     = @stream_socket_client( 'ssl://' . $target . ':443', $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $ctx ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
	if ( ! $fp ) {
		return array( 'ok' => false, 'cert' => null, 'error' => (string) $errstr );
	}
	$params = stream_context_get_params( $fp );
	$cert   = $params['options']['ssl']['peer_certificate'] ?? null;
	fclose( $fp ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	$parsed = $cert ? openssl_x509_parse( $cert ) : false;
	return array( 'ok' => true, 'cert' => is_array( $parsed ) ? $parsed : null, 'error' => '' );
}

/**
 * Alan adının DNS bölge kökü (SOA kaydı olan ilk üst ad). Bulunamazsa son iki etiket.
 */
function flxseo_live_zone( $host ) {
	$labels = explode( '.', (string) $host );
	for ( $i = 0; $i < count( $labels ) - 1 && $i < 5; $i++ ) {
		$name = implode( '.', array_slice( $labels, $i ) );
		$soa  = @dns_get_record( $name, DNS_SOA ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		if ( is_array( $soa ) ) {
			foreach ( $soa as $rr ) {
				if ( isset( $rr['host'] ) && 0 === strcasecmp( rtrim( (string) $rr['host'], '.' ), $name ) ) {
					return $name;
				}
			}
		}
	}
	return implode( '.', array_slice( $labels, -2 ) );
}

/**
 * DNS kayıtlarının metin değerleri.
 *
 * @return list<string>
 */
function flxseo_live_dns( $name, $type ) {
	if ( ! function_exists( 'dns_get_record' ) ) {
		return array();
	}
	$rr = @dns_get_record( $name, $type ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
	if ( ! is_array( $rr ) ) {
		return array();
	}
	$out = array();
	foreach ( $rr as $r ) {
		if ( DNS_TXT === $type && isset( $r['txt'] ) ) {
			$out[] = isset( $r['entries'] ) && is_array( $r['entries'] ) ? implode( '', $r['entries'] ) : (string) $r['txt'];
		} elseif ( DNS_MX === $type && isset( $r['target'] ) ) {
			$out[ (int) ( $r['pri'] ?? 0 ) * 1000 + count( $out ) ] = (int) ( $r['pri'] ?? 0 ) . ' ' . $r['target'];
		} elseif ( DNS_CNAME === $type && isset( $r['target'] ) ) {
			$out[] = (string) $r['target'];
		} elseif ( isset( $r['type'] ) && 'CAA' === $r['type'] ) {
			$out[] = trim( ( $r['tag'] ?? '' ) . ' ' . ( $r['value'] ?? '' ) );
		}
	}
	if ( DNS_MX === $type ) {
		ksort( $out );
	}
	return array_values( $out );
}

/* ---------------------------------------------------------------------------
 * Kontrol
 * ------------------------------------------------------------------------- */

/**
 * Sitenin kendi alan adını dışarıdan denetler, kaydeder ve kaydı döner.
 *
 * @return array<string, mixed>|WP_Error
 */
function flxseo_live_run() {
	if ( ! flxseo_live_available() ) {
		return new WP_Error( 'flxseo_live_local', __( 'The live check needs a public domain; this site runs on a local address.', 'flx-seo' ), array( 'graphql_code' => 'INVALID_INPUT' ) );
	}
	if ( function_exists( 'set_time_limit' ) ) {
		@set_time_limit( 90 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
	}
	$t0    = microtime( true );
	$host  = flxseo_live_own_host();
	$entry = array(
		'host'  => $host,
		'time'  => time(),
		'ms'    => 0,
		'error' => '',
		'rows'  => flxseo_live_rows( $host, '', $t0 ),
	);
	if ( ! $entry['rows'] || ( 'reach' === $entry['rows'][0][0] && 'bad' === $entry['rows'][0][1] ) ) {
		$entry['error'] = $entry['rows'] ? (string) $entry['rows'][0][2] : __( 'No answer.', 'flx-seo' );
	}
	$entry['ms']       = (int) round( ( microtime( true ) - $t0 ) * 1000 );
	$entry['findings'] = flxseo_live_findings( $entry );
	update_option( 'flxseo_live', $entry, false );
	return $entry;
}

/**
 * Satırlar: array( id, status, detail ).
 *
 * @return list<array{0: string, 1: string, 2: string}>
 */
function flxseo_live_rows( $host, $ip, $t0 ) {
	$rows = array();
	$row  = function ( $id, $status, $detail = '' ) use ( &$rows ) {
		$rows[] = array( (string) $id, (string) $status, (string) $detail );
	};
	$base = 'https://' . $host;
	$home = flxseo_live_req( $base . '/' );
	if ( ! $home ) {
		$row( 'reach', 'bad', __( 'No answer over HTTPS.', 'flx-seo' ) );
		return $rows;
	}
	$row( 'reach', $home['code'] >= 500 ? 'warn' : 'ok', 'HTTP ' . $home['code'] );

	/* --- TLS --- */
	$ca  = ABSPATH . WPINC . '/certificates/ca-bundle.crt';
	$tls = flxseo_live_tls(
		$host,
		$ip,
		array(
			'verify_peer'      => true,
			'verify_peer_name' => true,
			'cafile'           => $ca,
		)
	);
	$trusted = $tls['ok'];
	if ( ! $tls['ok'] ) {
		$tls = flxseo_live_tls( $host, $ip );
	}
	$cert = $tls['cert'];
	if ( ! $cert ) {
		$row( 'cert', 'bad', __( 'The certificate could not be read.', 'flx-seo' ) );
	} else {
		$end    = (int) ( $cert['validTo_time_t'] ?? 0 );
		$days   = (int) floor( ( $end - time() ) / DAY_IN_SECONDS );
		$issuer = (string) ( $cert['issuer']['O'] ?? ( $cert['issuer']['CN'] ?? '' ) );
		$date   = $end ? wp_date( get_option( 'date_format' ), $end ) : '?';
		if ( $days < 0 ) {
			/* translators: 1: tarih, 2: sertifika veren */
			$row( 'cert', 'bad', sprintf( __( 'Expired on %1$s (%2$s).', 'flx-seo' ), $date, $issuer ) );
		} elseif ( ! $trusted ) {
			/* translators: %s: sertifika veren */
			$row( 'cert', 'bad', sprintf( __( 'Not trusted or issued for another name (%s).', 'flx-seo' ), $issuer ) );
		} else {
			/* translators: 1: gün, 2: tarih, 3: sertifika veren */
			$text = sprintf( _n( '%1$d day left (%2$s), %3$s', '%1$d days left (%2$s), %3$s', $days, 'flx-seo' ), $days, $date, $issuer );
			$row( 'cert', $days < 7 ? 'bad' : ( $days < 21 ? 'warn' : 'ok' ), $text );
		}
	}
	foreach ( array( 'tls10' => STREAM_CRYPTO_METHOD_TLSv1_0_CLIENT, 'tls11' => STREAM_CRYPTO_METHOD_TLSv1_1_CLIENT ) as $id => $method ) {
		$old = flxseo_live_tls(
			$host,
			$ip,
			array(
				'crypto_method' => $method,
				'ciphers'       => 'DEFAULT@SECLEVEL=0',
			),
			4
		);
		$row( $id, $old['ok'] ? 'warn' : 'ok', $old['ok'] ? __( 'Accepted; turn it off on the server.', 'flx-seo' ) : __( 'Off', 'flx-seo' ) );
	}
	$plain = flxseo_live_req( 'http://' . $host . '/' );
	if ( ! $plain ) {
		$row( 'https', 'ok', __( 'Port 80 does not answer.', 'flx-seo' ) );
	} elseif ( $plain['code'] >= 300 && $plain['code'] < 400 && 0 === stripos( $plain['location'], 'https://' ) ) {
		$row( 'https', 'ok', $plain['code'] . ' ' . $plain['location'] );
	} else {
		$row( 'https', 'warn', 'HTTP ' . $plain['code'] . ( $plain['location'] ? ' → ' . $plain['location'] : '' ) );
	}

	/* --- Başlıklar --- */
	$h = $home['headers'];
	if ( 200 !== $home['code'] && $home['location'] && 0 === strpos( $home['location'], $base . '/' ) ) {
		// Ana sayfa dil ya da giriş sayfasına yönleniyorsa başlıklar o sayfadan okunur.
		$to = flxseo_live_req( $home['location'] );
		if ( $to && $to['code'] < 300 ) {
			$h = $to['headers'] + $h;
		}
	}
	$short = fn( $v ) => mb_substr( (string) $v, 0, 90 );
	$hsts  = (string) ( $h['strict-transport-security'] ?? '' );
	$row( 'hsts', '' !== $hsts && preg_match( '/max-age=(\d+)/i', $hsts, $m ) && (int) $m[1] >= 15552000 ? 'ok' : 'warn', '' !== $hsts ? $short( $hsts ) : __( 'Missing', 'flx-seo' ) );
	foreach ( array( 'nosniff' => 'x-content-type-options', 'referrer' => 'referrer-policy', 'permissions' => 'permissions-policy' ) as $id => $name ) {
		$v = (string) ( $h[ $name ] ?? '' );
		$row( $id, '' !== $v ? 'ok' : 'warn', '' !== $v ? $short( $v ) : __( 'Missing', 'flx-seo' ) );
	}
	$xfo = (string) ( $h['x-frame-options'] ?? '' );
	$csp = (string) ( $h['content-security-policy'] ?? '' );
	if ( '' !== $xfo || false !== stripos( $csp, 'frame-ancestors' ) ) {
		$row( 'frame', 'ok', '' !== $xfo ? 'X-Frame-Options: ' . $xfo : 'CSP frame-ancestors' );
	} else {
		$row( 'frame', 'warn', __( 'No X-Frame-Options or frame-ancestors', 'flx-seo' ) );
	}
	$row( 'csp', '' !== $csp ? 'ok' : 'warn', '' !== $csp ? $short( $csp ) : __( 'Missing (not required)', 'flx-seo' ) );
	foreach ( array( 'server' => 'server', 'powered' => 'x-powered-by' ) as $id => $name ) {
		$v = (string) ( $h[ $name ] ?? '' );
		if ( '' !== $v ) {
			/* translators: %s: başlık değeri */
			$row( $id, preg_match( '/\d+\.\d+/', $v ) ? 'warn' : 'ok', preg_match( '/\d+\.\d+/', $v ) ? sprintf( __( 'Version is visible: %s', 'flx-seo' ), $short( $v ) ) : $short( $v ) );
		}
	}
	$insecure = array();
	foreach ( $home['cookies'] as $c ) {
		if ( false === stripos( $c, 'secure' ) ) {
			$insecure[] = strtok( $c, '=' );
		}
	}
	if ( $insecure ) {
		/* translators: %s: çerez adları */
		$row( 'cookies', 'warn', sprintf( __( 'Cookie without the Secure flag: %s', 'flx-seo' ), implode( ', ', array_slice( array_unique( $insecure ), 0, 3 ) ) ) );
	}

	/* --- Açıkta kalmaması gereken yollar: yol => gövdede aranacak iz --- */
	$paths = (array) apply_filters(
		'flxseo_live_paths',
		array(
			'/.git/config'          => '/\[core\]/',
			'/.env'                 => '/^\s*[A-Z_]{2,}\s*=|DB_|PASSWORD|SECRET|KEY=/m',
			'/wp-config.php.bak'    => '/DB_NAME|DB_PASSWORD|AUTH_KEY/',
			'/wp-config.php~'       => '/DB_NAME|DB_PASSWORD|AUTH_KEY/',
			'/wp-config.php.save'   => '/DB_NAME|DB_PASSWORD|AUTH_KEY/',
			'/wp-content/debug.log' => '/PHP (Warning|Notice|Fatal|Deprecated|Parse)|^\[\d{2}-/m',
			'/error_log'            => '/PHP (Warning|Notice|Fatal|Deprecated|Parse)|^\[\d{2}-/m',
			'/docker-compose.yaml'  => '/^\s*services:/m',
			'/docker-compose.yml'   => '/^\s*services:/m',
			'/.htaccess'            => '/Rewrite|<IfModule/i',
			'/backup.sql'           => '/CREATE TABLE|INSERT INTO/i',
		),
		$host
	);
	foreach ( $paths as $p => $sign ) {
		if ( microtime( true ) - $t0 > 45 ) {
			break;
		}
		$r = flxseo_live_req( $base . $p );
		if ( ! $r ) {
			continue;
		}
		$open = 200 === $r['code'] && preg_match( (string) $sign, $r['body'] );
		$row( 'path:' . $p, $open ? 'bad' : 'ok', $open ? __( 'OPEN TO EVERYONE', 'flx-seo' ) . ' (HTTP 200)' : 'HTTP ' . $r['code'] );
	}
	foreach ( array( '/wp-content/uploads/', '/wp-content/plugins/' ) as $p ) {
		$r = flxseo_live_req( $base . $p );
		if ( $r ) {
			$open = 200 === $r['code'] && preg_match( '/<title>\s*Index of|Directory listing/i', $r['body'] );
			$row( 'listing:' . $p, $open ? 'warn' : 'ok', $open ? __( 'Directory listing is on', 'flx-seo' ) : 'HTTP ' . $r['code'] );
		}
	}

	/* --- WordPress yüzeyi --- */
	$r = flxseo_live_req( $base . '/wp-json/wp/v2/users' );
	if ( $r && 200 === $r['code'] && preg_match( '/"slug"\s*:\s*"([^"]+)"/', $r['body'], $m ) ) {
		/* translators: %s: örnek kullanıcı adı */
		$row( 'rest-users', 'warn', sprintf( __( 'User names are readable (e.g. %s)', 'flx-seo' ), $m[1] ) );
	} else {
		$row( 'rest-users', 'ok', 'HTTP ' . ( $r ? $r['code'] : '—' ) );
	}
	$r = flxseo_live_req( $base . '/?author=1' );
	if ( $r && $r['code'] >= 300 && $r['code'] < 400 && preg_match( '#/author/([^/?]+)#', $r['location'], $m ) ) {
		/* translators: %s: kullanıcı adı */
		$row( 'author', 'warn', sprintf( __( 'Redirects to the user name: %s', 'flx-seo' ), rawurldecode( $m[1] ) ) );
	} else {
		$row( 'author', 'ok', __( 'Does not redirect', 'flx-seo' ) );
	}
	$r = flxseo_live_req( $base . '/xmlrpc.php', 'POST', '<?xml version="1.0"?><methodCall><methodName>system.listMethods</methodName></methodCall>', 'text/xml' );
	$x = $r && 200 === $r['code'] && false !== strpos( $r['body'], 'methodResponse' );
	$row( 'xmlrpc', $x ? 'warn' : 'ok', $x ? __( 'Open (password guessing and pingback path)', 'flx-seo' ) : 'HTTP ' . ( $r ? $r['code'] : '—' ) );
	$r = flxseo_live_req( $base . '/wp-login.php' );
	$l = $r && 200 === $r['code'] && preg_match( '/name=["\']log["\']|id=["\']loginform["\']/', $r['body'] );
	$row( 'login', $l ? 'warn' : 'ok', $l ? __( 'Open at the default address', 'flx-seo' ) : 'HTTP ' . ( $r ? $r['code'] : '—' ) );
	$r = flxseo_live_req( $base . '/wp-admin/install.php' );
	$i = $r && 200 === $r['code'] && preg_match( '/name=["\'](weblog_title|user_name|language)["\']/', $r['body'] );
	$row( 'install', $i ? 'bad' : 'ok', $i ? __( 'INSTALL SCREEN IS OPEN: anyone can take over the site', 'flx-seo' ) : 'HTTP ' . ( $r ? $r['code'] : '—' ) );
	$r = flxseo_live_req( $base . '/readme.html' );
	$v = $r && 200 === $r['code'] && false !== stripos( $r['body'], 'wordpress' );
	$row( 'readme', $v ? 'warn' : 'ok', $v ? __( 'Reveals the WordPress version', 'flx-seo' ) : 'HTTP ' . ( $r ? $r['code'] : '—' ) );
	$r = flxseo_live_req( $base . '/graphql', 'POST', '{"query":"{__schema{queryType{name}}}"}', 'application/json' );
	$g = $r && false !== strpos( $r['body'], '"queryType"' );
	$row( 'gql-schema', $g ? 'warn' : 'ok', $g ? __( 'Schema query is open without login', 'flx-seo' ) : __( 'Closed or not present', 'flx-seo' ) );
	$r = flxseo_live_req( $base . '/graphql', 'POST', '{"query":"{users{nodes{name slug}}}"}', 'application/json' );
	$g = $r && preg_match( '/"slug"\s*:\s*"[^"]+"/', $r['body'] );
	$row( 'gql-users', $g ? 'warn' : 'ok', $g ? __( 'Returns user names without login', 'flx-seo' ) : __( 'Does not return', 'flx-seo' ) );

	/* --- DNS / e-posta (bölge kökünde) --- */
	if ( function_exists( 'dns_get_record' ) ) {
		$zone = flxseo_live_zone( $host );
		$spf  = '';
		foreach ( flxseo_live_dns( $zone, DNS_TXT ) as $t ) {
			if ( 0 === stripos( $t, 'v=spf1' ) ) {
				$spf = $t;
				break;
			}
		}
		if ( '' === $spf ) {
			/* translators: %s: alan adı */
			$row( 'spf', 'warn', sprintf( __( '%s: missing; anyone can send email in this name', 'flx-seo' ), $zone ) );
		} elseif ( preg_match( '/[+?]all\b/i', $spf ) || ! preg_match( '/[~-]all\b/i', $spf ) ) {
			$row( 'spf', 'warn', $zone . ': ' . __( 'loose', 'flx-seo' ) . ': ' . $short( $spf ) );
		} else {
			$row( 'spf', 'ok', $zone . ': ' . $short( $spf ) );
		}
		$dmarc = '';
		foreach ( flxseo_live_dns( '_dmarc.' . $zone, DNS_TXT ) as $t ) {
			if ( 0 === stripos( $t, 'v=DMARC1' ) ) {
				$dmarc = $t;
				break;
			}
		}
		if ( '' === $dmarc ) {
			$row( 'dmarc', 'bad', $zone . ': ' . __( 'Missing', 'flx-seo' ) );
		} elseif ( preg_match( '/\bp\s*=\s*none\b/i', $dmarc ) ) {
			$row( 'dmarc', 'warn', $zone . ': ' . __( 'monitoring only (p=none)', 'flx-seo' ) . ': ' . $short( $dmarc ) );
		} else {
			$row( 'dmarc', 'ok', $zone . ': ' . $short( $dmarc ) );
		}
		$found = array();
		foreach ( (array) apply_filters( 'flxseo_live_dkim_selectors', array( 'default', 'google', 'selector1', 'selector2', 'hostingermail-a', 'hostingermail1', 'k1', 's1', 'mail', 'dkim', 'brevo', 'resend', 'zoho', 'mandrill', 'mxvault' ) ) as $s ) {
			if ( microtime( true ) - $t0 > 70 ) {
				break;
			}
			$name = $s . '._domainkey.' . $zone;
			if ( flxseo_live_dns( $name, DNS_TXT ) || flxseo_live_dns( $name, DNS_CNAME ) ) {
				$found[] = $s;
			}
		}
		/* translators: %s: seçici adları */
		$row( 'dkim', $found ? 'ok' : 'warn', $found ? $zone . ': ' . sprintf( __( 'selector %s', 'flx-seo' ), implode( ', ', $found ) ) : $zone . ': ' . __( 'not found under the common selectors (the selector name may differ)', 'flx-seo' ) );
		$caa = defined( 'DNS_CAA' ) ? flxseo_live_dns( $zone, DNS_CAA ) : array();
		$row( 'caa', $caa ? 'ok' : 'warn', $caa ? $zone . ': ' . $short( implode( ' · ', $caa ) ) : $zone . ': ' . __( 'Missing (optional)', 'flx-seo' ) );
		$mx = flxseo_live_dns( $zone, DNS_MX );
		if ( $mx ) {
			$row( 'mx', 'ok', $zone . ': ' . $short( implode( ' · ', array_slice( $mx, 0, 3 ) ) ) );
		} elseif ( '' === $spf ) {
			$row( 'mx', 'warn', $zone . ': ' . __( 'No MX: the domain receives no email. If it sends none either, publish "v=spf1 -all" and DMARC p=reject; if the site sends email in this name, SPF and DKIM are required.', 'flx-seo' ) );
		} else {
			$row( 'mx', 'info', $zone . ': ' . __( 'No MX (the domain receives no email)', 'flx-seo' ) );
		}
	}

	return (array) apply_filters( 'flxseo_live_rows', $rows, $host );
}

/**
 * Uyarı/sorun satırlarından Site denetimi bulguları.
 *
 * @return list<array<string, mixed>>
 */
function flxseo_live_findings( array $entry ) {
	$by = array();
	foreach ( (array) ( $entry['rows'] ?? array() ) as $r ) {
		if ( ! in_array( $r[1], array( 'warn', 'bad' ), true ) ) {
			continue;
		}
		$c = flxseo_live_check_of( $r[0] );
		if ( '' === $c[2] ) {
			continue;
		}
		$prio = 'bad' === $r[1] ? $c[4] : $c[3];
		if ( 'cert' === $r[0] && 'warn' === $r[1] ) {
			$prio = 'high';
		}
		$item = ( $c[1] ? $c[1] . ': ' : '' ) . $r[2];
		if ( ! isset( $by[ $c[2] ] ) ) {
			$by[ $c[2] ] = array( $prio, array( $item ) );
			continue;
		}
		$order = flxseo_audit_priorities();
		if ( ( $order[ $prio ][0] ?? 9 ) < ( $order[ $by[ $c[2] ][0] ][0] ?? 9 ) ) {
			$by[ $c[2] ][0] = $prio;
		}
		$by[ $c[2] ][1][] = $item;
	}
	$out = array();
	foreach ( $by as $id => $v ) {
		$out[] = flxseo_audit_finding( $id, $v[0], $v[1], '', 'live' );
	}
	return $out;
}

/**
 * Rapora girecek canlı bulgular (alan adı değiştiyse eski kayıt sayılmaz).
 *
 * @return list<array<string, mixed>>
 */
function flxseo_live_findings_now() {
	$e = flxseo_live_store();
	return ( $e['host'] ?? '' ) === flxseo_live_own_host() ? (array) ( $e['findings'] ?? array() ) : array();
}

/** Satır etiketi (gösterim dilinde). */
function flxseo_live_label( $row_id ) {
	return (string) flxseo_live_check_of( $row_id )[1];
}

/* ---------------------------------------------------------------------------
 * Ürün içi sıkılaştırma (Flux SEO ayarları; tek tık düzeltmeler ajan.php flxseo_fix_map)
 * ------------------------------------------------------------------------- */

/* Kullanıcı adlarını girişsiz ziyaretçiden gizle: REST kullanıcı listesi, ?author=N, kullanıcı site haritası. */
add_filter(
	'rest_endpoints',
	function ( $endpoints ) {
		if ( flxseo_opt( 'hide_users' ) && ! is_user_logged_in() ) {
			foreach ( array_keys( (array) $endpoints ) as $route ) {
				if ( 0 === strpos( (string) $route, '/wp/v2/users' ) ) {
					unset( $endpoints[ $route ] );
				}
			}
		}
		return $endpoints;
	}
);
add_action(
	'template_redirect',
	function () {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		if ( flxseo_opt( 'hide_users' ) && ! is_user_logged_in() && isset( $_GET['author'] ) && ! is_admin() ) {
			global $wp_query;
			$wp_query->set_404();
			status_header( 404 );
			nocache_headers();
		}
	},
	0
);
add_filter(
	'redirect_canonical',
	function ( $redirect, $requested ) {
		if ( flxseo_opt( 'hide_users' ) && ! is_user_logged_in() && $redirect && preg_match( '/[?&]author=\d/', (string) $requested ) ) {
			return false;
		}
		return $redirect;
	},
	10,
	2
);
add_filter(
	'wp_sitemaps_add_provider',
	function ( $provider, $name ) {
		return flxseo_opt( 'hide_users' ) && 'users' === $name ? false : $provider;
	},
	10,
	2
);
add_filter(
	'oembed_response_data',
	function ( $data ) {
		if ( flxseo_opt( 'hide_users' ) ) {
			unset( $data['author_name'], $data['author_url'] );
		}
		return $data;
	}
);

/* XML-RPC'yi kapat (parola deneme ve pingback yolu). Jetpack ya da eski mobil uygulama kullanan site açık bırakır. */
add_action(
	'plugins_loaded',
	function () {
		if ( ! flxseo_opt( 'no_xmlrpc' ) ) {
			return;
		}
		add_filter( 'xmlrpc_enabled', '__return_false' );
		add_filter( 'xmlrpc_methods', '__return_empty_array' );
		add_filter( 'pings_open', '__return_false' );
		add_filter(
			'wp_headers',
			function ( $h ) {
				unset( $h['X-Pingback'] );
				return $h;
			}
		);
		remove_action( 'wp_head', 'rsd_link' );
		if ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) {
			status_header( 403 );
			header( 'Content-Type: text/plain; charset=utf-8' );
			echo 'XML-RPC is disabled.';
			exit;
		}
	},
	1
);

/* Sürüm izlerini gizle: X-Powered-By (PHP sürümü), generator etiketi, readme.html. */
add_action(
	'plugins_loaded',
	function () {
		if ( ! flxseo_opt( 'hide_versions' ) ) {
			return;
		}
		if ( ! headers_sent() && function_exists( 'header_remove' ) ) {
			header_remove( 'X-Powered-By' );
		}
		remove_action( 'wp_head', 'wp_generator' );
		add_filter( 'the_generator', '__return_empty_string' );
	},
	1
);
add_action(
	'send_headers',
	function () {
		if ( flxseo_opt( 'hide_versions' ) && ! headers_sent() ) {
			header_remove( 'X-Powered-By' );
		}
	},
	99
);

/** Kökteki readme.html'i siler (WordPress güncellemesi geri koyar; ayar açıkken her güncellemeden sonra yine silinir). */
function flxseo_remove_readme() {
	$f = ABSPATH . 'readme.html';
	if ( is_file( $f ) ) {
		wp_delete_file( $f );
	}
	return ! is_file( $f );
}
add_action(
	'_core_updated_successfully',
	function () {
		if ( flxseo_opt( 'hide_versions' ) ) {
			flxseo_remove_readme();
		}
	}
);
add_action(
	'update_option_flxseo',
	function ( $old, $new ) {
		if ( ! empty( $new['hide_versions'] ) && empty( $old['hide_versions'] ) ) {
			flxseo_remove_readme();
		}
	},
	10,
	2
);

/** Permissions-Policy değeri: kamera, mikrofon ve konum kapalı (filtreyle açılabilir). */
function flxseo_permissions_policy() {
	return (string) apply_filters( 'flxseo_permissions_policy', 'camera=(), microphone=(), geolocation=()' );
}
add_action(
	'send_headers',
	function () {
		if ( ! flxseo_opt( 'hdr_perm' ) || headers_sent() || is_admin() ) {
			return;
		}
		$sent = array_map( 'strtolower', array_map( fn( $h ) => strtok( $h, ':' ), headers_list() ) );
		$v    = flxseo_permissions_policy();
		if ( '' !== $v && ! in_array( 'permissions-policy', $sent, true ) ) {
			header( 'Permissions-Policy: ' . $v );
		}
	},
	11
);

/**
 * MCP/AI için kısa özet: zaman, sayılar ve yalnız uyarı/sorun satırları.
 *
 * @return array<string, mixed>|null Henüz çalışmadıysa null.
 */
function flxseo_live_summary() {
	$e = flxseo_live_store();
	if ( empty( $e['time'] ) || ( $e['host'] ?? '' ) !== flxseo_live_own_host() ) {
		return null;
	}
	$counts = array( 'ok' => 0, 'warn' => 0, 'bad' => 0, 'info' => 0 );
	$issues = array();
	foreach ( (array) ( $e['rows'] ?? array() ) as $r ) {
		if ( isset( $counts[ $r[1] ] ) ) {
			++$counts[ $r[1] ];
		}
		if ( in_array( $r[1], array( 'warn', 'bad' ), true ) ) {
			$issues[] = array( 'check' => flxseo_live_label( $r[0] ), 'status' => $r[1], 'detail' => $r[2] );
		}
	}
	return array(
		'host'       => (string) $e['host'],
		'checked_at' => gmdate( 'c', (int) $e['time'] ),
		'counts'     => $counts,
		'issues'     => $issues,
	);
}
