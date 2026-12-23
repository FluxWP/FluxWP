<?php
/**
 * Motor: planla (önizle) ve uygula.
 *
 * Her yazılabilir birim bir "hedef"tir:
 *   profile:<yol>              flx_profile option'ı
 *   wp:<option>                WordPress çekirdek option'ı (blogname, page_on_front…)
 *   option:<option>:<yol>      eklenti ayarı (option dizisi içindeki yol)
 *   content:<tür>:<key>        içerik (sayfa, şablon, parça, stil, menü, paket türleri)
 *   content:page:<key>#<bölüm> bölüm verisiyle tarif edilen sayfanın bir bölümü (FLXK_Sections_Service)
 *   media:<key>                medya kütüphanesi dosyası
 *
 * Durumlar: add (yok, eklenecek) · change (değişecek) · same (zaten aynı) · keep (dolu, "yalnız boşları doldur"da
 * dokunulmaz) · manual (panelden elle değiştirilmiş, atlanır; zorla uygulanabilir) · skip (tür yok/hata).
 * Elle değişiklik tespiti: motor her hedefe son yazdığı değerin hash'ini tutar (state.owned). Sitedeki değer
 * bu hash'ten farklıysa kullanıcı değiştirmiştir.
 *
 * Her uygulama bir "çalıştırma"dır (run): yazılan hedeflerin eski değerleri ve oluşturulan içerikler run kaydında
 * saklanır, run tek başına geri alınabilir. Ön ayarı kaldırmak = o ön ayarın run'larını tersten geri almak.
 * Çalıştırma küçük adımlardan oluşur (bir görsel, bir sayfa, bir ayar kaydı): her adımın yedeği yazmadan önce
 * kaydedilir. Yarıda kesilen çalıştırma kaldığı yerden sürer (flxk_run_continue) ya da geri alınır.
 */

defined( 'ABSPATH' ) || exit;

const FLXK_ABSENT = '__flxk_absent__';

/** Ön ayarın taban kısmı (migration'lar hariç). */
function flxk_base_of( array $p ) {
	unset( $p['migrations'] );
	return $p;
}

/** Ön ayar/yamadaki tema bölümünü içerik öğelerine çevirir. */
function flxk_theme_items( array $p ) {
	$items = array();
	$th    = isset( $p['theme'] ) && is_array( $p['theme'] ) ? $p['theme'] : array();
	$need  = trim( explode( '>=', (string) ( $p['requires']['theme'] ?? '' ) )[0] );
	if ( '' !== $need && get_stylesheet() !== $need && get_template() !== $need ) {
		return $items; // Şablonlar başka tema için: bu temada yazılmaz (panelde "eksik: tema" uyarısı).
	}
	if ( ! empty( $th['styles'] ) && is_array( $th['styles'] ) ) {
		$items[] = array(
			'type' => 'styles',
			'key'  => 'user',
			'data' => $th['styles'],
		);
	}
	foreach ( array(
		'templates' => 'template',
		'parts'     => 'part',
	) as $sec => $type ) {
		foreach ( (array) ( $th[ $sec ] ?? array() ) as $slug => $def ) {
			$def     = is_array( $def ) && ( isset( $def['body'] ) || isset( $def['title'] ) ) ? $def : array( 'body' => $def );
			$items[] = array(
				'type' => $type,
				'key'  => (string) $slug,
			) + $def;
		}
	}
	return $items;
}

/* ---------- Yer tutucular ---------- */

/**
 * Sitenin kendi yazılar sayfası; ön ayarın boş yazılar sayfası ("purpose": "blog") onun yerine açılmaz. Yoksa 0.
 */
function flxk_own_blog( array $item ) {
	if ( 'page' !== ( $item['type'] ?? '' ) || 'blog' !== ( $item['purpose'] ?? '' ) || ! empty( $item['body'] ) || isset( $item['sections'] ) ) {
		return 0;
	}
	$id = 'page' === get_option( 'show_on_front' ) ? (int) get_option( 'page_for_posts' ) : 0;
	return $id && 'publish' === get_post_status( $id ) && (string) get_post_meta( $id, '_flxk_key', true ) !== (string) ( $item['key'] ?? '' ) ? $id : 0;
}

/**
 * Değer tek başına bir gönderme ("@page:iletisim") ve gösterdiği şey ne sitede ne de bu planda var. Böyle bir değer
 * yazılmaz: sahibinin seçtiği sayfa 0 ile silinmesin.
 *
 * @param mixed               $v   Ön ayardaki değer.
 * @param mixed               $new Çözülmüş değer.
 * @param array<string,mixed> $p   Planlanan ön ayar (parçası).
 */
function flxk_ref_missing( $v, $new, array $p ) {
	if ( ! is_string( $v ) || ( $new !== $v && 0 !== $new ) || ! preg_match( '/^@([a-z_]+):(.+)$/', $v, $m ) ) {
		return false;
	}
	if ( 'media' === $m[1] ) {
		return ! isset( $p['media'][ $m[2] ] );
	}
	foreach ( (array) ( $p['content'] ?? array() ) as $item ) {
		if ( is_array( $item ) && ( $item['type'] ?? '' ) === $m[1] && (string) ( $item['key'] ?? '' ) === $m[2] ) {
			return false;
		}
	}
	return true;
}

/** Ön ayarın açmadığı, sitede karşılığı olan sayfalar: [ anahtar => ID ]. Bağlantılar onlara gider. */
function flxk_own_pages( array $p ) {
	$out = array();
	foreach ( (array) ( $p['content'] ?? array() ) as $item ) {
		$id = is_array( $item ) ? flxk_own_blog( $item ) : 0;
		if ( $id ) {
			$out[ (string) $item['key'] ] = $id;
		}
	}
	return $out;
}

/**
 * Bağlam: profil (sitedeki + şablondaki), oluşturulan kayıtların ID'leri.
 */
function flxk_context( array $p, $preset_id = '', array $opts = array() ) {
	$pages   = flxk_pages_choice( $opts );
	$skipped = array();
	foreach ( $pages as $key => $c ) {
		if ( 'skip' === $c['mode'] && ! $c['id'] ) {
			$skipped[] = 'page:' . $key;
		}
	}
	$slugs = (array) ( $opts['slugs'] ?? array() );
	foreach ( (array) ( $p['content'] ?? array() ) as $item ) {
		if ( is_array( $item ) && ! empty( $item['slug'] ) && is_string( $item['slug'] ) && false === strpos( $item['slug'], '{' ) ) {
			$slugs[ ( $item['type'] ?? '' ) . ':' . ( $item['key'] ?? '' ) ] = $item['slug'];
		}
	}
	$refs = '' === (string) $preset_id ? array() : FLXK_Sections_Service::refs( (string) $preset_id, $pages );
	foreach ( (array) ( $opts['own'] ?? flxk_own_pages( $p ) ) as $key => $id ) {
		$refs['page'][ (string) $key ] = (int) $id;
	}
	return array(
		'slugs'   => $slugs, // Bağlantı, adresi anahtarından farklı olan mevcut sayfayı da bulur.
		'preset'  => (string) $preset_id,
		'profile' => flxk_merge( flxk_profile_all(), (array) ( $p['profile'] ?? array() ) ),
		'refs'    => $refs,
		'skipped' => $skipped,
		'dry'     => false,
		'dir'     => $p['dir'] ?? '',
	);
}

/** Sayfa seçimi (opts.pages): [ sayfa anahtarı => { mode: new|append|replace|skip, id } ]. */
function flxk_pages_choice( array $opts ) {
	$out = array();
	foreach ( (array) ( $opts['pages'] ?? array() ) as $key => $c ) {
		$mode = is_array( $c ) ? (string) ( $c['mode'] ?? '' ) : '';
		if ( in_array( $mode, FLXK_Sections_Service::MODES, true ) ) {
			$out[ (string) $key ] = array(
				'mode' => $mode,
				'id'   => (int) ( $c['id'] ?? 0 ),
			);
		}
	}
	return $out;
}

/**
 * Atlanan sayfaya bağlı olanları da çıkarır: menüdeki satırı, o sayfayı gösteren WordPress ayarı, ana sayfa
 * atlandıysa ana sayfa şablonu. Böylece kendi ana sayfasını koruyan sitede ana sayfa değişmez.
 */
function flxk_without_skipped( array $p, array $opts ) {
	$gone = array();
	$home = (string) ( $p['wp']['page_on_front'] ?? '' );
	foreach ( flxk_pages_choice( $opts ) as $key => $c ) {
		if ( 'skip' !== $c['mode'] ) {
			continue;
		}
		if ( '@page:' . $key === $home ) {
			unset( $p['theme']['templates']['front-page'], $p['wp']['page_on_front'], $p['wp']['show_on_front'] );
		}
		if ( ! $c['id'] ) {
			$gone[] = '@page:' . $key;
		}
	}
	if ( ! $gone ) {
		return $p;
	}
	foreach ( (array) ( $p['wp'] ?? array() ) as $name => $v ) {
		if ( is_string( $v ) && in_array( $v, $gone, true ) ) {
			unset( $p['wp'][ $name ] );
		}
	}
	$clean = static function ( array $items ) use ( &$clean, $gone ) {
		$out = array();
		foreach ( $items as $it ) {
			if ( ! is_array( $it ) || ( isset( $it['page'] ) && in_array( $it['page'], $gone, true ) ) ) {
				continue;
			}
			if ( ! empty( $it['children'] ) && is_array( $it['children'] ) ) {
				$it['children'] = $clean( $it['children'] );
			}
			$out[] = $it;
		}
		return $out;
	};
	foreach ( (array) ( $p['content'] ?? array() ) as $i => $item ) {
		if ( 'navigation' === ( $item['type'] ?? '' ) && isset( $item['items'] ) && is_array( $item['items'] ) ) {
			$p['content'][ $i ]['items'] = $clean( $item['items'] );
		}
	}
	return $p;
}

/** Sitede yayımlanmış bir menü var mı? */
function flxk_site_has_menu() {
	return (bool) get_posts(
		array(
			'post_type'      => 'wp_navigation',
			'post_status'    => 'publish',
			'fields'         => 'ids',
			'posts_per_page' => 1,
			'no_found_rows'  => true,
		)
	);
}

/**
 * @param string              $type Tür.
 * @param string              $key  Anahtar.
 * @param array<string,mixed> $ctx  Bağlam.
 */
function flxk_ref_id( $type, $key, array &$ctx ) {
	if ( isset( $ctx['refs'][ $type ][ $key ] ) ) {
		return (int) $ctx['refs'][ $type ][ $key ];
	}
	if ( 'media' === $type ) {
		return flxk_media_find( $key, $ctx['preset'] ?? '' );
	}
	$imp = flxk_importers();
	if ( empty( $imp[ $type ]['find'] ) ) {
		return 0;
	}
	$id                              = (int) call_user_func( $imp[ $type ]['find'], array( 'key' => $key ) + ( isset( $ctx['slugs'][ $type . ':' . $key ] ) ? array( 'slug' => $ctx['slugs'][ $type . ':' . $key ] ) : array() ) );
	$ctx['refs'][ $type ][ $key ] = $id;
	return $id;
}

