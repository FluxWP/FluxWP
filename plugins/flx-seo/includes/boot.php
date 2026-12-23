<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-seo
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/ajan-hazirlik.php ---------- */

/**
 * İstemci Markdown'ı HTML'den daha çok mu istiyor? Accept q değerleri karşılaştırılır;
 * "text/markdown" tek başına ya da HTML'den yüksek/eşit q ile gelirse evet.
 */
function flxseo_wants_markdown( $accept = null ) {
	$accept = strtolower( (string) ( null === $accept ? ( $_SERVER['HTTP_ACCEPT'] ?? '' ) : $accept ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
	if ( false === strpos( $accept, 'text/markdown' ) && false === strpos( $accept, 'text/x-markdown' ) ) {
		return false;
	}
	$q = array(
		'md'   => 0.0,
		'html' => 0.0,
	);
	foreach ( explode( ',', $accept ) as $part ) {
		$bits = array_map( 'trim', explode( ';', $part ) );
		$type = array_shift( $bits );
		$w    = 1.0;
		foreach ( $bits as $b ) {
			if ( 0 === strpos( $b, 'q=' ) ) {
				$w = (float) substr( $b, 2 );
			}
		}
		if ( in_array( $type, array( 'text/markdown', 'text/x-markdown' ), true ) ) {
			$q['md'] = max( $q['md'], $w );
		} elseif ( in_array( $type, array( 'text/html', 'application/xhtml+xml' ), true ) ) {
			$q['html'] = max( $q['html'], $w );
		}
	}
	return $q['md'] > 0 && $q['md'] >= $q['html'];
}

/* Markdown ve HTML aynı adresten sunulur: önbellekler Accept'e göre ayırsın. */
add_action(
	'send_headers',
	function () {
		if ( flxseo_opt( 'markdown' ) && ! is_admin() && ! headers_sent() ) {
			header( 'Vary: Accept', false );
		}
	}
);

add_action(
	'template_redirect',
	function () {
		if ( ! flxseo_wants_markdown() || ! flxseo_markdown_eligible() ) {
			return;
		}
		// Sayfa önbelleğe Markdown olarak girmesin (LiteSpeed, WP Super Cache, W3TC ve CDN'ler).
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true );
		}
		do_action( 'litespeed_control_set_nocache', 'flx-seo markdown' );
		header( 'X-LiteSpeed-Cache-Control: no-cache' );
		header( 'Cache-Control: private, max-age=0' );
		header( 'Content-Type: text/markdown; charset=utf-8' );
		header( 'X-Robots-Tag: noindex' );
		$canonical = function_exists( 'flxseo_canonical' ) ? (string) flxseo_canonical() : '';
		ob_start(
			function ( $html ) use ( $canonical ) {
				return flxseo_html_to_markdown_page( (string) $html, $canonical );
			}
		);
	},
	99
);

add_action(
	'admin_init',
	function () {
		if ( current_user_can( 'manage_options' ) && ! wp_doing_ajax() && get_option( 'flxseo_md_htaccess' ) !== FLXSEO_VERSION . ':' . ( flxseo_opt( 'markdown' ) ? 1 : 0 ) ) {
			flxseo_md_htaccess_sync();
		}
	}
);

register_deactivation_hook(
	FLXSEO_FILE,
	function () {
		if ( ! function_exists( 'get_home_path' ) ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
		}
		$file = get_home_path() . '.htaccess';
		if ( is_file( $file ) && wp_is_writable( $file ) ) {
			$body = (string) file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions
			$new  = preg_replace( '/# BEGIN Flux SEO Markdown.*?# END Flux SEO Markdown\R*/s', '', $body );
			if ( $new !== $body ) {
				file_put_contents( $file, $new, LOCK_EX ); // phpcs:ignore WordPress.WP.AlternativeFunctions
			}
		}
		delete_option( 'flxseo_md_htaccess' );
	}
);

