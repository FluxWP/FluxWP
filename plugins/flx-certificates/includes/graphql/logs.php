<?php
/**
 * Audit log (flxCertificateLogs). Read only; managers only.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/log.php';

flx_gql_type(
	'FlxCertificateLog',
	array(
		'description' => __( 'One line of the audit log.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId'     => array( 'type' => 'Int!', 'description' => __( 'Line number.', 'flx-certificates' ), 'resolve' => static fn( $r ): int => flx_gql_int( flx_gql_arr( $r )['id'] ?? 0 ) ),
			'at'             => array( 'type' => 'FlxDateTime!', 'description' => __( 'When.', 'flx-certificates' ), 'resolve' => static fn( $r ): ?array => flx_gql_datetime( flx_gql_str( flx_gql_arr( $r )['at'] ?? '' ) ) ),
			'time'           => array( 'type' => 'String!', 'description' => __( 'When, with seconds, in the site time zone.', 'flx-certificates' ), 'resolve' => static fn( $r ): string => flxs_date( flx_gql_arr( $r )['at'] ?? '', 'd.m.Y H:i:s' ) ),
			'user'           => array( 'type' => 'String!', 'description' => __( 'Who, or the system.', 'flx-certificates' ) ),
			'action'         => array( 'type' => 'String!', 'description' => __( 'Action key.', 'flx-certificates' ) ),
			'actionLabel'    => array( 'type' => 'String!', 'description' => __( 'Action name.', 'flx-certificates' ) ),
			'objectType'     => array( 'type' => 'String!', 'description' => __( 'Kind of record: certificate, message, template, …', 'flx-certificates' ) ),
			'objectId'       => array( 'type' => 'Int!', 'description' => __( 'Record number.', 'flx-certificates' ) ),
			'message'        => array( 'type' => 'String!', 'description' => __( 'What happened.', 'flx-certificates' ) ),
			'context'        => array( 'type' => 'String', 'description' => __( 'Details as indented JSON. Keys and passwords are masked.', 'flx-certificates' ) ),
			'ip'             => array( 'type' => 'String!', 'description' => __( 'Address the request came from.', 'flx-certificates' ) ),
			'certificateUrl' => array( 'type' => 'String', 'description' => __( 'Page of the certificate, when it still exists.', 'flx-certificates' ) ),
			'recipient'      => array( 'type' => 'String', 'description' => __( 'Recipient of a message line.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_connection( 'FlxCertificateLog', __( 'A page of the audit log.', 'flx-certificates' ) );

flx_gql_type(
	'FlxCertificateLogAction',
	array(
		'description' => __( 'An action the log can be filtered by.', 'flx-certificates' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Action key.', 'flx-certificates' ) ),
			'label' => array( 'type' => 'String!', 'description' => __( 'Action name.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateLogsMeta',
	array(
		'description' => __( 'Filter choices and the download address of the audit log.', 'flx-certificates' ),
		'fields'      => array(
			'actions'   => array( 'type' => '[FlxCertificateLogAction!]!', 'description' => __( 'Actions.', 'flx-certificates' ) ),
			'users'     => array( 'type' => '[FlxCertificateChoice!]!', 'description' => __( 'Users of the certificates.', 'flx-certificates' ) ),
			'exportUrl' => array( 'type' => 'String!', 'description' => __( 'Signed CSV address for the same filters.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_input(
	'FlxCertificateLogFilterInput',
	array(
		'description' => __( 'Audit log filters.', 'flx-certificates' ),
		'fields'      => array(
			'action'     => array( 'type' => 'String', 'description' => __( 'Action key.', 'flx-certificates' ) ),
			'userId'     => array( 'type' => 'Int', 'description' => __( 'User.', 'flx-certificates' ) ),
			'objectType' => array( 'type' => 'String', 'description' => __( 'Kind of record.', 'flx-certificates' ) ),
			'objectId'   => array( 'type' => 'Int', 'description' => __( 'Record number.', 'flx-certificates' ) ),
			'from'       => array( 'type' => 'String', 'description' => __( 'First day (Y-m-d).', 'flx-certificates' ) ),
			'to'         => array( 'type' => 'String', 'description' => __( 'Last day (Y-m-d).', 'flx-certificates' ) ),
			'search'     => array( 'type' => 'String', 'description' => __( 'Text in the description or the details.', 'flx-certificates' ) ),
		),
	)
);

/**
 * @param array<mixed> $args Field arguments.
 * @return array{action:string,user:int,type:string,object:int,from:string,to:string,s:string}
 */
function flxs_gql_log_filter( array $args ): array {
	$f = flx_gql_arr( $args['filter'] ?? array() );
	return FLXS_Log_Service::filter(
		array(
			'action' => $f['action'] ?? '',
			'user'   => $f['userId'] ?? 0,
			'type'   => $f['objectType'] ?? '',
			'object' => $f['objectId'] ?? 0,
			'from'   => $f['from'] ?? '',
			'to'     => $f['to'] ?? '',
			's'      => $f['search'] ?? '',
		)
	);
}

$flxs_log_filter = array( 'filter' => array( 'type' => 'FlxCertificateLogFilterInput', 'description' => __( 'Filters.', 'flx-certificates' ) ) );

flx_gql_query(
	'flxCertificateLogs',
	array(
		'type'        => 'FlxCertificateLogConnection!',
		'description' => __( 'Who did what and when, newest first.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => flx_gql_connection_args( $flxs_log_filter ),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			$filter = flxs_gql_log_filter( flx_gql_arr( $args ) );
			return flx_gql_paginate( flx_gql_arr( $args ), static fn( int $offset, int $limit ): array => FLXS_Log_Service::page( $filter, $offset, $limit ) );
		},
	)
);

flx_gql_query(
	'flxCertificateLogsMeta',
	array(
		'type'        => 'FlxCertificateLogsMeta!',
		'description' => __( 'Filter choices of the audit log.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => $flxs_log_filter,
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			$actions = array();
			foreach ( flxs_log_actions() as $key => $label ) {
				$actions[] = array( 'key' => $key, 'label' => $label );
			}
			return array(
				'actions'   => $actions,
				'users'     => flxs_gql_user_choices(),
				'exportUrl' => FLXS_Log_Service::csv_url( flxs_gql_log_filter( flx_gql_arr( $args ) ) ),
			);
		},
	)
);