function flxk_ref_url( $type, $key, array &$ctx ) {
	$id = flxk_ref_id( $type, $key, $ctx );
	if ( ! $id ) {
		return '#';
	}
	if ( 'media' === $type ) {
		return (string) wp_get_attachment_url( $id );
	}
	if ( 'page' === $type || 'post' === $type ) {
		$post = get_post( $id );
		if ( $post && 'draft' === $post->post_status && '' !== $post->post_name && flxk_find_by_key( $post->post_type, $key ) === $id ) {
			$post              = clone $post; // Birazdan yayımlanacak: kalıcı adresi şimdiden belli.
			$post->post_status = 'publish';
			$post->filter      = 'sample';
			return (string) get_permalink( $post );
		}
	}
	$imp = flxk_importers();
	if ( ! empty( $imp[ $type ]['url'] ) ) {
		return (string) call_user_func( $imp[ $type ]['url'], $id );
	}
	return '#';
}

/**
 * Değerdeki yer tutucuları çözer (diziler dahil).
 *
 * @param mixed               $v   Değer.
 * @param array<string,mixed> $ctx Bağlam.
 * @return mixed
 */
function flxk_resolve( $v, array &$ctx ) {
	if ( is_array( $v ) ) {
		foreach ( $v as $k => $x ) {
			$v[ $k ] = flxk_resolve( $x, $ctx );
		}
		return $v;
	}
	if ( ! is_string( $v ) || '' === $v ) {
		return $v;
	}
	if ( preg_match( '/^@([a-z_]+):([A-Za-z0-9_\-\/]+)$/', $v, $m ) ) {
		$id = flxk_ref_id( $m[1], $m[2], $ctx );
		return ( ! $id && ! empty( $ctx['plan'] ) ) ? $v : $id; // Önizlemede henüz oluşmamış kayıt adıyla görünür.
	}
	if ( false === strpos( $v, '{' ) ) {
		return $v;
	}
	return preg_replace_callback(
		'/\{(url:@([a-z_]+):([A-Za-z0-9_\-\/]+)|id:@([a-z_]+):([A-Za-z0-9_\-\/]+)|profile\.([a-z0-9_.]+)|domain|home|site_name|year)\}/',
		function ( $m ) use ( &$ctx ) {
			if ( ! empty( $m[2] ) ) {
				return flxk_ref_url( $m[2], $m[3], $ctx );
			}
			if ( ! empty( $m[4] ) ) {
				return (string) flxk_ref_id( $m[4], $m[5], $ctx );
			}
			if ( ! empty( $m[6] ) ) {
				$pv = flxk_path_get( $ctx['profile'], $m[6], '' );
				if ( ! is_scalar( $pv ) ) {
					return '';
				}
				// Profil değerinin kendisi de yer tutucu taşıyabilir (email: "bilgi@{domain}"): bir kat daha çözülür.
				// Aksi halde ayar "bilgi@{domain}" ile kıyaslanır, sitedeki çözülmüş değer hep "Değişecek" görünür.
				$depth = (int) ( $ctx['_resolve_depth'] ?? 0 );
				if ( $depth < 3 && false !== strpos( (string) $pv, '{' ) ) {
					$ctx['_resolve_depth'] = $depth + 1; // Kendine dönen profil değerinde sonsuz döngü olmasın.
					$pv                    = flxk_resolve( (string) $pv, $ctx );
					if ( $depth ) {
						$ctx['_resolve_depth'] = $depth;
					} else {
						unset( $ctx['_resolve_depth'] );
					}
				}
				return (string) $pv;
			}
			switch ( $m[1] ) {
				case 'domain':
					return flxk_domain();
				case 'home':
					return untrailingslashit( home_url() );
				case 'site_name':
					return (string) flxk_path_get( $ctx['profile'], 'name', get_bloginfo( 'name' ) );
				case 'year':
					return wp_date( 'Y' );
			}
			return $m[0];
		},
		$v
	);
}

/* ---------- Medya ---------- */

/** Medya: önce bu ön ayarın anahtarı ("<ön ayar>:<key>"), yoksa herhangi bir ön ayarın aynı anahtarı. */
function flxk_media_find( $key, $preset_id = '' ) {
	$keys = $preset_id ? array( $preset_id . ':' . $key, $key ) : array( $key );
	foreach ( $keys as $k ) {
		$q = get_posts(
			array(
				'post_type'      => 'attachment',
				'post_status'    => 'inherit',
				'meta_key'       => '_flxk_media', // phpcs:ignore WordPress.DB.SlowDBQuery
				'meta_value'     => (string) $k, // phpcs:ignore WordPress.DB.SlowDBQuery
				'fields'         => 'ids',
				'posts_per_page' => 1,
			)
		);
		if ( $q ) {
			return (int) $q[0];
		}
		if ( ! $preset_id ) {
			break;
		}
	}
	if ( $preset_id && false === strpos( $key, ':' ) ) {
		// Başka ön ayarın medyası: "<diğer>:<key>".
		global $wpdb;
		$id = (int) $wpdb->get_var( $wpdb->prepare( "SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = '_flxk_media' AND meta_value LIKE %s LIMIT 1", '%:' . $wpdb->esc_like( $key ) ) ); // phpcs:ignore
		return $id;
	}
	return 0;
}

/** Medya öğesini kütüphaneye alır. Yerel dosya (şablon klasörü) ya da URL. */
function flxk_media_import( $key, $def, $dir, $preset_id = '' ) {
	$def = is_array( $def ) ? $def : array( 'file' => $def );
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$tmp   = '';
	$name  = '';
	$local = false;
	if ( ! empty( $def['file'] ) && $dir ) {
		$path = flxk_safe_path( $dir, (string) $def['file'] );
		if ( ! $path ) {
			/* translators: %s: dosya */
			return new WP_Error( 'media', sprintf( __( 'Media file missing: %s', 'flx-setup' ), $def['file'] ) );
		}
		$tmp   = wp_tempnam( basename( $path ) );
		copy( $path, $tmp );
		$name  = basename( $path );
		$local = true;
	} elseif ( ! empty( $def['url'] ) ) {
		$tmp = download_url( esc_url_raw( (string) $def['url'] ), 30 );
		if ( is_wp_error( $tmp ) ) {
			return $tmp;
		}
		$name = basename( (string) wp_parse_url( (string) $def['url'], PHP_URL_PATH ) );
	} else {
		return new WP_Error( 'media', __( 'Media needs "file" or "url".', 'flx-setup' ) );
	}
	// SVG yalnız şablonun kendi klasöründen (güvenilir dosya) kabul edilir.
	$hash = $local ? md5_file( $path ) : '';
	if ( $local ) {
		flxk_media_allow_svg( true );
	}
	$id = media_handle_sideload(
		array(
			'name'     => $name,
			'tmp_name' => $tmp,
		),
		0,
		(string) ( $def['title'] ?? '' )
	);
	if ( $local ) {
		flxk_media_allow_svg( false );
	}
	if ( is_wp_error( $id ) ) {
		@unlink( $tmp ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		return $id;
	}
	update_post_meta( $id, '_flxk_media', ( $preset_id ? $preset_id . ':' : '' ) . $key );
	if ( $hash ) {
		update_post_meta( $id, '_flxk_media_hash', $hash ); // Ön ayar dosyası değişince yenilensin diye.
	}
	if ( ! empty( $def['alt'] ) ) {
		update_post_meta( $id, '_wp_attachment_image_alt', sanitize_text_field( $def['alt'] ) );
	}
	return (int) $id;
}

function flxk_media_svg_mimes( $m ) {
	$m['svg'] = 'image/svg+xml';
	return $m;
}

function flxk_media_svg_check( $data, $file, $filename ) {
	if ( preg_match( '/\.svg$/i', (string) $filename ) ) {
		return array(
			'ext'             => 'svg',
			'type'            => 'image/svg+xml',
			'proper_filename' => false,
		);
	}
	return $data;
}

/** Ön ayar klasöründen gelen dosya için SVG yüklemesini aç/kapat. */
function flxk_media_allow_svg( $on ) {
	if ( $on ) {
		add_filter( 'upload_mimes', 'flxk_media_svg_mimes' );
		add_filter( 'wp_check_filetype_and_ext', 'flxk_media_svg_check', 10, 3 );
	} else {
		remove_filter( 'upload_mimes', 'flxk_media_svg_mimes' );
		remove_filter( 'wp_check_filetype_and_ext', 'flxk_media_svg_check', 10 );
	}
}

/** Medya tanımının ön ayar klasöründeki dosyası (URL'li medyada boş). */
function flxk_media_source( $def, $dir ) {
	$def = is_array( $def ) ? $def : array( 'file' => $def );
	if ( empty( $def['file'] ) || ! $dir ) {
		return '';
	}
	return (string) flxk_safe_path( $dir, (string) $def['file'] );
}

/** Ekin sitedeki özgün dosyasının md5'i (dosya yoksa boş). */
function flxk_media_disk_hash( $id ) {
	$file = function_exists( 'wp_get_original_image_path' ) ? wp_get_original_image_path( $id ) : '';
	$file = $file ? $file : get_attached_file( $id, true );
	return ( $file && is_file( $file ) ) ? (string) md5_file( $file ) : '';
}

/**
 * Ön ayar dosyası değişmiş medyayı yeniler. Ek aynı kalır (ID değişmez, profil/site simgesi/sayfalar bağlı kalır),
 * dosya yeni adla yüklenir (önbellekler eski dosyayı göstermez), eski dosya geri alma için diskte kalır.
 *
 * @return array|WP_Error geri alma kaydı
 */
function flxk_media_replace( $id, $def, $dir ) {
	$path = flxk_media_source( $def, $dir );
	if ( ! $path ) {
		/* translators: %s: dosya */
		return new WP_Error( 'media', sprintf( __( 'Media file missing: %s', 'flx-setup' ), is_array( $def ) ? (string) ( $def['file'] ?? '' ) : (string) $def ) );
	}
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$backup = array(
		'id'   => (int) $id,
		'file' => (string) get_attached_file( $id, true ),
		'meta' => wp_get_attachment_metadata( $id ),
		'mime' => (string) get_post_mime_type( $id ),
		'hash' => (string) get_post_meta( $id, '_flxk_media_hash', true ),
	);
	$tmp = wp_tempnam( basename( $path ) );
	copy( $path, $tmp );
	flxk_media_allow_svg( true );
	$upload = array(
		'name'     => basename( $path ),
		'tmp_name' => $tmp,
	);
	$file   = wp_handle_sideload( $upload, array( 'test_form' => false ) );
	flxk_media_allow_svg( false );
	if ( ! empty( $file['error'] ) || empty( $file['file'] ) ) {
		@unlink( $tmp ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		/* translators: %s: dosya */
		return new WP_Error( 'media', (string) ( $file['error'] ?? sprintf( __( 'Media file missing: %s', 'flx-setup' ), basename( $path ) ) ) );
	}
	update_attached_file( $id, $file['file'] );
	wp_update_post(
		array(
			'ID'             => (int) $id,
			'post_mime_type' => (string) $file['type'],
		)
	);
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $file['file'] ) );
	update_post_meta( $id, '_flxk_media_hash', (string) md5_file( $path ) );
	clean_attachment_cache( $id );
	return $backup;
}

