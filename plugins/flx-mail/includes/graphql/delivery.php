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
