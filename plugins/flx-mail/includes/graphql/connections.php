<?php
/**
 * Flux Mail GraphQL: WhatsApp and SMS connections (the Connections screen). Secrets are never returned,
 * only their mask; an empty secret on save keeps the stored one.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/admin/page-connections.php'; // Data and flows (GraphQL requests do not load wp-admin files).

/** Registers the connection types, the query and the mutations. */
function flxi_gql_register_connections(): void {
	flx_gql_type(
		'FlxMailConnectionField',
		array(
			'description' => __( 'One form field of a connection type.', 'flx-mail' ),
			'fields'      => array(
				'key'         => flxi_gql_f( 'String!', __( 'Config key.', 'flx-mail' ) ),
				'type'        => flxi_gql_f( 'String!', __( 'text, password, url, number, select, checkbox or heading.', 'flx-mail' ) ),
				'label'       => flxi_gql_f( 'String!', __( 'Label.', 'flx-mail' ) ),
				'help'        => flxi_gql_f( 'String!', __( 'Help text.', 'flx-mail' ) ),
				'required'    => flxi_gql_f( 'Boolean!', __( 'Required.', 'flx-mail' ) ),
				'default'     => flxi_gql_f( 'FlxJSON', __( 'Default value.', 'flx-mail' ) ),
				'placeholder' => flxi_gql_f( 'String!', __( 'Placeholder.', 'flx-mail' ) ),
				'options'     => flxi_gql_f( '[FlxMailOption!]!', __( 'Choices of a select.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailOption',
		array(
			'description' => __( 'A value and its label.', 'flx-mail' ),
			'fields'      => array(
				'value' => flxi_gql_f( 'String!', __( 'Value.', 'flx-mail' ) ),
				'label' => flxi_gql_f( 'String!', __( 'Label.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailConnectionType',
		array(
			'description' => __( 'A kind of connection (provider).', 'flx-mail' ),
			'fields'      => array(
				'type'     => flxi_gql_f( 'String!', __( 'Type key.', 'flx-mail' ) ),
				'channel'  => flxi_gql_f( 'String!', __( 'whatsapp or sms.', 'flx-mail' ) ),
				'label'    => flxi_gql_f( 'String!', __( 'Label.', 'flx-mail' ) ),
				'name'     => flxi_gql_f( 'String!', __( 'Short brand name.', 'flx-mail' ) ),
				'desc'     => flxi_gql_f( 'String!', __( 'One-line description.', 'flx-mail' ) ),
				'help'     => flxi_gql_f( 'String!', __( 'Help text of the form.', 'flx-mail' ) ),
				'evo'      => flxi_gql_f( 'Boolean!', __( 'A WhatsApp server type (QR, accounts).', 'flx-mail' ) ),
				'fields'   => flxi_gql_f( '[FlxMailConnectionField!]!', __( 'Form fields.', 'flx-mail' ) ),
				'countAll' => flxi_gql_f( 'Int!', __( 'Lines of this type.', 'flx-mail' ) ),
				'countOn'  => flxi_gql_f( 'Int!', __( 'Connected lines of this type.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailConnection',
		array(
			'description' => __( 'One WhatsApp or SMS connection.', 'flx-mail' ),
			'fields'      => array(
				'databaseId'       => flxi_gql_f( 'Int!', __( 'Connection id.', 'flx-mail' ) ),
				'name'             => flxi_gql_f( 'String!', __( 'Name.', 'flx-mail' ) ),
				'type'             => flxi_gql_f( 'String!', __( 'Type key.', 'flx-mail' ) ),
				'channel'          => flxi_gql_f( 'String!', __( 'whatsapp or sms.', 'flx-mail' ) ),
				'active'           => flxi_gql_f( 'Boolean!', __( 'Turned on.', 'flx-mail' ) ),
				'isDefault'        => flxi_gql_f( 'Boolean!', __( 'Default of its channel.', 'flx-mail' ) ),
				'origin'           => flxi_gql_f( 'Boolean!', __( 'Migrated from Flux Certificates.', 'flx-mail' ) ),
				'host'             => flxi_gql_f( 'String!', __( 'Server host (WhatsApp server types).', 'flx-mail' ) ),
				'state'            => flxi_gql_f( 'String!', __( 'Last known WhatsApp state: open, connecting, close, missing, new, error.', 'flx-mail' ) ),
				'stateLabel'       => flxi_gql_f( 'String!', __( 'State for display.', 'flx-mail' ) ),
				'detail'           => flxi_gql_f( 'String!', __( 'Account, phone id or sender.', 'flx-mail' ) ),
				'testOk'           => flxi_gql_f( 'Boolean', __( 'Last test result; null when never tested.', 'flx-mail' ) ),
				'testError'        => flxi_gql_f( 'String', __( 'Last test error.', 'flx-mail' ) ),
				'appSecretMissing' => flxi_gql_f( 'Boolean!', __( 'Cloud API without App Secret (webhook off).', 'flx-mail' ) ),
				'noInstance'       => flxi_gql_f( 'Boolean!', __( 'No account picked on the server yet.', 'flx-mail' ) ),
				'scenarios'        => flxi_gql_f( '[String!]!', __( 'What the test can send.', 'flx-mail' ) ),
				'config'           => flxi_gql_f( 'FlxJSON', __( 'Settings without secrets.', 'flx-mail' ) ),
				'secrets'          => flxi_gql_f( 'FlxJSON', __( 'Masked secrets by key; empty when not set.', 'flx-mail' ) ),
				'deleteNotice'     => flxi_gql_f( 'String!', __( 'What deleting also affects.', 'flx-mail' ) ),
				'deleteOptions'    => flxi_gql_f( '[FlxMailDeleteOption!]!', __( 'Extra choices when deleting.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailDeleteOption',
		array(
			'description' => __( 'An extra choice when deleting a connection.', 'flx-mail' ),
			'fields'      => array(
				'name'  => flxi_gql_f( 'String!', __( 'Option name.', 'flx-mail' ) ),
				'label' => flxi_gql_f( 'String!', __( 'Label.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailConnections',
		array(
			'description' => __( 'The Connections screen.', 'flx-mail' ),
			'fields'      => array(
				'items'        => flxi_gql_f( '[FlxMailConnection!]!', __( 'Connections.', 'flx-mail' ) ),
				'types'        => flxi_gql_f( '[FlxMailConnectionType!]!', __( 'Connection types.', 'flx-mail' ) ),
				'certificates' => flxi_gql_f( 'Boolean!', __( 'Flux Certificates is active.', 'flx-mail' ) ),
				'siteName'     => flxi_gql_f( 'String!', __( 'Site name (test message samples).', 'flx-mail' ) ),
				'sampleImage'  => flxi_gql_f( 'String!', __( 'Sample image the test sends.', 'flx-mail' ) ),
				'sampleAudio'  => flxi_gql_f( 'String!', __( 'Sample voice message the test sends.', 'flx-mail' ) ),
			),
		)
	);

	$cap = flxi_gql_cap();
	flx_gql_query(
		'flxMailConnections',
		array(
			'type'        => 'FlxMailConnections!',
			'description' => __( 'WhatsApp and SMS connections and their types.', 'flx-mail' ),
			'cap'         => $cap,
			'resolve'     => static fn() => flxi_connections_page_data(),
		)
	);
	flx_gql_mutation(
		'flxMailConnectionSave',
		array(
			'description' => __( 'Adds or saves a connection. WhatsApp server types are tested first.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'id'       => flxi_gql_f( 'Int', __( 'Connection id; empty for a new one.', 'flx-mail' ) ),
				'type'     => flxi_gql_f( 'String!', __( 'Type key.', 'flx-mail' ) ),
				'name'     => flxi_gql_f( 'String', __( 'Name.', 'flx-mail' ) ),
				'config'   => flxi_gql_f( 'FlxJSON', __( 'Settings by key. An empty secret keeps the stored one.', 'flx-mail' ) ),
				'active'   => flxi_gql_f( 'Boolean', __( 'Turned on.', 'flx-mail' ) ),
				'copyFrom' => flxi_gql_f( 'Int', __( 'New account on the server of this connection.', 'flx-mail' ) ),
				'waNumber' => flxi_gql_f( 'String', __( 'Phone number for a pairing code.', 'flx-mail' ) ),
			),
			'output'      => array(
				'id'      => flxi_gql_f( 'Int', __( 'Connection id.', 'flx-mail' ) ),
				'message' => flxi_gql_f( 'String', __( 'What happened.', 'flx-mail' ) ),
				'next'    => flxi_gql_f( 'String', __( 'list, connect (QR) or wacSetup.', 'flx-mail' ) ),
				'number'  => flxi_gql_f( 'String', __( 'Phone number for the pairing code.', 'flx-mail' ) ),
			),
			'resolve'     => static function ( array $input ) {
				$r = flxi_connection_save_flow( flx_gql_arr( $input ) );
				return is_wp_error( $r ) ? array( 'errors' => $r ) : $r;
			},
		)
	);
	flx_gql_mutation(
		'flxMailConnectionDelete',
		array(
			'description' => __( 'Deletes a connection, optionally from the server too.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'id'      => flxi_gql_f( 'Int!', __( 'Connection id.', 'flx-mail' ) ),
				'remote'  => flxi_gql_f( 'Boolean', __( 'Also delete the account on the server.', 'flx-mail' ) ),
				'options' => flxi_gql_f( '[String!]', __( 'Ticked extra choices (purge_chat).', 'flx-mail' ) ),
			),
			'output'      => array( 'message' => flxi_gql_f( 'String', __( 'What happened.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ) {
				$input = flx_gql_arr( $input );
				$opts  = array_values( array_filter( array_map( static fn( $v ): string => is_scalar( $v ) ? (string) $v : '', (array) ( $input['options'] ?? array() ) ) ) );
				$r     = flxi_connection_delete_flow( flx_gql_int( $input['id'] ?? 0 ), ! empty( $input['remote'] ), $opts );
				return is_wp_error( $r ) ? array( 'errors' => $r ) : array( 'message' => $r );
			},
		)
	);
	flx_gql_mutation(
		'flxMailConnectionDefault',
		array(
			'description' => __( 'Makes a connection the default of its channel.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array( 'id' => flxi_gql_f( 'Int!', __( 'Connection id.', 'flx-mail' ) ) ),
			'output'      => array( 'message' => flxi_gql_f( 'String', __( 'What happened.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ): array {
				flxi_set_default_connection( flx_gql_int( flx_gql_arr( $input )['id'] ?? 0 ) );
				return array( 'message' => __( 'Default connection changed.', 'flx-mail' ) );
			},
		)
	);
}