/** Geri al: medyanın önceki dosyasına dön (dosya hâlâ diskteyse). */
function flxk_media_restore( array $old ) {
	$id = (int) ( $old['id'] ?? 0 );
	if ( ! $id || empty( $old['file'] ) || ! is_file( $old['file'] ) ) {
		return false;
	}
	update_attached_file( $id, $old['file'] );
	wp_update_post(
		array(
			'ID'             => $id,
			'post_mime_type' => (string) ( $old['mime'] ?? '' ),
		)
	);
	wp_update_attachment_metadata( $id, is_array( $old['meta'] ?? null ) ? $old['meta'] : array() );
	if ( ! empty( $old['hash'] ) ) {
		update_post_meta( $id, '_flxk_media_hash', $old['hash'] );
	} else {
		delete_post_meta( $id, '_flxk_media_hash' );
	}
	clean_attachment_cache( $id );
	return true;
}

/* ---------- Plan ---------- */

/**
 * Bir hedefin durumunu belirler.
 *
 * @param array $st     ön ayarın durumu
 * @param array $opts   mode (apply|fill), force (true ya da hedef listesi)
 */
function flxk_decide( $preset_id, $target, $exists, $cur, $new, array $st, array $opts, $same = null ) {
	$same = null === $same ? ( $exists && flxk_hash( $cur ) === flxk_hash( $new ) ) : $same;
	$op   = array(
		'target' => $target,
		'old'    => $exists ? $cur : null,
		'new'    => $new,
	);
	list( $other ) = flxk_owner_of( $target, $preset_id );
	if ( $other ) {
		$op['conflict'] = $other;
	}
	$force = ! empty( $opts['force'] ) && ( true === $opts['force'] || in_array( $target, (array) $opts['force'], true ) );
	if ( $same ) {
		$op['status'] = 'same';
	} elseif ( isset( $st['owned'][ $target ] ) ) {
		$cur_hash = flxk_hash( $exists ? $cur : FLXK_ABSENT );
		// Başka bir ön ayarın yazdığı değer panelden elle değiştirilmiş sayılmaz.
		$by_other     = $other && $cur_hash === flxk_owner_of( $target, $preset_id )[1];
		$op['status'] = ( $cur_hash !== $st['owned'][ $target ] && ! $by_other && ! $force ) ? 'manual' : 'change';
	} elseif ( ! $exists || flxk_is_empty( $cur ) ) {
		$op['status'] = 'add';
	} elseif ( 'fill' === ( $opts['mode'] ?? 'apply' ) && ! $force ) {
		$op['status'] = 'keep';
	} else {
		$op['status'] = 'change';
	}
	$op['apply'] = in_array( $op['status'], array( 'add', 'change' ), true );
	return $op;
}

/**
 * Şablonun (ya da yamanın) siteye etkisini çıkarır. Hiçbir şey yazmaz.
 *
 * @param array $opts mode, force, only; pages (sayfa seçimi, flxk_pages_choice), whole (belge sitenin tamamını tarif
 *                    eder: ön ayarın tabanı; migration ve yama yalnız andığı bölümlere dokunur)
 * @return array{ops: array, warnings: string[]}
 */
function flxk_plan( $preset_id, array $p, array $opts = array() ) {
	$st   = flxk_state( $preset_id );
	$p    = flxk_without_skipped( $p, $opts );
	$ctx  = flxk_context( $p, $preset_id, $opts );
	$ctx['plan'] = true;
	$ops  = array();
	$warn = array();

	foreach ( (array) ( $p['media'] ?? array() ) as $key => $def ) {
		$id                              = flxk_media_find( $preset_id . ':' . $key );
		$ctx['refs']['media'][ $key ] = $id;
		// Ön ayardaki dosya değiştiyse (yeni logo vb.) aynı ek yenilenir; dosyası elle değiştirilmişse dokunulmaz.
		$src    = $id ? flxk_media_source( $def, $p['dir'] ?? ( $ctx['dir'] ?? '' ) ) : '';
		$disk   = $src ? flxk_media_disk_hash( $id ) : '';
		$stored = $src ? (string) get_post_meta( $id, '_flxk_media_hash', true ) : '';
		$same   = (bool) $id && ( ! $src || ( $stored ? $stored : $disk ) === md5_file( $src ) );
		$op                              = flxk_decide( $preset_id, 'media:' . $key, (bool) $id, $id ? 'id:' . $id : null, basename( (string) ( is_array( $def ) ? ( $def['file'] ?? ( $def['url'] ?? '' ) ) : $def ) ), $st, $opts, $same );
		if ( $id && ! $same ) {
			$force        = ! empty( $opts['force'] ) && ( true === $opts['force'] || in_array( 'media:' . $key, (array) $opts['force'], true ) );
			$op['status'] = ( $stored && '' !== $disk && $disk !== $stored && ! $force ) ? 'manual' : 'change';
			$op['apply']  = 'change' === $op['status'];
		}
		$op                             += array(
			'section' => 'media',
			'def'     => $def,
		);
		$ops[]                           = $op;
	}

	foreach ( (array) ( $opts['stand_in'] ?? array() ) as $type => $ids ) { // Önizleme: henüz olmayan sayfa ve görsellerin yerine geçenler.
		foreach ( (array) $ids as $key => $id ) {
			$ctx['refs'][ $type ][ $key ] = $id;
		}
	}

	$all       = flxk_profile_all();
	$effective = $all;
	foreach ( flxk_flatten( (array) ( $p['profile'] ?? array() ) ) as $path => $v ) {
		$cur = flxk_path_get( $all, $path, FLXK_ABSENT );
		$new = flxk_resolve( $v, $ctx );
		$op  = flxk_decide( $preset_id, 'profile:' . $path, FLXK_ABSENT !== $cur, FLXK_ABSENT === $cur ? null : $cur, $new, $st, $opts ) + array( 'section' => 'profile' );
		if ( $op['apply'] ) {
			$effective = flxk_path_set( $effective, $path, $v );
		}
		$ops[] = $op;
	}
	$ctx['profile'] = $effective; // Metinlerdeki {profile.*}: korunan değer sitedekidir, ön ayarınki değil.

	$imp   = flxk_importers();
	$items = array_merge( flxk_theme_items( $p ), (array) ( $p['content'] ?? array() ) );
	foreach ( $items as $item ) {
		$type = (string) ( $item['type'] ?? '' );
		$key  = (string) ( $item['key'] ?? '' );
		if ( ! isset( $imp[ $type ] ) ) {
			/* translators: %s: tür */
			$warn[] = sprintf( __( 'Content type "%s" does not exist on this site, skipped.', 'flx-setup' ), $type );
			continue;
		}
		if ( FLXK_Sections_Service::handles( $item ) ) {
			$part = FLXK_Sections_Service::plan( (string) $preset_id, $item, $ctx, $st, $opts );
			$ops  = array_merge( $ops, $part['ops'] );
			$warn = array_merge( $warn, $part['warnings'] );
			continue;
		}
		if ( flxk_own_blog( $item ) ) {
			continue;
		}
		$T        = $imp[ $type ];
		$resolved = flxk_resolve( $item, $ctx );
		$id       = (int) call_user_func( $T['find'], $resolved );
		$cur      = $id ? (array) call_user_func( $T['read'], $id ) : array();
		$new      = (array) call_user_func( $T['data'], $resolved );
		$same     = $id ? ( isset( $T['same'] ) ? (bool) call_user_func( $T['same'], $new, $cur ) : flxk_hash( $new ) === flxk_hash( $cur ) ) : false;
		$op       = flxk_decide( $preset_id, 'content:' . $type . ':' . $key, (bool) $id, $cur, $new, $st, $opts, $same );
		if ( 'navigation' === $type && ! $id && 'add' === $op['status'] && 'fill' === ( $opts['mode'] ?? 'apply' ) && flxk_site_has_menu() ) {
			$forced       = ! empty( $opts['force'] ) && ( true === $opts['force'] || in_array( $op['target'], (array) $opts['force'], true ) );
			$op['status'] = $forced ? 'add' : 'keep'; // Tema en yeni menüyü gösterir: sitenin kendi menüsü yerinde kalır.
			$op['apply']  = $forced;
		}
		$op      += array(
			'section' => 'content',
			'type'    => $type,
			'key'     => $key,
			'id'      => $id,
			'item'    => $item,
			'label'   => $T['label'] ?? $type,
		);
		foreach ( array( 'content' ) as $f ) {
			if ( isset( $new[ $f ] ) && is_string( $new[ $f ] ) && false !== strpos( $new[ $f ], '<!-- wp:' ) ) {
				foreach ( flxk_check_markup( $new[ $f ] ) as $w ) {
					$warn[] = $type . ':' . $key . ' · ' . $w;
				}
			}
		}
		$ops[] = $op;
	}

	foreach ( (array) ( $p['wp'] ?? array() ) as $name => $v ) {
		if ( ! flxk_option_allowed( $name ) ) {
			/* translators: %s: option */
			$warn[] = sprintf( __( '"%s" cannot be written, skipped.', 'flx-setup' ), $name );
			continue;
		}
		$exists = false !== get_option( $name, false );
		$cur    = flxk_option_value( $name );
		$new    = flxk_resolve( $v, $ctx );
		if ( flxk_ref_missing( $v, $new, $p ) ) {
			continue;
		}
		if ( 'WPLANG' === $name && '' !== $new && 'en_US' !== $new && ! in_array( $new, get_available_languages(), true ) ) {
			/* translators: %s: dil kodu */
			$warn[] = sprintf( __( 'The %s language pack is not installed; the site language was not set (Settings › General).', 'flx-setup' ), $new );
			continue;
		}
		$ops[]  = flxk_decide( $preset_id, 'wp:' . $name, $exists, $cur, $new, $st, $opts, $exists && (string) wp_json_encode( $cur ) === (string) wp_json_encode( $new ) || ( $exists && is_scalar( $cur ) && is_scalar( $new ) && (string) $cur === (string) $new ) ) + array( 'section' => 'wp' );
	}

	foreach ( (array) ( $p['settings'] ?? array() ) as $opt => $tree ) {
		if ( ! flxk_option_allowed( $opt ) || ! is_array( $tree ) ) {
			continue;
		}
		$stored = get_option( $opt, array() );
		$stored = is_array( $stored ) ? $stored : array();
		foreach ( flxk_flatten( $tree ) as $path => $v ) {
			if ( flxk_path_is_secret( $path ) ) {
				continue;
			}
			$w = flxk_settings_path_warning( $opt, $path );
			if ( $w ) {
				$warn[] = $w;
			}
			$cur   = flxk_path_get( $stored, $path, FLXK_ABSENT );
			$new   = flxk_resolve( $v, $ctx );
			if ( flxk_ref_missing( $v, $new, $p ) ) {
				continue;
			}
			$new   = flxk_is_keyed_list( $new ) && FLXK_ABSENT !== $cur ? flxk_merge( $cur, $new ) : $new;
			$same  = FLXK_ABSENT !== $cur && ( flxk_hash( $cur ) === flxk_hash( $new ) || ( is_scalar( $cur ) && is_scalar( $new ) && (string) $cur === (string) $new ) );
			$ops[] = flxk_decide( $preset_id, 'option:' . $opt . ':' . $path, FLXK_ABSENT !== $cur, FLXK_ABSENT === $cur ? null : $cur, $new, $st, $opts, $same ) + array(
				'section' => 'settings',
				'option'  => $opt,
				'path'    => $path,
			);
		}
	}

	flxk_tie_front( $ops );
	if ( isset( $opts['only'] ) ) {
		foreach ( $ops as &$op ) {
			$op['selected'] = in_array( $op['target'], (array) $opts['only'], true );
			$op['apply'] = $op['apply'] && $op['selected'];
		}
		unset( $op );
		// Seçilen bölümün sayfası da yazılır (yeni sayfa, değiştirilen sayfa).
		$parents = array();
		foreach ( $ops as $op ) {
			if ( $op['apply'] && false !== strpos( $op['target'], '#' ) ) {
				$parents[ strstr( $op['target'], '#', true ) ] = true;
			}
		}
		foreach ( $ops as &$op ) {
			if ( ! empty( $op['page'] ) && isset( $parents[ $op['target'] ] ) && ! $op['selected'] && in_array( $op['place'], array( 'new', 'replace' ), true ) ) {
				$op['selected'] = true;
				$op['apply']    = true;
			}
		}
		unset( $op );
		flxk_tie_front( $ops );
	}
	return array(
		'ops'      => $ops,
		'warnings' => array_values( array_unique( $warn ) ),
	);
}

