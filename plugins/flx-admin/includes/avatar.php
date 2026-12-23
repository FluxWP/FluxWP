<?php
/**
 * Kullanıcı avatarı: fotoğraf yüklenmemişse herkese otomatik renkli (gradient) baş harfli avatar, Gravatar yok.
 *
 * - Fotoğraf: user meta `flxa_avatar_id` (ek dosya, yalnız bu özellikle yüklenenler silinir).
 * - Otomatik avatar: user meta `flxa_avatar` = array( 'bg' => ön ayar kimliği | #rrggbb, 'text' => en çok 3 karakter ).
 *   Ayarlanmamışsa renk kullanıcı kimliğinden, yazı görünen addan (Ahmet Yılmaz → AY) türetilir; migration gerekmez.
 * - `pre_get_avatar_data` ile get_avatar(), get_avatar_url(), REST avatar_urls her yerde bunu kullanır.
 * - Düzenleme: profil özet kartındaki avatar (assets/js/profile.js), ajax `flxa_avatar` (upload | remove | style).
 * - Filtre `flxa_avatar_presets` ( array $presets ) ön ayar renkleri: id => array( renk1, renk2 ).
 *
 * @flx-lazy pre_get_avatar_data, wp_ajax_flxa_avatar, wp_ajax_flxa_avatar_svg, wp_ajax_nopriv_flxa_avatar_svg
 */

defined( 'ABSPATH' ) || exit;

add_filter( 'pre_get_avatar_data', 'flxa_avatar_data', 10, 2 );
add_action( 'wp_ajax_flxa_avatar', 'flxa_avatar_ajax' );
add_action( 'wp_ajax_flxa_avatar_svg', 'flxa_avatar_svg_ajax' );
add_action( 'wp_ajax_nopriv_flxa_avatar_svg', 'flxa_avatar_svg_ajax' );

function flxa_avatar_presets() {
	return (array) apply_filters(
		'flxa_avatar_presets',
		array(
			'blue'   => array( '#4F7DF3', '#2748B8' ),
			'violet' => array( '#8B6CF0', '#5A3CC2' ),
			'teal'   => array( '#1FB5A5', '#0C7C80' ),
			'green'  => array( '#3CB371', '#1F7A4D' ),
			'orange' => array( '#F59A3C', '#D4571C' ),
			'rose'   => array( '#EC6C93', '#BE2F63' ),
			'slate'  => array( '#64748B', '#334155' ),
		)
	);
}

function flxa_avatar_defaults( $user ) {
	$presets = flxa_avatar_presets();
	$ids     = array_keys( $presets );
	$saved   = get_user_meta( $user->ID, 'flxa_avatar', true );
	$saved   = is_array( $saved ) ? $saved : array();
	$bg      = (string) ( $saved['bg'] ?? '' );
	if ( '' === $bg || ( ! isset( $presets[ $bg ] ) && ! preg_match( '/^#[0-9a-f]{6}$/i', $bg ) ) ) {
		$bg = $ids ? $ids[ $user->ID % count( $ids ) ] : 'blue';
	}
	$text = isset( $saved['text'] ) ? (string) $saved['text'] : '';
	if ( '' === $text ) {
		$text = flxa_avatar_initials( $user );
	}
	return array(
		'bg'   => $bg,
		'text' => $text,
		'auto' => empty( $saved['bg'] ) && empty( $saved['text'] ),
	);
}

/** Ahmet Yılmaz → AY, tek sözcük → ilk harf. */
function flxa_avatar_initials( $user ) {
	$name  = trim( (string) $user->display_name );
	$name  = '' !== $name ? $name : (string) $user->user_login;
	$parts = preg_split( '/[\s._-]+/u', $name, -1, PREG_SPLIT_NO_EMPTY );
	$out   = '';
	foreach ( array_slice( (array) $parts, 0, 2 ) as $p ) {
		$out .= mb_substr( $p, 0, 1, 'UTF-8' );
	}
	return mb_strtoupper( '' !== $out ? $out : '?', 'UTF-8' );
}

/** Renk ön ayarı kimliği ya da #rrggbb → [renk1, renk2]; geçersizse null. */
function flxa_avatar_colors( $bg ) {
	$presets = flxa_avatar_presets();
	if ( isset( $presets[ $bg ] ) ) {
		return array( $presets[ $bg ][0], $presets[ $bg ][1] );
	}
	if ( preg_match( '/^#?([0-9a-f]{6})$/i', (string) $bg, $m ) ) {
		return array( '#' . $m[1], '#' . $m[1] );
	}
	return null;
}

