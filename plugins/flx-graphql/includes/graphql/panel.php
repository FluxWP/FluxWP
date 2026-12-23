<?php
/**
 * Schema of Settings › Flux GraphQL (part `panel`, kit/parts.php). Loaded only when a request asks for it.
 *
 * @package FLX_GraphQL
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/services/class-flxgql-panel-service.php';

flx_gql_enum(
	'FlxGraphqlQueryMode',
	array(
		'description' => __( 'Which queries run over HTTP.', 'flx-graphql' ),
		'values'      => array(
			'STRICT' => array( 'value' => 'strict', 'description' => __( 'Only queries shipped with FluxWP packages.', 'flx-graphql' ) ),
			'ADMINS' => array( 'value' => 'admins', 'description' => __( 'Administrators may also send any query.', 'flx-graphql' ) ),
			'OPEN'   => array( 'value' => 'open', 'description' => __( 'Anyone may send any query.', 'flx-graphql' ) ),
		),
	)
);

flx_gql_enum(
	'FlxGraphqlSource',
	array(
		'description' => __( 'Which WPGraphQL answers the requests.', 'flx-graphql' ),
		'values'      => array(
			'EMBEDDED' => array( 'value' => 'embedded', 'description' => __( 'The copy inside Flux GraphQL.', 'flx-graphql' ) ),
			'EXTERNAL' => array( 'value' => 'external', 'description' => __( 'A separately installed WPGraphQL plugin.', 'flx-graphql' ) ),
			'NONE'     => array( 'value' => 'none', 'description' => __( 'None is loaded.', 'flx-graphql' ) ),
		),
	)
);

flx_gql_enum(
	'FlxGraphqlCheckStatus',
	array(
		'description' => __( 'Result of a check.', 'flx-graphql' ),
		'values'      => array(
			'OK'      => array( 'value' => 'ok', 'description' => __( 'Works.', 'flx-graphql' ) ),
			'WARNING' => array( 'value' => 'warning', 'description' => __( 'Works, but deserves a look.', 'flx-graphql' ) ),
			'ERROR'   => array( 'value' => 'error', 'description' => __( 'Does not work.', 'flx-graphql' ) ),
			'INFO'    => array( 'value' => 'info', 'description' => __( 'For information.', 'flx-graphql' ) ),
		),
	)
);

flx_gql_type(
	'FlxGraphqlSettings',
	array(
		'description' => __( 'Settings of Flux GraphQL.', 'flx-graphql' ),
		'fields'      => array(
			'queryMode'     => array(
				'type'        => 'FlxGraphqlQueryMode!',
				'description' => __( 'Which queries run over HTTP.', 'flx-graphql' ),
			),
			'ide'           => array(
				'type'        => 'Boolean!',
				'description' => __( 'The GraphiQL IDE is on; administrators may send any query while it is.', 'flx-graphql' ),
			),
			'introspection' => array(
				'type'        => 'Boolean!',
				'description' => __( 'Visitors may read the schema.', 'flx-graphql' ),
			),
			'debug'         => array(
				'type'        => 'Boolean!',
				'description' => __( 'Administrators get debug messages in the answers.', 'flx-graphql' ),
			),
			'maxDepth'      => array(
				'type'        => 'Int!',
				'description' => __( 'Deepest nesting of a query that FluxWP does not ship (3–50).', 'flx-graphql' ),
			),
			'maxComplexity' => array(
				'type'        => 'Int!',
				'description' => __( 'Highest complexity of a query that FluxWP does not ship (100–20000).', 'flx-graphql' ),
			),
			'maxPage'       => array(
				'type'        => 'Int!',
				'description' => __( 'Most records one page of a list returns (10–100).', 'flx-graphql' ),
			),
			'batchLimit'    => array(
				'type'        => 'Int!',
				'description' => __( 'Most queries in one request (1–50).', 'flx-graphql' ),
			),
			'cacheTtl'      => array(
				'type'        => 'Int!',
				'description' => __( 'Seconds a public read may be cached; 0 = never.', 'flx-graphql' ),
			),
			'corsOrigins'   => array(
				'type'        => '[String!]!',
				'description' => __( 'Other sites whose pages may call the endpoint.', 'flx-graphql' ),
			),
			'uploadMaxMb'   => array(
				'type'        => 'Int!',
				'description' => __( 'Largest upload in megabytes (1–512).', 'flx-graphql' ),
			),
		),
	)
);

flx_gql_type(
	'FlxGraphqlCheck',
	array(
		'description' => __( 'A check of the GraphQL server.', 'flx-graphql' ),
		'fields'      => array(
			'id'      => array(
				'type'        => 'String!',
				'description' => __( 'Stable name of the check.', 'flx-graphql' ),
			),
			'label'   => array(
				'type'        => 'String!',
				'description' => __( 'What is checked, in the user\'s language.', 'flx-graphql' ),
			),
			'status'  => array(
				'type'        => 'FlxGraphqlCheckStatus!',
				'description' => __( 'Result.', 'flx-graphql' ),
			),
			'message' => array(
				'type'        => 'String!',
				'description' => __( 'The result in words, in the user\'s language.', 'flx-graphql' ),
			),
		),
	)
);

flx_gql_type(
	'FlxGraphqlStatus',
	array(
		'description' => __( 'State of the GraphQL server.', 'flx-graphql' ),
		'fields'      => array(
			'endpoint'       => array(
				'type'        => 'String!',
				'description' => __( 'Address of the GraphQL API.', 'flx-graphql' ),
			),
			'uploadEndpoint' => array(
				'type'        => 'String!',
				'description' => __( 'Address files are uploaded to.', 'flx-graphql' ),
			),
			'source'         => array(
				'type'        => 'FlxGraphqlSource!',
				'description' => __( 'Which WPGraphQL answers the requests.', 'flx-graphql' ),
			),
			'version'        => array(
				'type'        => 'String',
				'description' => __( 'Version of that WPGraphQL; empty when none is loaded.', 'flx-graphql' ),
			),
			'working'        => array(
				'type'        => 'Boolean!',
				'description' => __( 'Its version is one FluxWP works with.', 'flx-graphql' ),
			),
			'queryCount'     => array(
				'type'        => 'Int!',
				'description' => __( 'Queries the active packages ship.', 'flx-graphql' ),
			),
			'packageCount'   => array(
				'type'        => 'Int!',
				'description' => __( 'Active packages that ship queries.', 'flx-graphql' ),
			),
			'ideUrl'         => array(
				'type'        => 'String',
				'description' => __( 'Address of the GraphiQL IDE; empty while it is off.', 'flx-graphql' ),
			),
			'useEmbeddedUrl' => array(
				'type'        => 'String',
				'description' => __( 'One-time address that deactivates the separate WPGraphQL plugin; empty when there is none or the user may not do that.', 'flx-graphql' ),
			),
			'checks'         => array(
				'type'        => '[FlxGraphqlCheck!]!',
				'description' => __( 'Checks of the server.', 'flx-graphql' ),
			),
		),
	)
);

flx_gql_query(
	'flxGraphqlSettings',
	array(
		'type'        => 'FlxGraphqlSettings!',
		'cap'         => 'manage_options',
		'description' => __( 'Settings of Flux GraphQL.', 'flx-graphql' ),
		'resolve'     => static fn(): array => FLXGQL_Panel_Service::settings(),
	)
);

flx_gql_query(
	'flxGraphqlStatus',
	array(
		'type'        => 'FlxGraphqlStatus!',
		'cap'         => 'manage_options',
		'description' => __( 'State of the GraphQL server.', 'flx-graphql' ),
		'resolve'     => static fn(): array => FLXGQL_Panel_Service::status(),
	)
);

flx_gql_mutation(
	'flxGraphqlSettingsUpdate',
	array(
		'description' => __( 'Changes the settings of Flux GraphQL. Fields you leave out stay as they are; numbers are kept inside their range.', 'flx-graphql' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'queryMode'     => array(
				'type'        => 'FlxGraphqlQueryMode',
				'description' => __( 'Which queries run over HTTP.', 'flx-graphql' ),
			),
			'ide'           => array(
				'type'        => 'Boolean',
				'description' => __( 'Turn the GraphiQL IDE on or off.', 'flx-graphql' ),
			),
			'introspection' => array(
				'type'        => 'Boolean',
				'description' => __( 'Let visitors read the schema.', 'flx-graphql' ),
			),
			'debug'         => array(
				'type'        => 'Boolean',
				'description' => __( 'Send debug messages to administrators.', 'flx-graphql' ),
			),
			'maxDepth'      => array(
				'type'        => 'Int',
				'description' => __( 'Deepest nesting of a query that FluxWP does not ship (3–50).', 'flx-graphql' ),
			),
			'maxComplexity' => array(
				'type'        => 'Int',
				'description' => __( 'Highest complexity of a query that FluxWP does not ship (100–20000).', 'flx-graphql' ),
			),
			'maxPage'       => array(
				'type'        => 'Int',
				'description' => __( 'Most records one page of a list returns (10–100).', 'flx-graphql' ),
			),
			'batchLimit'    => array(
				'type'        => 'Int',
				'description' => __( 'Most queries in one request (1–50).', 'flx-graphql' ),
			),
			'cacheTtl'      => array(
				'type'        => 'Int',
				'description' => __( 'Seconds a public read may be cached; 0 = never.', 'flx-graphql' ),
			),
			'corsOrigins'   => array(
				'type'        => '[String!]',
				'description' => __( 'Other sites whose pages may call the endpoint (https://www.example.com); replaces the list.', 'flx-graphql' ),
			),
			'uploadMaxMb'   => array(
				'type'        => 'Int',
				'description' => __( 'Largest upload in megabytes (1–512).', 'flx-graphql' ),
			),
		),
		'output'      => array(
			'settings' => array(
				'type'        => 'FlxGraphqlSettings!',
				'description' => __( 'Settings after the change.', 'flx-graphql' ),
				'resolve'     => static fn(): array => FLXGQL_Panel_Service::settings(),
			),
			'status'   => array(
				'type'        => 'FlxGraphqlStatus!',
				'description' => __( 'State of the server after the change.', 'flx-graphql' ),
				'resolve'     => static fn(): array => FLXGQL_Panel_Service::status(),
			),
		),
		'resolve'     => static function ( array $input ) {
			/** @var array<string,mixed> $input */
			$saved = FLXGQL_Panel_Service::update( $input );
			return $saved instanceof WP_Error ? $saved : array();
		},
	)
);
