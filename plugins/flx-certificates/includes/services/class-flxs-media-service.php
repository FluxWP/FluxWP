<?php
/**
 * Files the screens upload (POST /flx/v1/upload) become media library items: fonts, template
 * backgrounds and event images. The rest of the plugin refers to them by attachment id, as before.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

/**
 * Uploads to the media library, and the library itself for the picture and PDF pickers.
 */
final class FLXS_Media_Service {

	public const CONTEXT = 'flx-certificates/media';

	/**
	 * Pictures or PDFs of the media library, the newest first.
	 *
	 * @return array{total:int,items:list<array<string,mixed>>}
	 */
	public static function page( bool $pdf, string $search, int $offset, int $limit ): array {
		$query = new WP_Query(
			array(
				'post_type'      => 'attachment',
				'post_status'    => 'inherit',
				'post_mime_type' => $pdf ? 'application/pdf' : 'image',
				's'              => $search,
				'posts_per_page' => max( 1, $limit ),
				'offset'         => max( 0, $offset ),
				'orderby'        => 'date ID',
				'order'          => 'DESC',
			)
		);
		$items = array();
		foreach ( $query->posts as $post ) {
			if ( $post instanceof WP_Post ) {
				$items[] = self::item( $post->ID );
			}
		}
		return array(
			'total' => $query->found_posts,
			'items' => $items,
		);
	}

	/**
	 * A media library file as the pickers show it.
	 *
	 * @return array{id:int,title:string,mimeType:string,url:string,thumbUrl:string,width:int,height:int}
	 */
	public static function item( int $id ): array {
		$meta = FLXS_Val::row( wp_get_attachment_metadata( $id ) );
		$url  = (string) wp_get_attachment_url( $id );
		$img  = wp_attachment_is_image( $id );
		return array(
			'id'       => $id,
			'title'    => FLXS_Val::str( get_post_field( 'post_title', $id ) ),
			'mimeType' => (string) get_post_mime_type( $id ),
			'url'      => $url,
			'thumbUrl' => $img ? (string) ( wp_get_attachment_image_url( $id, 'medium' ) ?: $url ) : '',
			'width'    => $img ? FLXS_Val::int( $meta['width'] ?? 0 ) : 0,
			'height'   => $img ? FLXS_Val::int( $meta['height'] ?? 0 ) : 0,
		);
	}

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
