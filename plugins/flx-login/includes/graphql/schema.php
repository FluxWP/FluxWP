<?php
/**
 * Flux Login GraphQL schema (Flux GraphQL kit). Loaded on flx_gql_register, i.e. only inside a GraphQL request.
 * Resolvers call FLXLG_Settings_Service. The Google client secret and the Apple .p8 key are write-only: reads say
 * whether one is saved, never what it is.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

/**
 * Field that reads one key of the parent array.
 *
 * @param string $type GraphQL type.
 * @param string $text Description.
 * @param string $key  Array key.
 * @return array{type: string, description: string, resolve: callable}
 */
function flxlg_gql_field( string $type, string $text, string $key ): array {
	return array(
		'type'        => $type,
		'description' => $text,
		'resolve'     => static function ( $src ) use ( $key ) {
			if ( ! is_array( $src ) || ! array_key_exists( $key, $src ) ) {
				throw flx_gql_error( 'INTERNAL' );
			}
			return 'time' === $key && is_numeric( $src[ $key ] ) ? flx_gql_datetime( (int) $src[ $key ] ) : $src[ $key ];
		},
	);
}

flx_gql_enum(
	'FlxLoginProviderId',
	array(
		'description' => __( 'Sign-in provider.', 'flx-login' ),
		'values'      => array(
			'GOOGLE' => array(
				'value'       => 'google',
				'description' => __( 'Google.', 'flx-login' ),
			),
			'APPLE'  => array(
				'value'       => 'apple',
				'description' => __( 'Apple.', 'flx-login' ),
			),
		),
	)
);
flx_gql_enum(
	'FlxLoginFlow',
	array(
		'description' => __( 'How the browser flow gets the identity.', 'flx-login' ),
		'values'      => array(
			'CODE'     => array(
				'value'       => 'code',
				'description' => __( 'Authorization code, exchanged on the server with the client secret.', 'flx-login' ),
			),
			'ID_TOKEN' => array(
				'value'       => 'id_token',
				'description' => __( 'Signed ID token posted back; needs only the client ID.', 'flx-login' ),
			),
		),
	)
);
flx_gql_enum(
	'FlxLoginRegister',
	array(
		'description' => __( 'Whether a first sign-in may open an account.', 'flx-login' ),
		'values'      => array(
			'SITE'   => array(
				'value'       => 'site',
				'description' => __( 'Follows the registration setting of WordPress and WooCommerce.', 'flx-login' ),
			),
			'ALWAYS' => array(
				'value'       => 'always',
				'description' => __( 'Always.', 'flx-login' ),
			),
			'NEVER'  => array(
				'value'       => 'never',
				'description' => __( 'Never; only existing accounts sign in.', 'flx-login' ),
			),
		),
	)
);