function flxa_avatar_svg( $bg, $text ) {
	$c   = flxa_avatar_colors( $bg ) ?? array( '#4F7DF3', '#2748B8' );
	$len = mb_strlen( $text, 'UTF-8' );
	$size = $len <= 1 ? 60 : ( 2 === $len ? 50 : 38 );
	return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' . esc_attr( $c[0] ) . '"/><stop offset="1" stop-color="' . esc_attr( $c[1] ) . '"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)"/><text x="64" y="66" text-anchor="middle" dominant-baseline="central" fill="#fff" font-family="-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif" font-weight="700" font-size="' . (int) $size . '">' . esc_html( $text ) . '</text></svg>';
}

/**
 * Otomatik avatarın adresi. data: adresi esc_url() tarafından silinip kırık görsele döndüğü için (get_avatar, kullanıcı tablosu,
 * yönetim menüsü) gerçek bir adres kullanılır; içerik yalnız adres parametrelerinden üretilir, bu yüzden tarayıcıda yıllarca önbelleğe alınır.
 */
function flxa_avatar_svg_uri( $bg, $text ) {
	$c = flxa_avatar_colors( $bg ) ?? array( '', '' );
	return add_query_arg(
		array(
			'action' => 'flxa_avatar_svg',
			'bg'     => ltrim( (string) $bg, '#' ),
			't'      => $text,
			'v'      => substr( md5( $c[0] . $c[1] ), 0, 6 ),
		),
		admin_url( 'admin-ajax.php' )
	);
}

