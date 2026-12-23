<?php
/**
 * @flx-lazy flx_realtime_topics
 */
defined( 'ABSPATH' ) || exit;

/**
 * Flux Realtime (Docker sites with Redis): a task, comment, list or notification changed. Open boards and
 * lists sync at once instead of waiting for their poll. The signal carries nothing (no ids, titles or text);
 * the screen asks the server, which applies each user's list permissions. Without Flux Realtime this does
 * nothing and screens poll as before.
 */
function flxg_realtime_ping__lazy() {
	if ( function_exists( 'flx_realtime_publish' ) ) {
		flx_realtime_publish( 'tasks.changed', array(), array( 'inv' => array() ) );
	}
}
add_filter(
	'flx_realtime_topics',
	static function ( $topics ) {
		$topics['tasks.'] = 'flxg_use';
		return $topics;
	}
);

function flxg_table__lazy( $name ) {
	global $wpdb;
	return $wpdb->prefix . 'flxg_' . $name;
}

function flxg_default_settings() {
	return array(
		'roles_use'       => array( 'administrator', 'editor', 'author' ),
		'roles_create'    => array( 'administrator', 'editor' ),
		'poll_interval'   => 45,
		'email_notify'    => 0,
		'max_upload_mb'   => 20,
		'yt_preview'      => 1, // dokümanda tek başına YouTube bağlantısına önizleme görseli
		'accent'          => '', // boş = Flux Admin / tema vurgu rengi
		'ai_temperature'  => 0.4,
		'ai_instructions' => '',
		'ai_roles'        => array( 'administrator', 'editor', 'author' ),
		'delete_data'     => 0,
	);
}

function flxg_settings__lazy( $reset = false ) {
	static $cache = null;
	if ( null === $cache || $reset ) {
		$saved = get_option( 'flxg_settings', array() );
		$cache = wp_parse_args( is_array( $saved ) ? $saved : array(), flxg_default_settings() );
	}
	return $cache;
}

function flxg_setting__lazy( $key ) {
	$s = flxg_settings();
	return $s[ $key ] ?? null;
}

function flxg_update_settings__lazy( array $values ) {
	$s = array_merge( flxg_settings(), $values );
	update_option( 'flxg_settings', $s, false );
	return flxg_settings( true );
}

/** UTC zaman damgası (veritabanı). */
function flxg_now__lazy() {
	return current_time( 'mysql', true );
}

/** Veritabanındaki UTC zamanı ISO 8601'e çevirir (arayüz yerel saate kendisi çevirir). */
function flxg_iso__lazy( $mysql ) {
	if ( ! $mysql || '0000-00-00 00:00:00' === $mysql ) {
		return null;
	}
	return str_replace( ' ', 'T', $mysql ) . 'Z';
}

function flxg_json__lazy( $value, $default = array() ) {
	if ( is_array( $value ) ) {
		return $value;
	}
	if ( ! is_string( $value ) || '' === $value ) {
		return $default;
	}
	$d = json_decode( $value, true );
	return is_array( $d ) ? $d : $default;
}

