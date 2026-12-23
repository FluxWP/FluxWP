<?php
/**
 * Certificates screen shell: the pages (tabs) the viewer can open.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificatePage',
	array(
		'description' => __( 'A page of the Certificates screen.', 'flx-certificates' ),
		'values'      => array(
			'RECORDS'   => array( 'value' => 'flxs', 'description' => __( 'All certificates.', 'flx-certificates' ) ),
			'NEW'       => array( 'value' => 'flxs-yeni', 'description' => __( 'New certificate.', 'flx-certificates' ) ),
			'PEOPLE'    => array( 'value' => 'flxs-kisiler', 'description' => __( 'People.', 'flx-certificates' ) ),
			'DASHBOARD' => array( 'value' => 'flxs-dashboard', 'description' => __( 'Dashboard.', 'flx-certificates' ) ),
			'EVENTS'    => array( 'value' => 'flxs-etkinlikler', 'description' => __( 'Events, when Flux CRM does not manage them.', 'flx-certificates' ) ),
			'QUEUE'     => array( 'value' => 'flxs-kuyruk', 'description' => __( 'Send queue.', 'flx-certificates' ) ),
			'BULK'      => array( 'value' => 'flxs-toplu', 'description' => __( 'Bulk send.', 'flx-certificates' ) ),
			'TEMPLATES' => array( 'value' => 'flxs-sablonlar', 'description' => __( 'Templates.', 'flx-certificates' ) ),
			'LOGS'      => array( 'value' => 'flxs-kayitlar', 'description' => __( 'Logs.', 'flx-certificates' ) ),
			'SETTINGS'  => array( 'value' => 'flxs-ayarlar', 'description' => __( 'Settings.', 'flx-certificates' ) ),
			'SYSTEM'    => array( 'value' => 'flxs-sistem', 'description' => __( 'System check.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateShell',
	array(
		'description' => __( 'What the Certificates screen needs on every page.', 'flx-certificates' ),
		'fields'      => array(
			'pages'          => array( 'type' => '[FlxCertificatePage!]!', 'description' => __( 'Pages the viewer can open, in tab order.', 'flx-certificates' ) ),
			'eventsUrl'      => array( 'type' => 'String', 'description' => __( 'Events screen of Flux CRM. Empty when this package manages the events.', 'flx-certificates' ) ),
			'connectionsUrl' => array( 'type' => 'String', 'description' => __( 'WhatsApp and SMS connections in Flux Mail. Empty without Flux Mail.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_query(
	'flxCertificateShell',
	array(
		'type'        => 'FlxCertificateShell!',
		'description' => __( 'Pages of the Certificates screen for the viewer.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_use', 'flxs_manage', 'flxs_dashboard' ),
		'resolve'     => static fn(): array => FLXS_Shell_Service::shell(),
	)
);
