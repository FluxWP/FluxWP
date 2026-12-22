<?php
/**
 * Files the screens upload (POST /flx/v1/upload) become media library items: fonts, template
 * backgrounds and event images. The rest of the plugin refers to them by attachment id, as before.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

/**
 * Uploads to the media library.
 */
final class FLXS_Media_Service {

	/**
	 * Takes an upload over and adds it to the media library.
	 *
	 * @param string $context Upload context the file was sent to.
	 * @param string $title   Attachment title; the file name when empty.
	 * @return int|WP_Error Attachment id.
	 */
	public static function attach( string $upload_id, string $context, string $title = '' ): int|WP_Error {
		if ( ! function_exists( 'flx_gql_upload_take' ) ) {
			return FLXS_Records::error( 'flxs_upload', __( 'The file could not be uploaded.', 'flx-certificates' ), 'INTERNAL', '', 500 );
		}
		$file = flx_gql_upload_take( $upload_id, $context );
		if ( $file instanceof WP_Error ) {
			// The upload expired or belongs to someone else: a field error the form can show.
			return FLXS_Records::error( 'flxs_upload', __( 'The uploaded file was not found. Upload it again.', 'flx-certificates' ), 'INVALID_INPUT', 'uploadId' );
		}
		return self::store( FLXS_Val::str( $file['path'] ?? '' ), FLXS_Val::str( $file['name'] ?? '' ), FLXS_Val::str( $file['mime'] ?? '' ), $title );
	}

	/**
	 * Moves a file into the uploads folder of the month and registers it.
	 *
	 * @return int|WP_Error Attachment id.
	 */
	public static function store( string $path, string $name, string $mime, string $title = '' ): int|WP_Error {
		$fail = FLXS_Records::error( 'flxs_write', __( 'The file could not be written. Check the uploads folder permissions.', 'flx-certificates' ), 'INTERNAL', '', 500 );
		if ( 'font/ttf' === $mime || 'font/otf' === $mime ) {
			$head = (string) file_get_contents( $path, false, null, 0, 4 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			if ( ! in_array( $head, array( "\x00\x01\x00\x00", 'OTTO', 'true' ), true ) ) {
				wp_delete_file( $path );
				return FLXS_Records::error( 'flxs_font', __( 'That is not a TTF or OTF font file.', 'flx-certificates' ), 'INVALID_INPUT', 'uploadId' );
			}
		}
		$dir = wp_upload_dir();
		if ( ! empty( $dir['error'] ) ) {
			return $fail;
		}
		$name = wp_unique_filename( $dir['path'], sanitize_file_name( $name ) );
		$dest = trailingslashit( $dir['path'] ) . $name;
		if ( ! rename( $path, $dest ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.rename_rename
			return $fail;
		}
		chmod( $dest, 0644 ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_chmod
		$id = wp_insert_attachment(
			array(
				'post_mime_type' => $mime,
				'post_title'     => '' !== $title ? $title : pathinfo( $name, PATHINFO_FILENAME ),
				'post_status'    => 'inherit',
				'guid'           => trailingslashit( $dir['url'] ) . $name,
			),
			$dest,
			0,
			true
		);
		if ( $id instanceof WP_Error ) {
			wp_delete_file( $dest );
			return $fail;
		}
		if ( str_starts_with( $mime, 'image/' ) ) {
			require_once ABSPATH . 'wp-admin/includes/image.php';
			wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $dest ) );
		}
		return $id;
	}
}
