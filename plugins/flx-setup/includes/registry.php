<?php
/**
 * Ön ayarları bulur ve yükler.
 *
 * Kaynaklar:
 *  1. `flx_presets` filtresi: [ id => preset.json yolu ya da klasörü ]. Özellik eklentileri (ör. Flux Kurban) böyle verir.
 *  2. Etkin `flx-preset-*` eklentilerinin `preset/preset.json` dosyası.
 *  3. Panelden içe aktarılanlar: uploads/flx-setup/<id>/preset.json.
 *
 * Şablonun herhangi bir yerindeki { "$file": "assets/x.html" } nesnesi o dosyanın içeriğiyle değişir
 * (.json ise çözülmüş JSON, değilse metin). Yollar şablon klasörüne göredir, dışına çıkamaz.
 *
 * @flx-lazy
 */

defined( 'ABSPATH' ) || exit;

function flxk_upload_dir__lazy() {
	$u = wp_upload_dir( null, false );
	return trailingslashit( $u['basedir'] ) . 'flx-setup/';
}

/** @return array<string,string> id => preset.json yolu */
function flxk_preset_paths__lazy() {
	$paths = array();
	foreach ( (array) get_option( 'active_plugins', array() ) as $basename ) {
		$dir = dirname( WP_PLUGIN_DIR . '/' . $basename );
		if ( 0 !== strpos( basename( $dir ), 'flx-preset-' ) ) {
			continue;
		}
		foreach ( array( $dir . '/preset/preset.json', $dir . '/preset.json' ) as $f ) {
			if ( is_readable( $f ) ) {
				$paths[ substr( basename( $dir ), strlen( 'flx-preset-' ) ) ] = $f;
				break;
			}
		}
	}
	$up = flxk_upload_dir();
	if ( is_dir( $up ) ) {
		foreach ( (array) glob( $up . '*/preset.json' ) as $f ) {
			$id = basename( dirname( $f ) );
			if ( ! isset( $paths[ $id ] ) ) {
				$paths[ $id ] = $f;
			}
		}
	}
	foreach ( (array) apply_filters( 'flx_presets', array() ) as $id => $p ) {
		$p = is_dir( $p ) ? trailingslashit( $p ) . 'preset.json' : $p;
		if ( is_string( $p ) && is_readable( $p ) ) {
			$paths[ sanitize_key( $id ) ] = $p;
		}
	}
	return $paths;
}

/** Bulunan tüm ön ayarlar (yüklenmiş). Hatalı olanlar 'error' alanıyla döner. */
function flxk_presets__lazy( $fresh = false ) {
	static $cache = null;
	if ( null !== $cache && ! $fresh ) {
		return $cache;
	}
	$cache = array();
	foreach ( flxk_preset_paths() as $id => $file ) {
		$p = flxk_load_file( $file );
		if ( is_wp_error( $p ) ) {
			$cache[ $id ] = array(
				'id'    => $id,
				'name'  => $id,
				'error' => $p->get_error_message(),
				'file'  => $file,
			);
			continue;
		}
		$p['file']    = $file;
		$cache[ $id ] = $p;
	}
	return $cache;
}

/**
 * Ön ayar. Başlangıçları ("variants") varsa seçilen, yoksa uygulanmış olan, o da yoksa siteye uyan ilki tabanla
 * birleşmiş döner ("variant": seçilen).
 */
function flxk_get_preset__lazy( $id, $variant = '' ) {
	$all = flxk_presets();
	$p   = isset( $all[ $id ] ) && empty( $all[ $id ]['error'] ) ? $all[ $id ] : null;
	if ( ! $p || empty( $p['variants'] ) ) {
		return $p;
	}
	$variant = '' !== $variant ? $variant : (string) ( flxk_state( $id )['variant'] ?? '' );
	return flxk_with_variant( $p, isset( $p['variants'][ $variant ] ) ? $variant : flxk_variant_default( $id, $p ) );
}

/** Siteye uyan başlangıç: daha önce başlangıçsız uygulanmışsa "default", değilse "when" eklentisi etkin olan ilki. */
function flxk_variant_default( $id, array $p ) {
	$keys = array_keys( $p['variants'] );
	if ( flxk_state( $id ) ) {
		foreach ( $p['variants'] as $key => $v ) {
			if ( ! empty( $v['default'] ) ) {
				return (string) $key;
			}
		}
	}
	foreach ( $p['variants'] as $key => $v ) {
		if ( ! empty( $v['when'] ) && ! flxk_inactive_plugins( array( 'plugins' => (array) $v['when'] ) ) ) {
			return (string) $key;
		}
	}
	return (string) $keys[0];
}

