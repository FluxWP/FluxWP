<?php
/**
 * Flux Mail GraphQL: the Mailbox screen. The work is in includes/services/class-flxi-mailbox-service.php.
 * Attachment bytes stay on their own nonce address (REST). Loaded on flx_gql_register.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

/**
 * Draft fields a client sends; what is missing stays as it is.
 *
 * @param array<string,mixed> $in Input.
 * @return array<string,string> flxi_draft_save columns.
 */
function flxi_gql_draft_fields( array $in ): array {
	$out = array();
	foreach ( array( 'to' => 'to_list', 'cc' => 'cc_list', 'subject' => 'subject', 'body' => 'body', 'layout' => 'layout' ) as $key => $column ) {
		if ( isset( $in[ $key ] ) ) {
			$out[ $column ] = flx_gql_str( $in[ $key ] );
		}
	}
	return $out;
}

/**
 * Layout input as flxi_layout_save() keys.
 *
 * @param array<string,mixed> $in Input.
 * @return array<string,string>
 */
function flxi_gql_layout_data( array $in ): array {
	$out = array();
	foreach ( array( 'name' => 'name', 'description' => 'desc', 'base' => 'base', 'partnerName' => 'partner_name', 'partnerLogo' => 'partner_logo', 'partnerUrl' => 'partner_url', 'accent' => 'accent', 'heading' => 'heading', 'subject' => 'subject', 'body' => 'body' ) as $key => $column ) {
		$out[ $column ] = flx_gql_str( $in[ $key ] ?? '' );
	}
	return $out;
}

/** Registers the mailbox. */
function flxi_gql_register_mailbox(): void {
	flxi_gql_register_mailbox_types();
	flxi_gql_register_mailbox_queries();
	flxi_gql_register_mailbox_mutations();
}