/** Ana sayfa seçimiyle birlikte gelenler: tek başına yazılırsa sitenin ana sayfası boş ya da yanlış görünür. */
const FLXK_FRONT = array( 'wp:show_on_front', 'content:template:front-page' );

/** Ana sayfa ayarı yazılıyorsa düzeni ve "ana sayfa bir sayfa olsun" ayarı da yazılır, yazılmıyorsa onlar da kalır. */
function flxk_tie_front( array &$ops ) {
	$lead = null;
	foreach ( $ops as $op ) {
		if ( 'wp:page_on_front' === $op['target'] ) {
			$lead = $op;
		}
	}
	if ( null === $lead || 'same' === $lead['status'] ) {
		return;
	}
	foreach ( $ops as &$op ) {
		if ( ! in_array( $op['target'], FLXK_FRONT, true ) || 'same' === $op['status'] ) {
			continue;
		}
		$op['tied']  = true;
		$op['apply'] = $lead['apply'];
		if ( ! $lead['apply'] ) {
			$op['status'] = 'manual' === $lead['status'] ? 'manual' : 'keep';
		} elseif ( in_array( $op['status'], array( 'keep', 'manual' ), true ) ) {
			$op['status'] = 'change';
		}
		if ( isset( $lead['selected'] ) ) {
			$op['selected'] = $lead['selected'];
		}
	}
	unset( $op );
}

/** Plan özeti: durum => sayı. */
function flxk_plan_counts( array $plan ) {
	$c = array();
	foreach ( $plan['ops'] as $op ) {
		$c[ $op['status'] ] = ( $c[ $op['status'] ] ?? 0 ) + 1;
	}
	return $c;
}

/* ---------- Uygula ---------- */

/**
 * Şablonu (ya da yamayı) uygular, bir run kaydı döner.
 *
 * @param array $meta kind (base|migration|patch), title, source (panel|ai|mcp), migration
 * @return array|WP_Error run özeti
 */
function flxk_execute( $preset_id, array $p, array $opts = array(), array $meta = array() ) {
	$full_p = $p;
	if ( isset( $opts['only'] ) && ! $opts['only'] ) {
		return new WP_Error( 'selection', __( 'Select at least one change.', 'flx-setup' ) );
	}
	if ( isset( $opts['only'] ) ) {
		// Do not use an unchecked profile value when resolving selected content.
		$profile = array();
		foreach ( flxk_flatten( (array) ( $p['profile'] ?? array() ) ) as $path => $value ) {
			if ( in_array( 'profile:' . $path, $opts['only'], true ) ) {
				$profile = flxk_path_set( $profile, $path, $value );
			}
		}
		$p['profile'] = $profile;
		$check = flxk_plan( $preset_id, $p, $opts );
		$known = array_column( $check['ops'], 'target' );
		if ( array_diff( $opts['only'], $known ) ) {
			return new WP_Error( 'selection', __( 'The selected changes are no longer available. Refresh the preview.', 'flx-setup' ) );
		}
		$check_ctx = flxk_context( $p, $preset_id, $opts );
		$missing = array();
		foreach ( $check['ops'] as $op ) {
			if ( empty( $op['apply'] ) || ! empty( $op['page'] ) || isset( $op['part'] ) || 'navigation' === ( $op['type'] ?? '' ) ) {
				continue; // Bölümde ve menüde karşılığı olmayan bağlantı boş kalmaz, çıkar.
			}
			$values = array( $op['item'] ?? $op['new'] );
			array_walk_recursive( $values, static function ( $value ) use ( &$missing, &$check_ctx, $opts ) {
				if ( ! is_string( $value ) ) { return; }
				preg_match_all( '/(?:^@|(?:url|id):@)([a-z_]+):([A-Za-z0-9_\-\/]+)/', $value, $refs, PREG_SET_ORDER );
				foreach ( $refs as $ref ) {
					$target = 'media' === $ref[1] ? 'media:' . $ref[2] : 'content:' . $ref[1] . ':' . $ref[2];
					if ( ! flxk_ref_id( $ref[1], $ref[2], $check_ctx ) && ! in_array( $target, $opts['only'], true ) ) { $missing[] = $target; }
				}
			} );
		}
		if ( $missing ) {
			/* translators: %s: required preset targets */
			return new WP_Error( 'selection', sprintf( __( 'Also select the required items: %s', 'flx-setup' ), implode( ', ', array_unique( $missing ) ) ) );
		}
	}
	if ( ! empty( $opts['pages'] ) ) {
		$p = flxk_without_skipped( $p, $opts );
	}
	if ( isset( $p['wp']['page_on_front'] ) ) { // Adımlar ayrı ayrı planlanır: ana sayfayla gelenler burada belli olur.
		foreach ( flxk_plan( $preset_id, $p, $opts )['ops'] as $op ) {
			if ( empty( $op['tied'] ) ) {
				continue;
			}
			if ( $op['apply'] ) {
				$opts['only']  = isset( $opts['only'] ) ? array_merge( $opts['only'], array( $op['target'] ) ) : null;
				$opts['force'] = true === ( $opts['force'] ?? null ) ? true : array_merge( (array) ( $opts['force'] ?? array() ), array( $op['target'] ) );
			} elseif ( 'wp:show_on_front' === $op['target'] ) {
				unset( $p['wp']['show_on_front'] );
			} else {
				unset( $p['theme']['templates']['front-page'] );
			}
		}
	}
	$open = flxk_unfinished();
	if ( $open ) {
		return new WP_Error( 'unfinished', __( 'An earlier change was interrupted. Continue it or undo it first.', 'flx-setup' ), array( 'run' => (string) array_key_first( $open ) ) );
	}
	if ( ! flxk_lock() ) {
		return new WP_Error( 'busy', __( 'Another change is being applied right now. Try again in a few minutes.', 'flx-setup' ) );
	}
	$st = flxk_state( $preset_id ) + array(
		'owned'      => array(),
		'migrations' => array(),
		'runs'       => array(),
	);

	// Adımlar: medya, profil, yeni sayfaların taslakları, içerik; sonra wp ve ayarlar (yeni sayfaların ID'leri çözülsün).
	$todo = array();
	foreach ( array_keys( (array) ( $p['media'] ?? array() ) ) as $key ) {
		$todo[] = array( 'media', (string) $key );
	}
	if ( ! empty( $p['profile'] ) ) {
		$todo[] = array( 'profile', '' );
	}
	$items = array_values( array_merge( flxk_theme_items( $p ), (array) ( $p['content'] ?? array() ) ) );
	if ( array_filter( $items, array( 'FLXK_Sections_Service', 'handles' ) ) ) {
		$todo[] = array( 'shells', '' );
	}
	foreach ( array_keys( $items ) as $i ) {
		$todo[] = array( 'content', $i );
	}
	if ( ! empty( $p['wp'] ) ) {
		$todo[] = array( 'wp', '' );
	}
	foreach ( array_keys( (array) ( $p['settings'] ?? array() ) ) as $opt ) {
		$todo[] = array( 'settings', (string) $opt );
	}
	$run = array(
		'id'      => wp_generate_uuid4(),
		'preset'  => $preset_id,
		'kind'    => $meta['kind'] ?? 'base',
		'title'   => $meta['title'] ?? '',
		'source'  => $meta['source'] ?? 'panel',
		'mig'     => $meta['migration'] ?? '',
		'patch'   => $meta['patch'] ?? '',
		'backup'  => array(),
		'created' => array(),
		'written' => array(),
		'owned'   => array(),
		'pages'   => array(),
		'errors'  => array(),
		'job'     => array(
			'doc'    => $p,
			'full'   => isset( $opts['only'] ) ? $full_p : null,
			'items'  => $items,
			'opts'   => array_intersect_key( $opts, array_flip( array( 'mode', 'force', 'only', 'pages', 'whole' ) ) ) + array(
				'slugs' => flxk_context( $p, '', $opts )['slugs'],
				'own'   => $opts['own'] ?? flxk_own_pages( $p ),
			),
			'auto'   => ! empty( $meta['auto'] ),
			'tries'  => 0,
			'todo'   => $todo,
			'done'   => 0,
			'counts' => array(),
		),
	);
	$st['runs'][]     = $run['id'];
	$st['applied_at'] = $st['applied_at'] ?? current_time( 'mysql' );
	if ( ! empty( $meta['variant'] ) ) {
		$st['variant'] = (string) $meta['variant'];
	}
	flxk_save_run( $run );
	flxk_save_state( $preset_id, $st );
	flxk_mark_unfinished( $run );
	$res = flxk_run_steps( $run, (float) ( $opts['budget'] ?? 0 ) );
	flxk_unlock();
	return $res;
}

/* ---------- Adım adım çalıştırma ---------- */

/** Aynı anda tek çalıştırma. İstek ölürse kapanışta bırakılır, süreç öldürülürse 10 dakikada düşer. */
function flxk_lock() {
	require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';
	if ( ! WP_Upgrader::create_lock( 'flxk_run', 10 * MINUTE_IN_SECONDS ) ) {
		return false;
	}
	$GLOBALS['flxk_locked'] = true;
	register_shutdown_function(
		static function () {
			if ( ! empty( $GLOBALS['flxk_locked'] ) ) {
				flxk_unlock();
			}
		}
	);
	return true;
}

function flxk_unlock() {
	$GLOBALS['flxk_locked'] = false;
	WP_Upgrader::release_lock( 'flxk_run' );
}

function flxk_save_run( array $run ) {
	update_option( 'flxk_run_' . $run['id'], $run, false );
}

/** Yarıda kalmış çalıştırmalar: [ run => { preset, title, kind, at, auto } ]. */
function flxk_unfinished() {
	$u = get_option( 'flxk_unfinished', array() );
	return is_array( $u ) ? $u : array();
}

