<?php
/**
 * Certificate templates: the list, the editor's data, saving, copying, moving between sites and the
 * ready-made e-cards. templates.php stores them; the REST routes and GraphQL call these methods.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/ecards.php';
require_once dirname( __DIR__ ) . '/public.php';
require_once dirname( __DIR__ ) . '/templates.php';

/**
 * Templates for the Templates page and the editor.
 */
final class FLXS_Template_Service {

	/** Upload context of an exported template (JSON). */
	public const FILE_CONTEXT = 'flx-certificates/template';
	public const FILE_MIMES   = array( 'json' => 'application/json' );
	/** Upload context of the small picture the browser draws after a save. */
	public const THUMB_CONTEXT = 'flx-certificates/thumb';

	/** GraphQL message field => config key. */
	private const MESSAGES = array(
		'sms'          => 'sms',
		'whatsapp'     => 'whatsapp',
		'emailSubject' => 'email_subject',
		'emailBody'    => 'email_body',
	);

	/** Files a template background can be. */
	private const BACKGROUND_MIMES = array(
		'pdf'      => 'application/pdf',
		'jpg|jpeg' => 'image/jpeg',
		'png'      => 'image/png',
		'webp'     => 'image/webp',
	);

	/**
	 * Templates in their own order.
	 *
	 * @return array{total:int,items:list<array<string,mixed>>}
	 */
	public static function page( int $offset, int $limit ): array {
		$all   = flxs_list_templates();
		$rows  = array_slice( $all, max( 0, $offset ), max( 1, $limit ) );
		$used  = $rows ? self::certificate_counts() : array();
		$items = array();
		foreach ( $rows as $row ) {
			$items[] = self::row( $row, $used );
		}
		return array(
			'total' => count( $all ),
			'items' => $items,
		);
	}

	/**
	 * One template, or null.
	 *
	 * @return array<string,mixed>|null
	 */
	public static function get( int $id ): ?array {
		$row = $id > 0 ? flxs_get_template( $id ) : null;
		return $row ? self::row( FLXS_Val::row( $row ), self::certificate_counts() ) : null;
	}

	/**
	 * What the editor needs besides the template.
	 *
	 * @return array<string,mixed>
	 */
	public static function meta(): array {
		$fonts = array();
		foreach ( flxs_fonts() as $id => $font ) {
			$fonts[] = array(
				'id'   => (string) $id,
				'name' => FLXS_Val::str( $font['label'] ?? '' ),
			);
		}
		return array(
			'fonts'           => $fonts,
			'messages'        => array(
				'sms'          => FLXS_Val::str( flxs_setting( 'msg_sms' ) ),
				'whatsapp'     => FLXS_Val::str( flxs_setting( 'msg_whatsapp' ) ),
				'emailSubject' => FLXS_Val::str( flxs_setting( 'email_subject' ) ),
				'emailBody'    => FLXS_Val::str( flxs_setting( 'email_body' ) ),
			),
			'rendererScripts' => flxs_renderer_scripts(),
			'rendererConfig'  => (string) wp_json_encode( flxs_renderer_config() ),
		);
	}

