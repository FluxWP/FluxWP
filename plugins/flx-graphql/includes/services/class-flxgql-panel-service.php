<?php
/**
 * Settings › Flux GraphQL: what the screen shows and what it saves.
 *
 * @package FLX_GraphQL
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/checks.php';

/**
 * Settings and state of Flux GraphQL for its own screen.
 *
 * @phpstan-type FlxGqlPanelSettings array{queryMode:string,ide:bool,introspection:bool,debug:bool,maxDepth:int,maxComplexity:int,maxPage:int,batchLimit:int,cacheTtl:int,corsOrigins:list<string>,uploadMaxMb:int}
 * @phpstan-type FlxGqlPanelCheck array{id:string,label:string,status:string,message:string}
 * @phpstan-type FlxGqlPanelStatus array{endpoint:string,uploadEndpoint:string,source:string,version:?string,working:bool,queryCount:int,packageCount:int,ideUrl:?string,useEmbeddedUrl:?string,checks:list<FlxGqlPanelCheck>}
 */
final class FLXGQL_Panel_Service {

	/** Field of the screen => key of the option. */
	private const KEYS = array(
		'queryMode'     => 'query_mode',
		'ide'           => 'ide',
		'introspection' => 'introspection',
		'debug'         => 'debug',
		'maxDepth'      => 'max_depth',
		'maxComplexity' => 'max_complexity',
		'maxPage'       => 'max_page',
		'batchLimit'    => 'batch_limit',
		'cacheTtl'      => 'cache_ttl',
		'uploadMaxMb'   => 'upload_max_mb',
	);

	/**
	 * The settings in use.
	 *
	 * @return FlxGqlPanelSettings
	 */
	public static function settings(): array {
		$s = flx_gql_settings();
		return array(
			'queryMode'     => $s['query_mode'],
			'ide'           => $s['ide'],
			'introspection' => $s['introspection'],
			'debug'         => $s['debug'],
			'maxDepth'      => $s['max_depth'],
			'maxComplexity' => $s['max_complexity'],
			'maxPage'       => $s['max_page'],
			'batchLimit'    => $s['batch_limit'],
			'cacheTtl'      => $s['cache_ttl'],
			'corsOrigins'   => '' === $s['cors_origins'] ? array() : explode( "\n", $s['cors_origins'] ),
			'uploadMaxMb'   => $s['upload_max_mb'],
		);
	}

	/**
	 * Changes settings. What is left out stays as it is; numbers are kept inside their range. Nothing is written
	 * when an address is not valid.
	 *
	 * @param array<string,mixed> $input Fields of FlxGraphqlSettingsUpdateInput.
	 * @return true|WP_Error
	 */
	public static function update( array $input ) {
		$next = flx_gql_settings();
		foreach ( self::KEYS as $field => $key ) {
			if ( isset( $input[ $field ] ) ) {
				$next[ $key ] = $input[ $field ];
			}
		}
		if ( isset( $input['corsOrigins'] ) && is_array( $input['corsOrigins'] ) ) {
			$origins = array();
			foreach ( $input['corsOrigins'] as $origin ) {
				$origin = trim( flx_gql_str( $origin ) );
				if ( '' === $origin ) {
					continue;
				}
				if ( ! flx_gql_is_origin( $origin ) ) {
					/* translators: %s: what was typed. */
					return new WP_Error( 'flxgql_origin', sprintf( __( 'This is not a site address: %s. Write it like https://www.example.com, without a path.', 'flx-graphql' ), $origin ), array( 'graphql_code' => 'INVALID_INPUT', 'field' => 'corsOrigins' ) );
				}
				$origins[] = $origin;
			}
			$next['cors_origins'] = implode( "\n", $origins );
		}
		update_option( 'flxgql_settings', $next, false ); // Validated by pre_update_option_flxgql_settings.
		return true;
	}

	/**
	 * The running GraphQL server and its checks.
	 *
	 * @return FlxGqlPanelStatus
	 */
	public static function status(): array {
		$state = flx_gql_state();
		$known = flx_gql_persisted();
		return array(
			'endpoint'       => flx_gql_endpoint(),
			'uploadEndpoint' => rest_url( 'flx/v1/upload' ),
			'source'         => $state['source'],
			'version'        => '' !== $state['version'] ? $state['version'] : null,
			'working'        => $state['ok'],
			'queryCount'     => count( $known['queries'] ),
			'packageCount'   => count( $known['files'] ),
			'ideUrl'         => flx_gql_settings()['ide'] && 'embedded' === $state['source'] ? admin_url( 'admin.php?page=graphiql-ide' ) : null,
			'useEmbeddedUrl' => 'external' === $state['source'] && current_user_can( 'activate_plugins' ) ? flx_gql_use_embedded_url() : null,
			'checks'         => array_map(
				static fn( array $row ): array => array(
					'id'      => $row['id'],
					'label'   => $row['label'],
					'status'  => $row['status'],
					'message' => $row['message'],
				),
				flx_gql_check_rows()
			),
		);
	}
}
