<?php
/**
 * Bulk send (flxCertificateBulkMeta, flxCertificateBulkPreview, flxCertificateBulkSend, flxCertificateBulkStep).
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/templates.php';

flx_gql_enum(
	'FlxCertificateBulkMode',
	array(
		'description' => __( 'Who a bulk send goes to.', 'flx-certificates' ),
		'values'      => array(
			'CERTIFICATES' => array( 'value' => 'certificates', 'description' => __( 'Holders, with the link of their certificate.', 'flx-certificates' ) ),
			'PEOPLE'       => array( 'value' => 'people', 'description' => __( 'Registered people.', 'flx-certificates' ) ),
			'LIST'         => array( 'value' => 'list', 'description' => __( 'A pasted list of numbers or e-mail addresses.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_input(
	'FlxCertificateBulkMessageInput',
	array(
		'description' => __( 'A bulk send: recipients and text.', 'flx-certificates' ),
		'fields'      => array(
			'mode'           => array( 'type' => 'FlxCertificateBulkMode!', 'description' => __( 'Recipients.', 'flx-certificates' ) ),
			'channel'        => array( 'type' => 'FlxCertificateChannel!', 'description' => __( 'Channel.', 'flx-certificates' ) ),
			'providerId'     => array( 'type' => 'Int', 'description' => __( 'Connection; 0 for the default.', 'flx-certificates' ) ),
			'subject'        => array( 'type' => 'String', 'description' => __( 'E-mail subject.', 'flx-certificates' ) ),
			'body'           => array( 'type' => 'String', 'description' => __( 'Text. Certificate links use the text of the template when it is empty.', 'flx-certificates' ) ),
			'certificateIds' => array( 'type' => '[Int!]', 'description' => __( 'Chosen certificates.', 'flx-certificates' ) ),
			'personIds'      => array( 'type' => '[Int!]', 'description' => __( 'Chosen people.', 'flx-certificates' ) ),
			'templateId'     => array( 'type' => 'Int', 'description' => __( 'All valid certificates of a template, or their holders.', 'flx-certificates' ) ),
			'list'           => array( 'type' => 'String', 'description' => __( 'One recipient per line, optionally "Name; number".', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateBulkSample',
	array(
		'description' => __( 'A message as one recipient gets it.', 'flx-certificates' ),
		'fields'      => array(
			'recipient'     => array( 'type' => 'String!', 'description' => __( 'Address.', 'flx-certificates' ) ),
			'recipientName' => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-certificates' ), 'resolve' => static fn( $m ): string => flx_gql_str( flx_gql_arr( $m )['recipient_name'] ?? '' ) ),
			'subject'       => array( 'type' => 'String!', 'description' => __( 'E-mail subject.', 'flx-certificates' ) ),
			'body'          => array( 'type' => 'String!', 'description' => __( 'Text. {buton} stands for the button of an e-mail.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateBulkSkip',
	array(
		'description' => __( 'A recipient a bulk send leaves out.', 'flx-certificates' ),
		'fields'      => array(
			'who'    => array( 'type' => 'String!', 'description' => __( 'Certificate number, name or line.', 'flx-certificates' ) ),
			'reason' => array( 'type' => 'String!', 'description' => __( 'Why.', 'flx-certificates' ), 'resolve' => static fn( $s ): string => FLXS_Bulk_Service::reason( flx_gql_arr( $s ) ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateBulkPlan',
	array(
		'description' => __( 'What a bulk send would do.', 'flx-certificates' ),
		'fields'      => array(
			'count'    => array( 'type' => 'Int!', 'description' => __( 'Messages.', 'flx-certificates' ) ),
			'provider' => array( 'type' => 'String!', 'description' => __( 'Connection.', 'flx-certificates' ) ),
			'duration' => array( 'type' => 'Int!', 'description' => __( 'Seconds the pauses between the messages add up to; 0 when there are none.', 'flx-certificates' ) ),
			'samples'  => array( 'type' => '[FlxCertificateBulkSample!]!', 'description' => __( 'The first three messages.', 'flx-certificates' ) ),
			'skipped'  => array( 'type' => '[FlxCertificateBulkSkip!]!', 'description' => __( 'Recipients left out.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateBulkMeta',
	array(
		'description' => __( 'Choices of the bulk send form.', 'flx-certificates' ),
		'fields'      => array(
			'templates'    => array( 'type' => '[FlxCertificateChoice!]!', 'description' => __( 'Templates.', 'flx-certificates' ) ),
			'providers'    => array( 'type' => '[FlxCertificateProviderOption!]!', 'description' => __( 'Active connections.', 'flx-certificates' ), 'resolve' => static fn(): array => flxs_gql_providers() ),
			'siteName'     => array( 'type' => 'String!', 'description' => __( 'Site name, the first subject of an e-mail.', 'flx-certificates' ) ),
			'organization' => array( 'type' => 'String!', 'description' => __( 'Issuing organization, the first signature of a text.', 'flx-certificates' ) ),
		),
	)
);

/**
 * @param mixed $in FlxCertificateBulkMessageInput.
 * @return array{mode:string,channel:string,provider:int,subject:string,body:string,name:string,certificates:list<int>,people:list<int>,template:int,list:string}
 */