/** Giriş yapmamış ziyaretçiler de görür (yorum avatarları); yalnız parametreden SVG üretir. */
function flxa_avatar_svg_ajax() {
	$bg   = sanitize_text_field( wp_unslash( $_GET['bg'] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$text = mb_substr( trim( sanitize_text_field( wp_unslash( $_GET['t'] ?? '' ) ) ), 0, 3, 'UTF-8' ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	$text = '' !== $text ? mb_strtoupper( $text, 'UTF-8' ) : '?';
	header( 'Content-Type: image/svg+xml; charset=utf-8' );
	header( 'Cache-Control: public, max-age=31536000, immutable' );
	header( 'X-Content-Type-Options: nosniff' );
	header( "Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox" );
	echo flxa_avatar_svg( $bg, $text ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- flxa_avatar_svg() kaçışlar
	exit;
}

/** Kimlik / e-posta / kullanıcı / yorum → WP_User ya da null. */
function flxa_avatar_resolve_user( $id_or_email ) {
	if ( $id_or_email instanceof WP_User ) {
		return $id_or_email;
	}
	if ( is_numeric( $id_or_email ) ) {
		return get_userdata( (int) $id_or_email ) ?: null;
	}
	if ( is_string( $id_or_email ) && is_email( $id_or_email ) ) {
		return get_user_by( 'email', $id_or_email ) ?: null;
	}
	if ( $id_or_email instanceof WP_Post ) {
		return get_userdata( (int) $id_or_email->post_author ) ?: null;
	}
	if ( $id_or_email instanceof WP_Comment && $id_or_email->user_id ) {
		return get_userdata( (int) $id_or_email->user_id ) ?: null;
	}
	return null;
}

function flxa_avatar_photo_url( $user_id, $size = 96 ) {
	$att = (int) get_user_meta( $user_id, 'flxa_avatar_id', true );
	if ( ! $att ) {
		return '';
	}
	$url = wp_get_attachment_image_url( $att, $size > 150 ? 'medium' : 'thumbnail' );
	return $url ? $url : '';
}

function flxa_avatar_data( $args, $id_or_email ) {
	$user = flxa_avatar_resolve_user( $id_or_email );
	if ( ! $user ) {
		return $args;
	}
	$url = flxa_avatar_photo_url( $user->ID, (int) ( $args['size'] ?? 96 ) );
	if ( '' === $url ) {
		$d   = flxa_avatar_defaults( $user );
		$url = flxa_avatar_svg_uri( $d['bg'], $d['text'] );
	}
	$args['url']          = $url;
	$args['found_avatar'] = true;
	return $args;
}

/** Profil ekranına verilecek avatar durumu. */
function flxa_avatar_state__lazy( $user ) {
	$d      = flxa_avatar_defaults( $user );
	$photo  = flxa_avatar_photo_url( $user->ID, 160 );
	$presets = array();
	foreach ( flxa_avatar_presets() as $id => $c ) {
		$presets[] = array(
			'id'    => (string) $id,
			'c1'    => (string) $c[0],
			'c2'    => (string) $c[1],
		);
	}
	return array(
		'url'      => '' !== $photo ? $photo : flxa_avatar_svg_uri( $d['bg'], $d['text'] ),
		'hasPhoto' => '' !== $photo,
		'bg'       => $d['bg'],
		'text'     => $d['text'],
		'presets'  => $presets,
		'ajax'     => admin_url( 'admin-ajax.php' ),
		'nonce'    => wp_create_nonce( 'flxa_avatar_' . $user->ID ),
		'userId'   => $user->ID,
		'maxMb'    => 5,
	);
}

function flxa_avatar_delete_own( $user_id ) {
	$att = (int) get_user_meta( $user_id, 'flxa_avatar_id', true );
	if ( $att && get_post_meta( $att, '_flxa_avatar', true ) ) {
		wp_delete_attachment( $att, true );
	}
	delete_user_meta( $user_id, 'flxa_avatar_id' );
}

function flxa_avatar_ajax() {
	$uid  = absint( $_POST['user_id'] ?? 0 ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- aşağıda doğrulanır
	$user = $uid ? get_userdata( $uid ) : null;
	if ( ! $user || ! check_ajax_referer( 'flxa_avatar_' . $uid, 'nonce', false ) || ! current_user_can( 'edit_user', $uid ) ) {
		wp_send_json_error( array( 'message' => __( 'You are not allowed to do this.', 'flx-admin' ) ), 403 );
	}
	$op = sanitize_key( $_POST['op'] ?? '' );

	if ( 'upload' === $op ) {
		$file = $_FILES['file'] ?? null; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		if ( ! $file || ! empty( $file['error'] ) ) {
			wp_send_json_error( array( 'message' => __( 'The photo could not be uploaded.', 'flx-admin' ) ), 400 );
		}
		if ( (int) $file['size'] > 5 * MB_IN_BYTES ) {
			wp_send_json_error( array( 'message' => __( 'The photo is larger than 5 MB.', 'flx-admin' ) ), 400 );
		}
		$mimes = array(
			'jpg|jpeg|jpe' => 'image/jpeg',
			'png'          => 'image/png',
			'gif'          => 'image/gif',
			'webp'         => 'image/webp',
		);
		$check = wp_check_filetype_and_ext( $file['tmp_name'], $file['name'], $mimes );
		if ( empty( $check['type'] ) ) {
			wp_send_json_error( array( 'message' => __( 'Use a JPG, PNG, GIF or WebP image.', 'flx-admin' ) ), 400 );
		}
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$up = wp_handle_upload(
			$file,
			array(
				'test_form' => false,
				'mimes'     => $mimes,
			)
		);
		if ( ! empty( $up['error'] ) ) {
			wp_send_json_error( array( 'message' => __( 'The photo could not be uploaded.', 'flx-admin' ) ), 400 );
		}
		$att = wp_insert_attachment(
			array(
				'post_mime_type' => $up['type'],
				'post_title'     => sanitize_text_field( sprintf( 'avatar-%d', $uid ) ),
				'post_status'    => 'inherit',
				'post_author'    => $uid,
			),
			$up['file']
		);
		if ( ! $att ) {
			wp_send_json_error( array( 'message' => __( 'The photo could not be uploaded.', 'flx-admin' ) ), 500 );
		}
		wp_update_attachment_metadata( $att, wp_generate_attachment_metadata( $att, $up['file'] ) );
		update_post_meta( $att, '_flxa_avatar', 1 );
		flxa_avatar_delete_own( $uid );
		update_user_meta( $uid, 'flxa_avatar_id', (int) $att );
	} elseif ( 'remove' === $op ) {
		flxa_avatar_delete_own( $uid );
	} elseif ( 'style' === $op ) {
		$bg = sanitize_text_field( wp_unslash( $_POST['bg'] ?? '' ) );
		if ( ! isset( flxa_avatar_presets()[ $bg ] ) && ! preg_match( '/^#[0-9a-f]{6}$/i', $bg ) ) {
			$bg = '';
		}
		$text = mb_substr( trim( sanitize_text_field( wp_unslash( $_POST['text'] ?? '' ) ) ), 0, 3, 'UTF-8' );
		if ( '' === $bg && '' === $text ) {
			delete_user_meta( $uid, 'flxa_avatar' );
		} else {
			update_user_meta(
				$uid,
				'flxa_avatar',
				array(
					'bg'   => $bg,
					'text' => mb_strtoupper( $text, 'UTF-8' ),
				)
			);
		}
	} else {
		wp_send_json_error( array( 'message' => __( 'You are not allowed to do this.', 'flx-admin' ) ), 400 );
	}
	wp_send_json_success( flxa_avatar_state( get_userdata( $uid ) ) );
}