/** Çalıştırmayı bitmemiş diye işaretler; $done ise işareti kaldırır. */
function flxk_mark_unfinished( array $run, $done = false ) {
	$all = flxk_unfinished();
	unset( $all[ $run['id'] ] );
	if ( ! $done ) {
		$all[ $run['id'] ] = array(
			'preset' => $run['preset'],
			'title'  => $run['title'],
			'kind'   => $run['kind'],
			'at'     => time(),
			'auto'   => ! empty( $run['job']['auto'] ),
			'done'   => (int) ( $run['job']['done'] ?? 0 ),
			'left'   => count( (array) ( $run['job']['todo'] ?? array() ) ),
		);
	}
	update_option( 'flxk_unfinished', $all, false );
}

/**
 * Yarıda kalan çalıştırmayı sürdürür.
 *
 * @param float $budget saniye; 0 = bitene kadar
 * @return array|WP_Error özet; bitmediyse 'finished' => false
 */
function flxk_run_continue( $run_id, $budget = 0.0 ) {
	if ( ! flxk_lock() ) {
		return new WP_Error( 'busy', __( 'Another change is being applied right now. Try again in a few minutes.', 'flx-setup' ) );
	}
	$run = flxk_run( $run_id );
	if ( ! $run || empty( $run['job'] ) ) {
		flxk_unlock();
		return new WP_Error( 'run', __( 'Record not found.', 'flx-setup' ) );
	}
	++$run['job']['tries'];
	$res = flxk_run_steps( $run, (float) $budget );
	flxk_unlock();
	return $res;
}

/** Sıradaki adımları yapar. Her adımdan sonra run ve durum kaydedilir. */
function flxk_run_steps( array $run, $budget ) {
	$start = microtime( true );
	while ( $run['job']['todo'] ) {
		list( $kind, $what ) = $run['job']['todo'][0];
		$st                  = flxk_state( $run['preset'] );
		flxk_run_step( $run, $st, (string) $kind, $what );
		array_shift( $run['job']['todo'] );
		++$run['job']['done'];
		unset( $run['doing'] );
		flxk_save_state( $run['preset'], $st );
		flxk_save_run( $run );
		if ( $budget && $run['job']['todo'] && microtime( true ) - $start >= $budget ) {
			flxk_mark_unfinished( $run );
			return array(
				'run'      => $run['id'],
				'preset'   => $run['preset'],
				'finished' => false,
				'done'     => $run['job']['done'],
				'total'    => $run['job']['done'] + count( $run['job']['todo'] ),
				'written'  => count( $run['written'] ),
				'counts'   => $run['job']['counts'],
				'errors'   => $run['errors'],
			);
		}
	}
	return flxk_run_finish( $run );
}

/** Tek adım: belgenin o parçası yeniden planlanır (site bu arada değişmiş olabilir) ve yazılır. */
function flxk_run_step( array &$run, array &$st, $kind, $what ) {
	$p    = $run['job']['doc'];
	$opts = $run['job']['opts'];
	$part = array_intersect_key( $p, array( 'format' => 1, 'dir' => 1, '_site' => 1 ) );
	switch ( $kind ) {
		case 'media':
			$part['media'] = array( $what => $p['media'][ $what ] );
			break;
		case 'profile':
			$part['profile'] = $p['profile'];
			break;
		case 'shells':
			$ctx = flxk_context( $part, $run['preset'], $opts );
			FLXK_Sections_Service::shells( (string) $run['preset'], $run['job']['items'], $ctx, $run, $st, $opts );
			foreach ( $run['pages'] as $t => $entry ) { // "Yeni sayfa" seçimi artık belli bir sayfadır.
				if ( ! empty( $entry['created'] ) && 0 === strpos( $t, 'content:page:' ) ) {
					$run['job']['opts']['pages'][ substr( $t, 13 ) ] = array(
						'mode' => 'update',
						'id'   => (int) $entry['id'],
					);
				}
			}
			return;
		case 'content':
			$part['content'] = array( $run['job']['items'][ $what ] );
			break;
		case 'wp':
			$part['wp'] = $p['wp'];
			break;
		case 'settings':
			$part['settings'] = array( $what => $p['settings'][ $what ] );
			break;
	}
	$plan = flxk_plan( $run['preset'], $part, $opts );
	foreach ( flxk_plan_counts( $plan ) as $status => $n ) {
		$run['job']['counts'][ $status ] = ( $run['job']['counts'][ $status ] ?? 0 ) + $n;
	}
	$ctx = flxk_context( $part, $run['preset'], $opts );
	flxk_execute_ops( $plan['ops'], $part, $ctx, $run, $st );
}

/** Çalıştırmayı kapatır: durum, kalan sayısı, geçmiş, önbellek. */
function flxk_run_finish( array $run ) {
	$preset_id        = $run['preset'];
	$job              = $run['job'];
	$p                = $job['doc'];
	$opts             = $job['opts'];
	$st               = flxk_state( $preset_id );
	$st['updated_at'] = current_time( 'mysql' );
	if ( ! empty( $p['version'] ) ) {
		$st['ver'] = (string) $p['version'];
		if ( 'base' === $run['kind'] ) {
			$st['content_ver'] = (string) $p['version'];
		}
	}
	flxk_save_state( $preset_id, $st );
	$remaining = 0;
	if ( isset( $opts['only'] ) ) {
		$after = flxk_plan( $preset_id, (array) $job['full'], array( 'mode' => $opts['mode'] ?? 'apply' ) + array_intersect_key( $opts, array( 'pages' => 1, 'whole' => 1 ) ) );
		foreach ( $after['ops'] as $op ) {
			if ( 'same' !== $op['status'] ) {
				++$remaining;
			}
		}
	}
	if ( 'migration' === $run['kind'] && ! empty( $run['mig'] ) && ! $remaining ) {
		$st['migrations'][ $run['mig'] ] = array(
			'at'     => current_time( 'mysql' ),
			'status' => 'applied',
		);
		if ( empty( $st['content_ver'] ) && array_filter( (array) ( $p['content'] ?? array() ), array( 'FLXK_Sections_Service', 'handles' ) ) ) {
			// Sayfalar bölümlere geçti: sonraki sürümlerin metinleri artık "Yenilikleri gör" ile sunulur.
			$st['content_ver'] = (string) ( flxk_get_preset( $preset_id )['version'] ?? '' );
		}
		flxk_save_state( $preset_id, $st );
	}
	if ( ! empty( $run['patch'] ) ) {
		$all = flxk_patches();
		if ( isset( $all[ $run['patch'] ] ) ) {
			$all[ $run['patch'] ]['status'] = $remaining ? 'pending' : 'applied';
			$all[ $run['patch'] ]['run']    = $run['id'];
			flxk_save_patches( $all );
		}
	}
	unset( $run['job'] );
	flxk_save_run( $run );
	flxk_mark_unfinished( $run, true );

	$summary = array(
		'run'       => $run['id'],
		'preset'    => $preset_id,
		'kind'      => $run['kind'],
		'title'     => $run['title'],
		'source'    => $run['source'],
		'written'   => count( $run['written'] ),
		'counts'    => $job['counts'],
		'errors'    => $run['errors'],
		'remaining' => $remaining,
	);
	flxk_log( $summary );
	if ( function_exists( 'wp_cache_flush' ) ) {
		wp_cache_flush();
	}
	do_action( 'flxk_applied', $preset_id, $summary );
	do_action( 'litespeed_purge_all' );
	return $summary + array( 'finished' => true );
}

/** Kendiliğinden başlayan (güncelleme sonrası) çalıştırma yarıda kaldıysa sürdürür: 2 dakika sonra, en çok 3 kez. */
add_action( 'admin_init', 'flxk_resume_auto', 4 );
function flxk_resume_auto() {
	if ( wp_doing_ajax() || ! current_user_can( flxk_cap() ) ) {
		return;
	}
	foreach ( flxk_unfinished() as $id => $u ) {
		if ( empty( $u['auto'] ) || time() - (int) $u['at'] < 2 * MINUTE_IN_SECONDS ) {
			continue;
		}
		$run = flxk_run( $id );
		if ( $run && (int) ( $run['job']['tries'] ?? 0 ) < 3 ) {
			flxk_run_continue( $id );
		}
		return;
	}
}