/** Başlangıcı tabanla birleştirir: aynı tür ve anahtardaki içerik yerini alır, diğerleri eklenir, geri kalanı derin birleşir. */
function flxk_with_variant( array $p, $variant ) {
	$v = (array) ( $p['variants'][ $variant ] ?? array() );
	foreach ( array( 'requires', 'media', 'profile', 'wp', 'settings', 'theme' ) as $part ) {
		if ( isset( $v[ $part ] ) && is_array( $v[ $part ] ) ) {
			$p[ $part ] = flxk_merge( (array) ( $p[ $part ] ?? array() ), $v[ $part ] );
		}
	}
	if ( ! empty( $v['requires']['plugins'] ) ) {
		$base                     = (array) ( flxk_presets()[ $p['id'] ]['requires']['plugins'] ?? array() );
		$p['requires']['plugins'] = array_values( array_unique( array_merge( $base, (array) $v['requires']['plugins'] ) ) );
	}
	$content = array();
	foreach ( array_merge( (array) ( $p['content'] ?? array() ), (array) ( $v['content'] ?? array() ) ) as $item ) {
		$content[ ( $item['type'] ?? '' ) . ':' . ( $item['key'] ?? '' ) ] = $item;
	}
	$p['content'] = array_values( $content );
	$p['variant'] = (string) $variant;
	return $p;
}

/** preset.json dosyasını okur, $file referanslarını çözer, doğrular. */
function flxk_load_file( $file ) {
	$raw = file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	if ( false === $raw ) {
		return new WP_Error( 'read', __( 'Could not read the preset file.', 'flx-setup' ) );
	}
	$data = json_decode( $raw, true );
	if ( ! is_array( $data ) ) {
		/* translators: %s: JSON hata mesajı */
		return new WP_Error( 'json', sprintf( __( 'The preset is not valid JSON: %s', 'flx-setup' ), json_last_error_msg() ) );
	}
	$data['dir'] = trailingslashit( dirname( $file ) );
	$data        = flxk_resolve_files( $data, $data['dir'] );
	if ( is_wp_error( $data ) ) {
		return $data;
	}
	$err = flxk_validate( $data );
	return is_wp_error( $err ) ? $err : $data;
}

/** JSON metnini (AI/MCP yaması, içe aktarım) ön ayara çevirir. $file referansı yalnız $dir verilirse çözülür. */
function flxk_load_json__lazy( $json, $dir = '' ) {
	$data = is_array( $json ) ? $json : json_decode( (string) $json, true );
	if ( ! is_array( $data ) ) {
		/* translators: %s: JSON hata mesajı */
		return new WP_Error( 'json', sprintf( __( 'Not valid JSON: %s', 'flx-setup' ), json_last_error_msg() ) );
	}
	if ( $dir ) {
		$data['dir'] = trailingslashit( $dir );
		$data        = flxk_resolve_files( $data, $data['dir'] );
		if ( is_wp_error( $data ) ) {
			return $data;
		}
	} else {
		unset( $data['dir'] );
	}
	return $data;
}