	/**
	 * Certificates made with each template.
	 *
	 * @return array<int,int>
	 */
	private static function certificate_counts(): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$out  = array();
		$rows = $wpdb->get_results( (string) $wpdb->prepare( 'SELECT template_id, COUNT(*) AS n FROM %i GROUP BY template_id', flxs_table( 'certificates' ) ), ARRAY_A );
		foreach ( FLXS_Val::arr( $rows ) as $row ) {
			$row = FLXS_Val::row( $row );
			$out[ FLXS_Val::int( $row['template_id'] ?? 0 ) ] = FLXS_Val::int( $row['n'] ?? 0 );
		}
		return $out;
	}

	/**
	 * A template as the page and the editor show it.
	 *
	 * @param array<string,mixed> $t    Row of flxs_get_template().
	 * @param array<int,int>      $used Certificates of each template.
	 * @return array<string,mixed>
	 */
	private static function row( array $t, array $used ): array {
		$id       = FLXS_Val::int( $t['id'] ?? 0 );
		$config   = FLXS_Val::row( $t['config'] ?? array() );
		$page     = FLXS_Val::row( $config['page'] ?? array() );
		$bg       = FLXS_Val::row( $config['background'] ?? array() );
		$url      = FLXS_Val::str( $bg['url'] ?? '' );
		$donor    = FLXS_Val::row( $config['donor'] ?? array() );
		$share    = FLXS_Val::row( $config['share'] ?? array() );
		$messages = FLXS_Val::row( $config['messages'] ?? array() );
		$fields   = array();
		foreach ( FLXS_Val::arr( $config['fields'] ?? array() ) as $field ) {
			$fields[] = FLXS_Val::row( $field );
		}
		$texts = array();
		foreach ( self::MESSAGES as $name => $key ) {
			$texts[ $name ] = FLXS_Val::str( $messages[ $key ] ?? '' );
		}
		return array(
			'id'           => $id,
			'name'         => FLXS_Val::str( $t['name'] ?? '' ),
			'status'       => 'inactive' === ( $t['status'] ?? '' ) ? 'inactive' : 'active',
			'title'        => FLXS_Val::str( $config['title'] ?? '' ),
			'dateFormat'   => FLXS_Val::str( $config['date_format'] ?? '' ),
			'pageWidth'    => self::num( $page['w'] ?? 0 ),
			'pageHeight'   => self::num( $page['h'] ?? 0 ),
			'background'   => array(
				'type'     => in_array( $bg['type'] ?? '', array( 'pdf', 'image' ), true ) ? $bg['type'] : 'none',
				'fileName' => rawurldecode( wp_basename( (string) wp_parse_url( $url, PHP_URL_PATH ) ) ),
				'url'      => $url,
				'color'    => FLXS_Val::str( $bg['color'] ?? '' ),
			),
			'fields'       => $fields,
			'fieldCount'   => count( $fields ),
			'donor'        => array(
				'selectable' => ! empty( $donor['selectable'] ),
				'group'      => FLXS_Val::str( $donor['group'] ?? '' ),
				'order'      => FLXS_Val::int( $donor['sort'] ?? 0 ),
			),
			'share'        => array(
				'title'       => FLXS_Val::str( $share['og_title'] ?? '' ),
				'description' => FLXS_Val::str( $share['og_description'] ?? '' ),
			),
			'messages'     => $texts,
			'thumbUrl'     => self::thumb_url( $t ),
			'certificates' => $used[ $id ] ?? 0,
			'exportUrl'    => self::export_url( $id ),
		);
	}

	/**
	 * Address of the small picture, or empty.
	 *
	 * @param array<string,mixed> $t Row.
	 */
	public static function thumb_url( array $t ): string {
		$thumb = FLXS_Val::str( $t['thumb'] ?? '' );
		return '' !== $thumb ? FLXS_Val::str( flxs_upload_dir()['url'] ?? '' ) . '/' . $thumb : '';
	}

	private static function num( mixed $v ): float {
		return is_numeric( $v ) ? (float) $v : 0.0;
	}

	/** Signed address of the JSON download (includes/admin/export.php). */
	private static function export_url( int $id ): string {
		return add_query_arg(
			array(
				'action'   => 'flxs_tpl_export',
				'id'       => $id,
				'_wpnonce' => wp_create_nonce( 'flxs_tpl_export_' . $id ),
			),
			admin_url( 'admin-post.php' )
		);
	}

	/**
	 * Saves the editor's form. What the form does not know (the preset it comes from, the box height of a field, …)
	 * stays as it is stored.
	 *
	 * @param array<string,mixed> $in Input of the mutation.
	 * @return int|WP_Error Template id.
	 */
	public static function save( array $in ): int|WP_Error {
		$id  = FLXS_Val::int( $in['id'] ?? 0 );
		$old = $id > 0 ? flxs_get_template( $id ) : null;
		if ( $id > 0 && ! $old ) {
			return self::not_found();
		}
		$config = FLXS_Val::row( $old['config'] ?? array() );
		$name   = trim( sanitize_text_field( FLXS_Val::str( $in['name'] ?? '' ) ) );
		if ( '' === $name ) {
			return FLXS_Records::error( 'flxs_tpl_name', __( 'The template needs a name.', 'flx-certificates' ), 'INVALID_INPUT', 'name' );
		}
		$width  = round( self::num( $in['pageWidth'] ?? 0 ), 2 );
		$height = round( self::num( $in['pageHeight'] ?? 0 ), 2 );
		if ( $width < 10 || $height < 10 || $width > 14400 || $height > 14400 ) {
			return FLXS_Records::error( 'flxs_tpl_page', __( 'The page must be between 10 and 14,400 points wide and high.', 'flx-certificates' ), 'INVALID_INPUT', 'pageWidth' );
		}
		$fields = self::fields( FLXS_Val::arr( $in['fields'] ?? array() ), FLXS_Val::arr( $config['fields'] ?? array() ) );
		if ( $fields instanceof WP_Error ) {
			return $fields;
		}
		$background = self::background( FLXS_Val::row( $in['background'] ?? array() ), FLXS_Val::row( $config['background'] ?? array() ) );
		if ( $background instanceof WP_Error ) {
			return $background;
		}
		$donor    = FLXS_Val::row( $in['donor'] ?? array() );
		$share    = FLXS_Val::row( $in['share'] ?? array() );
		$messages = FLXS_Val::row( $in['messages'] ?? array() );
		$texts    = FLXS_Val::row( $config['messages'] ?? array() );
		foreach ( self::MESSAGES as $key => $stored ) {
			$texts[ $stored ] = wp_check_invalid_utf8( FLXS_Val::str( $messages[ $key ] ?? '' ) );
		}
		$config = array_merge(
			$config,
			array(
				'title'       => sanitize_text_field( FLXS_Val::str( $in['title'] ?? '' ) ),
				'date_format' => sanitize_text_field( FLXS_Val::str( $in['dateFormat'] ?? '' ) ),
				'page'        => array_merge( FLXS_Val::row( $config['page'] ?? array() ), array( 'w' => $width, 'h' => $height ) ),
				'background'  => $background,
				'fields'      => $fields,
				'donor'       => array(
					'selectable' => ! empty( $donor['selectable'] ),
					'group'      => FLXS_Val::str( $donor['group'] ?? '' ),
					'sort'       => FLXS_Val::int( $donor['order'] ?? 0 ),
				),
				'share'       => array_merge(
					FLXS_Val::row( $config['share'] ?? array() ),
					array(
						'og_title'       => sanitize_text_field( FLXS_Val::str( $share['title'] ?? '' ) ),
						'og_description' => sanitize_text_field( FLXS_Val::str( $share['description'] ?? '' ) ),
					)
				),
				'messages'    => $texts,
			)
		);
		return self::store( $id, $name, $config, FLXS_Val::str( $in['status'] ?? '' ) );
	}

	/**
	 * Fields of the form over the stored ones.
	 *
	 * @param array<mixed> $in  Fields of the form.
	 * @param array<mixed> $old Stored fields.
	 * @return list<array<string,mixed>>|WP_Error
	 */
	private static function fields( array $in, array $old ): array|WP_Error {
		$stored = array();
		foreach ( $old as $field ) {
			$field = FLXS_Val::row( $field );
			$stored[ FLXS_Val::str( $field['id'] ?? '' ) ] = $field;
		}
		$out  = array();
		$keys = array();
		foreach ( $in as $field ) {
			$field = FLXS_Val::row( $field );
			$key   = sanitize_key( FLXS_Val::str( $field['key'] ?? '' ) );
			if ( '' === $key ) {
				/* translators: %s: field label */
				return FLXS_Records::error( 'flxs_tpl_key', sprintf( __( 'The field “%s” needs a key.', 'flx-certificates' ), FLXS_Val::str( $field['label'] ?? '' ) ), 'INVALID_INPUT', 'fields' );
			}
			if ( isset( $keys[ $key ] ) ) {
				/* translators: %s: field key */
				return FLXS_Records::error( 'flxs_tpl_key', sprintf( __( 'Two fields have the key “%s”. Each field needs its own.', 'flx-certificates' ), $key ), 'INVALID_INPUT', 'fields' );
			}
			$keys[ $key ] = true;
			$out[]        = array_merge( $stored[ FLXS_Val::str( $field['id'] ?? '' ) ] ?? array(), $field, array( 'key' => $key ) );
		}
		return $out;
	}

	/**
	 * Background of the form: a file from the media library, the stored file, or a colour.
	 *
	 * @param array<string,mixed> $in  Background of the form.
	 * @param array<string,mixed> $old Stored background.
	 * @return array<string,mixed>|WP_Error
	 */
	private static function background( array $in, array $old ): array|WP_Error {
		$type  = in_array( $in['type'] ?? '', array( 'pdf', 'image' ), true ) ? FLXS_Val::str( $in['type'] ) : 'none';
		$media = FLXS_Val::int( $in['mediaId'] ?? 0 );
		$out   = array_merge(
			$old,
			array(
				'type'  => $type,
				'color' => sanitize_hex_color( FLXS_Val::str( $in['color'] ?? '' ) ) ?? '#ffffff',
			)
		);
		if ( $media <= 0 ) {
			// Another type without another file: a PDF is no picture and the other way round.
			$is_pdf = str_ends_with( strtolower( (string) wp_parse_url( flxs_background_url( $out ), PHP_URL_PATH ) ), '.pdf' );
			if ( 'none' !== $type && ( $old['type'] ?? 'none' ) !== $type && $is_pdf !== ( 'pdf' === $type ) ) {
				$out = array_merge( $out, array( 'source' => '', 'id' => 0, 'file' => '' ) );
			}
			return $out;
		}
		$mime = (string) get_post_mime_type( $media );
		if ( 'attachment' !== get_post_type( $media ) || ( 'pdf' === $type ? 'application/pdf' !== $mime : ! str_starts_with( $mime, 'image/' ) ) ) {
			return FLXS_Records::error( 'flxs_tpl_background', __( 'Choose the background file again: it is not in the media library or has another type.', 'flx-certificates' ), 'INVALID_INPUT', 'background' );
		}
		return array_merge( $out, array( 'source' => 'attachment', 'id' => $media, 'file' => '' ) );
	}

	/**
	 * Active or inactive.
	 *
	 * @return true|WP_Error
	 */
	public static function set_status( int $id, string $status ): bool|WP_Error {
		$t = flxs_get_template( $id );
		if ( ! $t ) {
			return self::not_found();
		}
		$saved = self::store( $id, FLXS_Val::str( $t['name'] ?? '' ), FLXS_Val::row( $t['config'] ?? array() ), $status );
		return $saved instanceof WP_Error ? $saved : true;
	}

	/**
	 * An inactive copy.
	 *
	 * @return int|WP_Error Id of the copy.
	 */
	public static function duplicate( int $id ): int|WP_Error {
		$t = flxs_get_template( $id );
		if ( ! $t ) {
			return self::not_found();
		}
		/* translators: %s: template name */
		return self::store( 0, sprintf( __( '%s (copy)', 'flx-certificates' ), FLXS_Val::str( $t['name'] ?? '' ) ), FLXS_Val::row( $t['config'] ?? array() ), 'inactive' );
	}

	/**
	 * Deletes a template no certificate was made with.
	 *
	 * @return true|WP_Error
	 */
	public static function delete( int $id ): bool|WP_Error {
		$t = flxs_get_template( $id );
		if ( ! $t ) {
			return self::not_found();
		}
		$used = self::certificate_counts()[ $id ] ?? 0;
		if ( $used > 0 ) {
			/* translators: %s: number of certificates */
			return FLXS_Records::error( 'flxs_used', sprintf( _n( '%s certificate was made with this template. Make it inactive instead of deleting it.', '%s certificates were made with this template. Make it inactive instead of deleting it.', $used, 'flx-certificates' ), number_format_i18n( $used ) ), 'CONFLICT', '', 409 );
		}
		$done  = flxs_delete_template( $id );
		$thumb = FLXS_Val::str( $t['thumb'] ?? '' );
		if ( true === $done && '' !== $thumb ) {
			wp_delete_file( FLXS_Val::str( flxs_upload_dir()['dir'] ?? '' ) . '/' . $thumb );
		}
		return $done instanceof WP_Error ? FLXS_Records::classify( $done ) : true;
	}

	/**
	 * The exported file: the template and its background.
	 *
	 * @return array{name:string,data:array<string,mixed>}|null
	 */
	public static function export( int $id ): ?array {
		$t = flxs_get_template( $id );
		if ( ! $t ) {
			return null;
		}
		$name   = FLXS_Val::str( $t['name'] ?? '' );
		$config = FLXS_Val::row( $t['config'] ?? array() );
		$bg     = FLXS_Val::row( $config['background'] ?? array() );
		unset( $bg['url'] );
		$config['background'] = $bg;
		$data = array(
			'flxs_template' => 1,
			'name'          => $name,
			'config'        => $config,
		);
		$path = '';
		if ( 'attachment' === ( $bg['source'] ?? '' ) && FLXS_Val::int( $bg['id'] ?? 0 ) > 0 ) {
			$path = (string) get_attached_file( FLXS_Val::int( $bg['id'] ) );
		} elseif ( 'bundled' === ( $bg['source'] ?? '' ) ) {
			$path = flxs_bundled_path( $bg['file'] ?? '' );
		}
		if ( '' !== $path && is_file( $path ) ) {
			$data['background_file'] = array(
				'name' => wp_basename( $path ),
				'data' => base64_encode( (string) file_get_contents( $path ) ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode, WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			);
		}
		return array(
			'name' => 'sablon-' . sanitize_title( $name ) . '.json',
			'data' => $data,
		);
	}

	/**
	 * Adds an exported template as an inactive one, its background to the media library.
	 *
	 * @return int|WP_Error Template id.
	 */
	public static function import( string $upload_id ): int|WP_Error {
		$path = self::take( $upload_id, self::FILE_CONTEXT );
		if ( $path instanceof WP_Error ) {
			return $path;
		}
		$json = FLXS_Val::row( json_decode( (string) file_get_contents( $path ), true ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		wp_delete_file( $path );
		$config = FLXS_Val::row( $json['config'] ?? array() );
		if ( empty( $json['flxs_template'] ) || ! $config ) {
			return FLXS_Records::error( 'flxs_tpl_file', __( 'That is not a template file. Choose the JSON file “Export” gave you.', 'flx-certificates' ), 'INVALID_INPUT', 'uploadId' );
		}
		$name = sanitize_text_field( FLXS_Val::str( $json['name'] ?? '' ) );
		$bg   = FLXS_Val::row( $config['background'] ?? array() );
		$file = self::import_background( FLXS_Val::row( $json['background_file'] ?? array() ), $name );
		if ( $file instanceof WP_Error ) {
			return $file;
		}
		if ( $file > 0 ) {
			$bg = array_merge( $bg, array( 'source' => 'attachment', 'id' => $file, 'file' => '' ) );
		} elseif ( 'attachment' === ( $bg['source'] ?? '' ) ) {
			// The number belongs to the media library of the other site.
			$bg = array_merge( $bg, array( 'source' => '', 'id' => 0 ) );
		}
		$config['background'] = $bg;
		/* translators: %s: template name */
		return self::store( 0, sprintf( __( '%s (imported)', 'flx-certificates' ), $name ), $config, 'inactive' );
	}

	/**
	 * @param array<string,mixed> $file  { name, data } of the exported file.
	 * @param string              $title Name of the template.
	 * @return int|WP_Error Attachment id; 0 when the file has no usable background.
	 */
	private static function import_background( array $file, string $title ): int|WP_Error {
		$bytes = (string) base64_decode( FLXS_Val::str( $file['data'] ?? '' ), true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode
		$name  = sanitize_file_name( FLXS_Val::str( $file['name'] ?? '' ) );
		if ( '' === $bytes || '' === $name ) {
			return 0;
		}
		require_once ABSPATH . 'wp-admin/includes/file.php';
		$tmp = wp_tempnam( $name );
		if ( '' === $tmp || false === file_put_contents( $tmp, $bytes ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
			return FLXS_Records::error( 'flxs_write', __( 'The file could not be written. Check the uploads folder permissions.', 'flx-certificates' ), 'INTERNAL', '', 500 );
		}
		$check = wp_check_filetype_and_ext( $tmp, $name, self::BACKGROUND_MIMES );
		if ( empty( $check['type'] ) ) {
			wp_delete_file( $tmp );
			return 0;
		}
		/* translators: %s: template name */
		return FLXS_Media_Service::store( $tmp, $name, FLXS_Val::str( $check['type'] ), sprintf( __( 'Certificate background: %s', 'flx-certificates' ), $title ) );
	}

	/**
	 * The small picture of the list, as the browser drew it.
	 *
	 * @return true|WP_Error
	 */
	public static function thumb( int $id, string $upload_id ): bool|WP_Error {
		$path = self::take( $upload_id, self::THUMB_CONTEXT );
		if ( $path instanceof WP_Error ) {
			return $path;
		}
		$done = self::store_thumb( $id, $path );
		wp_delete_file( $path );
		return $done instanceof WP_Error ? $done : true;
	}

	/**
	 * Copies a JPEG next to the certificates and makes it the template's picture (REST uses it too).
	 *
	 * @return string|WP_Error Address of the picture.
	 */
	public static function store_thumb( int $id, string $path ): string|WP_Error {
		global $wpdb;
		/** @var wpdb $wpdb */
		$t = flxs_get_template( $id );
		if ( ! $t ) {
			return self::not_found();
		}
		if ( "\xFF\xD8\xFF" !== (string) file_get_contents( $path, false, null, 0, 3 ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			return FLXS_Records::error( 'flxs_jpeg', __( 'That is not a valid image (JPEG expected).', 'flx-certificates' ), 'INVALID_INPUT', 'uploadId' );
		}
		$up   = flxs_upload_dir();
		$dir  = FLXS_Val::str( $up['dir'] ?? '' );
		$name = 'sablon/' . $id . '-' . strtolower( wp_generate_password( 6, false ) ) . '.jpg';
		wp_mkdir_p( $dir . '/sablon' );
		if ( ! copy( $path, $dir . '/' . $name ) ) {
			return FLXS_Records::error( 'flxs_write', __( 'The file could not be written. Check the uploads folder permissions.', 'flx-certificates' ), 'INTERNAL', '', 500 );
		}
		$old = FLXS_Val::str( $t['thumb'] ?? '' );
		if ( '' !== $old ) {
			wp_delete_file( $dir . '/' . $old );
		}
		$wpdb->update( flxs_table( 'templates' ), array( 'thumb' => $name ), array( 'id' => $id ) );
		self::purge();
		return FLXS_Val::str( $up['url'] ?? '' ) . '/' . $name;
	}

	/**
	 * The ready-made e-cards, or null when no preset package brings their pictures.
	 *
	 * @return array{total:int,added:int,zipUrl:string}|null
	 */
	public static function ecards(): ?array {
		if ( ! flxs_ecards_available() ) {
			return null;
		}
		return array(
			'total'  => count( flxs_fonzip_ecards() ),
			'added'  => count( flxs_fonzip_imported() ),
			'zipUrl' => add_query_arg(
				array(
					'action'   => 'flxs_ecards_zip',
					'_wpnonce' => wp_create_nonce( 'flxs_ecards_zip' ),
				),
				admin_url( 'admin-post.php' )
			),
		);
	}

	/**
	 * Adds the missing e-cards as inactive templates.
	 *
	 * @return int|WP_Error How many templates were added or repaired.
	 */
	public static function import_ecards(): int|WP_Error {
		if ( ! flxs_ecards_available() ) {
			return FLXS_Records::error( 'flxs_ecards', __( 'The pictures of the e-cards are not installed on this site.', 'flx-certificates' ), 'CONFLICT', '', 409 );
		}
		$done = array_sum( flxs_ecards_sync() );
		self::purge();
		return $done;
	}

	/**
	 * Path of an upload this user made.
	 */
	private static function take( string $upload_id, string $context ): string|WP_Error {
		$file = function_exists( 'flx_gql_upload_take' ) ? flx_gql_upload_take( $upload_id, $context ) : null;
		if ( ! is_array( $file ) ) {
			return FLXS_Records::error( 'flxs_upload', __( 'The uploaded file was not found. Upload it again.', 'flx-certificates' ), 'INVALID_INPUT', 'uploadId' );
		}
		return FLXS_Val::str( $file['path'] ?? '' );
	}

	/**
	 * @param array<string,mixed> $config Config.
	 * @return int|WP_Error Template id.
	 */
	private static function store( int $id, string $name, array $config, string $status ): int|WP_Error {
		$saved = flxs_save_template( $id, $name, $config, $status );
		if ( $saved <= 0 ) {
			return FLXS_Records::error( 'flxs_db', __( 'The template could not be saved.', 'flx-certificates' ), 'INTERNAL', '', 500 );
		}
		return $saved;
	}

	private static function not_found(): WP_Error {
		return FLXS_Records::error( 'flxs_404', __( 'Template not found.', 'flx-certificates' ), 'NOT_FOUND', '', 404 );
	}

	/** Lists and forms with templates in them. */
	public static function purge(): void {
		FLXS_Records::purge( array( FLXS_Records::TAG_TEMPLATES, FLXS_Records::TAG_LIST ) );
	}
}