/** Plan adımlarını uygular; run ve durum kaydını günceller. */
function flxk_execute_ops( array $ops, array $p, array &$ctx, array &$run, array &$st ) {
	$profile_dirty = false;
	$profile       = flxk_profile_all();
	$options       = array();
	$pages         = array();
	$back_up       = static function ( $t, $old ) use ( &$run ) {
		if ( ! isset( $run['backup'][ $t ] ) ) { // Yarıda kalıp yinelenen adım ilk yedeği ezmez.
			$run['backup'][ $t ] = $old;
		}
	};

	foreach ( $ops as $op ) {
		$t = $op['target'];
		if ( ! empty( $op['page'] ) || isset( $op['part'] ) ) {
			$pages[ explode( '#', $t )[0] ][] = $op; // Bölümler sayfasıyla birlikte, tek kayıtta yazılır.
			continue;
		}
		if ( 'same' === $op['status'] && ( ! isset( $op['selected'] ) || $op['selected'] ) ) {
			// Reconcile older importer shapes only when the full current value matches the preset.
			$st['owned'][ $t ] = flxk_target_hash( $t );
		}
		if ( 'content' === $op['section'] && $op['id'] ) {
			$ctx['refs'][ $op['type'] ][ $op['key'] ] = $op['id'];
		}
		if ( 'media' === $op['section'] && preg_match( '/^id:(\d+)$/', (string) $op['old'], $m ) ) {
			$ctx['refs']['media'][ substr( $t, 6 ) ] = (int) $m[1];
		}
		if ( empty( $op['apply'] ) ) {
			continue;
		}
		switch ( $op['section'] ) {
			case 'profile':
				$path                 = substr( $t, 8 );
				$new                  = flxk_resolve( flxk_path_get( (array) $p['profile'], $path ), $ctx );
				$profile              = flxk_path_set( $profile, $path, $new );
				$back_up( $t, null === $op['old'] ? FLXK_ABSENT : $op['old'] );
				$run['written'][ $t ] = flxk_hash( $new );
				$profile_dirty        = true;
				break;

			case 'media':
				$key = substr( $t, 6 );
				if ( preg_match( '/^id:(\d+)$/', (string) $op['old'], $m ) ) {
					$bk = flxk_media_replace( (int) $m[1], $op['def'], $p['dir'] ?? '' );
					if ( is_wp_error( $bk ) ) {
						$run['errors'][] = $t . ': ' . $bk->get_error_message();
						break;
					}
					$back_up( $t, $bk );
					$run['written'][ $t ] = flxk_hash( 'media' );
					break;
				}
				$id  = flxk_media_import( $key, $op['def'], $p['dir'] ?? '', $ctx['preset'] ?? '' );
				if ( is_wp_error( $id ) ) {
					$run['errors'][] = $t . ': ' . $id->get_error_message();
					break;
				}
				$ctx['refs']['media'][ $key ]      = $id;
				$run['created'][ 'media:' . $key ] = $id;
				$run['written'][ $t ]              = flxk_hash( 'media' );
				break;

			case 'content':
				$T    = flxk_importers()[ $op['type'] ];
				$item = flxk_resolve( $op['item'], $ctx );
				$post = $op['id'] && in_array( $op['type'], array( 'page', 'post', 'navigation', 'template', 'part', 'styles' ), true );
				$revs = $post ? FLXK_Sections_Service::revision_ids( (int) $op['id'] ) : array();
				if ( $op['id'] ) {
					$back_up(
						$t,
						array(
							'id'   => (int) $op['id'],
							'data' => $op['old'],
							'snap' => $post ? FLXK_Sections_Service::snapshot( (int) $op['id'] ) : array(),
						)
					);
				}
				$run['doing'] = $t;
				flxk_save_run( $run );
				$id = call_user_func( $T['save'], $item, (int) $op['id'] );
				if ( is_wp_error( $id ) ) {
					$run['errors'][] = $t . ': ' . $id->get_error_message();
					break;
				}
				$ctx['refs'][ $op['type'] ][ $op['key'] ] = (int) $id;
				if ( ! $op['id'] ) {
					$run['created'][ $op['type'] . ':' . $op['key'] ] = (int) $id;
				} elseif ( $post ) {
					$run['backup'][ $t ]['revs'] = array_values( array_diff( FLXK_Sections_Service::revision_ids( (int) $id ), $revs ) );
				}
				$run['written'][ $t ] = flxk_hash( call_user_func( $T['read'], (int) $id ) );
				break;

			case 'wp':
				$name                 = substr( $t, 3 );
				$new                  = flxk_resolve( $p['wp'][ $name ], $ctx );
				$back_up( $t, null === $op['old'] ? FLXK_ABSENT : $op['old'] );
				flxk_save_run( $run );
				update_option( $name, $new );
				$run['written'][ $t ] = flxk_target_hash( $t );
				break;

			case 'settings':
				$opt = $op['option'];
				if ( ! isset( $options[ $opt ] ) ) {
					$cur             = get_option( $opt, array() );
					$options[ $opt ] = is_array( $cur ) ? $cur : array();
				}
				$new = flxk_resolve( flxk_path_get( (array) $p['settings'][ $opt ], $op['path'] ), $ctx );
				$old = flxk_path_get( $options[ $opt ], $op['path'], FLXK_ABSENT );
				if ( flxk_is_keyed_list( $new ) && FLXK_ABSENT !== $old ) {
					$new = flxk_merge( $old, $new );
				}
				$back_up( $t, $old );
				$options[ $opt ]      = flxk_path_set( $options[ $opt ], $op['path'], $new );
				$run['written'][ $t ] = flxk_hash( $new );
				break;
		}
	}

	foreach ( $pages as $group ) {
		FLXK_Sections_Service::write( (string) $run['preset'], $group, $ctx, $run, $st );
	}
	if ( $profile_dirty || $options ) {
		foreach ( $profile_dirty ? array_merge( array( 'flx_profile' ), array_keys( $options ) ) : array_keys( $options ) as $opt ) {
			if ( false === get_option( $opt, false ) ) {
				$run['fresh'][ $opt ] = true; // Kayıt hiç yoktu: geri alınca boş kalırsa silinir.
			}
		}
		flxk_save_run( $run );
	}
	if ( $profile_dirty ) {
		update_option( 'flx_profile', $profile );
	}
	foreach ( $options as $opt => $val ) {
		$before = get_option( $opt, array() );
		update_option( $opt, $val );
		flxk_guard_option( $opt, is_array( $before ) ? $before : array(), $run['written'] );
		do_action( 'flxk_option_written', $opt, get_option( $opt ) );
	}
	foreach ( $ops as $op ) {
		$t = $op['target'];
		if ( ! empty( $op['page'] ) || isset( $op['part'] ) || ! isset( $run['written'][ $t ] ) || empty( $op['apply'] ) ) {
			continue;
		}
		$h = $run['written'][ $t ];
		if ( 0 === strpos( $t, 'option:' ) || 0 === strpos( $t, 'profile:' ) ) {
			$h                    = flxk_target_hash( $t ); // Eklentinin sanitize sonrası kaydettiği hal.
			$run['written'][ $t ] = $h;
		}
		if ( isset( $st['owned'][ $t ] ) && ! isset( $run['owned'][ $t ] ) ) {
			$run['owned'][ $t ] = $st['owned'][ $t ]; // Geri alınca önceki çalıştırmanın sahipliği döner.
		}
		$st['owned'][ $t ] = isset( $p['_site'][ substr( $t, 8 ) ] ) && 0 === strpos( $t, 'profile:' ) ? 'site' : $h; // Sitenin kendi bilgisi: ön ayar sonra ezmez.
		flxk_release_owners( $t, $run['preset'] ?? '' ); // Son yazan sahip olur; diğer ön ayarda sahte "elle değiştirilmiş" çıkmaz.
	}
}

/** Hedefi başka ön ayarların sahipliğinden çıkarır (son yazan tek sahiptir). */
function flxk_release_owners( $target, $except ) {
	foreach ( flxk_state() as $id => $other ) {
		if ( $id !== $except && isset( $other['owned'][ $target ] ) ) {
			unset( $other['owned'][ $target ] );
			flxk_save_state( $id, $other );
		}
	}
}

/**
 * Ön ayarı ilk kez uygular: taban + o anki tüm migration'lar.
 *
 * @param string $mode apply | fill
 * @param array  $more pages (sayfa seçimi), variant (başlangıç), site (sitenin kendi bilgileri: yol => değer),
 *                     budget (saniye; dolunca kalan adımlar flxk_run_continue ile sürer), auto
 */
function flxk_apply_preset( $id, $mode = 'apply', $force = array(), $only = null, array $more = array() ) {
	$variant = (string) ( $more['variant'] ?? '' );
	$p       = flxk_get_preset( $id, $variant );
	if ( ! $p ) {
		return new WP_Error( 'preset', __( 'Preset not found.', 'flx-setup' ) );
	}
	$res = flxk_execute(
		$id,
		flxk_with_site_details( flxk_base_of( $p ), (array) ( $more['site'] ?? array() ) ),
		array(
			'mode'   => $mode,
			'force'  => $force,
			'only'   => $only,
			'pages'  => (array) ( $more['pages'] ?? array() ),
			'budget' => (float) ( $more['budget'] ?? 0 ),
			'whole'  => true,
		),
		array(
			'kind'    => 'base',
			'title'   => $p['name'],
			'variant' => (string) ( $p['variant'] ?? '' ),
			'auto'    => ! empty( $more['auto'] ),
		)
	);
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	$st = flxk_state( $id );
	if ( empty( $st['mode'] ) ) {
		$st['mode'] = $mode;
	}
	if ( null !== $only ) {
		flxk_save_state( $id, $st );
		return $res; // A selected-only apply never runs unchecked migrations.
	}
	// İlk kurulumda mevcut migration'lar tabanın parçası sayılır: sırayla uygulanır.
	foreach ( (array) ( $p['migrations'] ?? array() ) as $m ) {
		if ( empty( $m['id'] ) || isset( $st['migrations'][ $m['id'] ] ) || flxk_unfinished() ) {
			continue;
		}
		$need = flxk_inactive_plugins( (array) ( $m['requires'] ?? array() ) );
		if ( $need ) {
			// Gereken eklenti şimdi kurulup etkinleşir; migration bekleyenlerde kalır ("auto" ise sonraki istekte uygulanır).
			flxk_install_plugins( $need );
			continue;
		}
		flxk_apply_migration( $id, $m['id'], array( 'mode' => $mode ) );
	}
	flxk_save_state( $id, flxk_state( $id ) + $st );
	return $res;
}

/**
 * Sitenin kendi bilgileri (ad, telefon, sosyal hesaplar…) ön ayarın profilinin yerine geçer: yol => değer.
 * Motor bunları kullanıcının sayar; ön ayar güncellemeleri ezmez.
 */
function flxk_with_site_details( array $p, array $site ) {
	foreach ( $site as $path => $value ) {
		$p['profile']                  = flxk_path_set( (array) ( $p['profile'] ?? array() ), (string) $path, $value );
		$p['_site'][ (string) $path ] = true;
	}
	return $p;
}

function flxk_migration( $id, $mig_id ) {
	$p = flxk_get_preset( $id );
	foreach ( (array) ( $p['migrations'] ?? array() ) as $m ) {
		if ( ( $m['id'] ?? '' ) === $mig_id ) {
			return $m + array(
				'format' => FLXK_FORMAT,
				'dir'    => $p['dir'] ?? '',
			);
		}
	}
	return null;
}

/** Bekleyen migration'lar (ön ayar uygulanmışsa). */
function flxk_pending_migrations( $id ) {
	$p  = flxk_get_preset( $id );
	$st = flxk_state( $id );
	if ( ! $p || ! $st ) {
		return array();
	}
	$out = array();
	foreach ( (array) ( $p['migrations'] ?? array() ) as $m ) {
		if ( ! empty( $m['id'] ) && ! isset( $st['migrations'][ $m['id'] ] ) ) {
			$out[] = $m;
		}
	}
	return $out;
}

function flxk_apply_migration( $id, $mig_id, array $opts = array() ) {
	$m = flxk_migration( $id, $mig_id );
	if ( ! $m ) {
		return new WP_Error( 'migration', __( 'Migration not found.', 'flx-setup' ) );
	}
	$need = flxk_unmet( (array) ( $m['requires'] ?? array() ) );
	if ( $need ) {
		/* translators: %s: plugin and theme names with the version needed, separated by commas */
		return new WP_Error( 'requirements', sprintf( __( 'This update needs the following, active and up to date: %s. Update them in FluxWP Panel › Packages, then try again.', 'flx-setup' ), implode( ', ', $need ) ) );
	}
	return flxk_execute(
		$id,
		$m,
		$opts + array( 'mode' => 'apply' ),
		array(
			'kind'      => 'migration',
			'title'     => (string) ( $m['title'] ?? $mig_id ),
			'migration' => $mig_id,
			'auto'      => ! empty( $opts['auto'] ),
		)
	);
}

function flxk_skip_migration( $id, $mig_id ) {
	$st                          = flxk_state( $id );
	$st['migrations'][ $mig_id ] = array(
		'at'     => current_time( 'mysql' ),
		'status' => 'skipped',
	);
	flxk_save_state( $id, $st );
	flxk_log(
		array(
			'preset' => $id,
			'kind'   => 'skip',
			'title'  => $mig_id,
		)
	);
}

/** "requires.plugins" listesinden etkin olmayan eklenti slug'ları ("flx-wiki>=0.1" gibi sürüm eki atılır). */
function flxk_inactive_plugins( array $req ) {
	$active = array();
	foreach ( (array) get_option( 'active_plugins', array() ) as $b ) {
		$active[ dirname( $b ) ] = true;
	}
	$out = array();
	foreach ( (array) ( $req['plugins'] ?? array() ) as $r ) {
		$slug = preg_replace( '/[<>=].*$/', '', (string) $r );
		if ( '' !== $slug && empty( $active[ $slug ] ) ) {
			$out[] = $slug;
		}
	}
	return $out;
}

/**
 * Bir migration'ın "requires" listesinden karşılanmayanlar, okunur adla: etkin olmayan ya da istenen sürümden eski
 * eklentiler ("plugins": ["flx-blocks>=0.6.0"]) ve tema ("theme": "fluxwp>=0.11.0"). Yalnız ">=" sürüm eki bilinir.
 *
 * @return string[] ör. array( 'Flux Blocks 0.6.0' )
 */