function flxk_resolve_files( $node, $dir ) {
	if ( ! is_array( $node ) ) {
		return $node;
	}
	if ( isset( $node['$file'] ) && 1 === count( $node ) ) {
		$path = flxk_safe_path( $dir, (string) $node['$file'] );
		if ( ! $path ) {
			/* translators: %s: dosya yolu */
			return new WP_Error( 'file', sprintf( __( 'File not found: %s', 'flx-setup' ), $node['$file'] ) );
		}
		$txt = (string) file_get_contents( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( '.json' === substr( $path, -5 ) ) {
			$j = json_decode( $txt, true );
			return null === $j ? new WP_Error( 'json', basename( $path ) . ': ' . json_last_error_msg() ) : flxk_resolve_files( $j, trailingslashit( dirname( $path ) ) );
		}
		return $txt;
	}
	foreach ( $node as $k => $v ) {
		if ( is_array( $v ) ) {
			$r = flxk_resolve_files( $v, $dir );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
			$node[ $k ] = $r;
		}
	}
	return $node;
}

/** Şablon klasörü içindeki gerçek yol; dışarı çıkarsa false. */
function flxk_safe_path__lazy( $dir, $rel ) {
	$base = realpath( $dir );
	$full = realpath( $dir . ltrim( $rel, '/' ) );
	if ( ! $base || ! $full || 0 !== strpos( $full, $base . DIRECTORY_SEPARATOR ) || ! is_file( $full ) ) {
		return false;
	}
	return $full;
}

/** Temel doğrulama. Ayrıntılı şema: schema/flx-preset.schema.json. */
function flxk_validate__lazy( array $p, $is_patch = false ) {
	$errors = array();
	if ( ( $p['format'] ?? '' ) !== FLXK_FORMAT ) {
		/* translators: %s: beklenen format */
		$errors[] = sprintf( __( '"format" must be "%s".', 'flx-setup' ), FLXK_FORMAT );
	}
	if ( ! $is_patch ) {
		if ( empty( $p['id'] ) || ! preg_match( '/^[a-z0-9][a-z0-9_-]{1,40}$/', (string) $p['id'] ) ) {
			$errors[] = __( '"id" must use lowercase letters, digits, - and _.', 'flx-setup' );
		}
		if ( empty( $p['name'] ) ) {
			$errors[] = __( '"name" cannot be empty.', 'flx-setup' );
		}
	}
	foreach ( array( 'profile', 'wp', 'settings', 'theme', 'media' ) as $k ) {
		if ( isset( $p[ $k ] ) && ( ! is_array( $p[ $k ] ) || ( $p[ $k ] && flxk_is_list( $p[ $k ] ) ) ) ) {
			/* translators: %s: alan adı */
			$errors[] = sprintf( __( '"%s" must be an object.', 'flx-setup' ), $k );
		}
	}
	foreach ( array( 'content', 'migrations' ) as $k ) {
		if ( isset( $p[ $k ] ) && ! flxk_is_list( $p[ $k ] ) ) {
			/* translators: %s: alan adı */
			$errors[] = sprintf( __( '"%s" must be a list.', 'flx-setup' ), $k );
		}
	}
	foreach ( (array) ( $p['content'] ?? array() ) as $i => $c ) {
		if ( empty( $c['type'] ) || empty( $c['key'] ) ) {
			/* translators: %d: sıra */
			$errors[] = sprintf( __( 'content[%d]: "type" and "key" are required.', 'flx-setup' ), $i );
			continue;
		}
		$errors = array_merge( $errors, flxk_validate_sections( $c, 'content[' . $i . ']' ) );
	}
	foreach ( (array) ( $p['migrations'] ?? array() ) as $m ) {
		foreach ( (array) ( $m['content'] ?? array() ) as $i => $c ) {
			$errors = array_merge( $errors, flxk_validate_sections( (array) $c, ( $m['id'] ?? 'migration' ) . '.content[' . $i . ']' ) );
		}
	}
	if ( isset( $p['variants'] ) ) {
		if ( ! is_array( $p['variants'] ) || ! $p['variants'] || flxk_is_list( $p['variants'] ) ) {
			/* translators: %s: alan adı */
			$errors[] = sprintf( __( '"%s" must be an object.', 'flx-setup' ), 'variants' );
		} else {
			foreach ( $p['variants'] as $key => $v ) {
				if ( ! is_array( $v ) || empty( $v['name'] ) || ! preg_match( '/^[a-z0-9][a-z0-9_-]{0,40}$/', (string) $key ) ) {
					/* translators: %s: başlangıç */
					$errors[] = sprintf( __( 'variants.%s: a name is required, and its key uses lowercase letters, digits, - and _.', 'flx-setup' ), $key );
					continue;
				}
				$part = flxk_validate( array_diff_key( $v, array( 'name' => 1, 'variants' => 1, 'migrations' => 1 ) ) + array( 'format' => FLXK_FORMAT ), true );
				if ( is_wp_error( $part ) ) {
					$errors[] = 'variants.' . $key . ': ' . $part->get_error_message();
				}
			}
		}
	}
	foreach ( (array) ( $p['settings'] ?? array() ) as $opt => $vals ) {
		foreach ( flxk_flatten( is_array( $vals ) ? $vals : array() ) as $path => $v ) {
			if ( flxk_path_is_secret( $path ) ) {
				/* translators: %s: ayar yolu */
				$errors[] = sprintf( __( '%s: secret fields (password, key, token) cannot be in a preset.', 'flx-setup' ), $opt . '.' . $path );
			}
		}
		if ( ! flxk_option_allowed( $opt ) ) {
			/* translators: %s: option adı */
			$errors[] = sprintf( __( 'The "%s" option cannot be written by a preset.', 'flx-setup' ), $opt );
		}
	}
	return $errors ? new WP_Error( 'invalid', implode( "\n", $errors ) ) : true;
}

/**
 * Bölüm listesi: sayfa ya da yazıda, "body" ile birlikte olmaz, her bölümün sayfada tek anahtarı ve türü vardır.
 * Alanlar burada değil, siteye uygulanırken türün şemasıyla denetlenir (tür sonradan gelen bir eklentinin olabilir).
 *
 * @return string[] hatalar
 */
function flxk_validate_sections( array $c, $at ) {
	if ( isset( $c['purpose'] ) && ! in_array( $c['purpose'], FLXK_Site_Service::purposes(), true ) ) {
		/* translators: 1: yer, 2: geçerli değerler */
		return array( sprintf( __( '%1$s: "purpose" must be one of: %2$s.', 'flx-setup' ), $at, implode( ', ', FLXK_Site_Service::purposes() ) ) );
	}
	if ( ! isset( $c['sections'] ) ) {
		return array();
	}
	if ( ! in_array( $c['type'] ?? '', array( 'page', 'post' ), true ) ) {
		/* translators: %s: yer */
		return array( sprintf( __( '%s: only a page or a post can have "sections".', 'flx-setup' ), $at ) );
	}
	if ( isset( $c['body'] ) ) {
		/* translators: %s: yer */
		return array( sprintf( __( '%s: use "sections" or "body", not both.', 'flx-setup' ), $at ) );
	}
	if ( ! is_array( $c['sections'] ) || ! flxk_is_list( $c['sections'] ) || count( $c['sections'] ) > 60 ) {
		/* translators: %s: yer */
		return array( sprintf( __( '%s: "sections" must be a list of at most 60 sections.', 'flx-setup' ), $at ) );
	}
	$errors = array();
	$seen   = array();
	foreach ( $c['sections'] as $i => $s ) {
		$here = $at . '.sections[' . $i . ']';
		$key  = is_array( $s ) && is_string( $s['key'] ?? null ) ? $s['key'] : '';
		if ( ! preg_match( '/^[a-z0-9][a-z0-9_-]{0,57}$/', $key ) || isset( $seen[ $key ] ) ) {
			/* translators: %s: yer */
			$errors[] = sprintf( __( '%s: "key" is required, uses lowercase letters, digits, - and _, and is used once on a page.', 'flx-setup' ), $here );
			continue;
		}
		$seen[ $key ] = true;
		if ( isset( $s['data'] ) && ( ! is_array( $s['data'] ) || ( $s['data'] && flxk_is_list( $s['data'] ) ) ) ) {
			/* translators: %s: yer */
			$errors[] = sprintf( __( '%s: "data" must be an object with field names.', 'flx-setup' ), $here );
		}
		$extra = array_diff( array_keys( $s ), array( 'key', 'type', 'look', 'tone', 'pad', 'hide', 'anchor', 'data', 'remove' ) );
		if ( $extra ) {
			/* translators: 1: yer, 2: alan adları */
			$errors[] = sprintf( __( '%1$s: unknown fields: %2$s. The texts and pictures of a section go in "data".', 'flx-setup' ), $here, implode( ', ', $extra ) );
		}
	}
	return $errors;
}

/**
 * Ön ayarla yazılabilecek option'lar. WordPress çekirdeğinin güvenlik açısından hassas option'ları
 * (ör. active_plugins, users_can_register, default_role, siteurl) kapalıdır.
 */
function flxk_option_allowed__lazy( $name ) {
	$deny = array( 'active_plugins', 'siteurl', 'home', 'admin_email', 'users_can_register', 'default_role', 'wp_user_roles', 'template', 'stylesheet', 'cron', 'flxk_state', 'flxk_history', 'flxk_patches', 'flxk_settings', 'flxk_unfinished', 'auth_key', 'secure_auth_key', 'logged_in_key', 'nonce_key' );
	$name = (string) $name;
	if ( in_array( $name, $deny, true ) || flxk_is_secret_key( $name ) || ! preg_match( '/^[a-zA-Z0-9_\-]+$/', $name ) ) {
		return false;
	}
	return (bool) apply_filters( 'flxk_option_allowed', true, $name );
}

/** Only expose the exact filenames owned by a preset, including WordPress image sizes. */
function flxk_public_media_path__lazy( $path ) {
	static $files = array();
	$blog = get_current_blog_id();
	if ( ! isset( $files[ $blog ] ) ) {
		$files[ $blog ] = array();
		$ids = get_posts(
			array(
				'post_type'      => 'attachment',
				'post_status'    => 'inherit',
				'posts_per_page' => -1,
				'fields'         => 'ids',
				'meta_key'       => '_flxk_media',
			)
		);
		if ( $ids ) {
			update_meta_cache( 'post', $ids );
		}
		foreach ( $ids as $id ) {
			$file = get_post_meta( $id, '_wp_attached_file', true );
			if ( ! $file ) {
				continue;
			}
			$files[ $blog ][ $file ] = true;
			$dir  = '.' === dirname( $file ) ? '' : dirname( $file ) . '/';
			$meta = get_post_meta( $id, '_wp_attachment_metadata', true );
			foreach ( $meta['sizes'] ?? array() as $size ) {
				$files[ $blog ][ $dir . basename( $size['file'] ) ] = true;
			}
		}
	}
	return isset( $files[ $blog ][ $path ] );
}
