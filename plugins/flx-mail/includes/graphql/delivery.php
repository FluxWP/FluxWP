<?php
/**
 * Flux Mail GraphQL: the Blocklist, Queue and Send screens. The work is in includes/services/.
 * Loaded on flx_gql_register, so only inside a GraphQL request.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

/**
 * A FlxDateTime field that reads a Unix time (or GMT text) from the row.
 *
 * @param string $key  Row key.
 * @param string $desc Description.
 * @param string $type FlxDateTime or FlxDateTime!.
 * @return array{type:string,description:string,resolve:Closure}
 */
function flxi_gql_date( string $key, string $desc, string $type = 'FlxDateTime' ): array {
	return array(
		'type'        => $type,
		'description' => $desc,
		'resolve'     => static function ( $row ) use ( $key ) {
			$at = is_array( $row ) ? ( $row[ $key ] ?? null ) : null;
			return is_int( $at ) && $at > 0 ? flx_gql_datetime( $at ) : ( is_string( $at ) && '' !== $at ? flx_gql_datetime( $at ) : null );
		},
	);
}

/** Registers the types, queries and mutations of the three screens. */
function flxi_gql_register_delivery(): void {
	flxi_gql_register_blocklist();
	flxi_gql_register_campaigns();
	flxi_gql_register_queue();
	flxi_gql_register_send();
}

