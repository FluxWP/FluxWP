<?php
/**
 * Pictures and PDFs of the media library for the event picture and the template background.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificateMediaKind',
	array(
		'description' => __( 'Kind of a media library file.', 'flx-certificates' ),
		'values'      => array(
			'IMAGE' => array( 'value' => 'image', 'description' => __( 'Pictures.', 'flx-certificates' ) ),
			'PDF'   => array( 'value' => 'pdf', 'description' => __( 'PDF files.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateMedia',
	array(
		'description' => __( 'A picture or PDF in the media library.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId' => array( 'type' => 'Int!', 'description' => __( 'Media library ID.', 'flx-certificates' ), 'resolve' => static fn( $m ): int => flx_gql_int( flx_gql_arr( $m )['id'] ?? 0 ) ),
			'title'      => array( 'type' => 'String!', 'description' => __( 'Title.', 'flx-certificates' ) ),
			'mimeType'   => array( 'type' => 'String!', 'description' => __( 'File type.', 'flx-certificates' ) ),
			'url'        => array( 'type' => 'String!', 'description' => __( 'Address of the file.', 'flx-certificates' ) ),
			'thumbUrl'   => array( 'type' => 'String!', 'description' => __( 'Small picture; empty for a PDF.', 'flx-certificates' ) ),
			'width'      => array( 'type' => 'Int!', 'description' => __( 'Width in pixels; 0 for a PDF.', 'flx-certificates' ) ),
			'height'     => array( 'type' => 'Int!', 'description' => __( 'Height in pixels; 0 for a PDF.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_connection( 'FlxCertificateMedia', __( 'A page of the media library.', 'flx-certificates' ) );

flx_gql_query(
	'flxCertificateMedia',
	array(
		'type'        => 'FlxCertificateMediaConnection!',
		'description' => __( 'Pictures or PDFs of the media library, the newest first.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => flx_gql_connection_args(
			array(
				'kind'   => array( 'type' => 'FlxCertificateMediaKind', 'description' => __( 'Pictures when left out.', 'flx-certificates' ) ),
				'search' => array( 'type' => 'String', 'description' => __( 'Part of the title.', 'flx-certificates' ) ),
			)
		),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			$pdf    = 'pdf' === flx_gql_str( $args['kind'] ?? '' );
			$search = sanitize_text_field( flx_gql_str( $args['search'] ?? '' ) );
			return flx_gql_paginate( flx_gql_arr( $args ), static fn( int $offset, int $limit ): array => FLXS_Media_Service::page( $pdf, $search, $offset, $limit ) );
		},
	)
);

flx_gql_mutation(
	'flxCertificateMediaAdd',
	array(
		'description' => __( 'Adds an uploaded picture or PDF to the media library (upload context flx-certificates/media).', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array( 'uploadId' => array( 'type' => 'String!', 'description' => __( 'Uploaded file.', 'flx-certificates' ) ) ),
		'output'      => array( 'media' => array( 'type' => 'FlxCertificateMedia', 'description' => __( 'The file in the media library.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( array $in ): array|WP_Error {
			$id = FLXS_Media_Service::attach( flx_gql_str( $in['uploadId'] ?? '' ), FLXS_Media_Service::CONTEXT );
			return $id instanceof WP_Error ? $id : array( 'media' => FLXS_Media_Service::item( $id ) );
		},
	)
);
