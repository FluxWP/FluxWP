<?php
/**
 * Flux Chat GraphQL schema, part 3: scheduled WhatsApp reports. Loaded on flx_gql_register after schema.php;
 * everything goes through FLXC_Report_Service. Allowed for "manage reports", or for a call center manager.
 *
 * @package FLX_Chat
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/reports.php';

$flxc_gql_reports = static fn(): bool => (bool) flxc_reports_can_manage();

flx_gql_type(
	'FlxChatReportRule',
	array(
		'description' => __( 'A scheduled WhatsApp report.', 'flx-chat' ),
		'fields'      => array(
			'id'             => array( 'type' => 'String!', 'description' => __( 'Rule id.', 'flx-chat' ) ),
			'title'          => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-chat' ) ),
			'active'         => array( 'type' => 'Boolean!', 'description' => __( 'Scheduled.', 'flx-chat' ) ),
			'audience'       => array( 'type' => 'FlxChatReportAudience!', 'description' => __( 'Who gets it.', 'flx-chat' ) ),
			'users'          => array( 'type' => '[Int!]!', 'description' => __( 'Selected people when the audience is USERS.', 'flx-chat' ) ),
			'content'        => array( 'type' => 'FlxChatReportContent!', 'description' => __( 'What it says.', 'flx-chat' ) ),
			'period'         => array( 'type' => 'FlxChatReportPeriod!', 'description' => __( 'Period covered.', 'flx-chat' ) ),
			'freq'           => array( 'type' => 'FlxChatReportFreq!', 'description' => __( 'How often.', 'flx-chat' ) ),
			'weekday'        => array( 'type' => 'Int!', 'description' => __( 'Day of week, 1 Monday to 7 Sunday.', 'flx-chat' ) ),
			'monthday'       => array( 'type' => 'Int!', 'description' => __( 'Day of month, 1 to 28.', 'flx-chat' ) ),
			'time'           => array( 'type' => 'String!', 'description' => __( 'Send time, HH:MM, site time zone.', 'flx-chat' ) ),
			'motivation'     => array( 'type' => 'String!', 'description' => __( 'Closing lines, one per line.', 'flx-chat' ) ),
			'recipientCount' => array( 'type' => 'Int!', 'description' => __( 'People with a number and permission.', 'flx-chat' ) ),
			'lastSent'       => array( 'type' => 'FlxDateTime', 'description' => __( 'Day of the last complete send. Null when never.', 'flx-chat' ), 'resolve' => static fn( $r ): ?array => flxc_gql_ts( flx_gql_arr( $r )['lastSent'] ?? 0 ) ),
		),
	)
);

flx_gql_type(
	'FlxChatReportPerson',
	array(
		'description' => __( 'A person a report can be sent to.', 'flx-chat' ),
		'fields'      => array(
			'databaseId' => array( 'type' => 'Int!', 'description' => __( 'User id.', 'flx-chat' ), 'resolve' => static fn( $p ): int => FLXC_Val::int( flx_gql_arr( $p )['id'] ?? 0 ) ),
			'name'       => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-chat' ) ),
			'hasNumber'  => array( 'type' => 'Boolean!', 'description' => __( 'A WhatsApp number is saved on the profile.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatReportDay',
	array(
		'description' => __( 'A weekday.', 'flx-chat' ),
		'fields'      => array(
			'value' => array( 'type' => 'Int!', 'description' => __( '1 Monday to 7 Sunday.', 'flx-chat' ) ),
			'label' => array( 'type' => 'String!', 'description' => __( 'Name in the site language.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatReports',
	array(
		'description' => __( 'The reports screen.', 'flx-chat' ),
		'fields'      => array(
			'on'     => array( 'type' => 'Boolean!', 'description' => __( 'Flux Roles and Flux Donate are active, so reports can be sent.', 'flx-chat' ) ),
			'days'   => array( 'type' => '[FlxChatReportDay!]!', 'description' => __( 'Weekdays.', 'flx-chat' ) ),
			'people' => array( 'type' => '[FlxChatReportPerson!]!', 'description' => __( 'People who can receive or view reports, at most 300.', 'flx-chat' ) ),
			'rules'  => array( 'type' => '[FlxChatReportRule!]!', 'description' => __( 'Rules.', 'flx-chat' ) ),
		),
	)
);

flx_gql_enum(
	'FlxChatReportAudience',
	array(
		'description' => __( 'Who gets a report.', 'flx-chat' ),
		'values'      => array(
			'RECEIVE' => array( 'value' => 'receive', 'description' => __( 'Everyone who can receive reports.', 'flx-chat' ) ),
			'VIEW'    => array( 'value' => 'view', 'description' => __( 'Those who can see the overall report.', 'flx-chat' ) ),
			'USERS'   => array( 'value' => 'users', 'description' => __( 'Selected people.', 'flx-chat' ) ),
		),
	)
);
flx_gql_enum(
	'FlxChatReportContent',
	array(
		'description' => __( 'What a report says.', 'flx-chat' ),
		'values'      => array(
			'OWN'     => array( 'value' => 'own', 'description' => __( 'The person\'s own donations.', 'flx-chat' ) ),
			'GENERAL' => array( 'value' => 'general', 'description' => __( 'Overall totals and per staff.', 'flx-chat' ) ),
		),
	)
);
flx_gql_enum(
	'FlxChatReportPeriod',
	array(
		'description' => __( 'Period a report covers.', 'flx-chat' ),
		'values'      => array(
			'TODAY'     => array( 'value' => 'today' ),
			'YESTERDAY' => array( 'value' => 'yesterday' ),
			'WEEK'      => array( 'value' => 'week', 'description' => __( 'Last 7 days.', 'flx-chat' ) ),
			'MONTH'     => array( 'value' => 'month', 'description' => __( 'This month.', 'flx-chat' ) ),
		),
	)
);
flx_gql_enum(
	'FlxChatReportFreq',
	array(
		'description' => __( 'How often a report goes out.', 'flx-chat' ),
		'values'      => array(
			'DAILY'   => array( 'value' => 'daily' ),
			'WEEKLY'  => array( 'value' => 'weekly' ),
			'MONTHLY' => array( 'value' => 'monthly' ),
		),
	)
);
flx_gql_enum(
	'FlxChatReportSendMode',
	array(
		'description' => __( 'Who a manual send goes to.', 'flx-chat' ),
		'values'      => array(
			'TEST' => array( 'value' => 'test', 'description' => __( 'Only the viewer.', 'flx-chat' ) ),
			'ALL'  => array( 'value' => 'all', 'description' => __( 'Every recipient, a few people per call (see next).', 'flx-chat' ) ),
		),
	)
);

flx_gql_input(
	'FlxChatReportInput',
	array(
		'description' => __( 'The editable fields of a report rule.', 'flx-chat' ),
		'fields'      => array(
			'id'         => array( 'type' => 'String!', 'description' => __( 'Rule id.', 'flx-chat' ) ),
			'title'      => array( 'type' => 'String', 'description' => __( 'Name.', 'flx-chat' ) ),
			'active'     => array( 'type' => 'Boolean', 'description' => __( 'Scheduled.', 'flx-chat' ) ),
			'audience'   => array( 'type' => 'FlxChatReportAudience', 'description' => __( 'Who gets it.', 'flx-chat' ) ),
			'users'      => array( 'type' => '[Int!]', 'description' => __( 'Selected people.', 'flx-chat' ) ),
			'content'    => array( 'type' => 'FlxChatReportContent', 'description' => __( 'What it says.', 'flx-chat' ) ),
			'period'     => array( 'type' => 'FlxChatReportPeriod', 'description' => __( 'Period.', 'flx-chat' ) ),
			'freq'       => array( 'type' => 'FlxChatReportFreq', 'description' => __( 'How often.', 'flx-chat' ) ),
			'weekday'    => array( 'type' => 'Int', 'description' => __( 'Day of week.', 'flx-chat' ) ),
			'monthday'   => array( 'type' => 'Int', 'description' => __( 'Day of month.', 'flx-chat' ) ),
			'time'       => array( 'type' => 'String', 'description' => __( 'HH:MM.', 'flx-chat' ) ),
			'motivation' => array( 'type' => 'String', 'description' => __( 'Closing lines.', 'flx-chat' ) ),
		),
	)
);

flx_gql_query(
	'flxChatReports',
	array(
		'type'        => 'FlxChatReports!',
		'description' => __( 'Report rules and the people they can reach.', 'flx-chat' ),
		'cap'         => $flxc_gql_reports,
		'resolve'     => static function (): array {
			flx_gql_cache_tag( FLXC_Report_Service::CACHE );
			return FLXC_Report_Service::screen();
		},
	)
);

flx_gql_query(
	'flxChatReportPreview',
	array(
		'type'        => 'String!',
		'description' => __( 'The text of a report as the viewer would get it, with the fields as typed. Saves and sends nothing.', 'flx-chat' ),
		'cap'         => $flxc_gql_reports,
		'args'        => array( 'rule' => array( 'type' => 'FlxChatReportInput!', 'description' => __( 'The rule; fields left out keep their saved value.', 'flx-chat' ) ) ),
		'resolve'     => static function ( $root, array $args ) {
			unset( $root );
			$rule = flx_gql_arr( $args['rule'] );
			$list = FLXC_Report_Service::merge( array( $rule ) );
			foreach ( $list ?? array() as $r ) {
				if ( FLXC_Val::str( $r['id'] ?? '' ) === FLXC_Val::str( $rule['id'] ?? '' ) ) {
					return FLXC_Report_Service::preview( $r );
				}
			}
			return flxc_gql_report_missing();
		},
	)
);

/** The rule was deleted meanwhile. */
function flxc_gql_report_missing(): WP_Error {
	return new WP_Error( 'flxc_report_missing', __( 'Report not found.', 'flx-chat' ), array( 'status' => 404 ) );
}

