<?php
/**
 * Send queue (flxCertificateMessages, flxCertificateQueue) and its actions.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificateMessageStatus',
	array(
		'description' => __( 'State of a message.', 'flx-certificates' ),
		'values'      => array(
			'QUEUED'     => array( 'value' => 'queued', 'description' => __( 'Waiting.', 'flx-certificates' ) ),
			'PROCESSING' => array( 'value' => 'processing', 'description' => __( 'Being sent.', 'flx-certificates' ) ),
			'SENT'       => array( 'value' => 'sent', 'description' => __( 'Sent.', 'flx-certificates' ) ),
			'FAILED'     => array( 'value' => 'failed', 'description' => __( 'Failed.', 'flx-certificates' ) ),
			'CANCELLED'  => array( 'value' => 'cancelled', 'description' => __( 'Cancelled.', 'flx-certificates' ) ),
		),
	)
);

$flxs_msg_date = static fn( string $key, string $description ): array => array(
	'type'        => 'FlxDateTime',
	'description' => $description,
	'resolve'     => static fn( $m ): ?array => flx_gql_datetime( flx_gql_str( flx_gql_arr( $m )[ $key ] ?? '' ) ),
);

flx_gql_type(
	'FlxCertificateMessage',
	array(
		'description' => __( 'A message in the send queue.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId'    => array( 'type' => 'Int!', 'description' => __( 'Message number.', 'flx-certificates' ), 'resolve' => static fn( $m ): int => flx_gql_int( flx_gql_arr( $m )['id'] ?? 0 ) ),
			'channel'       => array( 'type' => 'FlxCertificateChannel!', 'description' => __( 'Channel.', 'flx-certificates' ) ),
			'status'        => array( 'type' => 'FlxCertificateMessageStatus!', 'description' => __( 'State.', 'flx-certificates' ) ),
			'recipientName' => array( 'type' => 'String!', 'description' => __( 'Recipient.', 'flx-certificates' ) ),
			'recipient'     => array( 'type' => 'String!', 'description' => __( 'Phone number or e-mail address, for display.', 'flx-certificates' ) ),
			'providerName'  => array( 'type' => 'String!', 'description' => __( 'Connection it is sent with.', 'flx-certificates' ) ),
			'subject'       => array( 'type' => 'String!', 'description' => __( 'E-mail subject.', 'flx-certificates' ) ),
			'body'          => array( 'type' => 'String!', 'description' => __( 'Text. {buton} stands for the button of an e-mail.', 'flx-certificates' ) ),
			'attempts'      => array( 'type' => 'Int!', 'description' => __( 'Attempts so far.', 'flx-certificates' ) ),
			'lastError'     => array( 'type' => 'String!', 'description' => __( 'Last error, or empty.', 'flx-certificates' ) ),
			'response'      => array( 'type' => 'String', 'description' => __( 'Answer of the provider as indented JSON.', 'flx-certificates' ) ),
			'externalId'    => array( 'type' => 'String!', 'description' => __( 'Message number at the provider.', 'flx-certificates' ) ),
			'source'        => array( 'type' => 'String!', 'description' => __( 'What queued it: manual, auto, bulk, …', 'flx-certificates' ) ),
			'createdByName' => array( 'type' => 'String!', 'description' => __( 'Who queued it.', 'flx-certificates' ) ),
			'certificateId' => array( 'type' => 'Int!', 'description' => __( 'Certificate; 0 when it is about none.', 'flx-certificates' ) ),
			'sentAt'        => $flxs_msg_date( 'sentAt', __( 'When it was sent.', 'flx-certificates' ) ),
			'scheduledAt'   => $flxs_msg_date( 'scheduledAt', __( 'When it is due.', 'flx-certificates' ) ),
			'createdAt'     => $flxs_msg_date( 'createdAt', __( 'When it was queued.', 'flx-certificates' ) ),
			'updatedAt'     => $flxs_msg_date( 'updatedAt', __( 'Last change.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_connection( 'FlxCertificateMessage', __( 'A page of the send queue.', 'flx-certificates' ) );

flx_gql_input(
	'FlxCertificateMessageFilterInput',
	array(
		'description' => __( 'Send queue filters.', 'flx-certificates' ),
		'fields'      => array(
			'status'        => array( 'type' => 'FlxCertificateMessageStatus', 'description' => __( 'State.', 'flx-certificates' ) ),
			'channel'       => array( 'type' => 'FlxCertificateChannel', 'description' => __( 'Channel.', 'flx-certificates' ) ),
			'batchId'       => array( 'type' => 'Int', 'description' => __( 'Bulk send.', 'flx-certificates' ) ),
			'certificateId' => array( 'type' => 'Int', 'description' => __( 'Certificate.', 'flx-certificates' ) ),
			'search'        => array( 'type' => 'String', 'description' => __( 'Recipient, number or text.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateQueueCounts',
	array(
		'description' => __( 'Messages per state.', 'flx-certificates' ),
		'fields'      => array(
			'total'      => array( 'type' => 'Int!', 'description' => __( 'All.', 'flx-certificates' ) ),
			'queued'     => array( 'type' => 'Int!', 'description' => __( 'Waiting.', 'flx-certificates' ) ),
			'processing' => array( 'type' => 'Int!', 'description' => __( 'Being sent.', 'flx-certificates' ) ),
			'sent'       => array( 'type' => 'Int!', 'description' => __( 'Sent.', 'flx-certificates' ) ),
			'failed'     => array( 'type' => 'Int!', 'description' => __( 'Failed.', 'flx-certificates' ) ),
			'cancelled'  => array( 'type' => 'Int!', 'description' => __( 'Cancelled.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateBatch',
	array(
		'description' => __( 'A bulk send.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId'    => array( 'type' => 'Int!', 'description' => __( 'Bulk send number.', 'flx-certificates' ), 'resolve' => static fn( $b ): int => flx_gql_int( flx_gql_arr( $b )['id'] ?? 0 ) ),
			'name'          => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-certificates' ) ),
			'channel'       => array( 'type' => 'FlxCertificateChannel!', 'description' => __( 'Channel.', 'flx-certificates' ) ),
			'total'         => array( 'type' => 'Int!', 'description' => __( 'Messages.', 'flx-certificates' ) ),
			'done'          => array( 'type' => 'Int!', 'description' => __( 'Messages that are finished: sent, failed or cancelled.', 'flx-certificates' ) ),
			'sent'          => array( 'type' => 'Int!', 'description' => __( 'Sent.', 'flx-certificates' ) ),
			'failed'        => array( 'type' => 'Int!', 'description' => __( 'Failed.', 'flx-certificates' ) ),
			'left'          => array( 'type' => 'Int!', 'description' => __( 'Recipients that still have to be added to the queue.', 'flx-certificates' ) ),
			'createdByName' => array( 'type' => 'String!', 'description' => __( 'Who started it.', 'flx-certificates' ) ),
			'createdAt'     => $flxs_msg_date( 'createdAt', __( 'When it was started.', 'flx-certificates' ) ),
		),
	)
);

$flxs_due_in = array( 'type' => 'Int', 'description' => __( 'Seconds until the next message is due; null when nothing waits.', 'flx-certificates' ) );

flx_gql_type(
	'FlxCertificateQueue',
	array(
		'description' => __( 'State of the send queue.', 'flx-certificates' ),
		'fields'      => array(
			'counts'    => array( 'type' => 'FlxCertificateQueueCounts!', 'description' => __( 'Messages per state.', 'flx-certificates' ) ),
			'batches'   => array( 'type' => '[FlxCertificateBatch!]!', 'description' => __( 'The last four bulk sends.', 'flx-certificates' ) ),
			'runner'    => array( 'type' => 'String!', 'description' => __( 'What sends in the background.', 'flx-certificates' ) ),
			'scheduled' => array( 'type' => 'Boolean!', 'description' => __( 'The background sender is scheduled.', 'flx-certificates' ) ),
			'adding'    => array( 'type' => 'Int!', 'description' => __( 'Recipients of unfinished bulk sends that are not in the queue yet.', 'flx-certificates' ) ),
			'dueIn'     => $flxs_due_in,
		),
	)
);

flx_gql_query(
	'flxCertificateMessages',
	array(
		'type'        => 'FlxCertificateMessageConnection!',
		'description' => __( 'Messages of the send queue the viewer may see, newest first.', 'flx-certificates' ),
		'cap'         => flxs_gql_use(),
		'args'        => flx_gql_connection_args( array( 'filter' => array( 'type' => 'FlxCertificateMessageFilterInput', 'description' => __( 'Filters.', 'flx-certificates' ) ) ) ),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			flx_gql_cache_tag( FLXS_Records::TAG_QUEUE );
			$f      = flx_gql_arr( $args['filter'] ?? array() );
			$filter = array(
				'status'      => flx_gql_str( $f['status'] ?? '' ),
				'channel'     => flx_gql_str( $f['channel'] ?? '' ),
				'batch'       => flx_gql_int( $f['batchId'] ?? 0 ),
				'certificate' => flx_gql_int( $f['certificateId'] ?? 0 ),
				'search'      => sanitize_text_field( flx_gql_str( $f['search'] ?? '' ) ),
			);
			return flx_gql_paginate( flx_gql_arr( $args ), static fn( int $offset, int $limit ): array => FLXS_Queue_Service::page( $filter, $offset, $limit ) );
		},
	)
);

flx_gql_query(
	'flxCertificateQueue',
	array(
		'type'        => 'FlxCertificateQueue!',
		'description' => __( 'Counts of the send queue and the last bulk sends.', 'flx-certificates' ),
		'cap'         => flxs_gql_use(),
		'args'        => array( 'batchId' => array( 'type' => 'Int', 'description' => __( 'Count one bulk send only.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			flx_gql_cache_tag( FLXS_Records::TAG_QUEUE );
			return FLXS_Queue_Service::state( flx_gql_int( $args['batchId'] ?? 0 ) );
		},
	)
);

flx_gql_mutation(
	'flxCertificateQueueStep',
	array(
		'description' => __( 'Sends the messages that are due, for at most 15 seconds. Call it again while some wait.', 'flx-certificates' ),
		'cap'         => flxs_gql_use(),
		'input'       => array( 'batchId' => array( 'type' => 'Int', 'description' => __( 'Return the counts of this bulk send.', 'flx-certificates' ) ) ),
		'output'      => array(
			'processed' => array( 'type' => 'Int!', 'description' => __( 'Messages handled in this step.', 'flx-certificates' ) ),
			'sent'      => array( 'type' => 'Int!', 'description' => __( 'Sent in this step.', 'flx-certificates' ) ),
			'failed'    => array( 'type' => 'Int!', 'description' => __( 'Not sent in this step.', 'flx-certificates' ) ),
			'deferred'  => array( 'type' => 'Boolean!', 'description' => __( 'Another worker is sending; this step did nothing.', 'flx-certificates' ) ),
			'added'     => array( 'type' => 'Int!', 'description' => __( 'Recipients of an unfinished bulk send handled in this step.', 'flx-certificates' ) ),
			'adding'    => array( 'type' => 'Int!', 'description' => __( 'Recipients of unfinished bulk sends that are still left.', 'flx-certificates' ) ),
			'counts'    => array( 'type' => 'FlxCertificateQueueCounts', 'description' => __( 'Messages per state after the step.', 'flx-certificates' ) ),
			'dueIn'     => $flxs_due_in,
		),
		'resolve'     => static fn( array $in ): array => FLXS_Queue_Service::step( flx_gql_int( $in['batchId'] ?? 0 ) ),
	)
);

$flxs_msg_op = static fn( string $description, callable $do ): array => array(
	'description' => $description,
	'cap'         => flxs_gql_use(),
	'input'       => array( 'id' => array( 'type' => 'Int!', 'description' => __( 'Message number.', 'flx-certificates' ) ) ),
	'output'      => array( 'message' => array( 'type' => 'FlxCertificateMessage', 'description' => __( 'The message after the change.', 'flx-certificates' ) ) ),
	'resolve'     => static function ( array $in ) use ( $do ): array|WP_Error {
		$message = $do( flx_gql_int( $in['id'] ?? 0 ) );
		return $message instanceof WP_Error ? $message : array( 'message' => $message );
	},
);

flx_gql_mutation( 'flxCertificateMessageRetry', $flxs_msg_op( __( 'Puts a failed or cancelled message back in the queue.', 'flx-certificates' ), static fn( int $id ) => FLXS_Queue_Service::retry( $id ) ) );
flx_gql_mutation( 'flxCertificateMessageCancel', $flxs_msg_op( __( 'Cancels a waiting message.', 'flx-certificates' ), static fn( int $id ) => FLXS_Queue_Service::cancel( $id ) ) );
