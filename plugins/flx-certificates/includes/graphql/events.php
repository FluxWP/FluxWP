<?php
/**
 * Events of the Certificates package (used on their own page when Flux CRM is not active).
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificateEventStatus',
	array(
		'description' => __( 'State of an event.', 'flx-certificates' ),
		'values'      => array(
			'OPEN'   => array( 'value' => 'open', 'description' => __( 'Open.', 'flx-certificates' ) ),
			'CLOSED' => array( 'value' => 'closed', 'description' => __( 'Closed and archived.', 'flx-certificates' ) ),
		),
	)
);