function flxi_gql_register_mailbox_types(): void {
	flx_gql_enum(
		'FlxMailMailboxFolder',
		array(
			'description' => __( 'A folder of the mailbox.', 'flx-mail' ),
			'values'      => flxi_gql_states( array( 'INBOX' => __( 'Received.', 'flx-mail' ), 'SENT' => __( 'Sent.', 'flx-mail' ) ) ),
		)
	);
	flx_gql_enum(
		'FlxMailMailboxFlag',
		array(
			'description' => __( 'What can be marked on an email.', 'flx-mail' ),
			'values'      => array(
				'READ'    => array( 'value' => 'is_read', 'description' => __( 'Read.', 'flx-mail' ) ),
				'STARRED' => array( 'value' => 'is_starred', 'description' => __( 'Starred.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_enum(
		'FlxMailDraftStatus',
		array(
			'description' => __( 'State of a draft.', 'flx-mail' ),
			'values'      => flxi_gql_states(
				array(
					'DRAFT'  => __( 'Being written.', 'flx-mail' ),
					'REVIEW' => __( 'Written by the AI, waiting for approval.', 'flx-mail' ),
					'FAILED' => __( 'Could not be sent.', 'flx-mail' ),
					'SENT'   => __( 'Sent.', 'flx-mail' ),
				)
			),
		)
	);
	flx_gql_enum(
		'FlxMailDraftMode',
		array(
			'description' => __( 'What a draft is.', 'flx-mail' ),
			'values'      => array(
				'NEW'       => array( 'value' => 'new', 'description' => __( 'A new email.', 'flx-mail' ) ),
				'REPLY'     => array( 'value' => 'reply', 'description' => __( 'An answer to the sender.', 'flx-mail' ) ),
				'REPLY_ALL' => array( 'value' => 'replyall', 'description' => __( 'An answer to everyone.', 'flx-mail' ) ),
				'FORWARD'   => array( 'value' => 'forward', 'description' => __( 'A forward.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_enum(
		'FlxMailLayoutBase',
		array(
			'description' => __( 'Look of a layout.', 'flx-mail' ),
			'values'      => array(
				'CARD'   => array( 'value' => 'kurumsal', 'description' => __( 'Logo card with the corporate footer.', 'flx-mail' ) ),
				'LETTER' => array( 'value' => 'sade', 'description' => __( 'Plain letter.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailMailboxStatus',
		array(
			'description' => __( 'Counters and sync state of the mailbox.', 'flx-mail' ),
			'fields'      => array(
				'enabled'    => flxi_gql_f( 'Boolean!', __( 'The mailbox is on and has IMAP details.', 'flx-mail' ) ),
				'unread'     => flxi_gql_f( 'Int!', __( 'Unread email, without system email.', 'flx-mail' ) ),
				'review'     => flxi_gql_f( 'Int!', __( 'Drafts waiting for approval.', 'flx-mail' ) ),
				'drafts'     => flxi_gql_f( 'Int!', __( 'Other drafts.', 'flx-mail' ) ),
				'lastSyncAt' => flxi_gql_date( 'lastSyncAt', __( 'Last successful sync.', 'flx-mail' ) ),
				'error'      => flxi_gql_f( 'String', __( 'Why the last sync failed.', 'flx-mail' ) ),
				'more'       => flxi_gql_f( 'Boolean!', __( 'Older email is still being fetched.', 'flx-mail' ) ),
				'ai'         => flxi_gql_f( 'Boolean!', __( 'The AI can write (Flux AI is active and has a key).', 'flx-mail' ) ),
				'address'    => flxi_gql_f( 'String!', __( 'Address emails are sent from.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailMailboxMessage',
		array(
			'description' => __( 'One received or sent email.', 'flx-mail' ),
			'fields'      => array(
				'databaseId' => flxi_gql_f( 'Int!', __( 'Email id.', 'flx-mail' ) ),
				'folder'     => flxi_gql_f( 'FlxMailMailboxFolder!', __( 'Folder.', 'flx-mail' ) ),
				'imported'   => flxi_gql_f( 'Boolean!', __( 'Came from the mail server, so its HTML was written by someone else.', 'flx-mail' ) ),
				'from'       => flxi_gql_f( 'String!', __( 'Sender name, or the address.', 'flx-mail' ) ),
				'fromName'   => flxi_gql_f( 'String!', __( 'Sender name, empty when unknown.', 'flx-mail' ) ),
				'fromEmail'  => flxi_gql_f( 'String!', __( 'Sender address.', 'flx-mail' ) ),
				'to'         => flxi_gql_f( 'String!', __( 'Recipients.', 'flx-mail' ) ),
				'subject'    => flxi_gql_f( 'String!', __( 'Subject.', 'flx-mail' ) ),
				'snippet'    => flxi_gql_f( 'String!', __( 'Start of the text.', 'flx-mail' ) ),
				'at'         => flxi_gql_date( 'at', __( 'When it was sent.', 'flx-mail' ) ),
				'date'       => flxi_gql_f( 'String!', __( 'Short date: the time today, otherwise the day.', 'flx-mail' ) ),
				'read'       => flxi_gql_f( 'Boolean!', __( 'Read.', 'flx-mail' ) ),
				'starred'    => flxi_gql_f( 'Boolean!', __( 'Starred.', 'flx-mail' ) ),
				'system'     => flxi_gql_f( 'Boolean!', __( 'Automatic email: notification, newsletter, bounce.', 'flx-mail' ) ),
				'replied'    => flxi_gql_f( 'Boolean!', __( 'Answered.', 'flx-mail' ) ),
				'files'      => flxi_gql_f( 'Int!', __( 'Number of attachments.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_connection( 'FlxMailMailboxMessage', __( 'A page of email.', 'flx-mail' ) );
	flx_gql_type(
		'FlxMailMailboxFile',
		array(
			'description' => __( 'An attachment. The bytes come from its address.', 'flx-mail' ),
			'fields'      => array(
				'name' => flxi_gql_f( 'String!', __( 'File name.', 'flx-mail' ) ),
				'size' => flxi_gql_f( 'String!', __( 'Size for display.', 'flx-mail' ) ),
				'type' => flxi_gql_f( 'String!', __( 'MIME type.', 'flx-mail' ) ),
				'url'  => flxi_gql_f( 'String!', __( 'Download address, valid for this session.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailMailboxDetail',
		array(
			'description' => __( 'An email with its content.', 'flx-mail' ),
			'fields'      => array(
				'message' => flxi_gql_f( 'FlxMailMailboxMessage!', __( 'The email.', 'flx-mail' ) ),
				'cc'      => flxi_gql_f( 'String!', __( 'Copy recipients.', 'flx-mail' ) ),
				'replyTo' => flxi_gql_f( 'String!', __( 'Reply address, when it is another one.', 'flx-mail' ) ),
				'html'    => flxi_gql_f( 'String!', __( 'Body as it arrived. Show it only in a frame that runs no script.', 'flx-mail' ) ),
				'files'   => flxi_gql_f( '[FlxMailMailboxFile!]!', __( 'Attachments.', 'flx-mail' ) ),
				'thread'  => flxi_gql_f( '[FlxMailMailboxMessage!]!', __( 'The conversation, oldest first, up to 30. Empty when there is only this email.', 'flx-mail' ) ),
				'logUrl'  => flxi_gql_f( 'String', __( 'Send log of an email the site sent.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailDraftOrigin',
		array(
			'description' => __( 'The email a draft answers or forwards.', 'flx-mail' ),
			'fields'      => array(
				'databaseId' => flxi_gql_f( 'Int!', __( 'Email id.', 'flx-mail' ) ),
				'subject'    => flxi_gql_f( 'String!', __( 'Subject.', 'flx-mail' ) ),
				'from'       => flxi_gql_f( 'String!', __( 'Sender.', 'flx-mail' ) ),
			),
		)
	);
	flx_gql_type(
		'FlxMailDraft',
		array(
			'description' => __( 'An email that was not sent yet.', 'flx-mail' ),
			'fields'      => array(
				'databaseId'  => flxi_gql_f( 'Int!', __( 'Draft id.', 'flx-mail' ) ),
				'mode'        => flxi_gql_f( 'FlxMailDraftMode!', __( 'New, answer or forward.', 'flx-mail' ) ),
				'to'          => flxi_gql_f( 'String!', __( 'Recipients that are valid addresses.', 'flx-mail' ) ),
				'cc'          => flxi_gql_f( 'String!', __( 'Copy recipients.', 'flx-mail' ) ),
				'subject'     => flxi_gql_f( 'String!', __( 'Subject.', 'flx-mail' ) ),
				'body'        => flxi_gql_f( 'String!', __( 'Body HTML.', 'flx-mail' ) ),
				'layout'      => flxi_gql_f( 'String!', __( 'Layout id.', 'flx-mail' ) ),
				'status'      => flxi_gql_f( 'FlxMailDraftStatus!', __( 'State.', 'flx-mail' ) ),
				'statusLabel' => flxi_gql_f( 'String!', __( 'State for display.', 'flx-mail' ) ),
				'ai'          => flxi_gql_f( 'Boolean!', __( 'Written by the AI.', 'flx-mail' ) ),
				'note'        => flxi_gql_f( 'String', __( 'What the AI was asked, or a note of another plugin.', 'flx-mail' ) ),
				'error'       => flxi_gql_f( 'String', __( 'Why it could not be sent.', 'flx-mail' ) ),
				'at'          => flxi_gql_date( 'at', __( 'Last change.', 'flx-mail' ) ),
				'date'        => flxi_gql_f( 'String!', __( 'Short date of the last change.', 'flx-mail' ) ),
				'origin'      => array(
					'type'        => 'FlxMailDraftOrigin',
					'description' => __( 'The email it answers or forwards.', 'flx-mail' ),
					'resolve'     => static fn( $row ): ?array => FLXI_Mailbox_Service::draft_origin( is_array( $row ) ? flx_gql_int( $row['replyToId'] ?? 0 ) : 0 ),
				),
			),
		)
	);
	flx_gql_connection( 'FlxMailDraft', __( 'A page of drafts.', 'flx-mail' ) );
	$look = array(
		'name'        => flxi_gql_f( 'String', __( 'Name.', 'flx-mail' ) ),
		'description' => flxi_gql_f( 'String', __( 'Short description.', 'flx-mail' ) ),
		'base'        => flxi_gql_f( 'FlxMailLayoutBase', __( 'Look.', 'flx-mail' ) ),
		'partnerName' => flxi_gql_f( 'String', __( 'Company name.', 'flx-mail' ) ),
		'partnerLogo' => flxi_gql_f( 'String', __( 'Company logo address.', 'flx-mail' ) ),
		'partnerUrl'  => flxi_gql_f( 'String', __( 'Company website.', 'flx-mail' ) ),
		'accent'      => flxi_gql_f( 'String', __( 'Accent color, #rrggbb. Empty: the theme color.', 'flx-mail' ) ),
		'heading'     => flxi_gql_f( 'String', __( 'Large heading.', 'flx-mail' ) ),
		'subject'     => flxi_gql_f( 'String', __( 'Preset subject.', 'flx-mail' ) ),
		'body'        => flxi_gql_f( 'String', __( 'Preset body HTML.', 'flx-mail' ) ),
	);
	$known = array();
	foreach ( $look as $key => $field ) {
		$known[ $key ] = array( 'type' => $field['type'] . '!', 'description' => $field['description'] );
	}
	flx_gql_type(
		'FlxMailLayout',
		array(
			'description' => __( 'A layout an email of the mailbox can use.', 'flx-mail' ),
			'fields'      => array(
				'id'      => flxi_gql_f( 'ID!', __( 'Layout id.', 'flx-mail' ) ),
				'builtin' => flxi_gql_f( 'Boolean!', __( 'Comes with the plugin and cannot be changed.', 'flx-mail' ) ),
			) + $known,
		)
	);
	flx_gql_connection( 'FlxMailLayout', __( 'A page of layouts.', 'flx-mail' ) );
	flx_gql_input( 'FlxMailLayoutInput', array( 'description' => __( 'Fields of a layout.', 'flx-mail' ), 'fields' => $look ) );
	flx_gql_input(
		'FlxMailDraftInput',
		array(
			'description' => __( 'Fields of a draft. What is missing stays as it is.', 'flx-mail' ),
			'fields'      => array(
				'to'      => flxi_gql_f( 'String', __( 'Recipients, separated by commas.', 'flx-mail' ) ),
				'cc'      => flxi_gql_f( 'String', __( 'Copy recipients.', 'flx-mail' ) ),
				'subject' => flxi_gql_f( 'String', __( 'Subject.', 'flx-mail' ) ),
				'body'    => flxi_gql_f( 'String', __( 'Body HTML.', 'flx-mail' ) ),
				'layout'  => flxi_gql_f( 'String', __( 'Layout id.', 'flx-mail' ) ),
			),
		)
	);
}

function flxi_gql_register_mailbox_queries(): void {
	$cap = flxi_gql_cap();
	flx_gql_query(
		'flxMailMailboxStatus',
		array(
			'type'        => 'FlxMailMailboxStatus!',
			'description' => __( 'Counters and sync state of the mailbox.', 'flx-mail' ),
			'cap'         => $cap,
			'resolve'     => static function (): array {
				flx_gql_no_store();
				return FLXI_Mailbox_Service::status();
			},
		)
	);
	flx_gql_query(
		'flxMailMailbox',
		array(
			'type'        => 'FlxMailMailboxMessageConnection!',
			'description' => __( 'Received or sent email, newest first.', 'flx-mail' ),
			'cap'         => $cap,
			'args'        => flx_gql_connection_args(
				array(
					'folder' => flxi_gql_f( 'FlxMailMailboxFolder', __( 'Folder; the inbox when missing.', 'flx-mail' ) ),
					'search' => flxi_gql_f( 'String', __( 'Subject, person or start of the text.', 'flx-mail' ) ),
					'system' => flxi_gql_f( 'Boolean', __( 'Also automatic email: notifications, newsletters, bounces.', 'flx-mail' ) ),
					'unread' => flxi_gql_f( 'Boolean', __( 'Only unread.', 'flx-mail' ) ),
				)
			),
			'resolve'     => static function ( $root, array $args ): array {
				unset( $root );
				flx_gql_no_store();
				$args   = flx_gql_arr( $args );
				$filter = array(
					'folder' => 'sent' === ( $args['folder'] ?? '' ) ? 'sent' : 'inbox',
					'search' => sanitize_text_field( flx_gql_str( $args['search'] ?? '' ) ),
					'system' => ! empty( $args['system'] ),
					'unread' => ! empty( $args['unread'] ),
				);
				return flx_gql_paginate( $args, static fn( int $offset, int $limit ): array => FLXI_Mailbox_Service::page( $filter, $offset, $limit ) );
			},
		)
	);
	$id = array( 'id' => flxi_gql_f( 'Int!', __( 'Id.', 'flx-mail' ) ) );
	flx_gql_query(
		'flxMailMailboxMessage',
		array(
			'type'        => 'FlxMailMailboxDetail',
			'description' => __( 'One email with its content and conversation. Reading it does not mark it as read.', 'flx-mail' ),
			'cap'         => $cap,
			'args'        => $id,
			'resolve'     => static function ( $root, array $args ): ?array {
				unset( $root );
				flx_gql_no_store();
				return FLXI_Mailbox_Service::message( flx_gql_int( $args['id'] ?? 0 ) );
			},
		)
	);
	flx_gql_query(
		'flxMailDrafts',
		array(
			'type'        => 'FlxMailDraftConnection!',
			'description' => __( 'Drafts, last changed first.', 'flx-mail' ),
			'cap'         => $cap,
			'args'        => flx_gql_connection_args( array( 'status' => flxi_gql_f( 'FlxMailDraftStatus', __( 'Only this state; DRAFT also gives the failed ones. Missing: everything not sent.', 'flx-mail' ) ) ) ),
			'resolve'     => static function ( $root, array $args ): array {
				unset( $root );
				flx_gql_no_store();
				$args   = flx_gql_arr( $args );
				$status = flx_gql_str( $args['status'] ?? '' );
				return flx_gql_paginate( $args, static fn( int $offset, int $limit ): array => FLXI_Mailbox_Service::drafts( $status, $offset, $limit ) );
			},
		)
	);
	flx_gql_query(
		'flxMailDraft',
		array(
			'type'        => 'FlxMailDraft',
			'description' => __( 'One draft.', 'flx-mail' ),
			'cap'         => $cap,
			'args'        => $id,
			'resolve'     => static function ( $root, array $args ): ?array {
				unset( $root );
				flx_gql_no_store();
				return FLXI_Mailbox_Service::draft( flx_gql_int( $args['id'] ?? 0 ) );
			},
		)
	);
	flx_gql_query(
		'flxMailLayouts',
		array(
			'type'        => 'FlxMailLayoutConnection!',
			'description' => __( 'Built-in and own layouts.', 'flx-mail' ),
			'cap'         => $cap,
			'args'        => flx_gql_connection_args(),
			'resolve'     => static function ( $root, array $args ): array {
				unset( $root );
				return flx_gql_paginate( flx_gql_arr( $args ), static fn( int $offset, int $limit ): array => FLXI_Mailbox_Service::layouts( $offset, $limit ) );
			},
		)
	);
}

function flxi_gql_register_mailbox_mutations(): void {
	$cap    = flxi_gql_cap();
	$id     = array( 'id' => flxi_gql_f( 'Int!', __( 'Draft id.', 'flx-mail' ) ) );
	$fields = array( 'draft' => flxi_gql_f( 'FlxMailDraftInput', __( 'Fields as they are in the form now.', 'flx-mail' ) ) );
	$draft  = array( 'draft' => flxi_gql_f( 'FlxMailDraft', __( 'The draft.', 'flx-mail' ) ) );
	$status = array(
		'status' => array(
			'type'        => 'FlxMailMailboxStatus',
			'description' => __( 'Counters after the change.', 'flx-mail' ),
			'resolve'     => static fn(): array => FLXI_Mailbox_Service::status(),
		),
	);
	$as_draft = static fn( $r ) => is_wp_error( $r ) ? $r : array( 'draft' => $r );

	flx_gql_mutation(
		'flxMailMailboxMark',
		array(
			'description' => __( 'Marks up to 100 emails. The mail server hears it at the next sync.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'ids'   => flxi_gql_f( '[Int!]!', __( 'Email ids.', 'flx-mail' ) ),
				'field' => flxi_gql_f( 'FlxMailMailboxFlag!', __( 'What to mark.', 'flx-mail' ) ),
				'value' => flxi_gql_f( 'Boolean!', __( 'On or off.', 'flx-mail' ) ),
			),
			'output'      => $status + array( 'count' => flxi_gql_f( 'Int', __( 'Emails marked.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ) {
				$input = flx_gql_arr( $input );
				$ids   = is_array( $input['ids'] ?? null ) ? array_values( array_map( 'flx_gql_int', $input['ids'] ) ) : array();
				$n     = FLXI_Mailbox_Service::mark( $ids, flx_gql_str( $input['field'] ?? '' ), ! empty( $input['value'] ) );
				return is_wp_error( $n ) ? $n : array( 'count' => $n );
			},
		)
	);
	flx_gql_mutation(
		'flxMailMailboxSync',
		array(
			'description' => __( 'Fetches new email for up to 20 seconds. Ask again while "more" is true.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(),
			'output'      => $status + array(
				'added' => flxi_gql_f( 'Int', __( 'New emails.', 'flx-mail' ) ),
				'more'  => flxi_gql_f( 'Boolean', __( 'There is more to fetch.', 'flx-mail' ) ),
				'error' => flxi_gql_f( 'String', __( 'Why it failed.', 'flx-mail' ) ),
			),
			'resolve'     => static fn(): array => FLXI_Mailbox_Service::sync(),
		)
	);
	flx_gql_mutation(
		'flxMailDraftCreate',
		array(
			'description' => __( 'Starts a new email. Nothing is sent.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $fields,
			'output'      => $draft + $status,
			'resolve'     => static fn( array $input ) => $as_draft( FLXI_Mailbox_Service::draft_create( flxi_gql_draft_fields( flx_gql_arr( flx_gql_arr( $input )['draft'] ?? array() ) ) ) ),
		)
	);
	flx_gql_mutation(
		'flxMailDraftSave',
		array(
			'description' => __( 'Saves a draft that was not sent.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $id + $fields,
			'output'      => $draft,
			'resolve'     => static function ( array $input ) use ( $as_draft ) {
				$input = flx_gql_arr( $input );
				return $as_draft( FLXI_Mailbox_Service::draft_save( flx_gql_int( $input['id'] ?? 0 ), flxi_gql_draft_fields( flx_gql_arr( $input['draft'] ?? array() ) ) ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailDraftDelete',
		array(
			'description' => __( 'Deletes a draft.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $id,
			'output'      => $status,
			'resolve'     => static function ( array $input ): array {
				FLXI_Mailbox_Service::draft_delete( flx_gql_int( flx_gql_arr( $input )['id'] ?? 0 ) );
				return array();
			},
		)
	);
	flx_gql_mutation(
		'flxMailDraftSend',
		array(
			'description' => __( 'Saves the fields and sends the draft. One draft is sent once: a repeat answers CONFLICT.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $id + $fields,
			'output'      => $status + array( 'mailId' => flxi_gql_f( 'Int', __( 'Id of the sent email.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ) {
				$input = flx_gql_arr( $input );
				$r     = FLXI_Mailbox_Service::draft_send( flx_gql_int( $input['id'] ?? 0 ), flxi_gql_draft_fields( flx_gql_arr( $input['draft'] ?? array() ) ) );
				return is_wp_error( $r ) ? $r : array( 'mailId' => $r );
			},
		)
	);
	$mode = flxi_gql_f( 'FlxMailDraftMode', __( 'REPLY, REPLY_ALL or FORWARD.', 'flx-mail' ) );
	flx_gql_mutation(
		'flxMailMailboxReply',
		array(
			'description' => __( 'Starts an answer or a forward as a draft. Nothing is sent.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'mailId' => flxi_gql_f( 'Int!', __( 'Email id.', 'flx-mail' ) ),
				'mode'   => $mode,
			),
			'output'      => $draft + $status,
			'resolve'     => static function ( array $input ) use ( $as_draft ) {
				$input = flx_gql_arr( $input );
				return $as_draft( FLXI_Mailbox_Service::reply( flx_gql_int( $input['mailId'] ?? 0 ), flx_gql_str( $input['mode'] ?? 'reply' ) ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailDraftAi',
		array(
			'description' => __( 'Lets the AI write: an answer (mailId), a better draft (draftId) or a new email. Nothing is sent.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $fields + array(
				'draftId'     => flxi_gql_f( 'Int', __( 'Draft to improve.', 'flx-mail' ) ),
				'mailId'      => flxi_gql_f( 'Int', __( 'Email to answer.', 'flx-mail' ) ),
				'mode'        => $mode,
				'instruction' => flxi_gql_f( 'String', __( 'What it should say.', 'flx-mail' ) ),
			),
			'output'      => $draft + $status,
			'resolve'     => static function ( array $input ) use ( $as_draft ) {
				$input = flx_gql_arr( $input );
				return $as_draft(
					FLXI_Mailbox_Service::ai(
						flx_gql_str( $input['instruction'] ?? '' ),
						flx_gql_int( $input['draftId'] ?? 0 ),
						flx_gql_int( $input['mailId'] ?? 0 ),
						flx_gql_str( $input['mode'] ?? 'reply' ),
						flxi_gql_draft_fields( flx_gql_arr( $input['draft'] ?? array() ) )
					)
				);
			},
		)
	);
	flx_gql_mutation(
		'flxMailDraftPreview',
		array(
			'description' => __( 'Renders a draft, or a layout that is not saved yet, as it will be sent.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => $fields + array(
				'mailId' => flxi_gql_f( 'Int', __( 'Email it answers: the earlier conversation is added.', 'flx-mail' ) ),
				'mode'   => $mode,
				'layout' => flxi_gql_f( 'FlxMailLayoutInput', __( 'An unsaved layout.', 'flx-mail' ) ),
			),
			'output'      => array( 'html' => flxi_gql_f( 'String', __( 'Email HTML.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ): array {
				$input  = flx_gql_arr( $input );
				$layout = is_array( $input['layout'] ?? null ) ? flxi_gql_layout_data( flx_gql_arr( $input['layout'] ) ) : null;
				return array( 'html' => FLXI_Mailbox_Service::preview( flxi_gql_draft_fields( flx_gql_arr( $input['draft'] ?? array() ) ), flx_gql_int( $input['mailId'] ?? 0 ), flx_gql_str( $input['mode'] ?? 'new' ), $layout ) );
			},
		)
	);
	flx_gql_mutation(
		'flxMailLayoutSave',
		array(
			'description' => __( 'Adds a layout, or changes one of your own.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array(
				'id'     => flxi_gql_f( 'ID', __( 'Layout id; missing for a new one.', 'flx-mail' ) ),
				'layout' => flxi_gql_f( 'FlxMailLayoutInput!', __( 'Fields. A missing one is saved empty.', 'flx-mail' ) ),
			),
			'output'      => array( 'layout' => flxi_gql_f( 'FlxMailLayout', __( 'The saved layout.', 'flx-mail' ) ) ),
			'resolve'     => static function ( array $input ) {
				$input = flx_gql_arr( $input );
				$r     = FLXI_Mailbox_Service::layout_save( flx_gql_str( $input['id'] ?? '' ), flxi_gql_layout_data( flx_gql_arr( $input['layout'] ?? array() ) ) );
				return is_wp_error( $r ) ? $r : array( 'layout' => $r );
			},
		)
	);
	flx_gql_mutation(
		'flxMailLayoutDelete',
		array(
			'description' => __( 'Deletes one of your own layouts. Drafts that use it fall back to the corporate one.', 'flx-mail' ),
			'cap'         => $cap,
			'input'       => array( 'id' => flxi_gql_f( 'ID!', __( 'Layout id.', 'flx-mail' ) ) ),
			'output'      => array(),
			'resolve'     => static function ( array $input ): array {
				FLXI_Mailbox_Service::layout_delete( flx_gql_str( flx_gql_arr( $input )['id'] ?? '' ) );
				return array();
			},
		)
	);
}
