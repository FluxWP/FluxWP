<?php
/**
 * WordPress loads some functions only on its own admin pages (wp-admin/includes/…). A REST, GraphQL, cron or visitor
 * request that calls one without loading its file stops with "Call to undefined function".
 *
 * The rule: the file that calls such a function also loads it, or asks function_exists() first.
 *
 *   php tools/tests/admin-functions.php
 *
 * @package FluxWP
 */

declare( strict_types=1 );

$root = dirname( __DIR__, 2 );

/** Function → file under wp-admin/includes. */
$functions = array();
foreach ( array(
	'file.php'   => 'wp_tempnam download_url wp_handle_upload wp_handle_sideload wp_filesystem unzip_file copy_dir list_files get_home_path request_filesystem_credentials wp_edit_theme_plugin_file',
	'media.php'  => 'media_handle_sideload media_handle_upload media_sideload_image wp_read_video_metadata wp_read_audio_metadata',
	'image.php'  => 'wp_generate_attachment_metadata wp_create_image_subsizes wp_update_image_subsizes wp_read_image_metadata wp_crop_image file_is_displayable_image',
	'plugin.php' => 'get_plugins get_plugin_data get_mu_plugins get_dropins is_plugin_active is_plugin_inactive is_plugin_active_for_network activate_plugin activate_plugins deactivate_plugins delete_plugins validate_plugin uninstall_plugin',
	'upgrade.php' => 'dbdelta maybe_create_table maybe_add_column wp_install wp_upgrade',
	'user.php'   => 'wp_delete_user get_editable_roles edit_user',
	'misc.php'   => 'insert_with_markers save_mod_rewrite_rules got_mod_rewrite',
	'theme.php'  => 'delete_theme themes_api',
	'plugin-install.php' => 'plugins_api install_plugin_install_status',
	'update.php' => 'get_core_updates get_plugin_updates get_theme_updates',
	'taxonomy.php' => 'wp_create_category wp_insert_category category_exists tag_exists wp_create_term',
	'post.php'   => 'post_exists wp_write_post wp_edit_posts_query',
) as $file => $names ) {
	foreach ( explode( ' ', $names ) as $name ) {
		$functions[ $name ] = $file;
	}
}

/** Calls that only ever run on an admin page, or after their caller loaded the file. */
$known = array(
	'plugins/flx-forms/includes/admin/class-Emsfb-admin.php list_files' => 'admin-ajax.php loads wp-admin/includes/admin.php',
	'plugins/flx-blocks/includes/advanced-form/advanced-form-ajax.php insert_with_markers' => 'admin-ajax.php loads wp-admin/includes/admin.php',
	'plugins/flx-forms/includes/class-email-handler.php get_plugins' => 'after a return: never runs',
	'plugins/flx-setup/includes/updater/class-flxu-admin.php get_plugins' => 'FLXU_Updater::plugin_files() before it loads plugin.php',
	'plugins/flx-setup/includes/updater/class-flxu-admin.php is_plugin_active' => 'as above',
	'plugins/flx-blocks/includes/class-flx-blocks-editor-assets.php is_plugin_active' => 'the block editor page',
	'plugins/flx-social/includes/util.php media_handle_sideload' => 'its callers load media.php',
	'plugins/flx-mail/includes/mailbox/store.php dbdelta' => 'called by flxi_install(), which loads upgrade.php',
);

$failed = array();
$used   = array();
$files  = 0;
foreach ( array( 'plugins', 'themes' ) as $folder ) {
	foreach ( new RecursiveIteratorIterator( new RecursiveDirectoryIterator( "$root/$folder", FilesystemIterator::SKIP_DOTS ) ) as $entry ) {
		$path = str_replace( '\\', '/', substr( $entry->getPathname(), strlen( $root ) + 1 ) );
		if ( 'php' !== $entry->getExtension() || preg_match( '#/(vendor|languages|node_modules|tests|tools)/#', $path ) ) {
			continue;
		}
		++$files;
		$source = (string) file_get_contents( $entry->getPathname() );
		$tokens = array_values( array_filter( token_get_all( $source ), static fn( $t ) => ! is_array( $t ) || ! in_array( $t[0], array( T_WHITESPACE, T_COMMENT, T_DOC_COMMENT ), true ) ) );
		foreach ( $tokens as $i => $token ) {
			if ( ! is_array( $token ) || ! in_array( $token[0], array( T_STRING, T_NAME_FULLY_QUALIFIED ), true ) || '(' !== ( $tokens[ $i + 1 ] ?? '' ) ) {
				continue;
			}
			$name = strtolower( ltrim( $token[1], '\\' ) );
			$prev = $tokens[ $i - 1 ] ?? '';
			if ( ! isset( $functions[ $name ] ) || ( is_array( $prev ) && in_array( $prev[0], array( T_OBJECT_OPERATOR, T_NULLSAFE_OBJECT_OPERATOR, T_DOUBLE_COLON, T_FUNCTION, T_NEW ), true ) ) ) {
				continue;
			}
			if ( str_contains( $source, 'includes/' . $functions[ $name ] ) || str_contains( $source, 'wp-admin/includes/admin.php' ) || preg_match( '/function_exists\(\s*[\'"]' . $name . '[\'"]/i', $source ) ) {
				continue;
			}
			if ( isset( $known[ "$path $name" ] ) ) {
				$used[ "$path $name" ] = true;
				continue;
			}
			$failed[] = "$path:{$token[2]}: $name() needs require_once ABSPATH . 'wp-admin/includes/{$functions[ $name ]}'";
		}
	}
}
foreach ( array_diff_key( $known, $used ) as $entry => $why ) {
	$failed[] = "$entry is in the list of known calls but no longer in the code: remove it";
}

if ( $failed ) {
	echo implode( "\n", $failed ), "\n", count( $failed ), " problem(s)\n";
	exit( 1 );
}
echo "ok: $files files load the admin functions they call\n";