function flxk_unmet( array $req ) {
	$active = array();
	foreach ( (array) get_option( 'active_plugins', array() ) as $file ) {
		$active[ dirname( $file ) ] = WP_PLUGIN_DIR . '/' . $file;
	}
	$out = array();
	foreach ( (array) ( $req['plugins'] ?? array() ) as $need ) {
		list( $slug, $min ) = array_map( 'trim', explode( '>=', (string) $need, 2 ) ) + array( 1 => '' );
		if ( '' === $slug ) {
			continue;
		}
		$path = $active[ $slug ] ?? '';
		$data = '' !== $path && is_readable( $path ) ? get_file_data( $path, array( 'name' => 'Plugin Name', 'version' => 'Version' ) ) : array();
		if ( ! $data || ( '' !== $min && version_compare( $data['version'], $min, '<' ) ) ) {
			$out[] = trim( ( ! empty( $data['name'] ) ? $data['name'] : $slug ) . ' ' . $min );
		}
	}
	list( $slug, $min ) = array_map( 'trim', explode( '>=', (string) ( $req['theme'] ?? '' ), 2 ) ) + array( 1 => '' );
	if ( '' !== $slug ) {
		$theme = wp_get_theme( get_template() );
		if ( get_template() !== $slug || ( '' !== $min && version_compare( (string) $theme->get( 'Version' ), $min, '<' ) ) ) {
			$out[] = trim( ( get_template() === $slug ? (string) $theme->get( 'Name' ) : $slug ) . ' ' . $min );
		}
	}
	return $out;
}

/**
 * Eksik eklentileri FluxWP Panel'in paket kurucusuyla kurar ve etkinleştirir (gerekli eklentileriyle birlikte;
 * FluxWP paketi güncelleme sunucusundan, diğerleri wordpress.org'dan). Yeni etkinleşen eklentinin init kancaları
 * bir sonraki istekte çalışır; içerik ondan sonra yazılmalı.
 *
 * @return array{ok: bool, lines: array} lines: {ok, text}
 */
function flxk_install_plugins( array $slugs ) {
	$lines = array();
	if ( ! $slugs ) {
		return array( 'ok' => true, 'lines' => $lines );
	}
	if ( ! class_exists( 'FLXU_Installer' ) || ! current_user_can( 'activate_plugins' ) ) {
		return array( 'ok' => false, 'lines' => $lines );
	}
	$catalog = FLXU_Updater::instance()->catalog();
	$rows    = FLXU_Admin::rows( $catalog );
	$steps   = FLXU_Installer::steps( FLXU_Installer::plan( $slugs, $catalog, $rows ), $catalog, true );
	foreach ( $steps as $st ) {
		$res   = FLXU_Ajax::run_step( $st['kind'], $st['slug'] );
		$lines = array_merge( $lines, (array) ( $res['lines'] ?? array() ) );
	}
	// Kurulu ama kapalı olup plana girmeyenler (katalogda yoksa) doğrudan etkinleşir.
	if ( ! function_exists( 'activate_plugin' ) ) {
		require_once ABSPATH . 'wp-admin/includes/plugin.php';
	}
	$installed = FLXU_Installer::installed_plugins();
	foreach ( flxk_inactive_plugins( array( 'plugins' => $slugs ) ) as $slug ) {
		if ( isset( $installed[ $slug ] ) ) {
			$r       = activate_plugin( $installed[ $slug ]['file'] );
			$lines[] = array(
				'ok'   => ! is_wp_error( $r ),
				/* translators: %s: eklenti */
				'text' => is_wp_error( $r ) ? $r->get_error_message() : sprintf( __( '%s activated.', 'flx-setup' ), $installed[ $slug ]['name'] ),
			);
		}
	}
	return array(
		'ok'    => ! flxk_inactive_plugins( array( 'plugins' => $slugs ) ),
		'lines' => $lines,
	);
}

/**
 * "auto": true migration'lar güncellemeden sonra kendiliğinden uygulanır.
 * Migration "requires": {"plugins": [...]} bildirirse eksik eklentiler önce kurulup etkinleştirilir; migration
 * hepsi etkin olana kadar bekler (atlandı sayılmaz) ve bir sonraki istekte, eklentinin içerik türleri
 * kayıtlıyken uygulanır. Kurma denemesi saatte bir kez yapılır.
 */
add_action( 'admin_init', 'flxk_auto_migrations' );
function flxk_auto_migrations() {
	if ( wp_doing_ajax() || ! current_user_can( flxk_cap() ) || flxk_unfinished() ) {
		return;
	}
	foreach ( array_keys( flxk_state() ) as $id ) {
		foreach ( flxk_pending_migrations( $id ) as $m ) {
			if ( empty( $m['auto'] ) ) {
				continue;
			}
			$need = flxk_inactive_plugins( (array) ( $m['requires'] ?? array() ) );
			if ( $need ) {
				$key = 'flxk_req_' . md5( $id . '|' . $m['id'] );
				if ( ! get_transient( $key ) ) {
					set_transient( $key, 1, HOUR_IN_SECONDS );
					flxk_install_plugins( $need );
				}
				continue;
			}
			flxk_apply_migration( $id, $m['id'], array( 'auto' => true ) );
		}
	}
}

/* ---------- Yalnız bildirilen alanlar ---------- */

/**
 * Ön ayar bir option'ın yalnız bildirdiği yollarını değiştirir. Bazı eklentilerin sanitize callback'i formdan
 * gelmeyen onay kutularını "kapalı" sayar (ör. tema çerez banner'ı): ön ayar `site_mod` yazınca `cookie_enabled`
 * 0 oluyordu. Yazdıktan sonra bildirilmeyen üst anahtarlar eski haline döner (yoksa silinir, eklentinin varsayılanı
 * geçerli olur). Kapatmak için: `flxk_option_guard` filtresi false.
 *
 * @param string $opt     option adı
 * @param array  $before  yazmadan önceki değer
 * @param array  $written bu çalıştırmada yazılan hedefler (target => hash)
 */
function flxk_guard_option( $opt, array $before, array $written ) {
	if ( ! apply_filters( 'flxk_option_guard', true, $opt ) ) {
		return;
	}
	$after = get_option( $opt, array() );
	if ( ! is_array( $after ) ) {
		return;
	}
	$declared = array();
	$prefix   = 'option:' . $opt . ':';
	foreach ( array_keys( $written ) as $t ) {
		if ( 0 === strpos( $t, $prefix ) ) {
			$declared[ strtok( substr( $t, strlen( $prefix ) ), '.' ) ] = true;
		}
	}
	$fixed = $after;
	foreach ( $after as $k => $v ) {
		if ( isset( $declared[ (string) $k ] ) ) {
			continue;
		}
		if ( ! array_key_exists( $k, $before ) ) {
			unset( $fixed[ $k ] );
		} elseif ( flxk_hash( $before[ $k ] ) !== flxk_hash( $v ) ) {
			$fixed[ $k ] = $before[ $k ];
		}
	}
	foreach ( $before as $k => $v ) {
		if ( ! isset( $declared[ (string) $k ] ) && ! array_key_exists( $k, $fixed ) ) {
			$fixed[ $k ] = $v; // Sanitize bildirilmeyen anahtarı silmiş.
		}
	}
	if ( flxk_hash( $fixed ) === flxk_hash( $after ) ) {
		return;
	}
	flxk_update_option_raw( $opt, $fixed ); // Düzeltmeyi eklentinin sanitize'ı yeniden bozmasın.
}

/* ---------- Ön ayar güncellenince eşitle ---------- */

/** Ön ayarın ayar bölümleri (profil, WordPress ayarları, eklenti ayarları). */
function flxk_settings_part( array $p ) {
	return array_intersect_key( $p, array_flip( array( 'format', 'id', 'name', 'version', 'media', 'profile', 'wp', 'settings', 'dir' ) ) );
}

/**
 * Ön ayarın sürümü değiştiyse ayar bölümlerini (profile, wp, settings) siteyle eşitler. Motorun sahiplik kuralı
 * geçerlidir: ön ayarın daha önce yazdığı ve kullanıcının değiştirmediği değerler yenilenir, elle değiştirilenler
 * ("manual") atlanır, yeni alanlar eklenir. İçerik ve şablonlar migration'larla güncellenir.
 *
 * @param bool $force sürüm aynı olsa da eşitle
 * @return array|null run özeti (bir şey yazıldıysa)
 */
function flxk_sync_preset( $id, $force = false ) {
	$p  = flxk_get_preset( $id );
	$st = flxk_state( $id );
	if ( ! $p || ! $st || ! empty( $p['error'] ) ) {
		return null;
	}
	$ver = (string) ( $p['version'] ?? '' );
	// 1.2.10'dan önce eşitleme medyaya bakmıyordu: değişmiş logolar bir kez yenilensin.
	$media_once = empty( $st['media_sync'] );
	if ( ! $force && ! $media_once && (string) ( $st['ver'] ?? '' ) === $ver ) {
		return null;
	}
	if ( $media_once ) {
		$st['media_sync'] = 1;
		flxk_save_state( $id, $st );
	}
	$part = flxk_settings_part( $p );
	$opts = array(
		'mode'  => (string) ( $st['mode'] ?? 'apply' ),
		'slugs' => flxk_context( $p, '', array() )['slugs'], // Yalnız ayarlar yazılır; sayfalara giden göndermeler yine çözülür.
		'own'   => flxk_own_pages( $p ),
	);
	$plan = flxk_plan( $id, $part, $opts );
	$todo = array_filter(
		$plan['ops'],
		static function ( $op ) {
			return ! empty( $op['apply'] );
		}
	);
	if ( ! $todo ) {
		$st['ver'] = $ver;
		flxk_save_state( $id, $st );
		return null;
	}
	return flxk_execute(
		$id,
		$part,
		$opts,
		array(
			'kind'  => 'sync',
			/* translators: %s: ön ayar sürümü */
			'title' => sprintf( __( 'Settings synced (%s)', 'flx-setup' ), $ver ),
			'auto'  => true,
		)
	);
}

/** Eklenti güncellemesinden sonra: ayarları eşitle, sonra "auto" migration'lar (aşağıda) çalışır. */
add_action( 'admin_init', 'flxk_sync_presets', 9 );
function flxk_sync_presets() {
	if ( wp_doing_ajax() || ! current_user_can( flxk_cap() ) || flxk_unfinished() || ! apply_filters( 'flxk_auto_sync', true ) ) {
		return;
	}
	foreach ( array_keys( flxk_state() ) as $id ) {
		flxk_sync_preset( $id );
	}
}

/* ---------- Geri al ---------- */

function flxk_run( $run_id ) {
	$r = get_option( 'flxk_run_' . $run_id );
	return is_array( $r ) ? $r : null;
}

/**
 * Bir run'ı geri alır. Sonradan elle değiştirilen hedeflere dokunmaz. Oluşturulan sayfa, yazı ve menü çöp kutusuna
 * gider. Yarıda kalmış çalıştırma da böyle geri alınır; bu işlem yarıda kalırsa yeniden çağrılınca sürer.
 *
 * @return array|WP_Error geri yüklenen/atlanan sayıları
 */