/**
 * Reports payload.
 *
 * @return array{reports: array<string,mixed>}
 */
function flxc_gql_reports_payload(): array {
	return array( 'reports' => FLXC_Report_Service::screen() );
}

flx_gql_mutation(
	'flxChatReportsSave',
	array(
		'description' => __( 'Save the report rules that are sent. Rules not in the list keep their value.', 'flx-chat' ),
		'cap'         => $flxc_gql_reports,
		'input'       => array( 'rules' => array( 'type' => '[FlxChatReportInput!]!', 'description' => __( 'Rules.', 'flx-chat' ) ) ),
		'output'      => array( 'reports' => array( 'type' => 'FlxChatReports!', 'description' => __( 'Reports after the save.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ) {
			$list = FLXC_Report_Service::merge( flx_gql_arr( $input['rules'] ) );
			if ( null === $list ) {
				return flxc_gql_report_missing();
			}
			flxc_reports_save( $list );
			FLXC_Report_Service::changed();
			return flxc_gql_reports_payload();
		},
	)
);

flx_gql_mutation(
	'flxChatReportAdd',
	array(
		'description' => __( 'Add an inactive report rule.', 'flx-chat' ),
		'cap'         => $flxc_gql_reports,
		'input'       => array(),
		'output'      => array(
			'id'      => array( 'type' => 'String!', 'description' => __( 'The new rule.', 'flx-chat' ) ),
			'reports' => array( 'type' => 'FlxChatReports!', 'description' => __( 'Reports after the change.', 'flx-chat' ) ),
		),
		'resolve'     => static function (): array {
			$list = FLXC_Report_Service::with_new( FLXC_Report_Service::rules() );
			$last = end( $list );
			flxc_reports_save( $list );
			FLXC_Report_Service::changed();
			return array( 'id' => FLXC_Val::str( is_array( $last ) ? ( $last['id'] ?? '' ) : '' ) ) + flxc_gql_reports_payload();
		},
	)
);

flx_gql_mutation(
	'flxChatReportDelete',
	array(
		'description' => __( 'Delete a report rule.', 'flx-chat' ),
		'cap'         => $flxc_gql_reports,
		'input'       => array( 'id' => array( 'type' => 'String!', 'description' => __( 'Rule id.', 'flx-chat' ) ) ),
		'output'      => array( 'reports' => array( 'type' => 'FlxChatReports!', 'description' => __( 'Reports after the change.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ) {
			$id = FLXC_Val::str( $input['id'] );
			if ( null === FLXC_Report_Service::rule( $id ) ) {
				return flxc_gql_report_missing();
			}
			flxc_reports_save( FLXC_Report_Service::without( FLXC_Report_Service::rules(), $id ) );
			FLXC_Report_Service::changed();
			return flxc_gql_reports_payload();
		},
	)
);

flx_gql_mutation(
	'flxChatReportSend',
	array(
		'description' => __( 'Send a saved report now: a test to the viewer, or to every recipient. A long list is sent in parts: call again with after = next until next is null.', 'flx-chat' ),
		'cap'         => $flxc_gql_reports,
		'input'       => array(
			'id'    => array( 'type' => 'String!', 'description' => __( 'Rule id.', 'flx-chat' ) ),
			'mode'  => array( 'type' => 'FlxChatReportSendMode!', 'description' => __( 'Who gets it.', 'flx-chat' ) ),
			'after' => array( 'type' => 'Int', 'description' => __( 'next of the previous call.', 'flx-chat' ) ),
		),
		'output'      => array(
			'sent'  => array( 'type' => 'Int', 'description' => __( 'Messages sent by this call. Null when the request was refused.', 'flx-chat' ) ),
			'done'  => array( 'type' => 'Int', 'description' => __( 'People handled so far.', 'flx-chat' ) ),
			'total' => array( 'type' => 'Int', 'description' => __( 'Recipients.', 'flx-chat' ) ),
			'next'  => array( 'type' => 'Int', 'description' => __( 'Where to go on; null when everyone was handled.', 'flx-chat' ) ),
		),
		'resolve'     => static function ( array $input ) {
			$rule = FLXC_Report_Service::rule( FLXC_Val::str( $input['id'] ) );
			if ( null === $rule ) {
				return flxc_gql_report_missing();
			}
			if ( 'test' !== $input['mode'] ) {
				return FLXC_Report_Service::send_now( $rule, FLXC_Val::int( $input['after'] ?? 0 ) );
			}
			$n = FLXC_Report_Service::send_test( $rule );
			return is_wp_error( $n ) ? $n : array( 'sent' => $n, 'done' => 1, 'total' => 1, 'next' => null );
		},
	)
);