/** Blocklist: full blocks (Flux Chat) and opt-outs of one channel. */
function flxi_gql_register_blocklist(): void {
	$cap = flxi_gql_cap();
	flx_gql_enum(
		'FlxMailBlockKind',
		array(
			'description' => __( 'What a blocklist entry stops.', 'flx-mail' ),
			'values'      => array(
				'BLOCK'  => array( 'value' => 'block', 'description' => __( 'Nothing is sent on any channel.', 'flx-mail' ) ),
				'OPTOUT' => array( 'value' => 'optout', 'description' => __( 'Promotional messages stop on one channel.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailLastSent',
		array(
			'description' => __( 'The last message sent before a blocklist entry.', 'flx-mail' ),
			'fields'      => array(
				'logId'      => flxi_gql_f( 'Int!', __( 'Send log row.', 'flx-mail' ) ),
				'text'       => flxi_gql_f( 'String!', __( 'Start of the subject or the message.', 'flx-mail' ) ),
				'at'         => flxi_gql_date( 'at', __( 'When it was sent.', 'flx-mail' ) ),
				'campaignId' => flxi_gql_f( 'Int!', __( 'Campaign id, 0 when it was not a campaign.', 'flx-mail' ) ),
				'campaign'   => flxi_gql_f( 'String', __( 'Campaign name.', 'flx-mail' ) ),
				'source'     => flxi_gql_f( 'String!', __( 'What sent it, for display.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailBlocklistEntry',
		array(
			'description' => __( 'One person who asked not to be messaged.', 'flx-mail' ),
			'fields'      => array(
				'id'           => flxi_gql_f( 'ID!', __( 'Entry id with its kind ("block:12").', 'flx-mail' ) ),
				'databaseId'   => flxi_gql_f( 'Int!', __( 'Row id in its own table.', 'flx-mail' ) ),
				'kind'         => flxi_gql_f( 'FlxMailBlockKind!', __( 'What the entry stops.', 'flx-mail' ) ),
				'channel'      => flxi_gql_f( 'FlxMailChannel', __( 'Channel of an opt-out. Null: every channel.', 'flx-mail' ) ),
				'channelLabel' => flxi_gql_f( 'String!', __( 'Channel for display.', 'flx-mail' ) ),
				'recipient'    => flxi_gql_f( 'String!', __( 'Stored phone or email; needed to remove an opt-out.', 'flx-mail' ) ),
				'address'      => flxi_gql_f( 'String!', __( 'Phone or email for display.', 'flx-mail' ) ),
				'email'        => flxi_gql_f( 'String', __( 'Second address of a full block.', 'flx-mail' ) ),
				'name'         => flxi_gql_f( 'String!', __( 'Name, empty when unknown.', 'flx-mail' ) ),
				'personUrl'    => flxi_gql_f( 'String', __( 'Contact card (Flux CRM).', 'flx-mail' ) ),
				'chatUrl'      => flxi_gql_f( 'String', __( 'Chat (Flux Chat).', 'flx-mail' ) ),
				'chatId'       => flxi_gql_f( 'Int', __( 'Chat id (Flux Chat).', 'flx-mail' ) ),
				'at'           => flxi_gql_date( 'at', __( 'When the entry was made.', 'flx-mail' ) ),
				'how'          => flxi_gql_f( 'String!', __( 'How the entry was made, for display.', 'flx-mail' ) ),
				'reason'       => flxi_gql_f( 'String!', __( 'Reason written by staff or the assistant.', 'flx-mail' ) ),
				'said'         => flxi_gql_f( 'String', __( 'What the person wrote.', 'flx-mail' ) ),
				'lastSent'     => flxi_gql_f( 'FlxMailLastSent', __( 'The last message sent before the entry.', 'flx-mail' ) ),
				'person'       => flxi_gql_f( 'FlxPerson', __( 'The contact, when Flux CRM is active and the viewer may see them. Null otherwise.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_connection( 'FlxMailBlocklistEntry', __( 'A page of blocklist entries.', 'flx-mail' ) );

	flx_gql_query(
		'flxMailBlocklist',
		array(
			'type'        => 'FlxMailBlocklistEntryConnection!',
			'description' => __( 'People who asked not to be messaged, newest first.', 'flx-mail' ),
			'cap'         => $cap,
			'args'        => flx_gql_connection_args(
				array(
					'type'    => flxi_gql_f( 'FlxMailBlockKind', __( 'Only this kind.', 'flx-mail' ) ),
					'channel' => flxi_gql_f( 'FlxMailChannel', __( 'Only this channel. Full blocks count for every channel.', 'flx-mail' ) ),
					'search'  => flxi_gql_f( 'String', __( 'Phone, email, reason or what the person wrote.', 'flx-mail' ) ),
				)
			),
			'resolve'     => static function ( $root, array $args ): array {
				unset( $root );
				$args    = flx_gql_arr( $args );
				$type    = flx_gql_str( $args['type'] ?? '' );
				$channel = flx_gql_str( $args['channel'] ?? '' );
				$search  = sanitize_text_field( flx_gql_str( $args['search'] ?? '' ) );
				return flx_gql_paginate( $args, static fn( int $offset, int $limit ): array => FLXI_Blocklist_Service::page( $type, $channel, $search, $offset, $limit ) );
			},
		)
	);
	flx_gql_query(
		'flxMailFullBlocks',
		array(
			'type'        => 'Boolean!',
			'description' => __( 'Flux Chat is active, so a person can be blocked on every channel.', 'flx-mail' ),
			'cap'         => $cap,
			'resolve'     => static fn(): bool => FLXI_Blocklist_Service::chat_ready(),
		)
	);
	$message = array( 'message' => flxi_gql_f( 'String', __( 'What happened.', 'flx-mail' ) ) );
	flx_gql_mutation(
		'flxMailBlockAdd',
		array(
			'description' => __( 'Blocks a phone on every channel. Needs Flux Chat.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'phone' => flxi_gql_f( 'String!', __( 'Phone.', 'flx-mail' ) ),
				'note'  => flxi_gql_f( 'String', __( 'Reason, up to 250 characters.', 'flx-mail' ) ),
			),
			'output'      => $message,
			'resolve'     => static function ( array $input ) {
				$input = flx_gql_arr( $input );
				$r     = FLXI_Blocklist_Service::block_add( flx_gql_str( $input['phone'] ?? '' ), flx_gql_str( $input['note'] ?? '' ) );
				return is_wp_error( $r ) ? $r : array( 'message' => __( 'Blocked. Nothing will be sent to this person on any channel.', 'flx-mail' ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailOptoutAdd',
		array(
			'description' => __( 'Stops promotional messages to a phone on WhatsApp or SMS.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'phone'   => flxi_gql_f( 'String!', __( 'Phone.', 'flx-mail' ) ),
				'channel' => flxi_gql_f( 'FlxMailChannel!', __( 'WhatsApp or SMS.', 'flx-mail' ) ),
				'note'    => flxi_gql_f( 'String', __( 'Reason, up to 250 characters.', 'flx-mail' ) ),
			),
			'output'      => $message + array( 'added' => flxi_gql_f( 'Boolean', __( 'False: the person was already on the list.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ) {
				$input = flx_gql_arr( $input );
				$r     = FLXI_Blocklist_Service::optout_add( flx_gql_str( $input['channel'] ?? '' ), flx_gql_str( $input['phone'] ?? '' ), flx_gql_str( $input['note'] ?? '' ) );
				if ( is_wp_error( $r ) ) {
					return $r;
				}
				return array( 'added' => $r, 'message' => $r ? __( 'Added to the opt-out list.', 'flx-mail' ) : __( 'This person is already on the list.', 'flx-mail' ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailBlockRemove',
		array(
			'description' => __( 'Removes a full block.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array( 'id' => flxi_gql_f( 'Int!', __( 'Row id of the block.', 'flx-mail' ) ) ),
			'output'      => $message,
			'resolve'     => static function ( array $input ): array {
				FLXI_Blocklist_Service::block_remove( flx_gql_int( flx_gql_arr( $input )['id'] ?? 0 ) );
				return array( 'message' => __( 'Removed from the blocklist. Messages will be sent to this person again.', 'flx-mail' ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailOptoutRemove',
		array(
			'description' => __( 'Removes an opt-out, so promotional messages go to the person again.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'channel'   => flxi_gql_f( 'FlxMailChannel!', __( 'Channel of the opt-out.', 'flx-mail' ) ),
				'recipient' => flxi_gql_f( 'String!', __( 'Stored phone or email.', 'flx-mail' ) ),
			),
			'output'      => $message,
			'resolve'     => static function ( array $input ): array {
				$input = flx_gql_arr( $input );
				FLXI_Blocklist_Service::optout_remove( flx_gql_str( $input['channel'] ?? '' ), flx_gql_str( $input['recipient'] ?? '' ) );
				return array( 'message' => __( 'Removed from the opt-out list. Promotional messages will be sent to this person again.', 'flx-mail' ) );
			},
		)
	);
}

/**
 * Values of a status enum; the stored value is the lower-case name.
 *
 * @param array<string,string> $values Name => description.
 * @return array<string,array{value:string,description:string}>
 */
function flxi_gql_states( array $values ): array {
	$out = array();
	foreach ( $values as $name => $desc ) {
		$out[ $name ] = array( 'value' => strtolower( $name ), 'description' => $desc );
	}
	return $out;
}

/** Campaigns: one send to one person or a list. */
function flxi_gql_register_campaigns(): void {
	flx_gql_enum(
		'FlxMailCampaignStatus',
		array(
			'description' => __( 'State of a send.', 'flx-mail' ),
			'values'      => flxi_gql_states(
				array(
					'QUEUED'    => __( 'Not started yet.', 'flx-mail' ),
					'RUNNING'   => __( 'Being sent.', 'flx-mail' ),
					'PAUSED'    => __( 'Held by a person.', 'flx-mail' ),
					'REPORTING' => __( 'Sent; delivery reports are awaited.', 'flx-mail' ),
					'REVIEW'    => __( 'Acceptance of some messages is unknown.', 'flx-mail' ),
					'DONE'      => __( 'Finished.', 'flx-mail' ),
					'CANCELLED' => __( 'Stopped.', 'flx-mail' ),
				)
			),
		)
	);
	flx_gql_enum(
		'FlxMailQueueStatus',
		array(
			'description' => __( 'State of one queued message.', 'flx-mail' ),
			'values'      => flxi_gql_states(
				array(
					'QUEUED'     => __( 'Waiting.', 'flx-mail' ),
					'PROCESSING' => __( 'Being sent now.', 'flx-mail' ),
					'PAUSED'     => __( 'Held.', 'flx-mail' ),
					'SUBMITTED'  => __( 'Accepted by the provider, no delivery report yet.', 'flx-mail' ),
					'DELIVERED'  => __( 'Delivered.', 'flx-mail' ),
					'SENT'       => __( 'Sent.', 'flx-mail' ),
					'FAILED'     => __( 'Failed.', 'flx-mail' ),
					'SKIPPED'    => __( 'Not sent: blocklist, opt-out or no WhatsApp.', 'flx-mail' ),
					'CANCELLED'  => __( 'Stopped before sending.', 'flx-mail' ),
					'UNKNOWN'    => __( 'It is not known whether the provider took it.', 'flx-mail' ),
				)
			),
		)
	);
	flx_gql_type(
		'FlxMailEngagement',
		array(
			'description' => __( 'What people did with a send. Null: the channel cannot tell.', 'flx-mail' ),
			'fields'      => array(
				'delivered' => flxi_gql_f( 'Int', __( 'Reached.', 'flx-mail' ) ),
				'read'      => flxi_gql_f( 'Int', __( 'Read.', 'flx-mail' ) ),
				'replied'   => flxi_gql_f( 'Int', __( 'Replied.', 'flx-mail' ) ),
				'optout'    => flxi_gql_f( 'Int', __( 'Opted out.', 'flx-mail' ) ),
			),
		)
	);
	$id = static fn( $row ): int => is_array( $row ) ? flx_gql_int( $row['databaseId'] ?? 0 ) : 0;
	flx_gql_type(
		'FlxMailCampaign',
		array(
			'description' => __( 'A send to one person or a list.', 'flx-mail' ),
			'fields'      => array(
				'databaseId'   => flxi_gql_f( 'Int!', __( 'Campaign id.', 'flx-mail' ) ),
				'name'         => flxi_gql_f( 'String!', __( 'Name, only visible to staff.', 'flx-mail' ) ),
				'channel'      => flxi_gql_f( 'FlxMailChannel!', __( 'Channel.', 'flx-mail' ) ),
				'channelLabel' => flxi_gql_f( 'String!', __( 'Channel for display.', 'flx-mail' ) ),
				'status'       => flxi_gql_f( 'FlxMailCampaignStatus!', __( 'State.', 'flx-mail' ) ),
				'statusLabel'  => flxi_gql_f( 'String!', __( 'State for display.', 'flx-mail' ) ),
				'total'        => flxi_gql_f( 'Int!', __( 'Recipients.', 'flx-mail' ) ),
				'sent'         => flxi_gql_f( 'Int!', __( 'Sent.', 'flx-mail' ) ),
				'failed'       => flxi_gql_f( 'Int!', __( 'Failed.', 'flx-mail' ) ),
				'skipped'      => flxi_gql_f( 'Int!', __( 'Left out.', 'flx-mail' ) ),
				'createdAt'    => flxi_gql_date( 'createdAt', __( 'When it was created.', 'flx-mail' ) ),
				'paused'       => flxi_gql_f( 'Boolean!', __( 'Held by a person.', 'flx-mail' ) ),
				'canPause'     => flxi_gql_f( 'Boolean!', __( 'Can be paused now.', 'flx-mail' ) ),
				'canResume'    => flxi_gql_f( 'Boolean!', __( 'Can be resumed now.', 'flx-mail' ) ),
				'wait'         => flxi_gql_f( 'String', __( 'Why it waits and until when, for display.', 'flx-mail' ) ),
				'eta'          => array(
					'type'        => 'FlxDateTime',
					'description' => __( 'Estimated finish. Null when nothing is left or it is paused.', 'flx-mail' ),
					'resolve'     => static function ( $row ) use ( $id ) {
						$eta = FLXI_Campaign_Service::eta( $id( $row ) );
						return $eta ? flx_gql_datetime( $eta ) : null;
					},
				),
				'engagement'   => array(
					'type'        => 'FlxMailEngagement',
					'description' => __( 'What people did with it. Null when nothing was sent.', 'flx-mail' ),
					'resolve'     => static fn( $row ): ?array => FLXI_Campaign_Service::engagement( $id( $row ) ),
				),
			),
		)
	);
	flx_gql_connection( 'FlxMailCampaign', __( 'A page of sends.', 'flx-mail' ) );
	flx_gql_query(
		'flxMailCampaigns',
		array(
			'type'        => 'FlxMailCampaignConnection!',
			'description' => __( 'Sends, newest first.', 'flx-mail' ),
			'cap'         => flxi_gql_cap(),
			'args'        => flx_gql_connection_args(),
			'resolve'     => static function ( $root, array $args ): array {
				unset( $root );
				return flx_gql_paginate( flx_gql_arr( $args ), static fn( int $offset, int $limit ): array => FLXI_Campaign_Service::page( $offset, $limit ) );
			},
		)
	);
}

/** Queue: progress, rows, Netgsm packets and what can be done with them. */
function flxi_gql_register_queue(): void {
	$cap = flxi_gql_cap();
	flx_gql_type(
		'FlxMailQueueCount',
		array(
			'description' => __( 'Messages in one state.', 'flx-mail' ),
			'fields'      => array(
				'status' => flxi_gql_f( 'FlxMailQueueStatus!', __( 'State.', 'flx-mail' ) ),
				'label'  => flxi_gql_f( 'String!', __( 'State for display.', 'flx-mail' ) ),
				'count'  => flxi_gql_f( 'Int!', __( 'Messages.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailQueueRow',
		array(
			'description' => __( 'One queued message.', 'flx-mail' ),
			'fields'      => array(
				'databaseId'   => flxi_gql_f( 'Int!', __( 'Row id.', 'flx-mail' ) ),
				'recipient'    => flxi_gql_f( 'String!', __( 'Recipient.', 'flx-mail' ) ),
				'name'         => flxi_gql_f( 'String!', __( 'Name, empty when unknown.', 'flx-mail' ) ),
				'channel'      => flxi_gql_f( 'FlxMailChannel!', __( 'Channel.', 'flx-mail' ) ),
				'channelLabel' => flxi_gql_f( 'String!', __( 'Channel for display.', 'flx-mail' ) ),
				'status'       => flxi_gql_f( 'FlxMailQueueStatus!', __( 'State.', 'flx-mail' ) ),
				'statusLabel'  => flxi_gql_f( 'String!', __( 'State for display.', 'flx-mail' ) ),
				'attempts'     => flxi_gql_f( 'Int!', __( 'Tries.', 'flx-mail' ) ),
				'jobId'        => flxi_gql_f( 'String', __( 'Provider job id (Netgsm).', 'flx-mail' ) ),
				'error'        => flxi_gql_f( 'String', __( 'Error text.', 'flx-mail' ) ),
				'at'           => flxi_gql_date( 'at', __( 'When it was sent, or is due.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_connection( 'FlxMailQueueRow', __( 'A page of queued messages.', 'flx-mail' ) );
	flx_gql_type(
		'FlxMailNetgsmBatch',
		array(
			'description' => __( 'One packet given to Netgsm.', 'flx-mail' ),
			'fields'      => array(
				'token'     => flxi_gql_f( 'ID!', __( 'Packet id.', 'flx-mail' ) ),
				'jobId'     => flxi_gql_f( 'String', __( 'Netgsm job id.', 'flx-mail' ) ),
				'checkedAt' => flxi_gql_date( 'checkedAt', __( 'Last delivery report.', 'flx-mail' ) ),
				'error'     => flxi_gql_f( 'String', __( 'Last error.', 'flx-mail' ) ),
				'canReport' => flxi_gql_f( 'Boolean!', __( 'A delivery report can be asked for.', 'flx-mail' ) ),
				'canCancel' => flxi_gql_f( 'Boolean!', __( 'Scheduled for later, so Netgsm can still cancel it.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailQueueEvent',
		array(
			'description' => __( 'One background event. It has no message text or secret.', 'flx-mail' ),
			'fields'      => array(
				'at'     => flxi_gql_date( 'at', __( 'When.', 'flx-mail' ) ),
				'event'  => flxi_gql_f( 'String!', __( 'Event name.', 'flx-mail' ) ),
				'detail' => flxi_gql_f( 'String!', __( 'Details as key=value.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailQueue',
		array(
			'description' => __( 'The Queue screen.', 'flx-mail' ),
			'fields'      => array(
				'campaign' => flxi_gql_f( 'FlxMailCampaign', __( 'The chosen send. Null: the whole queue.', 'flx-mail' ) ),
				'counts'   => flxi_gql_f( '[FlxMailQueueCount!]!', __( 'Messages by state.', 'flx-mail' ) ),
				'rows'     => flxi_gql_f( 'FlxMailQueueRowConnection!', __( 'Messages, newest first.', 'flx-mail' ) ),
				'batches'  => flxi_gql_f( '[FlxMailNetgsmBatch!]!', __( 'Netgsm packets of these messages.', 'flx-mail' ) ),
				'events'   => flxi_gql_f( '[FlxMailQueueEvent!]!', __( 'Recent background events.', 'flx-mail' ) ),
				'worker'   => flxi_gql_f( 'Boolean!', __( 'The background worker of the server is running.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_query(
		'flxMailQueue',
		array(
			'type'        => 'FlxMailQueue!',
			'description' => __( 'Progress of the queue. Reading it sends nothing.', 'flx-mail' ),
			'cap'         => $cap,
			'args'        => flx_gql_connection_args( array( 'campaign' => flxi_gql_f( 'Int', __( 'Only this send.', 'flx-mail' ) ) ) ),
			'resolve'     => static function ( $root, array $args ) {
				unset( $root );
				flx_gql_no_store();
				$args = flx_gql_arr( $args );
				$id   = max( 0, flx_gql_int( $args['campaign'] ?? 0 ) );
				$one  = $id ? FLXI_Campaign_Service::one( $id ) : null;
				if ( $id && ! $one ) {
					return new WP_Error( 'flxi_not_found', __( 'Campaign not found.', 'flx-mail' ), array( 'status' => 404 ) );
				}
				$batches = array();
				$rows    = flx_gql_paginate(
					$args,
					static function ( int $offset, int $limit ) use ( $id, &$batches ): array {
						$page    = FLXI_Campaign_Service::rows( $id, $offset, $limit );
						$batches = FLXI_Campaign_Service::batches( array_slice( $page['items'], 0, max( 1, $limit - 1 ) ) );
						return $page;
					}
				);
				return array(
					'campaign' => $one,
					'counts'   => FLXI_Campaign_Service::counts( $id ),
					'rows'     => $rows,
					'batches'  => $batches,
					'events'   => FLXI_Campaign_Service::events( $id ),
					'worker'   => FLXI_Campaign_Service::worker(),
				);
			},
		)
	);
	flx_gql_mutation(
		'flxMailQueueRun',
		array(
			'description' => __( 'Sends one slice of the queue, about 15 seconds. The open Queue page uses it where no worker runs.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(),
			'output'      => array(
				'processed'   => flxi_gql_f( 'Int', __( 'Messages handled.', 'flx-mail' ) ),
				'sent'        => flxi_gql_f( 'Int', __( 'Sent.', 'flx-mail' ) ),
				'failed'      => flxi_gql_f( 'Int', __( 'Failed.', 'flx-mail' ) ),
				'left'        => flxi_gql_f( 'Int', __( 'Still in the queue.', 'flx-mail' ) ),
				'deferred'    => flxi_gql_f( 'Boolean', __( 'Another run was working, this one did nothing.', 'flx-mail' ) ),
				'pausedUntil' => flxi_gql_date( 'pausedUntil', __( 'The daily limit of the mailbox is used up until then.', 'flx-mail' ) ),
				'pausedText'  => flxi_gql_f( 'String', __( 'The same for display.', 'flx-mail' ) ),
			),
			'resolve'     => static fn(): array => FLXI_Campaign_Service::run(),
		)
	);
	$message = array( 'message' => flxi_gql_f( 'String', __( 'What happened.', 'flx-mail' ) ) );
	$one     = array( 'campaign' => flxi_gql_f( 'FlxMailCampaign', __( 'The send after the change.', 'flx-mail' ) ) );
	foreach (
		array(
			'Stop'   => array( __( 'Stops the messages of a send that are still in the queue.', 'flx-mail' ), static fn( int $id ): ?WP_Error => FLXI_Campaign_Service::stop( $id ), static fn(): string => __( 'Sending stopped.', 'flx-mail' ) ),
			'Pause'  => array( __( 'Holds the queued messages of a send.', 'flx-mail' ), static fn( int $id ): ?WP_Error => FLXI_Campaign_Service::pause( $id ), static fn(): string => __( 'Sending paused. Press Resume to continue where it stopped.', 'flx-mail' ) ),
			'Resume' => array( __( 'Continues a paused send where it stopped.', 'flx-mail' ), static fn( int $id ): ?WP_Error => FLXI_Campaign_Service::resume( $id ), static fn(): string => __( 'Sending resumed.', 'flx-mail' ) ),
		) as $name => $action
	) {
		flx_gql_mutation(
			'flxMailCampaign' . $name,
			array(
				'description' => $action[0],
				'cap'         => $cap,
				'input'       => array( 'id' => flxi_gql_f( 'Int!', __( 'Campaign id.', 'flx-mail' ) ) ),
				'output'      => $message + $one,
				'resolve'     => static function ( array $input ) use ( $action ) {
					$id    = flx_gql_int( flx_gql_arr( $input )['id'] ?? 0 );
					$error = $action[1]( $id );
					return $error ? $error : array( 'message' => $action[2](), 'campaign' => FLXI_Campaign_Service::one( $id ) );
				},
			)
		);
	}
	$batch = array( 'token' => flxi_gql_f( 'ID!', __( 'Packet id.', 'flx-mail' ) ) );
	flx_gql_mutation(
		'flxMailNetgsmCancel',
		array(
			'description' => __( 'Asks Netgsm to cancel a packet scheduled for later.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $batch,
			'output'      => $message,
			'resolve'     => static function ( array $input ) {
				$error = FLXI_Campaign_Service::netgsm_cancel( flx_gql_str( flx_gql_arr( $input )['token'] ?? '' ) );
				return $error ? $error : array( 'message' => __( 'Netgsm cancelled the scheduled messages.', 'flx-mail' ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailNetgsmReport',
		array(
			'description' => __( 'Asks for the delivery report of a packet. It is read in the background.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $batch,
			'output'      => $message,
			'resolve'     => static function ( array $input ) {
				$error = FLXI_Campaign_Service::netgsm_report( flx_gql_str( flx_gql_arr( $input )['token'] ?? '' ) );
				return $error ? $error : array( 'message' => __( 'The delivery report was requested. It arrives within a few minutes.', 'flx-mail' ) );
			},
		)
	);
}

/** Send: the form, who it goes to, and creating the send. */
function flxi_gql_register_send(): void {
	$cap = flxi_gql_cap();
	flx_gql_type(
		'FlxMailSendChannel',
		array(
			'description' => __( 'A channel of the Send form.', 'flx-mail' ),
			'fields'      => array(
				'channel'   => flxi_gql_f( 'FlxMailChannel!', __( 'Channel.', 'flx-mail' ) ),
				'label'     => flxi_gql_f( 'String!', __( 'Channel for display.', 'flx-mail' ) ),
				'connected' => flxi_gql_f( 'Boolean!', __( 'There is an active connection.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailSource',
		array(
			'description' => __( 'A list of people a send can go to.', 'flx-mail' ),
			'fields'      => array(
				'key'   => flxi_gql_f( 'String!', __( 'List key.', 'flx-mail' ) ),
				'label' => flxi_gql_f( 'String!', __( 'List name with its size.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailSendConnection',
		array(
			'description' => __( 'A WhatsApp or SMS connection as the Send form needs it. No secret is in it.', 'flx-mail' ),
			'fields'      => array(
				'databaseId' => flxi_gql_f( 'Int!', __( 'Connection id.', 'flx-mail' ) ),
				'channel'    => flxi_gql_f( 'FlxMailChannel!', __( 'Channel.', 'flx-mail' ) ),
				'name'       => flxi_gql_f( 'String!', __( 'Name.', 'flx-mail' ) ),
				'type'       => flxi_gql_f( 'String!', __( 'Type key.', 'flx-mail' ) ),
				'isDefault'  => flxi_gql_f( 'Boolean!', __( 'Default of its channel.', 'flx-mail' ) ),
				'header'     => flxi_gql_f( 'String!', __( 'SMS sender name.', 'flx-mail' ) ),
				'turkish'    => flxi_gql_f( 'Boolean!', __( 'SMS keeps Turkish characters.', 'flx-mail' ) ),
				'iys'        => flxi_gql_f( 'Boolean!', __( 'SMS is sent as a commercial message (İYS filter).', 'flx-mail' ) ),
				'state'      => flxi_gql_f( 'String!', __( 'Last known WhatsApp state.', 'flx-mail' ) ),
				'number'     => flxi_gql_f( 'String!', __( 'WhatsApp number.', 'flx-mail' ) ),
				'profile'    => flxi_gql_f( 'String!', __( 'WhatsApp profile name.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailSendForm',
		array(
			'description' => __( 'What the Send form needs besides what the person types.', 'flx-mail' ),
			'fields'      => array(
				'channels'       => flxi_gql_f( '[FlxMailSendChannel!]!', __( 'Channels.', 'flx-mail' ) ),
				'sources'        => flxi_gql_f( '[FlxMailSource!]!', __( 'Lists of people.', 'flx-mail' ) ),
				'connections'    => flxi_gql_f( '[FlxMailSendConnection!]!', __( 'Active WhatsApp and SMS connections.', 'flx-mail' ) ),
				'senderInfo'     => flxi_gql_f( 'String!', __( 'Main sender address.', 'flx-mail' ) ),
				'senderNoreply'  => flxi_gql_f( 'String!', __( 'No-reply address.', 'flx-mail' ) ),
				'siteName'       => flxi_gql_f( 'String!', __( 'Site name.', 'flx-mail' ) ),
				'siteUrl'        => flxi_gql_f( 'String!', __( 'Site address.', 'flx-mail' ) ),
				'optoutWhatsapp' => flxi_gql_f( 'String!', __( 'Opt-out line added to WhatsApp messages; empty when off.', 'flx-mail' ) ),
				'optoutSms'      => flxi_gql_f( 'String!', __( 'Opt-out line added to SMS; empty when off.', 'flx-mail' ) ),
				'now'            => flxi_gql_f( 'Int!', __( 'Server time (Unix).', 'flx-mail' ) ),
				'utcOffset'      => flxi_gql_f( 'Int!', __( 'Site time zone, seconds from UTC.', 'flx-mail' ) ),
				'timezone'       => flxi_gql_f( 'String!', __( 'Site time zone for display.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailRecipient',
		array(
			'description' => __( 'One person a send would go to.', 'flx-mail' ),
			'fields'      => array(
				'to'   => flxi_gql_f( 'String!', __( 'Email or phone.', 'flx-mail' ) ),
				'name' => flxi_gql_f( 'String!', __( 'Name, empty when unknown.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailRecipients',
		array(
			'description' => __( 'Who a send would go to.', 'flx-mail' ),
			'fields'      => array(
				'count'     => flxi_gql_f( 'Int!', __( 'People.', 'flx-mail' ) ),
				'sample'    => flxi_gql_f( '[FlxMailRecipient!]!', __( 'The first five.', 'flx-mail' ) ),
				'why'       => flxi_gql_f( '[String!]!', __( 'Why people of a list were left out, a line per list.', 'flx-mail' ) ),
				'quotaNote' => flxi_gql_f( 'String', __( 'How many days it takes because of the daily limit.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_query(
		'flxMailSendForm',
		array(
			'type'        => 'FlxMailSendForm!',
			'description' => __( 'Channels, lists and connections for the Send form.', 'flx-mail' ),
			'cap'         => $cap,
			'resolve'     => static fn(): array => FLXI_Campaign_Service::form(),
		)
	);
	$to = array(
		'channel' => flxi_gql_f( 'FlxMailChannel!', __( 'Channel.', 'flx-mail' ) ),
		'manual'  => flxi_gql_f( 'String', __( 'One person per line: email, phone, "Full Name <email>" or "Full Name, email, phone".', 'flx-mail' ) ),
		'sources' => flxi_gql_f( '[String!]', __( 'List keys.', 'flx-mail' ) ),
		'sender'  => flxi_gql_f( 'FlxMailSender', __( 'Sender of an email.', 'flx-mail' ) ),
	);
	// A mutation, because the typed list goes in the body; it changes nothing.
	flx_gql_mutation(
		'flxMailRecipientsPreview',
		array(
			'description' => __( 'Counts who a send would go to and says who is left out. Nothing is sent.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $to,
			'output'      => array( 'recipients' => flxi_gql_f( 'FlxMailRecipients', __( 'Who it would go to.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ): array {
				$input   = flx_gql_arr( $input );
				$sources = array_values( array_map( 'flx_gql_str', flx_gql_arr( $input['sources'] ?? array() ) ) );
				return array( 'recipients' => FLXI_Campaign_Service::recipients( $sources, flx_gql_str( $input['manual'] ?? '' ), flx_gql_str( $input['channel'] ?? '' ), flx_gql_str( $input['sender'] ?? '' ) ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailMediaAdd',
		array(
			'description' => __( 'Puts an uploaded image, video or PDF in the media library and returns its address.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array( 'uploadId' => flxi_gql_f( 'String!', __( 'Upload id (context flx-mail/media).', 'flx-mail' ) ) ),
			'output'      => array( 'url' => flxi_gql_f( 'String', __( 'File address.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ) {
				$file = FLXI_Media_Service::from_upload( flx_gql_str( flx_gql_arr( $input )['uploadId'] ?? '' ), 'flx-mail/media' );
				return is_wp_error( $file ) ? $file : array( 'url' => $file['url'] );
			},
		)
	);
	flx_gql_mutation(
		'flxMailCampaignCreate',
		array(
			'description' => __( 'Creates a send and starts it. The same requestId never makes a second one.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $to + array(
				'requestId'    => flxi_gql_f( 'String!', __( 'A UUID made once per form. A repeat returns the first send.', 'flx-mail' ) ),
				'name'         => flxi_gql_f( 'String', __( 'Campaign name; the subject or the text when empty.', 'flx-mail' ) ),
				'sendAt'       => flxi_gql_f( 'String', __( 'Later, in site time: 2026-01-31T09:30. Empty: now.', 'flx-mail' ) ),
				'subject'      => flxi_gql_f( 'String', __( 'Email subject.', 'flx-mail' ) ),
				'heading'      => flxi_gql_f( 'String', __( 'Email heading.', 'flx-mail' ) ),
				'body'         => flxi_gql_f( 'String', __( 'Email body HTML.', 'flx-mail' ) ),
				'buttonText'   => flxi_gql_f( 'String', __( 'Email button text.', 'flx-mail' ) ),
				'buttonUrl'    => flxi_gql_f( 'String', __( 'Email button link.', 'flx-mail' ) ),
				'unsubscribe'  => flxi_gql_f( 'Boolean', __( 'Email: add an unsubscribe link. Ignored for one recipient.', 'flx-mail' ) ),
				'text'         => flxi_gql_f( 'String', __( 'WhatsApp or SMS text.', 'flx-mail' ) ),
				'media'        => flxi_gql_f( 'String', __( 'WhatsApp: address of an image, video or file.', 'flx-mail' ) ),
				'marketing'    => flxi_gql_f( 'Boolean', __( 'WhatsApp or SMS: promotional, so people who replied STOP are left out.', 'flx-mail' ) ),
				'connectionId' => flxi_gql_f( 'Int', __( 'Connection; the default one when empty.', 'flx-mail' ) ),
			),
			'output'      => array(
				'campaign' => flxi_gql_f( 'FlxMailCampaign', __( 'The send.', 'flx-mail' ) ),
				'message'  => flxi_gql_f( 'String', __( 'What happened.', 'flx-mail' ) ),
				'repeated' => flxi_gql_f( 'Boolean', __( 'True: this request had already made the send.', 'flx-mail' ) ),
			),
			'resolve'     => static function ( array $input ) {
				$input = flx_gql_arr( $input );
				$in    = array();
				foreach ( array( 'channel' => 'channel', 'manual' => 'manual', 'sources' => 'sources', 'sender' => 'sender', 'name' => 'name', 'sendAt' => 'send_at', 'subject' => 'subject', 'heading' => 'heading', 'body' => 'body', 'buttonText' => 'button_text', 'buttonUrl' => 'button_url', 'unsubscribe' => 'unsubscribe', 'text' => 'text', 'media' => 'media', 'marketing' => 'marketing', 'connectionId' => 'connection_id' ) as $gql => $key ) {
					$in[ $key ] = $input[ $gql ] ?? null;
				}
				return FLXI_Campaign_Service::create( $in, flx_gql_str( $input['requestId'] ?? '' ) );
			},
		)
	);
}
