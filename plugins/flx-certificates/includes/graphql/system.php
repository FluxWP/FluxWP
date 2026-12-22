<?php
/**
 * System check page (flxCertificateSystem) and the repair of missing files (flxCertificateRenderMissing).
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificateCheckStatus',
	array(
		'description' => __( 'Result of a system check.', 'flx-certificates' ),
		'values'      => array(
			'OK'      => array( 'value' => 'ok', 'description' => __( 'In place.', 'flx-certificates' ) ),
			'WARNING' => array( 'value' => 'warning', 'description' => __( 'Works, needs attention.', 'flx-certificates' ) ),
			'ERROR'   => array( 'value' => 'error', 'description' => __( 'Does not work.', 'flx-certificates' ) ),
			'INFO'    => array( 'value' => 'info', 'description' => __( 'For information.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateSystemCheck',
	array(
		'description' => __( 'One system check.', 'flx-certificates' ),
		'fields'      => array(
			'key'         => array( 'type' => 'String!', 'description' => __( 'Check key.', 'flx-certificates' ), 'resolve' => static fn( $r ): string => flx_gql_str( flx_gql_arr( $r )['id'] ?? '' ) ),
			'group'       => array( 'type' => 'String!', 'description' => __( 'Heading the check is listed under.', 'flx-certificates' ) ),
			'label'       => array( 'type' => 'String!', 'description' => __( 'What is checked.', 'flx-certificates' ) ),
			'status'      => array( 'type' => 'FlxCertificateCheckStatus!', 'description' => __( 'Result.', 'flx-certificates' ) ),
			'message'     => array( 'type' => 'String!', 'description' => __( 'Result in words.', 'flx-certificates' ) ),
			'actionUrl'   => array( 'type' => 'String', 'description' => __( 'Page that solves it.', 'flx-certificates' ) ),
			'actionLabel' => array( 'type' => 'String', 'description' => __( 'Name of that page.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateSystem',
	array(
		'description' => __( 'State of the certificates setup.', 'flx-certificates' ),
		'fields'      => array(
			'checks'       => array( 'type' => '[FlxCertificateSystemCheck!]!', 'description' => __( 'Checks, by heading.', 'flx-certificates' ) ),
			'missingFiles' => array( 'type' => 'Int!', 'description' => __( 'Certificates without a PDF or an image that the server can make.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_query(
	'flxCertificateSystem',
	array(
		'type'        => 'FlxCertificateSystem!',
		'description' => __( 'System checks of the certificates. Run on every request; no outside call is made.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'resolve'     => static fn(): array => array(
			'checks'       => FLXS_System_Service::checks(),
			'missingFiles' => FLXS_System_Service::missing_files(),
		),
	)
);

flx_gql_mutation(
	'flxCertificateRenderMissing',
	array(
		'description' => __( 'Makes the missing PDF and image of a few certificates. Call it again while some are left.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(),
		'output'      => array(
			'created' => array( 'type' => 'Int!', 'description' => __( 'Certificates whose files were made.', 'flx-certificates' ) ),
			'failed'  => array( 'type' => 'Int!', 'description' => __( 'Certificates that could not be drawn.', 'flx-certificates' ) ),
			'queued'  => array( 'type' => 'Int!', 'description' => __( 'Certificates handed to the background worker.', 'flx-certificates' ) ),
			'left'    => array( 'type' => 'Int!', 'description' => __( 'Certificates that still miss a file.', 'flx-certificates' ) ),
		),
		'resolve'     => static fn() => FLXS_System_Service::render_missing(),
	)
);