add_action(
	'wp_footer',
	function () {
		if ( ! flxseo_opt( 'webmcp' ) || is_admin() || is_customize_preview() ) {
			return;
		}
		$cfg = wp_json_encode( flxseo_webmcp_config(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP );
		$js  = '(function(c){var mc=document.modelContext||navigator.modelContext;if(!mc||typeof mc.registerTool!=="function")return;'
			. 'function same(u){try{var x=new URL(u||location.href,location.href);return x.origin===location.origin&&x.href.indexOf(c.origin)===0?x:null}catch(e){return null}}'
			. 'function reg(t){try{var r=mc.registerTool(t);if(r&&r.catch)r.catch(function(){})}catch(e){}}'
			. 'reg({name:"search_site",description:c.t.search,inputSchema:{type:"object",properties:{query:{type:"string",description:c.t.query},limit:{type:"integer",minimum:1,maximum:20,description:c.t.limit}},required:["query"]},annotations:{readOnlyHint:true},'
			. 'execute:function(a){var u=new URL(c.search);u.searchParams.set("search",String(a&&a.query||""));u.searchParams.set("per_page",String(Math.min(20,Math.max(1,parseInt(a&&a.limit,10)||10))));u.searchParams.set("_fields","title,url,subtype");'
			. 'return fetch(u.toString(),{credentials:"same-origin"}).then(function(r){return r.json()}).then(function(d){return JSON.stringify((Array.isArray(d)?d:[]).map(function(x){return{title:x.title,url:x.url,type:x.subtype}}))})}});'
			. 'if(c.md)reg({name:"read_page",description:c.t.read,inputSchema:{type:"object",properties:{url:{type:"string",description:c.t.url}}},annotations:{readOnlyHint:true,untrustedContentHint:true},'
			. 'execute:function(a){var u=same(a&&a.url);if(!u)return Promise.resolve("Error: the address must be on "+c.origin);return fetch(u.href,{headers:{Accept:"text/markdown"},credentials:"same-origin"}).then(function(r){return r.text()})}});'
			. 'if(c.llms)reg({name:"site_overview",description:c.t.overview,inputSchema:{type:"object",properties:{}},annotations:{readOnlyHint:true},'
			. 'execute:function(){return fetch(c.llms,{credentials:"same-origin"}).then(function(r){return r.text()})}});'
			. '})(' . $cfg . ');';
		// Önbellek/hız eklentileri (LiteSpeed "JS geciktir", WP Rocket, Cloudflare Rocket Loader, Autoptimize, WP Meteor)
		// satır içi betiği kullanıcı etkileşimine kadar bekletiyordu: ajan sayfa açılışında hiç araç görmüyordu.
		$attrs = array(
			'id'                       => 'flxseo-webmcp',
			'data-no-optimize'         => '1',
			'data-no-defer'            => '1',
			'data-no-minify'           => '1',
			'data-cfasync'             => 'false',
			'nowprocket'               => true,
			'data-noptimize'           => '1',
			'data-wpmeteor-nooptimize' => 'true',
		);
		if ( function_exists( 'wp_print_inline_script_tag' ) ) {
			wp_print_inline_script_tag( $js, $attrs );
		} else {
			echo '<script id="flxseo-webmcp" data-no-optimize="1" data-no-defer="1" data-cfasync="false" nowprocket>' . $js . '</script>'; // phpcs:ignore WordPress.Security.EscapeOutput
		}
	},
	50
);

/* LiteSpeed Cache dışlama listeleri (öznitelik yetmezse diye; betik içindeki benzersiz parça ile eşleşir). */
foreach ( array( 'litespeed_optimize_js_excludes', 'litespeed_optm_js_defer_exc', 'litespeed_optm_gm_js_exc' ) as $flxseo_ls_filter ) {
	add_filter(
		$flxseo_ls_filter,
		function ( $list ) {
			$list   = (array) $list;
			$list[] = 'flxseo-webmcp';
			$list[] = 'modelContext';
			return $list;
		}
	);
}

unset( $flxseo_ls_filter );

/* ---------- includes/ajan.php ---------- */

add_action(
	'parse_request',
	function () {
		$path = (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		$base = (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH );
		if ( untrailingslashit( $base ) . '/llms.txt' !== $path || ! flxseo_opt( 'llms' ) ) {
			return;
		}
		if ( ! get_option( 'blog_public' ) ) {
			status_header( 404 );
			exit;
		}
		status_header( 200 );
		header( 'Content-Type: text/plain; charset=utf-8' );
		header( 'Cache-Control: public, max-age=3600' );
		header( 'X-Robots-Tag: noindex' );
		echo flxseo_llms_txt(); // phpcs:ignore WordPress.Security.EscapeOutput
		exit;
	},
	0
);

/* Blok temalarındaki arama bloğu (core/search) get_search_form kullanmaz. */
add_filter(
	'render_block_core/search',
	function ( $html ) {
		if ( ! flxseo_opt( 'webmcp' ) || false !== stripos( $html, 'toolname=' ) ) {
			return $html;
		}
		return preg_replace( '/<form\b/i', '<form toolname="search_site" tooldescription="' . esc_attr__( 'Searches the site and opens the results page.', 'flx-seo' ) . '"', $html, 1 );
	}
);

add_action(
	'send_headers',
	function () {
		if ( headers_sent() || is_admin() || is_customize_preview() ) {
			return;
		}
		$sent = array_map( 'strtolower', array_map( fn( $h ) => strtok( $h, ':' ), headers_list() ) );
		$add  = array();
		if ( flxseo_opt( 'hdr_frame' ) ) {
			$add['x-frame-options'] = 'SAMEORIGIN';
		}
		if ( flxseo_opt( 'hdr_coop' ) ) {
			$add['cross-origin-opener-policy'] = 'same-origin-allow-popups';
		}
		if ( flxseo_opt( 'hdr_csp' ) ) {
			$csp = "object-src 'none'; base-uri 'self'";
			if ( flxseo_opt( 'hdr_frame' ) ) {
				$csp .= "; frame-ancestors 'self'";
			}
			if ( is_ssl() ) {
				$csp .= '; upgrade-insecure-requests';
			}
			$add['content-security-policy'] = (string) apply_filters( 'flxseo_csp', $csp );
		}
		foreach ( $add as $name => $value ) {
			if ( '' !== $value && ! in_array( $name, $sent, true ) ) {
				header( ucwords( $name, '-' ) . ': ' . $value );
			}
		}
	},
	11
);

/* Güvenlik başlıkları açıkken WordPress sürümü sayfada gösterilmez. */
add_action(
	'init',
	function () {
		if ( flxseo_opt( 'hdr_csp' ) || flxseo_opt( 'hdr_frame' ) ) {
			remove_action( 'wp_head', 'wp_generator' );
			add_filter( 'the_generator', '__return_empty_string' );
		}
	}
);

/* ---------- includes/app.php ---------- */

/* Mobile app: the same screens as a manifest (app/manifest.json), drawn natively, data over GraphQL. */
add_action(
	'plugins_loaded',
	static function () {
		if ( ! function_exists( 'flxapp_manifest_file' ) ) {
			return;
		}
		add_filter(
			'flxapp_manifest',
			static function ( $m ) {
				$m        = is_array( $m ) ? $m : array();
				$m['seo'] = flxapp_manifest_file(
					FLXSEO_DIR . 'app/manifest.json',
					'flx-seo',
					array(
						'version' => FLXSEO_VERSION,
						'caps'    => array( 'view' => 'manage_options' ),
					)
				);
				return $m;
			}
		);
	},
	20
);

/* ---------- includes/denetim-canli.php ---------- */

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
	'wp_sitemaps_add_provider',
	function ( $provider, $name ) {
		return flxseo_opt( 'hide_users' ) && 'users' === $name ? false : $provider;
	},
	10,
	2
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

/* ---------- includes/denetim-gecmis.php ---------- */

add_action(
	'init',
	function () {
		if ( ! wp_next_scheduled( 'flxseo_audit_cron' ) ) {
			wp_schedule_event( time() + 300, 'hourly', 'flxseo_audit_cron' );
		}
	}
);

register_deactivation_hook(
	FLXSEO_FILE,
	function () {
		wp_clear_scheduled_hook( 'flxseo_audit_cron' );
	}
);

/*
 * Yedek tetik: cron çalışmasa da herhangi bir PHP isteğinin sonunda (yanıt kullanıcıya gittikten sonra) en çok 5 dakikada bir
 * zamanı kontrol eder. Yanıtı kapatamayan sunucularda yalnız admin-ajax ile başlatır (ziyaretçiyi bekletmez).
 */
add_action(
	'shutdown',
	function () {
		if ( wp_doing_cron() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || get_transient( 'flxseo_audit_peek' ) ) {
			return;
		}
		if ( wp_doing_ajax() && isset( $_REQUEST['action'] ) && 'flxseo_audit_tick' === $_REQUEST['action'] ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		set_transient( 'flxseo_audit_peek', 1, 5 * MINUTE_IN_SECONDS );
		$job  = get_option( 'flxseo_audit_job' );
		$next = flxseo_audit_next_run();
		if ( ! is_array( $job ) && ( ! $next || time() < $next ) ) {
			return;
		}
		// Ziyaretçi isteğinde PageSpeed çalışmaz: iş ve belirteç yazılır, adım loopback'te yürür.
		if ( ! is_array( $job ) ) {
			flxseo_audit_open_job();
		}
		flxseo_audit_kick();
	},
	100
);

/* ---------- includes/head.php ---------- */

/**
 * <title>.
 */
add_filter(
	'pre_get_document_title',
	function ( $title ) {
		if ( ! flxseo_output_enabled() ) {
			return $title;
		}
		if ( is_front_page() ) {
			$id = (int) get_option( 'page_on_front' );
			return ( $id && flxseo_get( $id, 'title' ) ) ? flxseo_get( $id, 'title' ) : flxseo_opt( 'home_title' );
		}
		if ( is_singular() && flxseo_get( get_queried_object_id(), 'title' ) ) {
			return flxseo_get( get_queried_object_id(), 'title' );
		}
		// Yazılar sayfası ve WooCommerce mağaza sayfası tekil değildir ama başlıkları sayfanın SEO alanındadır.
		$page = flxseo_listing_page_id();
		if ( $page && flxseo_get( $page, 'title' ) ) {
			return flxseo_get( $page, 'title' );
		}
		if ( ( is_category() || is_tag() || is_tax() ) && get_term_meta( get_queried_object_id(), '_flxseo_title', true ) ) {
			return get_term_meta( get_queried_object_id(), '_flxseo_title', true );
		}
		return $title;
	},
	20
);

add_filter(
	'wp_robots',
	function ( $robots ) {
		if ( ! flxseo_output_enabled() ) {
			return $robots;
		}
		if ( flxseo_noindex() ) {
			$robots['noindex'] = true;
			$robots['follow']  = true;
			unset( $robots['max-image-preview'] );
		} elseif ( get_option( 'blog_public' ) ) {
			$robots['max-image-preview'] = 'large';
			$robots['max-snippet']       = '-1';
			$robots['max-video-preview'] = '-1';
		}
		return $robots;
	}
);

add_action( 'wp_head', 'flxseo_head', 3 );
add_action(
	'wp',
	function () {
		if ( flxseo_output_enabled() ) {
			remove_action( 'wp_head', 'rel_canonical' );
		}
	}
);

/**
 * Yazar arşivleri: tek yazarlı dernek sitesinde ince içerik; ana sayfaya yönlenir.
 */
add_action(
	'template_redirect',
	function () {
		if ( flxseo_opt( 'noindex_author' ) && is_author() ) {
			wp_safe_redirect( home_url( '/' ), 301 );
			exit;
		}
	}
);

/**
 * Güvenlik başlıkları: HSTS (yalnızca HTTPS), MIME sniffing koruması, referrer politikası.
 * Sunucu zaten gönderiyorsa tekrar eklenmez.
 */
add_action(
	'send_headers',
	function () {
		if ( headers_sent() ) {
			return;
		}
		$sent = array_map( 'strtolower', array_map( fn( $h ) => strtok( $h, ':' ), headers_list() ) );
		$add  = array(
			'x-content-type-options' => 'nosniff',
			'referrer-policy'        => 'strict-origin-when-cross-origin',
		);
		if ( is_ssl() ) {
			$add['strict-transport-security'] = flxseo_hsts_value();
		}
		foreach ( $add as $name => $value ) {
			if ( ! in_array( $name, $sent, true ) ) {
				header( ucwords( $name, '-' ) . ': ' . $value );
			}
		}
	}
);

/**
 * RSS/Atom beslemeleri (/feed/, /yazi/feed/, /category/x/feed/): okuyucular için açık kalır,
 * arama motoruna "dizine ekleme, linkleri izle" denir (Search Console'da "Tarandı - dizine eklenmedi" çıkmasın).
 */
add_action(
	'template_redirect',
	function () {
		if ( is_feed() && ! headers_sent() && get_option( 'blog_public' ) ) {
			header( 'X-Robots-Tag: noindex, follow', true );
		}
	},
	1
);

/* ---------- includes/indexnow.php ---------- */

/** /<anahtar>.txt → anahtar. */
add_action(
	'parse_request',
	function () {
		$path = trim( (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH ), '/' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		if ( ! preg_match( '/^[a-f0-9]{32}\.txt$/', $path ) || ! flxseo_opt( 'indexnow' ) ) {
			return;
		}
		$key = flxseo_indexnow_key();
		if ( $key . '.txt' !== $path ) {
			return;
		}
		nocache_headers();
		header( 'Content-Type: text/plain; charset=utf-8' );
		echo $key; // phpcs:ignore WordPress.Security.EscapeOutput
		exit;
	},
	0
);

/** Kaydetmede kuyruğa alınır, istek sonunda tek seferde gönderilir. Aynı adres 10 dk içinde tekrar gönderilmez. */
function flxseo_indexnow_queue( $urls = null ) {
	static $queue = array();
	if ( null === $urls ) {
		return $queue;
	}
	foreach ( (array) $urls as $u ) {
		$t = 'flxseo_inow_' . md5( $u );
		if ( ! get_transient( $t ) ) {
			set_transient( $t, 1, 10 * MINUTE_IN_SECONDS );
			$queue[ $u ] = $u;
		}
	}
	return $queue;
}

add_action(
	'shutdown',
	function () {
		$q = flxseo_indexnow_queue();
		if ( $q ) {
			flxseo_indexnow_send( array_values( $q ) );
		}
	},
	20
);

/**
 * İlk bildirim: IndexNow açıkken site hiç toplu bildirilmediyse (yeni kurulum, IndexNow yeni açıldı ya da site
 * arama motorlarına yeni açıldı) tüm site bir kez kendiliğinden gönderilir. Cron'a güvenilmez (Hostinger'da
 * tetiklenmeyebiliyor); yönetim panelindeki bir isteğin sonunda, yanıt gönderildikten sonra çalışır.
 */
add_action(
	'admin_init',
	function () {
		if ( wp_doing_ajax() || get_option( 'flxseo_indexnow_init' ) || ! current_user_can( 'manage_options' ) || ! flxseo_indexnow_enabled() ) {
			return;
		}
		if ( get_transient( 'flxseo_indexnow_init_lock' ) ) {
			return;
		}
		set_transient( 'flxseo_indexnow_init_lock', 1, HOUR_IN_SECONDS );
		add_action(
			'shutdown',
			function () {
				if ( function_exists( 'fastcgi_finish_request' ) ) {
					fastcgi_finish_request();
				}
				$r = flxseo_indexnow_send( flxseo_indexnow_all_urls(), true );
				if ( ! is_wp_error( $r ) ) {
					update_option( 'flxseo_indexnow_init', time(), false );
				}
			},
			30
		);
	}
);

/* ---------- includes/schema.php ---------- */

add_action(
	'wp_head',
	function () {
		if ( ! flxseo_output_enabled() ) {
			return;
		}
		$data = array(
			'@context' => 'https://schema.org',
			'@graph'   => apply_filters( 'flxseo_schema_graph', flxseo_schema_graph() ),
		);
		echo '<script type="application/ld+json">' . wp_json_encode( $data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . "</script>\n";
	},
	4
);

/* ---------- includes/sitemap.php ---------- */

add_filter(
	'wp_sitemaps_add_provider',
	function ( $provider, $name ) {
		return ( 'users' === $name && flxseo_opt( 'noindex_author' ) ) ? false : $provider;
	},
	10,
	2
);

/** Conventional sitemap names redirect to the canonical index/child, without masking real routes. */
add_action(
	'template_redirect',
	function () {
		$path = trim( (string) wp_parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH ), '/' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		if ( is_404() ) {
			$target = flxseo_sitemap_alias( $path );
			if ( $target ) {
				wp_safe_redirect( $target, 301 );
				exit;
			}
		}
	},
	1
);

/**
 * XSL görünüm katmanı kaldırılır: Chrome XSLT desteğini kaldırıyor ("This site uses XSLT…" uyarısı)
 * ve arama motorları buna ihtiyaç duymaz. Sitemap düz XML olarak sunulur.
 */
if ( version_compare( (string) get_bloginfo( 'version' ), '7.2-alpha', '<' ) ) { // WordPress 7.2 has no such layer and reports the filters as deprecated.
	add_filter( 'wp_sitemaps_stylesheet_url', '__return_false' );
	add_filter( 'wp_sitemaps_stylesheet_index_url', '__return_false' );
}
