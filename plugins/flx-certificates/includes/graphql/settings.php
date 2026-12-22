<?php
/**
 * Certificate settings and template fonts. No setting holds a password or a key: connections live in Flux Mail.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_type(
	'FlxCertificateFont',
	array(
		'description' => __( 'A font added for the templates.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId' => array( 'type' => 'Int!', 'description' => __( 'Media library ID.', 'flx-certificates' ), 'resolve' => static fn( $r ): int => flx_gql_int( flx_gql_arr( $r )['id'] ?? 0 ) ),
			'label'      => array( 'type' => 'String!', 'description' => __( 'Font name.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateSettings',
	array(
		'description' => __( 'Settings of the certificates.', 'flx-certificates' ),
		'fields'      => array(
			'slug'              => array( 'type' => 'String!', 'description' => __( 'Path of the certificate pages.', 'flx-certificates' ) ),
			'orgName'           => array( 'type' => 'String!', 'description' => __( 'Issuing organization.', 'flx-certificates' ) ),
			'codeLength'        => array( 'type' => 'Int!', 'description' => __( 'Length of the verification code (8 to 32).', 'flx-certificates' ) ),
			'numberFormat'      => array( 'type' => 'String!', 'description' => __( 'Certificate number format: {yil} {sira} {id} {kod}.', 'flx-certificates' ) ),
			'noindex'           => array( 'type' => 'Boolean!', 'description' => __( 'Certificate pages are hidden from search engines.', 'flx-certificates' ) ),
			'messageSms'        => array( 'type' => 'String!', 'description' => __( 'Default SMS text.', 'flx-certificates' ) ),
			'messageWhatsapp'   => array( 'type' => 'String!', 'description' => __( 'Default WhatsApp text.', 'flx-certificates' ) ),
			'emailSubject'      => array( 'type' => 'String!', 'description' => __( 'Default e-mail subject.', 'flx-certificates' ) ),
			'emailBody'         => array( 'type' => 'String!', 'description' => __( 'Default e-mail text.', 'flx-certificates' ) ),
			'queueBatch'        => array( 'type' => 'Int!', 'description' => __( 'Most messages one queue run sends (1 to 200).', 'flx-certificates' ) ),
			'maxAttempts'       => array( 'type' => 'Int!', 'description' => __( 'Most tries of one message (1 to 10).', 'flx-certificates' ) ),
			'staffBulk'         => array( 'type' => 'Boolean!', 'description' => __( 'Staff may send in bulk.', 'flx-certificates' ) ),
			'staffOwnOnly'      => array( 'type' => 'Boolean!', 'description' => __( 'Staff see only the certificates they create.', 'flx-certificates' ) ),
			'lookupEnabled'     => array( 'type' => 'Boolean!', 'description' => __( 'The "Find my certificate" form is on.', 'flx-certificates' ) ),
			'lookupChannels'    => array( 'type' => '[FlxCertificateChannel!]!', 'description' => __( 'Channels of the "Find my certificate" form.', 'flx-certificates' ) ),
			'logRetentionDays'  => array( 'type' => 'Int!', 'description' => __( 'Days the log is kept. 0 keeps it forever.', 'flx-certificates' ) ),
			'deleteOnUninstall' => array( 'type' => 'Boolean!', 'description' => __( 'All data is deleted with the plugin.', 'flx-certificates' ) ),
			'homeUrl'           => array( 'type' => 'String!', 'description' => __( 'Address the certificate path is added to.', 'flx-certificates' ) ),
			'cronUrl'           => array( 'type' => 'String!', 'description' => __( 'Address a server cron job should call every minute.', 'flx-certificates' ) ),
			'runner'            => array( 'type' => 'String!', 'description' => __( 'What runs the send queue.', 'flx-certificates' ) ),
			'tablePrefix'       => array( 'type' => 'String!', 'description' => __( 'Prefix of the plugin tables.', 'flx-certificates' ) ),
			'fonts'             => array( 'type' => '[FlxCertificateFont!]!', 'description' => __( 'Fonts added for the templates.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_query(
	'flxCertificateSettings',
	array(
		'type'        => 'FlxCertificateSettings!',
		'description' => __( 'Certificate settings.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'resolve'     => static fn(): array => FLXS_Settings_Service::get(),
	)
);

$flxs_settings_out = array( 'settings' => array( 'type' => 'FlxCertificateSettings', 'description' => __( 'The settings after the change.', 'flx-certificates' ) ) );

flx_gql_mutation(
	'flxCertificateSettingsSave',
	array(
		'description' => __( 'Saves the given settings; the ones left out keep their value.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(
			'slug'              => array( 'type' => 'String', 'description' => __( 'Path of the certificate pages.', 'flx-certificates' ) ),
			'orgName'           => array( 'type' => 'String', 'description' => __( 'Issuing organization.', 'flx-certificates' ) ),
			'codeLength'        => array( 'type' => 'Int', 'description' => __( 'Length of the verification code (8 to 32).', 'flx-certificates' ) ),
			'numberFormat'      => array( 'type' => 'String', 'description' => __( 'Certificate number format: {yil} {sira} {id} {kod}.', 'flx-certificates' ) ),
			'noindex'           => array( 'type' => 'Boolean', 'description' => __( 'Certificate pages are hidden from search engines.', 'flx-certificates' ) ),
			'messageSms'        => array( 'type' => 'String', 'description' => __( 'Default SMS text.', 'flx-certificates' ) ),
			'messageWhatsapp'   => array( 'type' => 'String', 'description' => __( 'Default WhatsApp text.', 'flx-certificates' ) ),
			'emailSubject'      => array( 'type' => 'String', 'description' => __( 'Default e-mail subject.', 'flx-certificates' ) ),
			'emailBody'         => array( 'type' => 'String', 'description' => __( 'Default e-mail text.', 'flx-certificates' ) ),
			'queueBatch'        => array( 'type' => 'Int', 'description' => __( 'Most messages one queue run sends (1 to 200).', 'flx-certificates' ) ),
			'maxAttempts'       => array( 'type' => 'Int', 'description' => __( 'Most tries of one message (1 to 10).', 'flx-certificates' ) ),
			'staffBulk'         => array( 'type' => 'Boolean', 'description' => __( 'Staff may send in bulk.', 'flx-certificates' ) ),
			'staffOwnOnly'      => array( 'type' => 'Boolean', 'description' => __( 'Staff see only the certificates they create.', 'flx-certificates' ) ),
			'lookupEnabled'     => array( 'type' => 'Boolean', 'description' => __( 'The "Find my certificate" form is on.', 'flx-certificates' ) ),
			'lookupChannels'    => array( 'type' => '[FlxCertificateChannel!]', 'description' => __( 'Channels of the "Find my certificate" form.', 'flx-certificates' ) ),
			'logRetentionDays'  => array( 'type' => 'Int', 'description' => __( 'Days the log is kept. 0 keeps it forever.', 'flx-certificates' ) ),
			'deleteOnUninstall' => array( 'type' => 'Boolean', 'description' => __( 'All data is deleted with the plugin.', 'flx-certificates' ) ),
		),
		'output'      => $flxs_settings_out,
		'resolve'     => static function ( array $in ): array {
			FLXS_Settings_Service::save( FLXS_Val::row( $in ) );
			return array( 'settings' => FLXS_Settings_Service::get() );
		},
	)
);

flx_gql_mutation(
	'flxCertificateFontAdd',
	array(
		'description' => __( 'Adds an uploaded TTF or OTF font (upload context flx-certificates/font).', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(
			'uploadId' => array( 'type' => 'String!', 'description' => __( 'Uploaded file.', 'flx-certificates' ) ),
			'label'    => array( 'type' => 'String', 'description' => __( 'Font name. The file name when empty.', 'flx-certificates' ) ),
		),
		'output'      => $flxs_settings_out,
		'resolve'     => static fn( array $in ) => FLXS_Settings_Service::add_font( flx_gql_str( $in['uploadId'] ?? '' ), flx_gql_str( $in['label'] ?? '' ) ) ?? array( 'settings' => FLXS_Settings_Service::get() ),
	)
);

flx_gql_mutation(
	'flxCertificateFontDelete',
	array(
		'description' => __( 'Takes a font off the list. Its file stays in the media library.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(
			'id' => array( 'type' => 'Int!', 'description' => __( 'Media library ID.', 'flx-certificates' ) ),
		),
		'output'      => $flxs_settings_out,
		'resolve'     => static fn( array $in ) => FLXS_Settings_Service::delete_font( flx_gql_int( $in['id'] ?? 0 ) ) ?? array( 'settings' => FLXS_Settings_Service::get() ),
	)
);