flx_gql_type(
	'FlxLoginTestRow',
	array(
		'description' => __( 'One line of a configuration test.', 'flx-login' ),
		'fields'      => array(
			'ok'      => flxlg_gql_field( 'Boolean!', __( 'The check passed.', 'flx-login' ), 'ok' ),
			'message' => flxlg_gql_field( 'String!', __( 'What was found, in the user\'s language.', 'flx-login' ), 'message' ),
		),
	)
);
flx_gql_type(
	'FlxLoginTest',
	array(
		'description' => __( 'A configuration test.', 'flx-login' ),
		'fields'      => array(
			'time' => flxlg_gql_field( 'FlxDateTime!', __( 'When it ran.', 'flx-login' ), 'time' ),
			'ok'   => flxlg_gql_field( 'Boolean!', __( 'Every check passed.', 'flx-login' ), 'ok' ),
			'rows' => flxlg_gql_field( '[FlxLoginTestRow!]!', __( 'The checks.', 'flx-login' ), 'rows' ),
		),
	)
);
flx_gql_type(
	'FlxLoginProblem',
	array(
		'description' => __( 'The last configuration problem met while somebody signed in. Holds no personal data.', 'flx-login' ),
		'fields'      => array(
			'time'    => flxlg_gql_field( 'FlxDateTime!', __( 'When it happened.', 'flx-login' ), 'time' ),
			'message' => flxlg_gql_field( 'String!', __( 'What went wrong.', 'flx-login' ), 'message' ),
		),
	)
);
flx_gql_type(
	'FlxLoginProvider',
	array(
		'description' => __( 'Settings and state of one provider. Secrets are never returned.', 'flx-login' ),
		'fields'      => array(
			'id'           => flxlg_gql_field( 'FlxLoginProviderId!', __( 'Provider.', 'flx-login' ), 'id' ),
			'on'           => flxlg_gql_field( 'Boolean!', __( 'Offered to visitors.', 'flx-login' ), 'on' ),
			'clientId'     => flxlg_gql_field( 'String!', __( 'Web client ID (Google) or Services ID (Apple); public.', 'flx-login' ), 'client_id' ),
			'audiences'    => flxlg_gql_field( '[String!]!', __( 'Client IDs of native apps whose ID tokens are accepted.', 'flx-login' ), 'audiences' ),
			'redirectUri'  => flxlg_gql_field( 'String!', __( 'Address to register with the provider.', 'flx-login' ), 'redirect_uri' ),
			'flow'         => flxlg_gql_field( 'FlxLoginFlow!', __( 'Browser flow in use.', 'flx-login' ), 'flow' ),
			'secretSet'    => flxlg_gql_field( 'Boolean!', __( 'A client secret (Google) or .p8 key (Apple) is saved.', 'flx-login' ), 'secret_set' ),
			'secretLocked' => flxlg_gql_field( 'Boolean!', __( 'The secret comes from a wp-config.php constant; the panel value is not used.', 'flx-login' ), 'secret_locked' ),
			'links'        => flxlg_gql_field( 'Int!', __( 'Accounts linked to this provider.', 'flx-login' ), 'links' ),
			'problem'      => flxlg_gql_field( 'FlxLoginProblem', __( 'Last configuration problem; empty when none.', 'flx-login' ), 'problem' ),
			'lastTest'     => flxlg_gql_field( 'FlxLoginTest', __( 'Last test; empty when none ran.', 'flx-login' ), 'last_test' ),
		),
	)
);
flx_gql_type(
	'FlxLoginSettings',
	array(
		'description' => __( 'Everything the sign-in settings screen shows. Secrets are never returned.', 'flx-login' ),
		'fields'      => array(
			'google'        => flxlg_gql_field( 'FlxLoginProvider!', __( 'Google.', 'flx-login' ), 'google' ),
			'apple'         => flxlg_gql_field( 'FlxLoginProvider!', __( 'Apple.', 'flx-login' ), 'apple' ),
			'appleTeamId'   => flxlg_gql_field( 'String!', __( 'Apple team ID.', 'flx-login' ), 'apple_team_id' ),
			'appleKeyId'    => flxlg_gql_field( 'String!', __( 'ID of the Apple .p8 key.', 'flx-login' ), 'apple_key_id' ),
			'codeOn'        => flxlg_gql_field( 'Boolean!', __( 'Sign-in with an e-mailed code is on.', 'flx-login' ), 'code_on' ),
			'codeStaff'     => flxlg_gql_field( 'Boolean!', __( 'Accounts with management rights may use the code too.', 'flx-login' ), 'code_staff' ),
			'register'      => flxlg_gql_field( 'FlxLoginRegister!', __( 'New accounts.', 'flx-login' ), 'register' ),
			'consent'       => flxlg_gql_field( 'Boolean!', __( 'New members accept the terms before the account is opened.', 'flx-login' ), 'consent' ),
			'onWpLogin'     => flxlg_gql_field( 'Boolean!', __( 'Buttons on the WordPress sign-in page.', 'flx-login' ), 'on_wp_login' ),
			'onWoocommerce' => flxlg_gql_field( 'Boolean!', __( 'Buttons on the WooCommerce sign-in and sign-up forms.', 'flx-login' ), 'on_woocommerce' ),
			'deleteData'    => flxlg_gql_field( 'Boolean!', __( 'Linked accounts are deleted when the plugin is deleted.', 'flx-login' ), 'delete_data' ),
			'siteRegisters' => flxlg_gql_field( 'Boolean!', __( 'WordPress or WooCommerce lets visitors register.', 'flx-login' ), 'site_registers' ),
			'woocommerce'   => flxlg_gql_field( 'Boolean!', __( 'WooCommerce is active.', 'flx-login' ), 'woocommerce' ),
			'siteKitGoogle' => flxlg_gql_field( 'Boolean!', __( 'Site Kit already shows a Google button on the sign-in forms.', 'flx-login' ), 'site_kit_google' ),
		),
	)
);