function flxk_revert_run( $run_id ) {
	$run = flxk_run( $run_id );
	if ( ! $run ) {
		return new WP_Error( 'run', __( 'Record not found.', 'flx-setup' ) );
	}
	if ( ! flxk_lock() ) {
		return new WP_Error( 'busy', __( 'Another change is being applied right now. Try again in a few minutes.', 'flx-setup' ) );
	}
	$pid      = $run['preset'];
	$st       = flxk_state( $pid );
	$restored = 0;
	$skipped  = array();
	$profile  = flxk_profile_all();
	$pdirty   = false;
	$options  = array();
	$release  = static function ( $t ) use ( &$st, $run ) {
		if ( isset( $run['owned'][ $t ] ) ) {
			$st['owned'][ $t ] = $run['owned'][ $t ]; // Değeri önceki çalıştırma yazmıştı.
		} else {
			unset( $st['owned'][ $t ] );
		}
	};
	foreach ( $run['backup'] as $t => $old ) {
		$cur_hash = flxk_target_hash( $t );
		if ( isset( $run['written'][ $t ] ) && $cur_hash !== $run['written'][ $t ] && 0 !== strpos( $t, 'media:' ) ) {
			$skipped[] = $t; // Sonradan değişmiş.
			continue;
		}
		if ( 0 === strpos( $t, 'profile:' ) ) {
			$path    = substr( $t, 8 );
			$profile = flxk_path_set( $profile, $path, $old, FLXK_ABSENT === $old );
			$pdirty  = true;
		} elseif ( 0 === strpos( $t, 'wp:' ) ) {
			if ( FLXK_ABSENT === $old ) {
				delete_option( substr( $t, 3 ) );
			} else {
				update_option( substr( $t, 3 ), $old );
			}
		} elseif ( 0 === strpos( $t, 'option:' ) ) {
			list( , $opt, $path ) = explode( ':', $t, 3 );
			if ( ! isset( $options[ $opt ] ) ) {
				$options[ $opt ] = (array) get_option( $opt, array() );
			}
			$options[ $opt ] = flxk_path_set( $options[ $opt ], $path, $old, FLXK_ABSENT === $old );
		} elseif ( 0 === strpos( $t, 'media:' ) && is_array( $old ) ) {
			flxk_media_restore( $old );
		} elseif ( 0 === strpos( $t, 'content:' ) && is_array( $old ) && isset( $old['data'] ) ) {
			list( , $type ) = explode( ':', $t, 3 );
			$T             = flxk_importers()[ $type ] ?? null;
			if ( ! empty( $old['snap'] ) ) { // Satır olduğu gibi döner: tarih ve revizyonlar dahil.
				FLXK_Sections_Service::put_back( (int) $old['id'], $old['snap'] );
				foreach ( (array) ( $old['revs'] ?? array() ) as $rev ) {
					if ( 'revision' === get_post_type( (int) $rev ) ) {
						wp_delete_post_revision( (int) $rev );
					}
				}
				if ( 'styles' === $type && class_exists( 'WP_Theme_JSON_Resolver' ) ) {
					WP_Theme_JSON_Resolver::clean_cached_data();
				}
			} elseif ( $T && $old['data'] ) {
				call_user_func( $T['save'], flxk_content_restore_item( $type, $t, $old['data'] ), (int) $old['id'] );
			}
		}
		$release( $t );
		++$restored;
	}
	if ( $pdirty ) {
		if ( ! $profile && ! empty( $run['fresh']['flx_profile'] ) ) {
			delete_option( 'flx_profile' );
		} else {
			update_option( 'flx_profile', $profile );
		}
	}
	foreach ( $options as $opt => $val ) {
		if ( ! $val && ! empty( $run['fresh'][ $opt ] ) ) {
			delete_option( $opt );
			continue;
		}
		flxk_update_option_raw( $opt, $val );
	}
	foreach ( $run['created'] as $ck => $id ) {
		list( $type, $key ) = explode( ':', $ck, 2 );
		if ( 'media' === $type ) {
			$release( 'media:' . $key );
			continue; // Medya kütüphanede kalır.
		}
		$T = flxk_importers()[ $type ] ?? null;
		if ( in_array( $type, array( 'page', 'post', 'navigation', 'product' ), true ) ) {
			wp_trash_post( (int) $id );
		} elseif ( $T && ! empty( $T['disable'] ) ) {
			call_user_func( $T['disable'], (int) $id );
		}
		$release( 'content:' . $type . ':' . $key );
		++$restored;
	}
	foreach ( (array) ( $run['pages'] ?? array() ) as $t => $entry ) {
		$r         = FLXK_Sections_Service::undo( (string) $pid, (string) $t, (array) $entry );
		$restored += $r['restored'];
		$skipped   = array_merge( $skipped, $r['skipped'] );
		$release( $t );
		if ( ! empty( $entry['record'] ) ) {
			$st['owned'][ $t ] = flxk_target_hash( $t );
		}
	}
	$st['runs'] = array_values( array_diff( (array) ( $st['runs'] ?? array() ), array( $run_id ) ) );
	if ( ! empty( $run['mig'] ) ) {
		unset( $st['migrations'][ $run['mig'] ] );
	}
	if ( ! $st['runs'] && empty( $st['migrations'] ) && FLXK_SITE !== $pid ) {
		$st = null; // Uygulanmış hiçbir şey kalmadı: ön ayar yeniden "uygulanmadı" görünür.
		delete_option( 'flxk_pages_' . $pid );
	}
	flxk_save_state( $pid, $st );
	delete_option( 'flxk_run_' . $run_id );
	flxk_mark_unfinished( $run, true );
	flxk_unlock();
	$res = array(
		'restored' => $restored,
		'skipped'  => array_values( array_unique( $skipped ) ),
	);
	flxk_log(
		array(
			'preset' => $pid,
			'kind'   => 'revert',
			'title'  => $run['title'],
			'run'    => $run_id,
			'counts' => array(
				'restored' => $restored,
				'manual'   => count( $res['skipped'] ),
			),
		)
	);
	do_action( 'litespeed_purge_all' );
	return $res;
}

/** Option'ı eklentinin sanitize'ından geçirmeden yazar: geri almada eski değer birebir dönsün. */
function flxk_update_option_raw( $opt, $value ) {
	global $wp_filter;
	$hook  = 'sanitize_option_' . $opt;
	$saved = $wp_filter[ $hook ] ?? null;
	unset( $wp_filter[ $hook ] );
	update_option( $opt, $value );
	if ( null !== $saved ) {
		$wp_filter[ $hook ] = $saved; // phpcs:ignore WordPress.WP.GlobalVariablesOverride
	}
}

/** İçerik geri yüklemesi için okunan veriyi importer'ın beklediği öğeye çevirir. */
function flxk_content_restore_item( $type, $target, array $data ) {
	$key  = substr( $target, strlen( 'content:' . $type . ':' ) );
	$item = array(
		'type' => $type,
		'key'  => $key,
	);
	if ( isset( $data['content'] ) ) {
		$item['body'] = $data['content'];
	}
	if ( 'styles' === $type ) {
		$item['data']      = $data;
		$item['__replace'] = true;
	}
	return $item + $data;
}

/** Çekirdek option: sayı metne çevrilir. WordPress yazdığı istekte sayı, sonraki istekte metin döndürür. */
function flxk_option_value( $name, $absent = false ) {
	$v = get_option( $name, $absent );
	return is_int( $v ) || is_float( $v ) ? (string) $v : $v;
}

/** Hedefin sitedeki güncel değerinin hash'i (elle değişiklik tespiti). */
function flxk_target_hash( $t ) {
	if ( 0 === strpos( $t, 'profile:' ) ) {
		$v = flxk_path_get( flxk_profile_all(), substr( $t, 8 ), FLXK_ABSENT );
		return flxk_hash( $v );
	}
	if ( 0 === strpos( $t, 'wp:' ) ) {
		$v = flxk_option_value( substr( $t, 3 ), FLXK_ABSENT );
		return flxk_hash( false === $v ? FLXK_ABSENT : $v );
	}
	if ( 0 === strpos( $t, 'option:' ) ) {
		list( , $opt, $path ) = explode( ':', $t, 3 );
		return flxk_hash( flxk_path_get( (array) get_option( $opt, array() ), $path, FLXK_ABSENT ) );
	}
	if ( 0 === strpos( $t, 'media:' ) ) {
		return flxk_hash( 'media' ); // Medya yalnız bir kez eklenir; elle değişiklik takibi yok.
	}
	if ( 0 === strpos( $t, 'content:' ) ) {
		list( , $type, $key ) = explode( ':', $t, 3 );
		$T                    = flxk_importers()[ $type ] ?? null;
		if ( ! $T ) {
			return '';
		}
		$id = (int) call_user_func( $T['find'], array( 'key' => $key ) );
		return $id ? flxk_hash( call_user_func( $T['read'], $id ) ) : flxk_hash( FLXK_ABSENT );
	}
	return '';
}

/** Ön ayarı kaldırır: run'larını tersten geri alır. Elle değiştirilen değerler ve içerik kalır (pasif). */
function flxk_remove_preset( $id ) {
	$st    = flxk_state( $id );
	$total = array(
		'restored' => 0,
		'skipped'  => array(),
	);
	foreach ( array_reverse( (array) ( $st['runs'] ?? array() ) ) as $run_id ) {
		$r = flxk_revert_run( $run_id );
		if ( ! is_wp_error( $r ) ) {
			$total['restored'] += $r['restored'];
			$total['skipped']   = array_merge( $total['skipped'], $r['skipped'] );
		}
	}
	flxk_save_state( $id, null );
	delete_option( 'flxk_pages_' . $id );
	flxk_log(
		array(
			'preset' => $id,
			'kind'   => 'remove',
			'title'  => $id,
		)
	);
	return $total;
}

/* ---------- Çalışma anı: ön ayar pattern'leri ---------- */

add_action( 'init', 'flxk_register_patterns', 20 );
function flxk_register_patterns() {
	foreach ( array_keys( flxk_state() ) as $id ) {
		$p = flxk_get_preset( $id );
		if ( ! $p || empty( $p['theme']['patterns'] ) ) {
			continue;
		}
		if ( ! WP_Block_Pattern_Categories_Registry::get_instance()->is_registered( 'flxk-' . $id ) ) {
			register_block_pattern_category( 'flxk-' . $id, array( 'label' => (string) $p['name'] ) );
		}
		$ctx = flxk_context( $p, $id );
		foreach ( (array) $p['theme']['patterns'] as $slug => $def ) {
			$def = is_array( $def ) && isset( $def['body'] ) ? $def : array( 'body' => $def );
			register_block_pattern(
				( false === strpos( $slug, '/' ) ? $id . '/' . $slug : $slug ),
				array(
					'title'      => (string) ( $def['title'] ?? $slug ),
					'categories' => array_merge( array( 'flxk-' . $id ), (array) ( $def['categories'] ?? array() ) ),
					'content'    => flxk_resolve( flxk_body_to_markup( $def['body'] ), $ctx ),
					'blockTypes' => (array) ( $def['blockTypes'] ?? array() ),
				)
			);
		}
	}
}