function flxg_enc__lazy( $value ) {
	return wp_json_encode( $value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
}

function flxg_color__lazy( $c, $fallback = '#64748b' ) {
	$c = sanitize_hex_color( (string) $c );
	return $c ? $c : $fallback;
}

/**
 * Görev tarihi: site saatinde "YYYY-MM-DD" ya da "YYYY-MM-DDTHH:MM". Geçersizse boş.
 */
function flxg_clean_date__lazy( $v ) {
	$v = trim( (string) $v );
	if ( '' === $v ) {
		return '';
	}
	if ( preg_match( '/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/', $v, $m ) ) {
		return $m[1] . ( ! empty( $m[2] ) && '00:00' !== $m[2] ? 'T' . $m[2] : '' );
	}
	$ts = strtotime( $v );
	return $ts ? wp_date( 'Y-m-d', $ts ) : '';
}

/** Bugün (site saat diliminde). */
function flxg_today__lazy() {
	return wp_date( 'Y-m-d' );
}

/**
 * Görünen ad: profildeki Ad + Soyad, boşsa WordPress "görünen ad", o da boşsa kullanıcı adı.
 * WordPress profilde ad değişince "Herkese açık görünen ad"ı kendiliğinden değiştirmez; bu yüzden önce Ad Soyad.
 * Filtre `flxg_user_display_name`.
 */
function flxg_display_name__lazy( $user ) {
	if ( ! $user instanceof WP_User ) {
		$user = get_userdata( (int) $user );
	}
	if ( ! $user ) {
		return '';
	}
	$full = trim( trim( (string) $user->first_name ) . ' ' . trim( (string) $user->last_name ) );
	$name = '' !== $full ? $full : ( '' !== trim( (string) $user->display_name ) ? $user->display_name : $user->user_login );
	return (string) apply_filters( 'flxg_user_display_name', $name, $user );
}

function flxg_user_public__lazy( $user ) {
	if ( ! $user instanceof WP_User ) {
		$user = get_userdata( (int) $user );
	}
	if ( ! $user ) {
		return null;
	}
	return array(
		'id'       => (int) $user->ID,
		'name'     => flxg_display_name( $user ),
		'initials' => flxg_initials( flxg_display_name( $user ) ),
		'avatar'   => get_avatar_url( $user->ID, array( 'size' => 64, 'default' => 'blank' ) ),
		'color'    => flxg_user_color( $user->ID ),
	);
}

function flxg_initials( $name ) {
	$parts = preg_split( '/\s+/u', trim( (string) $name ) );
	$out   = '';
	foreach ( array_slice( array_filter( $parts ), 0, 2 ) as $p ) {
		$out .= mb_strtoupper( mb_substr( $p, 0, 1 ) );
	}
	return '' !== $out ? $out : '?';
}

function flxg_user_color( $id ) {
	$palette = array( '#2e7d32', '#1565c0', '#6a1b9a', '#c62828', '#ef6c00', '#00838f', '#ad1457', '#4e342e', '#283593', '#558b2f' );
	return $palette[ absint( $id ) % count( $palette ) ];
}

/** Görev uygulamasını kullanabilen kullanıcılar. */
function flxg_users__lazy( $refresh = false ) {
	static $cache = null;
	if ( null !== $cache && ! $refresh ) {
		return $cache;
	}
	$roles = array_values( array_unique( array_merge( array( 'administrator' ), (array) flxg_setting( 'roles_use' ) ) ) );
	$users = get_users(
		array(
			'role__in' => $roles,
			'orderby'  => 'display_name',
			'number'   => 500,
		)
	);
	$cache = array();
	foreach ( $users as $u ) {
		$cache[ (int) $u->ID ] = flxg_user_public( $u );
	}
	// Ad Soyad'a göre sırala (görünen ad eski kalmış olabilir).
	uasort(
		$cache,
		function ( $a, $b ) {
			return strnatcasecmp( $a['name'], $b['name'] );
		}
	);
	return $cache;
}

function flxg_user_name__lazy( $id ) {
	$u = get_userdata( (int) $id );
	return $u ? flxg_display_name( $u ) : __( 'Deleted user', 'flx-tasks' );
}

function flxg_brand_name__lazy() {
	return (string) get_bloginfo( 'name' );
}

/** Uygulama adresi (isteğe bağlı görev açık). */
function flxg_app_url__lazy( $task_id = 0 ) {
	$url = admin_url( 'admin.php?page=flx-tasks' );
	return $task_id ? $url . '#/task/' . (int) $task_id : $url;
}

function flxg_priorities__lazy() {
	return array(
		1 => array( 'label' => __( 'Urgent', 'flx-tasks' ), 'color' => '#dc2626' ),
		2 => array( 'label' => __( 'High', 'flx-tasks' ), 'color' => '#f59e0b' ),
		3 => array( 'label' => __( 'Normal', 'flx-tasks' ), 'color' => '#3b82f6' ),
		4 => array( 'label' => __( 'Low', 'flx-tasks' ), 'color' => '#94a3b8' ),
	);
}

function flxg_default_statuses__lazy() {
	return array(
		array( 'key' => 'todo', 'label' => __( 'To do', 'flx-tasks' ), 'color' => '#94a3b8', 'type' => 'open' ),
		array( 'key' => 'doing', 'label' => __( 'In progress', 'flx-tasks' ), 'color' => '#3b82f6', 'type' => 'open' ),
		array( 'key' => 'review', 'label' => __( 'In review', 'flx-tasks' ), 'color' => '#a855f7', 'type' => 'open' ),
		array( 'key' => 'done', 'label' => __( 'Done', 'flx-tasks' ), 'color' => '#16a34a', 'type' => 'done' ),
	);
}

function flxg_field_types__lazy() {
	return array(
		'text'     => __( 'Short text', 'flx-tasks' ),
		'textarea' => __( 'Long text', 'flx-tasks' ),
		'number'   => __( 'Number', 'flx-tasks' ),
		'money'    => __( 'Amount', 'flx-tasks' ),
		'date'     => __( 'Date', 'flx-tasks' ),
		'checkbox' => __( 'Checkbox', 'flx-tasks' ),
		'dropdown' => __( 'Dropdown', 'flx-tasks' ),
		'labels'   => __( 'Tags (multi-select)', 'flx-tasks' ),
		'rating'   => __( 'Star rating', 'flx-tasks' ),
		'people'   => __( 'Person', 'flx-tasks' ),
		'file'     => __( 'File', 'flx-tasks' ),
		'url'      => __( 'Web address', 'flx-tasks' ),
		'email'    => __( 'Email', 'flx-tasks' ),
		'phone'    => __( 'Phone', 'flx-tasks' ),
	);
}

function flxg_error__lazy( $code, $message, $status = 400 ) {
	return new WP_Error( $code, $message, array( 'status' => $status ) );
}
