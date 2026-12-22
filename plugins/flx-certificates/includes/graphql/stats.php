<?php
/**
 * Dashboard (flxCertificateStats, flxCertificateStatsMeta). Read only.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificateStatsUnit',
	array(
		'description' => __( 'What one bar of the dashboard stands for.', 'flx-certificates' ),
		'values'      => array(
			'DAY'   => array( 'value' => 'day', 'description' => __( 'A day.', 'flx-certificates' ) ),
			'MONTH' => array( 'value' => 'month', 'description' => __( 'A month (periods over 92 days).', 'flx-certificates' ) ),
		),
	)
);

$flxs_stat_counts = array(
	'saplings'     => array( 'type' => 'Int!', 'description' => __( 'Saplings.', 'flx-certificates' ) ),
	'certificates' => array( 'type' => 'Int!', 'description' => __( 'Certificates, without the revoked ones.', 'flx-certificates' ) ),
);

flx_gql_type(
	'FlxCertificateStatsPoint',
	array(
		'description' => __( 'Saplings and certificates of one day, month or weekday.', 'flx-certificates' ),
		'fields'      => array( 'key' => array( 'type' => 'String!', 'description' => __( 'Y-m-d, Y-m, or 1 (Monday) to 7.', 'flx-certificates' ) ) ) + $flxs_stat_counts,
	)
);

flx_gql_type(
	'FlxCertificateStatsShare',
	array(
		'description' => __( 'Saplings and certificates of one referrer, template or event.', 'flx-certificates' ),
		'fields'      => array(
			'id'   => array( 'type' => 'Int!', 'description' => __( 'ID; 0 for certificates without one.', 'flx-certificates' ) ),
			'name' => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-certificates' ) ),
		) + $flxs_stat_counts,
	)
);

flx_gql_type(
	'FlxCertificateStatsPerson',
	array(
		'description' => __( 'One of the people with the most saplings in the period.', 'flx-certificates' ),
		'fields'      => array(
			'id'    => array( 'type' => 'Int!', 'description' => __( 'Person.', 'flx-certificates' ) ),
			'name'  => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-certificates' ) ),
			'phone' => array( 'type' => 'String!', 'description' => __( 'Masked phone number.', 'flx-certificates' ) ),
		) + $flxs_stat_counts,
	)
);

flx_gql_type(
	'FlxCertificateStatsDelivery',
	array(
		'description' => __( 'Messages of one channel in the period.', 'flx-certificates' ),
		'fields'      => array(
			'label'     => array( 'type' => 'String!', 'description' => __( 'Channel name.', 'flx-certificates' ) ),
			'sent'      => array( 'type' => 'Int!', 'description' => __( 'Sent.', 'flx-certificates' ) ),
			'failed'    => array( 'type' => 'Int!', 'description' => __( 'Failed.', 'flx-certificates' ) ),
			'waiting'   => array( 'type' => 'Int!', 'description' => __( 'Queued or being sent.', 'flx-certificates' ) ),
			'cancelled' => array( 'type' => 'Int!', 'description' => __( 'Cancelled.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateEventChoice',
	array(
		'description' => __( 'An event in a filter.', 'flx-certificates' ),
		'fields'      => array(
			'id'     => array( 'type' => 'Int!', 'description' => __( 'Event.', 'flx-certificates' ) ),
			'name'   => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-certificates' ) ),
			'status' => array( 'type' => 'FlxCertificateEventStatus!', 'description' => __( 'Open, or closed and archived.', 'flx-certificates' ) ),
			'target' => array( 'type' => 'Int!', 'description' => __( 'Sapling goal; 0 when there is none.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateStats',
	array(
		'description' => __( 'Dashboard figures of a period. Revoked certificates are not counted.', 'flx-certificates' ),
		'fields'      => array(
			'from'                 => array( 'type' => 'String!', 'description' => __( 'First day (Y-m-d).', 'flx-certificates' ) ),
			'to'                   => array( 'type' => 'String!', 'description' => __( 'Last day (Y-m-d).', 'flx-certificates' ) ),
			'days'                 => array( 'type' => 'Int!', 'description' => __( 'Length in days.', 'flx-certificates' ) ),
			'unit'                 => array( 'type' => 'FlxCertificateStatsUnit!', 'description' => __( 'Step of the series.', 'flx-certificates' ) ),
			'people'               => array( 'type' => 'Int!', 'description' => __( 'People with a certificate.', 'flx-certificates' ) ),
			'newPeople'            => array( 'type' => 'Int!', 'description' => __( 'People whose first certificate is in the period.', 'flx-certificates' ) ),
			'revoked'              => array( 'type' => 'Int!', 'description' => __( 'Revoked certificates.', 'flx-certificates' ) ),
			'busiest'              => array( 'type' => 'FlxCertificateStatsPoint', 'description' => __( 'Day or month with the most saplings.', 'flx-certificates' ) ),
			'previousSaplings'     => array( 'type' => 'Int!', 'description' => __( 'Saplings of the period before, of the same length.', 'flx-certificates' ) ),
			'previousCertificates' => array( 'type' => 'Int!', 'description' => __( 'Certificates of the period before.', 'flx-certificates' ) ),
			'allSaplings'          => array( 'type' => 'Int!', 'description' => __( 'Saplings to date, whatever the period.', 'flx-certificates' ) ),
			'series'               => array( 'type' => '[FlxCertificateStatsPoint!]!', 'description' => __( 'Days or months of the period, empty ones included.', 'flx-certificates' ) ),
			'weekdays'             => array( 'type' => '[FlxCertificateStatsPoint!]!', 'description' => __( 'Monday to Sunday.', 'flx-certificates' ) ),
			'byReferrer'           => array( 'type' => '[FlxCertificateStatsShare!]!', 'description' => __( 'Per referrer, most saplings first.', 'flx-certificates' ) ),
			'byTemplate'           => array( 'type' => '[FlxCertificateStatsShare!]!', 'description' => __( 'Per template.', 'flx-certificates' ) ),
			'byEvent'              => array( 'type' => '[FlxCertificateStatsShare!]!', 'description' => __( 'Per event.', 'flx-certificates' ) ),
			'event'                => array( 'type' => 'FlxCertificateEventChoice', 'description' => __( 'The event the figures are filtered by.', 'flx-certificates' ) ),
			'top'                  => array( 'type' => '[FlxCertificateStatsPerson!]!', 'description' => __( 'Ten people with the most saplings.', 'flx-certificates' ) ),
			'deliveries'           => array( 'type' => '[FlxCertificateStatsDelivery!]!', 'description' => __( 'Messages per channel.', 'flx-certificates' ) ),
		) + $flxs_stat_counts,
	)
);

flx_gql_type(
	'FlxCertificateStatsMeta',
	array(
		'description' => __( 'Filter choices of the dashboard.', 'flx-certificates' ),
		'fields'      => array(
			'ownOnly'   => array( 'type' => 'Boolean!', 'description' => __( 'The viewer only sees the certificates they created.', 'flx-certificates' ) ),
			'referrers' => array( 'type' => '[FlxCertificateChoice!]!', 'description' => __( 'Referring staff.', 'flx-certificates' ), 'resolve' => static fn(): array => flxs_gql_user_choices() ),
			'templates' => array( 'type' => '[FlxCertificateChoice!]!', 'description' => __( 'Templates.', 'flx-certificates' ) ),
			'events'    => array( 'type' => '[FlxCertificateEventChoice!]!', 'description' => __( 'Events, open and archived.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_query(
	'flxCertificateStats',
	array(
		'type'        => 'FlxCertificateStats!',
		'description' => __( 'Saplings, certificates, people and deliveries of a period.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_dashboard', 'flxs_manage' ),
		'args'        => array(
			'from'       => array( 'type' => 'String', 'description' => __( 'First day (Y-m-d); from the first certificate when empty.', 'flx-certificates' ) ),
			'to'         => array( 'type' => 'String', 'description' => __( 'Last day (Y-m-d); today when empty.', 'flx-certificates' ) ),
			'referrerId' => array( 'type' => 'Int', 'description' => __( 'Referrer; 0 for certificates without one.', 'flx-certificates' ) ),
			'templateId' => array( 'type' => 'Int', 'description' => __( 'Template.', 'flx-certificates' ) ),
			'eventId'    => array( 'type' => 'Int', 'description' => __( 'Event; 0 for certificates without one.', 'flx-certificates' ) ),
		),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			return FLXS_Stats_Service::stats(
				flx_gql_str( $args['from'] ?? '' ),
				flx_gql_str( $args['to'] ?? '' ),
				isset( $args['referrerId'] ) ? flx_gql_int( $args['referrerId'] ) : null,
				flx_gql_int( $args['templateId'] ?? 0 ),
				isset( $args['eventId'] ) ? flx_gql_int( $args['eventId'] ) : null
			);
		},
	)
);

flx_gql_query(
	'flxCertificateStatsMeta',
	array(
		'type'        => 'FlxCertificateStatsMeta!',
		'description' => __( 'Filter choices of the dashboard.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_dashboard', 'flxs_manage' ),
		'resolve'     => static fn(): array => FLXS_Stats_Service::choices(),
	)
);
