<?php
/**
 * Files sent through the shared upload endpoint (flx/v1/upload) become media library items.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

/** Uploaded files of Flux Mail. */
class FLXI_Media_Service {

	/**
	 * Takes an upload over into the media library.
	 *
	 * @param string $upload_id Upload id.
	 * @param string $context   flx_gql_upload_contexts key.
	 * @param string $field     Input field the error belongs to.
	 * @return array{id: int, url: string, name: string, mime: string}|WP_Error
	 */
	public static function from_upload( string $upload_id, string $context, string $field = 'uploadId' ) {
		if ( ! function_exists( 'flx_gql_upload_take' ) ) {
			return new WP_Error( 'flxi_invalid', __( 'File upload is not available.', 'flx-mail' ), array( 'status' => 400, 'field' => $field ) );
		}
		$file = flx_gql_upload_take( $upload_id, $context );
		if ( is_wp_error( $file ) ) {
			return $file;
		}
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$name = flxi_str( $file['name'] ?? '' );
		$name = '' !== $name ? $name : 'file';
		$id   = media_handle_sideload( array( 'name' => $name, 'tmp_name' => flxi_str( $file['path'] ?? '' ) ), 0 );
		if ( is_wp_error( $id ) ) {
			return new WP_Error( 'flxi_invalid', $id->get_error_message(), array( 'status' => 400, 'field' => $field ) );
		}
		$url = wp_get_attachment_url( (int) $id );
		return array(
			'id'   => (int) $id,
			'url'  => is_string( $url ) ? $url : '',
			'name' => $name,
			'mime' => flxi_str( get_post_mime_type( (int) $id ) ),
		);
	}
}
