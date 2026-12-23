<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-tasks
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/ai.php ---------- */

/**
 * Eski kurulumdan geçiş (bir kerelik): Flux Tasks'e girilmiş OpenRouter anahtarı ve model Flux AI'ye aktarılır,
 * Flux AI'de aynısı varsa buradaki kopya silinir. Flux AI'de farklı bir anahtar varsa ona dokunulmaz, buradaki silinir
 * (artık kullanılmıyor). Flux AI & MCP kurulu değilse ayar olduğu gibi bekler.
 */
function flxg_ai_migrate() {
	$raw = get_option( 'flxg_settings', array() );
	$raw = is_array( $raw ) ? $raw : array();
	$key = trim( (string) ( $raw['ai_key'] ?? '' ) );
	$mod = trim( (string) ( $raw['ai_model'] ?? '' ) );
	if ( '' === $key && '' === $mod ) {
		return array();
	}
	if ( ! function_exists( 'flxai_import_config' ) ) {
		return array();
	}
	$done = (array) flxai_import_config( 'flx-tasks', array_filter( array( 'key_openrouter' => $key, 'source_model' => $mod ), static fn( $v ) => '' !== $v ) );
	unset( $raw['ai_key'], $raw['ai_model'] );
	update_option( 'flxg_settings', $raw, false );
	flxg_settings( true );
	delete_transient( 'flxg_ai_models' );
	return $done;
}

add_action( 'admin_init', 'flxg_ai_migrate' );

/* ---------- includes/perms.php ---------- */

add_filter(
	'user_has_cap',
	function ( $all, $caps, $args, $user ) {
		if ( ! array_intersect( array( 'flxg_use', 'flxg_create', 'flxg_manage', 'flxg_ai' ), (array) $caps ) ) {
			return $all;
		}
		$roles = $user instanceof WP_User ? (array) $user->roles : array();
		if ( ! empty( $all['manage_options'] ) ) {
			$all['flxg_use']    = true;
			$all['flxg_create'] = true;
			$all['flxg_manage'] = true;
			$all['flxg_ai']     = true;
			return $all;
		}
		if ( array_intersect( $roles, (array) flxg_setting( 'roles_use' ) ) ) {
			$all['flxg_use'] = true;
		}
		if ( ! empty( $all['flxg_use'] ) && array_intersect( $roles, (array) flxg_setting( 'roles_create' ) ) ) {
			$all['flxg_create'] = true;
		}
		if ( ! empty( $all['flxg_use'] ) && array_intersect( $roles, (array) flxg_setting( 'ai_roles' ) ) ) {
			$all['flxg_ai'] = true;
		}
		return $all;
	},
	10,
	4
);