flx_gql_query(
	'flxLoginSettings',
	array(
		'type'        => 'FlxLoginSettings!',
		'description' => __( 'Sign-in settings.', 'flx-login' ),
		'cap'         => 'manage_options',
		'resolve'     => static fn(): array => FLXLG_Settings_Service::view(),
	)
);

$flxlg_settings_field = array(
	'type'        => 'FlxLoginSettings!',
	'description' => __( 'Settings after the change.', 'flx-login' ),
	'resolve'     => static fn(): array => FLXLG_Settings_Service::view(),
);

flx_gql_mutation(
	'flxLoginSettingsUpdate',
	array(
		'description' => __( 'Changes the sign-in settings. Fields you leave out stay as they are; nothing is written when any part is invalid.', 'flx-login' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'googleOn'        => array(
				'type'        => 'Boolean',
				'description' => __( 'Offer Google.', 'flx-login' ),
			),
			'googleClientId'  => array(
				'type'        => 'String',
				'description' => __( 'Google web client ID.', 'flx-login' ),
			),
			'googleSecret'    => array(
				'type'        => 'String',
				'description' => __( 'Google client secret; write-only, stored sealed. Empty keeps the saved one, "__clear__" removes it.', 'flx-login' ),
			),
			'googleAudiences' => array(
				'type'        => '[String!]',
				'description' => __( 'Client IDs of native apps; replaces the list.', 'flx-login' ),
			),
			'appleOn'         => array(
				'type'        => 'Boolean',
				'description' => __( 'Offer Apple.', 'flx-login' ),
			),
			'appleClientId'   => array(
				'type'        => 'String',
				'description' => __( 'Apple Services ID.', 'flx-login' ),
			),
			'appleAudiences'  => array(
				'type'        => '[String!]',
				'description' => __( 'Bundle IDs of native apps; replaces the list.', 'flx-login' ),
			),
			'appleTeamId'     => array(
				'type'        => 'String',
				'description' => __( 'Apple team ID.', 'flx-login' ),
			),
			'appleKeyId'      => array(
				'type'        => 'String',
				'description' => __( 'ID of the .p8 key.', 'flx-login' ),
			),
			'appleP8'         => array(
				'type'        => 'String',
				'description' => __( 'Content of the .p8 key; write-only, stored sealed. Empty keeps the saved one, "__clear__" removes it.', 'flx-login' ),
			),
			'codeOn'          => array(
				'type'        => 'Boolean',
				'description' => __( 'Offer sign-in with an e-mailed code.', 'flx-login' ),
			),
			'codeStaff'       => array(
				'type'        => 'Boolean',
				'description' => __( 'Let accounts with management rights use the code.', 'flx-login' ),
			),
			'register'        => array(
				'type'        => 'FlxLoginRegister',
				'description' => __( 'New accounts.', 'flx-login' ),
			),
			'consent'         => array(
				'type'        => 'Boolean',
				'description' => __( 'Ask new members to accept the terms.', 'flx-login' ),
			),
			'onWpLogin'       => array(
				'type'        => 'Boolean',
				'description' => __( 'Buttons on the WordPress sign-in page.', 'flx-login' ),
			),
			'onWoocommerce'   => array(
				'type'        => 'Boolean',
				'description' => __( 'Buttons on the WooCommerce forms.', 'flx-login' ),
			),
			'deleteData'      => array(
				'type'        => 'Boolean',
				'description' => __( 'Delete linked accounts with the plugin.', 'flx-login' ),
			),
		),
		'output'      => array( 'settings' => $flxlg_settings_field ),
		'resolve'     => static function ( array $input ) {
			/** @var array<string,mixed> $input */
			$r = FLXLG_Settings_Service::update( $input );
			return $r instanceof WP_Error ? $r : array();
		},
	)
);

flx_gql_mutation(
	'flxLoginTest',
	array(
		'description' => __( 'Tries the saved settings of one provider. This is the only place where the settings screen talks to the provider.', 'flx-login' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'provider' => array(
				'type'        => 'FlxLoginProviderId!',
				'description' => __( 'Provider to try.', 'flx-login' ),
			),
		),
		'output'      => array(
			'test'     => array(
				'type'        => 'FlxLoginTest',
				'description' => __( 'Result; empty when the test could not run.', 'flx-login' ),
			),
			'settings' => $flxlg_settings_field,
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXLG_Settings_Service::test( flx_gql_str( $input['provider'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'test' => $r );
		},
	)
);

unset( $flxlg_settings_field );