function flxs_gql_bulk_spec( mixed $in ): array {
	$in = flx_gql_arr( $in );
	return FLXS_Bulk_Service::spec(
		array(
			'mode'            => $in['mode'] ?? '',
			'channel'         => $in['channel'] ?? '',
			'provider_id'     => $in['providerId'] ?? 0,
			'subject'         => trim( (string) preg_replace( '/\s+/u', ' ', flx_gql_str( $in['subject'] ?? '' ) ) ),
			'body'            => flx_gql_str( $in['body'] ?? '' ),
			'certificate_ids' => $in['certificateIds'] ?? array(),
			'person_ids'      => $in['personIds'] ?? array(),
			'template_id'     => $in['templateId'] ?? 0,
			'list'            => flx_gql_str( $in['list'] ?? '' ),
		)
	);
}

$flxs_bulk_cap = flx_gql_any_cap( 'flxs_bulk', 'flxs_manage' );

flx_gql_query(
	'flxCertificateBulkMeta',
	array(
		'type'        => 'FlxCertificateBulkMeta!',
		'description' => __( 'Choices of the bulk send form.', 'flx-certificates' ),
		'cap'         => $flxs_bulk_cap,
		'resolve'     => static function (): array {
			$templates = array();
			foreach ( flxs_list_templates() as $t ) {
				$row         = FLXS_Val::row( $t );
				$templates[] = array( 'id' => FLXS_Val::int( $row['id'] ), 'name' => FLXS_Val::str( $row['name'] ) );
			}
			return array(
				'templates'    => $templates,
				'siteName'     => get_bloginfo( 'name' ),
				'organization' => FLXS_Val::str( flxs_setting( 'org_name' ) ),
			);
		},
	)
);

// A mutation although it changes nothing: its input is a whole text and a list of addresses, which never belong in a URL.
flx_gql_mutation(
	'flxCertificateBulkPreview',
	array(
		'description' => __( 'Works out a bulk send without queuing anything.', 'flx-certificates' ),
		'cap'         => $flxs_bulk_cap,
		'input'       => array( 'message' => array( 'type' => 'FlxCertificateBulkMessageInput!', 'description' => __( 'The send.', 'flx-certificates' ) ) ),
		'output'      => array( 'plan' => array( 'type' => 'FlxCertificateBulkPlan', 'description' => __( 'What it would do.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( array $in ): array|WP_Error {
			$plan = FLXS_Bulk_Service::preview( flxs_gql_bulk_spec( $in['message'] ?? array() ) );
			return is_wp_error( $plan ) ? FLXS_Records::classify( $plan ) : array( 'plan' => $plan );
		},
	)
);

$flxs_bulk_output = array(
	'batchId' => array( 'type' => 'Int', 'description' => __( 'Bulk send number.', 'flx-certificates' ) ),
	'queued'  => array( 'type' => 'Int', 'description' => __( 'Messages in the queue so far.', 'flx-certificates' ) ),
	'skipped' => array( 'type' => 'Int', 'description' => __( 'Recipients left out so far.', 'flx-certificates' ) ),
	'total'   => array( 'type' => 'Int', 'description' => __( 'Recipients.', 'flx-certificates' ) ),
	'left'    => array( 'type' => 'Int', 'description' => __( 'Recipients still to go. Call flxCertificateBulkStep until it is 0.', 'flx-certificates' ) ),
	'busy'    => array( 'type' => 'Boolean', 'description' => __( 'Another step of this send is running; ask again in a moment.', 'flx-certificates' ) ),
);

flx_gql_mutation(
	'flxCertificateBulkSend',
	array(
		'description' => __( 'Starts a bulk send and queues its first recipients. The same requestId never starts a second one.', 'flx-certificates' ),
		'cap'         => $flxs_bulk_cap,
		'input'       => array(
			'message'   => array( 'type' => 'FlxCertificateBulkMessageInput!', 'description' => __( 'The send.', 'flx-certificates' ) ),
			'requestId' => array( 'type' => 'String!', 'description' => __( 'A random id the client makes once for this send and repeats when it tries again.', 'flx-certificates' ) ),
		),
		'output'      => $flxs_bulk_output,
		'resolve'     => static function ( array $in ): array|WP_Error {
			$request = flx_gql_str( $in['requestId'] ?? '' );
			if ( strlen( $request ) < 8 || strlen( $request ) > 100 ) {
				return FLXS_Records::error( 'flxs_request', __( 'The request id must have 8 to 100 characters.', 'flx-certificates' ), 'INVALID_INPUT', 'requestId' );
			}
			$r = FLXS_Bulk_Service::start( flxs_gql_bulk_spec( $in['message'] ?? array() ), $request );
			return is_wp_error( $r ) ? FLXS_Records::classify( $r ) : $r;
		},
	)
);

flx_gql_mutation(
	'flxCertificateBulkStep',
	array(
		'description' => __( 'Queues the next recipients of a bulk send.', 'flx-certificates' ),
		'cap'         => $flxs_bulk_cap,
		'input'       => array( 'batchId' => array( 'type' => 'Int!', 'description' => __( 'Bulk send number.', 'flx-certificates' ) ) ),
		'output'      => $flxs_bulk_output,
		'resolve'     => static fn( array $in ): array|WP_Error => FLXS_Bulk_Service::step( flx_gql_int( $in['batchId'] ?? 0 ) ),
	)
);
