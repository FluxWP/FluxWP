<?php
/**
 * Flux Chat GraphQL schema, part 2: settings, WhatsApp lines, system check, AI model list.
 * Loaded on flx_gql_register after schema.php; everything goes through FLXC_Settings_Service.
 *
 * Secrets are write-only: a line says only whether an API key is saved (hasApiKey), an empty key keeps it and
 * "__clear__" removes it. The webhook address carries ?t=<secret>: only the manager-only mutation
 * flxChatWebhookUrlReveal returns it, never a query or a cache.
 *
 * @package FLX_Chat
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/bot-agent.php';

/**
 * What each plain setting does (keys of FLXC_Settings_Service::defs()).
 *
 * @return array<string,string>
 */
function flxc_gql_setting_labels(): array {
	return array(
		'brand_name'            => __( 'Name shown in the panel.', 'flx-chat' ),
		'accent'                => __( 'Accent color (hex).', 'flx-chat' ),
		'send_read'             => __( 'Send read receipts when a chat is opened.', 'flx-chat' ),
		'agent_signature'       => __( 'Prefix agent replies with the agent name.', 'flx-chat' ),
		'restrict_agents'       => __( 'Agents see only chats assigned to them or to nobody.', 'flx-chat' ),
		'show_groups'           => __( 'Show WhatsApp group chats.', 'flx-chat' ),
		'unify_phone'           => __( 'One chat per phone number across lines.', 'flx-chat' ),
		'delete_everyone_hours' => __( 'Hours a message can be deleted for everyone.', 'flx-chat' ),
		'poll_interval'         => __( 'Seconds between chat refreshes, 3 to 60.', 'flx-chat' ),
		'delete_data'           => __( 'Delete all chat data when the plugin is removed.', 'flx-chat' ),
		'welcome_enabled'       => __( 'Send a welcome message to new chats.', 'flx-chat' ),
		'welcome_text'          => __( 'Welcome message.', 'flx-chat' ),
		'away_enabled'          => __( 'Send an away message outside open hours.', 'flx-chat' ),
		'away_text'             => __( 'Away message.', 'flx-chat' ),
		'away_days'             => __( 'Open days, 1 (Monday) to 7 (Sunday).', 'flx-chat' ),
		'away_start'            => __( 'Opening time, HH:MM.', 'flx-chat' ),
		'away_end'              => __( 'Closing time, HH:MM.', 'flx-chat' ),
		'away_throttle'         => __( 'Hours before the away message is sent to the same chat again.', 'flx-chat' ),
		'agents_donations'      => __( 'Agents can record donations.', 'flx-chat' ),
		'agents_certificates'   => __( 'Agents can issue certificates.', 'flx-chat' ),
		'chips_bar'             => __( 'Show the quick action chips.', 'flx-chat' ),
		'msg_donation_pending'  => __( 'Message for a donation awaiting payment.', 'flx-chat' ),
		'msg_donation_done'     => __( 'Message for a paid donation.', 'flx-chat' ),
		'msg_receipt'           => __( 'Message sent with a receipt.', 'flx-chat' ),
		'bank_text'             => __( 'Bank transfer text.', 'flx-chat' ),
		'ai_provider'           => __( 'AI provider.', 'flx-chat' ),
		'ai_model'              => __( 'Model for suggestions.', 'flx-chat' ),
		'ai_model_bot'          => __( 'Model for the assistant.', 'flx-chat' ),
		'ai_model_vision'       => __( 'Model for images.', 'flx-chat' ),
		'ai_model_audio'        => __( 'Model for voice notes.', 'flx-chat' ),
		'ai_temperature'        => __( 'Temperature, 0 to 1.', 'flx-chat' ),
		'ai_auto_suggest'       => __( 'Suggest a reply for each incoming message.', 'flx-chat' ),
		'ai_instructions'       => __( 'Extra instructions for suggestions.', 'flx-chat' ),
		'bot_enabled'           => __( 'The assistant answers chats.', 'flx-chat' ),
		'bot_scope'             => __( 'Which chats the assistant answers: all, away or unassigned.', 'flx-chat' ),
		'bot_test_only'         => __( 'The assistant answers only the test numbers.', 'flx-chat' ),
		'bot_test_numbers'      => __( 'Test numbers.', 'flx-chat' ),
		'bot_pause_minutes'     => __( 'Minutes the assistant stays quiet after an agent writes, 1 to 43200.', 'flx-chat' ),
		'bot_pause_hours'       => __( 'Hours the assistant stays quiet after a handoff.', 'flx-chat' ),
		'bot_daily_limit'       => __( 'Assistant replies per chat per day.', 'flx-chat' ),
		'bot_staff_daily_limit' => __( 'Assistant replies per staff chat per day.', 'flx-chat' ),
		'bot_presets'           => __( 'Quantities shown in the price list.', 'flx-chat' ),
		'bot_context_hours'     => __( 'Hours of history the assistant reads.', 'flx-chat' ),
		'bot_types'             => __( 'Donation types the assistant offers. Empty is all open types.', 'flx-chat' ),
		'bot_receipt_ai'        => __( 'Read receipts with AI.', 'flx-chat' ),
		'bot_price_footer'      => __( 'Text under the price list.', 'flx-chat' ),
		'bank_holder'           => __( 'Bank account holder.', 'flx-chat' ),
		'bank_iban'             => __( 'Bank IBAN.', 'flx-chat' ),
		'bank_desc'             => __( 'Bank transfer description.', 'flx-chat' ),
		'donate_url'            => __( 'Donation page address.', 'flx-chat' ),
		'pay_bank_with_card'    => __( 'Send bank details under a card payment link.', 'flx-chat' ),
		'staff_own_iban'        => __( 'Send staff their own IBAN for donations they open.', 'flx-chat' ),
		'staff_iban_donor'      => __( 'Use the staff IBAN also when details go to the donor.', 'flx-chat' ),
		'staff_cash_trust'      => __( 'A cash payment reported by staff is marked paid at once.', 'flx-chat' ),
		'staff_disappearing'    => __( 'Disappearing messages in staff chats, in seconds: 0, 86400 or 604800.', 'flx-chat' ),
		'staff_new_numbers'     => __( 'New donor numbers per staff member per day. 0 is no limit.', 'flx-chat' ),
		'staff_inst_remind'     => __( 'Send staff their due installments every morning.', 'flx-chat' ),
		'staff_inst_time'       => __( 'Installment reminder time, HH:MM.', 'flx-chat' ),
		'bot_after_payment'     => __( 'Message after a payment.', 'flx-chat' ),
		'bot_cancel_text'       => __( 'Message when a donation is cancelled.', 'flx-chat' ),
		'bot_limit_text'        => __( 'Message when the daily limit is reached.', 'flx-chat' ),
		'bot_handoff_text'      => __( 'Message when a person takes over.', 'flx-chat' ),
		'bot_fallback_text'     => __( 'Message when the assistant cannot answer.', 'flx-chat' ),
		'bot_fallback_wait'     => __( 'Seconds before the fallback message.', 'flx-chat' ),
		'bot_time_budget'       => __( 'Seconds an assistant turn may take.', 'flx-chat' ),
		'bot_max_steps'         => __( 'Most model steps in one answer.', 'flx-chat' ),
		'bot_reaction_confirm'  => __( 'A reaction on a question counts as yes or no.', 'flx-chat' ),
		'bot_notify_numbers'    => __( 'Numbers told when a person is needed.', 'flx-chat' ),
		'bot_handoff_words'     => __( 'Words that hand the chat to a person.', 'flx-chat' ),
		'bot_lang_currency'     => __( 'Default currency by language, one "language=CODE" per line.', 'flx-chat' ),
		'bot_instructions'      => __( 'Extra assistant instructions.', 'flx-chat' ),
		'bot_optout_text'       => __( 'Message when a contact opts out.', 'flx-chat' ),
		'mem_enabled'           => __( 'Summarize chats into contact memory.', 'flx-chat' ),
		'mem_after_hours'       => __( 'Hours of silence before a chat is summarized.', 'flx-chat' ),
		'workers_max'           => __( 'Most background AI jobs at once.', 'flx-chat' ),
		'workers_reserved'      => __( 'Background jobs kept free for live replies.', 'flx-chat' ),
		'presence_on'           => __( 'Show typing in the panel.', 'flx-chat' ),
		'sync_gap_on'           => __( 'Recover messages the site missed.', 'flx-chat' ),
		'mem_window_from'       => __( 'Night window start, HH:MM.', 'flx-chat' ),
		'mem_window_to'         => __( 'Night window end, HH:MM.', 'flx-chat' ),
		'bot_reactions'         => __( 'The assistant reacts to messages.', 'flx-chat' ),
		'bot_voice'             => __( 'The assistant reads voice notes.', 'flx-chat' ),
		'bot_voice_max'         => __( 'Longest voice note in seconds.', 'flx-chat' ),
		'bot_widgets'           => __( 'The assistant can show widgets.', 'flx-chat' ),
		'benef_cert_notify'     => __( 'Tell the beneficiary about a certificate.', 'flx-chat' ),
		'benef_cert_text'       => __( 'Beneficiary certificate message.', 'flx-chat' ),
		'rem_enabled'           => __( 'Send chat reminders.', 'flx-chat' ),
		'rem_time'              => __( 'Reminder time, HH:MM.', 'flx-chat' ),
		'rem_max'               => __( 'Most reminders per run.', 'flx-chat' ),
		'staff_on'              => __( 'Staff mode.', 'flx-chat' ),
		'donor_msgs_to'         => __( 'Who gets the messages meant for the donor: staff or donor.', 'flx-chat' ),
		'donor_msgs_phone'      => __( 'Number for records without a staff member.', 'flx-chat' ),
		'ref_msgs'              => __( 'Copy donor messages to the reference contacts.', 'flx-chat' ),
		'ref_notify'            => __( 'Tell staff about their referral donations.', 'flx-chat' ),
		'staff_donor_text'      => __( 'Message to a staff donor.', 'flx-chat' ),
		'ref_cert_notify'       => __( 'Tell staff about referral certificates.', 'flx-chat' ),
		'ref_cert_text'         => __( 'Referral certificate message.', 'flx-chat' ),
		'staff_cert_max'        => __( 'Most certificates staff may issue at once.', 'flx-chat' ),
		'staff_query_on'        => __( 'Staff can query records and get reports.', 'flx-chat' ),
		'staff_query_preview'   => __( 'Preview rows the model sees.', 'flx-chat' ),
		'staff_query_max'       => __( 'Most rows one query reads.', 'flx-chat' ),
		'email_verify'          => __( 'Verify the e-mail before records are shown.', 'flx-chat' ),
		'verify_ttl'            => __( 'Minutes a verification code is valid.', 'flx-chat' ),
		'verify_max_fails'      => __( 'Wrong codes allowed.', 'flx-chat' ),
		'verify_phone_channel'  => __( 'Channel for phone codes: auto, whatsapp or sms.', 'flx-chat' ),
		'verify_fail_text'      => __( 'Message after too many wrong codes.', 'flx-chat' ),
		'verify_msg'            => __( 'Verification message.', 'flx-chat' ),
		'bot_site_search'       => __( 'The assistant searches the site.', 'flx-chat' ),
		'bot_site_types'        => __( 'Post types the assistant may search.', 'flx-chat' ),
		'bot_site_exclude'      => __( 'Addresses the assistant must not share.', 'flx-chat' ),
		'mirror_group'          => __( 'WhatsApp group that gets a copy of notifications.', 'flx-chat' ),
		'mirror_enabled'        => __( 'Copy notifications to the group.', 'flx-chat' ),
		'notify_to_group'       => __( 'Send notifications to the group.', 'flx-chat' ),
	);
}

/**
 * GraphQL type of a setting kind.
 */
function flxc_gql_setting_type( string $kind ): string {
	$map = array(
		'b'     => 'Boolean',
		'i'     => 'Int',
		'f'     => 'Float',
		'ints'  => '[Int!]',
		'days'  => '[Int!]',
		'types' => '[String!]',
	);
	return $map[ $kind ] ?? 'String';
}

/**
 * GraphQL name of a setting key: poll_interval → pollInterval.
 */
function flxc_gql_camel( string $key ): string {
	return lcfirst( str_replace( ' ', '', ucwords( str_replace( '_', ' ', $key ) ) ) );
}

/**
 * Unix time → FlxDateTime, 0 → null.
 *
 * @param mixed $ts Unix time.
 * @return array{iso:string,timestamp:int,label:string,relative:string}|null
 */
function flxc_gql_ts( $ts ): ?array {
	$n = FLXC_Val::int( $ts );
	return $n > 0 ? flx_gql_datetime( $n ) : null;
}

/**
 * Settings for the output type.
 *
 * @return array<string,mixed>
 */
function flxc_gql_settings_view(): array {
	$out = array();
	foreach ( FLXC_Settings_Service::values() as $key => $value ) {
		$out[ flxc_gql_camel( $key ) ] = $value;
	}
	return $out + array(
		'connections'    => FLXC_Settings_Service::lines(),
		'archived'       => FLXC_Settings_Service::archived(),
		'labels'         => FLXC_Settings_Service::labels(),
		'botThink'       => FLXC_Settings_Service::thinking(),
		'botPersonRules' => FLXC_Val::str( flxc_bot_person_rules_text() ),
		'botGroups'      => FLXC_Settings_Service::bot_groups(),
		'context'        => FLXC_Settings_Service::context(),
	);
}

/**
 * A mutation input as the setting keys the service reads; only what was sent.
 *
 * @param array<string,mixed> $input Input.
 * @return array<string,mixed>
 */
function flxc_gql_settings_input( array $input ): array {
	$out = array();
	foreach ( array_keys( FLXC_Settings_Service::defs() ) as $key ) {
		$name = flxc_gql_camel( $key );
		if ( isset( $input[ $name ] ) ) {
			$out[ $key ] = $input[ $name ];
		}
	}
	if ( isset( $input['botPersonRules'] ) ) {
		$out['bot_person_rules'] = $input['botPersonRules'];
	}
	if ( isset( $input['labels'] ) ) {
		$out['labels'] = $input['labels'];
	}
	if ( isset( $input['botThink'] ) ) {
		$out['bot_think'] = array();
		foreach ( FLXC_Val::arr( $input['botThink'] ) as $row ) {
			$row = flx_gql_arr( $row );
			$out['bot_think'][ FLXC_Val::str( $row['role'] ?? '' ) ] = $row['level'] ?? '';
		}
	}
	if ( isset( $input['botGroups'] ) ) {
		$out['bot_groups'] = array();
		foreach ( FLXC_Val::arr( $input['botGroups'] ) as $row ) {
			$row = flx_gql_arr( $row );
			$out['bot_groups'][ FLXC_Val::str( $row['id'] ?? '' ) ] = array( 'level' => $row['level'] ?? '', 'trigger' => $row['trigger'] ?? '' );
		}
	}
	if ( isset( $input['connections'] ) ) {
		$out['connections'] = array();
		foreach ( FLXC_Val::arr( $input['connections'] ) as $row ) {
			$row = flx_gql_arr( $row );
			$out['connections'][] = array(
				'id'        => $row['id'] ?? '',
				'label'     => $row['label'] ?? '',
				'source'    => $row['source'] ?? 'own',
				'base_url'  => $row['baseUrl'] ?? null,
				'instance'  => $row['instance'] ?? null,
				'api_key'   => $row['apiKey'] ?? '',
				'self_chat' => ! empty( $row['selfChat'] ),
			);
		}
	}
	return $out;
}

/**
 * Settings payload of a mutation.
 *
 * @return array{settings:array<string,mixed>}
 */
function flxc_gql_settings_payload(): array {
	return array( 'settings' => flxc_gql_settings_view() );
}

$flxc_manage = static fn(): bool => FLXC_Val::bool( flxc_can_manage() );
$flxc_line   = array( 'id' => array( 'type' => 'String!', 'description' => __( 'Line id.', 'flx-chat' ) ) );
$flxc_after  = array( 'settings' => array( 'type' => 'FlxChatSettings', 'description' => __( 'Settings after the change.', 'flx-chat' ) ) );
/** Field from a type and a description. */
$flxc_f = static fn( string $type, string $description ): array => array( 'type' => $type, 'description' => $description );

/* ---------- types ---------- */

flx_gql_type(
	'FlxChatChoice',
	array(
		'description' => __( 'A value and its label.', 'flx-chat' ),
		'fields'      => array(
			'value' => $flxc_f( 'String!', __( 'Value.', 'flx-chat' ) ),
			'label' => $flxc_f( 'String!', __( 'Label.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatLine',
	array(
		'description' => __( 'A WhatsApp line. The API key is never returned; hasApiKey says whether one is saved.', 'flx-chat' ),
		'fields'      => array(
			'id'            => $flxc_f( 'String!', __( 'Line id.', 'flx-chat' ) ),
			'label'         => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'source'        => $flxc_f( 'String!', __( 'Where the details come from: own, flxi:<id> (Flux Mail) or flxs:<id> (Flux Certificates).', 'flx-chat' ) ),
			'sources'       => $flxc_f( '[FlxChatChoice!]!', __( 'Source choices of this line.', 'flx-chat' ) ),
			'typeLabel'     => $flxc_f( 'String!', __( 'Provider name. Empty when unknown.', 'flx-chat' ) ),
			'baseUrl'       => $flxc_f( 'String!', __( 'Evolution API address (own details).', 'flx-chat' ) ),
			'instance'      => $flxc_f( 'String!', __( 'Instance name (own details).', 'flx-chat' ) ),
			'hasApiKey'     => $flxc_f( 'Boolean!', __( 'An API key is saved.', 'flx-chat' ) ),
			'selfChat'      => $flxc_f( 'Boolean!', __( 'Answers messages written to the line\'s own number (test).', 'flx-chat' ) ),
			'state'         => $flxc_f( 'String!', __( 'Last known state: open, connecting, close, missing or error. Empty when unknown.', 'flx-chat' ) ),
			'lastWebhookAt' => $flxc_f( 'FlxDateTime', __( 'Last webhook received. Null when none yet.', 'flx-chat' ) ) + array( 'resolve' => static fn( $c ): ?array => flxc_gql_ts( flx_gql_arr( $c )['lastWebhookAt'] ?? 0 ) ),
			'virtual'       => $flxc_f( 'Boolean!', __( 'Not a WhatsApp number (web chat); it cannot be merged.', 'flx-chat' ) ),
			'usable'        => $flxc_f( 'Boolean!', __( 'Messages can be sent from it now.', 'flx-chat' ) ),
			'chats'         => $flxc_f( 'Int!', __( 'Chats of the line.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatArchivedLine',
	array(
		'description' => __( 'A line folded into another one or into the general inbox. Its history stays.', 'flx-chat' ),
		'fields'      => array(
			'id'         => $flxc_f( 'String!', __( 'Line id.', 'flx-chat' ) ),
			'label'      => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'into'       => $flxc_f( 'String!', __( 'Name of the line it was merged into. Empty for the general inbox.', 'flx-chat' ) ),
			'archivedAt' => $flxc_f( 'FlxDateTime', __( 'When.', 'flx-chat' ) ) + array( 'resolve' => static fn( $c ): ?array => flxc_gql_ts( flx_gql_arr( $c )['archivedAt'] ?? 0 ) ),
		),
	)
);

flx_gql_type(
	'FlxChatLabelRule',
	array(
		'description' => __( 'A chat label.', 'flx-chat' ),
		'fields'      => array(
			'id'    => $flxc_f( 'String!', __( 'Id.', 'flx-chat' ) ),
			'name'  => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'color' => $flxc_f( 'String!', __( 'Color (hex).', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatThinking',
	array(
		'description' => __( 'Thinking level of the assistant for a role.', 'flx-chat' ),
		'fields'      => array(
			'role'  => $flxc_f( 'String!', __( 'Role id.', 'flx-chat' ) ),
			'label' => $flxc_f( 'String!', __( 'Role name.', 'flx-chat' ) ),
			'level' => $flxc_f( 'String!', __( 'off, low, medium or high.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatBotGroup',
	array(
		'description' => __( 'A WhatsApp group the assistant answers staff in.', 'flx-chat' ),
		'fields'      => array(
			'id'      => $flxc_f( 'String!', __( 'Group id.', 'flx-chat' ) ),
			'level'   => $flxc_f( 'String!', __( 'read (queries and reports) or full.', 'flx-chat' ) ),
			'trigger' => $flxc_f( 'String!', __( 'mention or all.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatPostType',
	array(
		'description' => __( 'A public post type the assistant may search.', 'flx-chat' ),
		'fields'      => array(
			'name'  => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'label' => $flxc_f( 'String!', __( 'Label.', 'flx-chat' ) ),
			'auto'  => $flxc_f( 'Boolean!', __( 'Searched when nothing is selected.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatSettingsDefaults',
	array(
		'description' => __( 'Built-in texts and values used when a setting is empty.', 'flx-chat' ),
		'fields'      => array(
			'msgDonationPending' => $flxc_f( 'String!', __( 'Donation awaiting payment.', 'flx-chat' ) ),
			'msgDonationDone'    => $flxc_f( 'String!', __( 'Donation received.', 'flx-chat' ) ),
			'msgReceipt'         => $flxc_f( 'String!', __( 'Receipt confirmed.', 'flx-chat' ) ),
			'bankText'           => $flxc_f( 'String!', __( 'Bank details.', 'flx-chat' ) ),
			'bankHolder'         => $flxc_f( 'String!', __( 'Recipient.', 'flx-chat' ) ),
			'bankIban'           => $flxc_f( 'String!', __( 'IBAN.', 'flx-chat' ) ),
			'donateUrl'          => $flxc_f( 'String!', __( 'Donation page.', 'flx-chat' ) ),
			'cancelText'         => $flxc_f( 'String!', __( 'Cancellation question.', 'flx-chat' ) ),
			'handoffWords'       => $flxc_f( 'String!', __( 'Words that ask for a person.', 'flx-chat' ) ),
			'benefCertText'      => $flxc_f( 'String!', __( 'Beneficiary certificate message.', 'flx-chat' ) ),
			'refCertText'        => $flxc_f( 'String!', __( 'Staff certificate message.', 'flx-chat' ) ),
			'verifyFailText'     => $flxc_f( 'String!', __( 'Verification failed.', 'flx-chat' ) ),
			'verifyMsg'          => $flxc_f( 'String!', __( 'Verification code message.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatSettingsContext',
	array(
		'description' => __( 'What the settings screen needs to explain itself: installed packages, choices, built-in texts. Nothing secret.', 'flx-chat' ),
		'fields'      => array(
			'mailOn'         => $flxc_f( 'Boolean!', __( 'Flux Mail provides the WhatsApp connections.', 'flx-chat' ) ),
			'connectionsUrl' => $flxc_f( 'String!', __( 'Flux Mail connections page.', 'flx-chat' ) ),
			'certificatesOn' => $flxc_f( 'Boolean!', __( 'Flux Certificates is active.', 'flx-chat' ) ),
			'donateOn'       => $flxc_f( 'Boolean!', __( 'Flux Donate is active.', 'flx-chat' ) ),
			'rolesOn'        => $flxc_f( 'Boolean!', __( 'Flux Roles is active.', 'flx-chat' ) ),
			'aiOn'           => $flxc_f( 'Boolean!', __( 'Flux AI is active.', 'flx-chat' ) ),
			'aiReady'        => $flxc_f( 'Boolean!', __( 'A key and a model are ready.', 'flx-chat' ) ),
			'aiProblem'      => $flxc_f( 'String!', __( 'Why the assistant cannot reply. Empty when fine.', 'flx-chat' ) ),
			'aiProviders'    => $flxc_f( '[FlxChatChoice!]!', __( 'Suggestion providers.', 'flx-chat' ) ),
			'aiUsageMonth'   => $flxc_f( 'String!', __( 'Month of the usage figures, YYYY-MM. Empty when none.', 'flx-chat' ) ),
			'aiUsageCalls'   => $flxc_f( 'Int!', __( 'AI requests this month.', 'flx-chat' ) ),
			'aiUsageTokens'  => $flxc_f( 'Float!', __( 'Tokens this month.', 'flx-chat' ) ),
			'aiUsageCost'    => $flxc_f( 'Float!', __( 'Cost this month in US dollars.', 'flx-chat' ) ),
			'imagesOn'       => $flxc_f( 'Boolean!', __( 'The assistant can draw images now.', 'flx-chat' ) ),
			'imagesPlugin'   => $flxc_f( 'Boolean!', __( 'Flux AI can render images.', 'flx-chat' ) ),
			'siteName'       => $flxc_f( 'String!', __( 'Site name.', 'flx-chat' ) ),
			'timezone'       => $flxc_f( 'String!', __( 'Site time zone.', 'flx-chat' ) ),
			'openNow'        => $flxc_f( 'Boolean!', __( 'It is business hours now.', 'flx-chat' ) ),
			'agents'         => $flxc_f( '[String!]!', __( 'People who use the call center.', 'flx-chat' ) ),
			'newSource'      => $flxc_f( 'String!', __( 'Source of a new line.', 'flx-chat' ) ),
			'newSources'     => $flxc_f( '[FlxChatChoice!]!', __( 'Source choices of a new line.', 'flx-chat' ) ),
			'donationTypes'  => $flxc_f( '[FlxChatChoice!]!', __( 'Open donation types.', 'flx-chat' ) ),
			'postTypes'      => $flxc_f( '[FlxChatPostType!]!', __( 'Public post types.', 'flx-chat' ) ),
			'thinkingLevels' => $flxc_f( '[FlxChatChoice!]!', __( 'Thinking levels.', 'flx-chat' ) ),
			'mirrorError'    => $flxc_f( 'String!', __( 'Last problem posting to the team group. Empty when none.', 'flx-chat' ) ),
			'pricePreview'   => $flxc_f( 'String!', __( 'Price list as the assistant sends it.', 'flx-chat' ) ),
			'defaults'       => $flxc_f( 'FlxChatSettingsDefaults!', __( 'Built-in texts.', 'flx-chat' ) ),
		),
	)
);

$flxc_out = array();
$flxc_in  = array();
foreach ( flxc_gql_setting_labels() as $flxc_key => $flxc_text ) {
	$flxc_type = flxc_gql_setting_type( FLXC_Settings_Service::defs()[ $flxc_key ][0] ?? 't' );
	$flxc_out[ flxc_gql_camel( $flxc_key ) ] = $flxc_f( $flxc_type . '!', $flxc_text );
	$flxc_in[ flxc_gql_camel( $flxc_key ) ]  = $flxc_f( $flxc_type, $flxc_text );
}

flx_gql_type(
	'FlxChatSettings',
	array(
		'description' => __( 'Flux Chat settings. API keys and the webhook address are left out; see flxChatWebhookUrlReveal.', 'flx-chat' ),
		'fields'      => $flxc_out + array(
			'connections'    => $flxc_f( '[FlxChatLine!]!', __( 'WhatsApp lines, without keys.', 'flx-chat' ) ),
			'archived'       => $flxc_f( '[FlxChatArchivedLine!]!', __( 'Merged accounts.', 'flx-chat' ) ),
			'labels'         => $flxc_f( '[FlxChatLabelRule!]!', __( 'Chat labels.', 'flx-chat' ) ),
			'botThink'       => $flxc_f( '[FlxChatThinking!]!', __( 'Thinking level per role.', 'flx-chat' ) ),
			'botPersonRules' => $flxc_f( 'String!', __( 'Per-person rules, one "number, level, trace" per line.', 'flx-chat' ) ),
			'botGroups'      => $flxc_f( '[FlxChatBotGroup!]!', __( 'Groups the assistant answers in.', 'flx-chat' ) ),
			'context'        => $flxc_f( 'FlxChatSettingsContext!', __( 'Installed packages, choices and built-in texts.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatSystemCheck',
	array(
		'description' => __( 'One line of the system check.', 'flx-chat' ),
		'fields'      => array(
			'id'          => $flxc_f( 'String!', __( 'Id.', 'flx-chat' ) ),
			'group'       => $flxc_f( 'String!', __( 'Group.', 'flx-chat' ) ),
			'label'       => $flxc_f( 'String!', __( 'What is checked.', 'flx-chat' ) ),
			'status'      => $flxc_f( 'String!', __( 'ok, warning, error or info.', 'flx-chat' ) ),
			'message'     => $flxc_f( 'String!', __( 'Result.', 'flx-chat' ) ),
			'actionUrl'   => $flxc_f( 'String!', __( 'Where to fix it. Empty when none.', 'flx-chat' ) ),
			'actionLabel' => $flxc_f( 'String!', __( 'Text of the fix link.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatGroup',
	array(
		'description' => __( 'A WhatsApp group.', 'flx-chat' ),
		'fields'      => array(
			'id'   => $flxc_f( 'String!', __( 'Group id.', 'flx-chat' ) ),
			'name' => $flxc_f( 'String!', __( 'Group name.', 'flx-chat' ) ),
		),
	)
);

$flxc_model = static fn( string $key ): callable => static fn( $m ) => flx_gql_arr( $m )[ $key ] ?? null;
flx_gql_type(
	'FlxChatAiModel',
	array(
		'description' => __( 'A model of the Flux AI catalog.', 'flx-chat' ),
		'fields'      => array(
			'id'       => $flxc_f( 'String!', __( 'Model id.', 'flx-chat' ) ),
			'name'     => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'family'   => $flxc_f( 'String!', __( 'Family.', 'flx-chat' ) ) + array( 'resolve' => static fn( $m ): string => FLXC_Val::str( flx_gql_arr( $m )['family'] ?? '' ) ),
			'provider' => $flxc_f( 'String!', __( 'Provider.', 'flx-chat' ) ) + array( 'resolve' => static fn( $m ): string => FLXC_Val::str( flx_gql_arr( $m )['provider'] ?? '' ) ),
			'context'  => $flxc_f( 'Int!', __( 'Context size in tokens.', 'flx-chat' ) ) + array( 'resolve' => static fn( $m ): int => FLXC_Val::int( $flxc_model( 'ctx' )( $m ) ) ),
			'priceIn'  => $flxc_f( 'Float!', __( 'US dollars per million input tokens.', 'flx-chat' ) ) + array( 'resolve' => static fn( $m ): float => FLXC_Val::float( $flxc_model( 'in' )( $m ) ) ),
			'priceOut' => $flxc_f( 'Float!', __( 'US dollars per million output tokens.', 'flx-chat' ) ) + array( 'resolve' => static fn( $m ): float => FLXC_Val::float( $flxc_model( 'out' )( $m ) ) ),
			'tools'    => $flxc_f( 'Boolean!', __( 'Calls tools.', 'flx-chat' ) ) + array( 'resolve' => static fn( $m ): bool => FLXC_Val::bool( $flxc_model( 'tools' )( $m ) ) ),
			'vision'   => $flxc_f( 'Boolean!', __( 'Reads images.', 'flx-chat' ) ) + array( 'resolve' => static fn( $m ): bool => FLXC_Val::bool( $flxc_model( 'vision' )( $m ) ) ),
		),
	)
);

flx_gql_type(
	'FlxChatAiModels',
	array(
		'description' => __( 'Model catalog of Flux AI.', 'flx-chat' ),
		'fields'      => array(
			'models'    => $flxc_f( '[FlxChatAiModel!]!', __( 'Models.', 'flx-chat' ) ),
			'providers' => $flxc_f( '[FlxChatChoice!]!', __( 'Providers that are ready.', 'flx-chat' ) ),
		),
	)
);

flx_gql_type(
	'FlxChatLineTest',
	array(
		'description' => __( 'Result of a line check. The webhook address has its key hidden.', 'flx-chat' ),
		'fields'      => array(
			'ok'          => $flxc_f( 'Boolean!', __( 'The server answered.', 'flx-chat' ) ),
			'state'       => $flxc_f( 'String!', __( 'Connection state.', 'flx-chat' ) ),
			'error'       => $flxc_f( 'String!', __( 'Error. Empty when none.', 'flx-chat' ) ),
			'stored'      => $flxc_f( 'Int!', __( 'Messages on the server. -1 when unknown.', 'flx-chat' ) ),
			'webhookOk'   => $flxc_f( 'Boolean!', __( 'The server sends to this site.', 'flx-chat' ) ),
			'webhookUrl'  => $flxc_f( 'String!', __( 'Address the server sends to, key hidden.', 'flx-chat' ) ),
			'version'     => $flxc_f( 'String!', __( 'Server version.', 'flx-chat' ) ),
			'provider'    => $flxc_f( 'String!', __( 'Provider id: evolution, flxwpapi, openwa or gowa.', 'flx-chat' ) ),
			'label'       => $flxc_f( 'String!', __( 'Provider name.', 'flx-chat' ) ),
			'bridge'      => $flxc_f( 'String!', __( 'Flux bridge version. Empty when there is no bridge.', 'flx-chat' ) ),
			'hookKnown'   => $flxc_f( 'Boolean!', __( 'The bridge reports its deliveries.', 'flx-chat' ) ),
			'hookAgo'     => $flxc_f( 'String!', __( 'When the bridge last delivered a webhook. Empty when never.', 'flx-chat' ) ),
			'hookError'   => $flxc_f( 'String!', __( 'Last delivery error of the bridge.', 'flx-chat' ) ),
			'hookPending' => $flxc_f( 'Int!', __( 'Webhooks waiting in the bridge.', 'flx-chat' ) ),
		),
	)
);

/* ---------- inputs ---------- */

flx_gql_input(
	'FlxChatLabelInput',
	array(
		'description' => __( 'A label. A blank id makes one from the name.', 'flx-chat' ),
		'fields'      => array(
			'id'    => $flxc_f( 'String', __( 'Id.', 'flx-chat' ) ),
			'name'  => $flxc_f( 'String!', __( 'Name. A blank name drops the label.', 'flx-chat' ) ),
			'color' => $flxc_f( 'String', __( 'Color (hex).', 'flx-chat' ) ),
		),
	)
);

flx_gql_input(
	'FlxChatLineInput',
	array(
		'description' => __( 'A line to keep. Lines left out of the list are removed; their chats stay.', 'flx-chat' ),
		'fields'      => array(
			'id'       => $flxc_f( 'String', __( 'Line id. Blank adds a new line.', 'flx-chat' ) ),
			'label'    => $flxc_f( 'String', __( 'Name.', 'flx-chat' ) ),
			'source'   => $flxc_f( 'String!', __( 'own, flxi:<id> or flxs:<id>.', 'flx-chat' ) ),
			'baseUrl'  => $flxc_f( 'String', __( 'Evolution API address (own details).', 'flx-chat' ) ),
			'instance' => $flxc_f( 'String', __( 'Instance name (own details).', 'flx-chat' ) ),
			'apiKey'   => $flxc_f( 'String', __( 'API key. Write-only: empty keeps the saved one, "__clear__" removes it.', 'flx-chat' ) ),
			'selfChat' => $flxc_f( 'Boolean', __( 'Answer messages written to the line\'s own number (test).', 'flx-chat' ) ),
		),
	)
);

flx_gql_input(
	'FlxChatThinkingInput',
	array(
		'description' => __( 'Thinking level of a role.', 'flx-chat' ),
		'fields'      => array(
			'role'  => $flxc_f( 'String!', __( 'Role id.', 'flx-chat' ) ),
			'level' => $flxc_f( 'String!', __( 'off, low, medium or high.', 'flx-chat' ) ),
		),
	)
);

flx_gql_input(
	'FlxChatBotGroupInput',
	array(
		'description' => __( 'A group the assistant answers in. Groups left out are off.', 'flx-chat' ),
		'fields'      => array(
			'id'      => $flxc_f( 'String!', __( 'Group id.', 'flx-chat' ) ),
			'level'   => $flxc_f( 'String!', __( 'read, full or empty for off.', 'flx-chat' ) ),
			'trigger' => $flxc_f( 'String', __( 'mention or all.', 'flx-chat' ) ),
		),
	)
);

/* ---------- queries ---------- */

flx_gql_query(
	'flxChatSettings',
	array(
		'type'        => 'FlxChatSettings!',
		'description' => __( 'Settings. No API key and no webhook address.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static function (): array {
			flx_gql_cache_tag( FLXC_Settings_Service::CACHE );
			return flxc_gql_settings_view();
		},
	)
);

flx_gql_query(
	'flxChatSystemChecks',
	array(
		'type'        => '[FlxChatSystemCheck!]!',
		'description' => __( 'The system check of the call center. Read only.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Settings_Service::system_checks(),
	)
);

flx_gql_query(
	'flxChatGroups',
	array(
		'type'        => '[FlxChatGroup!]!',
		'description' => __( 'WhatsApp groups of the line. refresh asks the server again.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'refresh' => $flxc_f( 'Boolean', __( 'Ask the server instead of the cache.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ): array => FLXC_Settings_Service::groups( ! empty( $args['refresh'] ) ),
	)
);

flx_gql_query(
	'flxChatAiModels',
	array(
		'type'        => 'FlxChatAiModels!',
		'description' => __( 'Models of the Flux AI catalog. refresh asks the providers again.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'refresh' => $flxc_f( 'Boolean', __( 'Ask the providers instead of the cache.', 'flx-chat' ) ) ),
		'resolve'     => static function ( $root, array $args ) {
			$r = FLXC_Settings_Service::ai_models( ! empty( $args['refresh'] ) );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
			$providers = array();
			foreach ( $r['providers'] as $p ) {
				$providers[] = array( 'value' => $p['id'], 'label' => $p['label'] );
			}
			return array( 'models' => $r['models'], 'providers' => $providers );
		},
	)
);

/* ---------- mutations ---------- */

flx_gql_mutation(
	'flxChatSettingsSave',
	array(
		'description' => __( 'Saves the fields that are sent; the rest keep their value.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_in + array(
			'connections'    => $flxc_f( '[FlxChatLineInput!]', __( 'The lines to keep. Replaces the list.', 'flx-chat' ) ),
			'labels'         => $flxc_f( '[FlxChatLabelInput!]', __( 'The labels to keep. Replaces the list.', 'flx-chat' ) ),
			'botThink'       => $flxc_f( '[FlxChatThinkingInput!]', __( 'Thinking level per role.', 'flx-chat' ) ),
			'botPersonRules' => $flxc_f( 'String', __( 'Per-person rules, one per line.', 'flx-chat' ) ),
			'botGroups'      => $flxc_f( '[FlxChatBotGroupInput!]', __( 'Groups the assistant answers in. Replaces the list.', 'flx-chat' ) ),
		),
		'output'      => $flxc_after,
		'resolve'     => static function ( array $input ): array {
			FLXC_Settings_Service::save( flxc_gql_settings_input( flx_gql_arr( $input ) ) );
			return flxc_gql_settings_payload();
		},
	)
);

flx_gql_mutation(
	'flxChatWebhookUrlReveal',
	array(
		'description' => __( 'The address the WhatsApp server must send to. It carries the line\'s secret key, so it is only given here, on request.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line + array( 'renew' => $flxc_f( 'Boolean', __( 'Make a new key first. The old address stops working.', 'flx-chat' ) ) ),
		'output'      => array( 'url' => $flxc_f( 'String', __( 'Webhook address.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ) {
			$url = FLXC_Settings_Service::webhook_url_reveal( FLXC_Val::str( $input['id'] ), ! empty( $input['renew'] ) );
			return is_wp_error( $url ) ? $url : array( 'url' => $url );
		},
	)
);

flx_gql_mutation(
	'flxChatConnectionTest',
	array(
		'description' => __( 'Asks the server for the line state, its webhook, provider and message count.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line,
		'output'      => array( 'result' => $flxc_f( 'FlxChatLineTest', __( 'Result.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Settings_Service::line_test( FLXC_Val::str( $input['id'] ) );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
			$hook = $r['hook_last'];
			return array(
				'result' => array(
					'webhookOk'   => $r['webhook_ok'],
					'webhookUrl'  => $r['webhook_url'],
					'hookKnown'   => null !== $hook,
					'hookAgo'     => $hook['ago'] ?? '',
					'hookError'   => $hook['error'] ?? '',
					'hookPending' => $hook['pending'] ?? 0,
				) + $r,
			);
		},
	)
);

flx_gql_mutation(
	'flxChatConnectionStatus',
	array(
		'description' => __( 'Light state check of a line.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line,
		'output'      => array( 'state' => $flxc_f( 'String', __( 'State. Empty when unknown.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Settings_Service::line_status( FLXC_Val::str( $input['id'] ) );
			return is_wp_error( $r ) ? $r : array( 'state' => $r['state'] );
		},
	)
);

flx_gql_mutation(
	'flxChatConnectionWebhook',
	array(
		'description' => __( 'Points the server\'s webhook at this site.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line,
		'output'      => array(
			'ok'    => $flxc_f( 'Boolean', __( 'The server accepted it.', 'flx-chat' ) ),
			'error' => $flxc_f( 'String', __( 'Error. Empty when none.', 'flx-chat' ) ),
		),
		'resolve'     => static fn( array $input ) => FLXC_Settings_Service::line_webhook( FLXC_Val::str( $input['id'] ) ),
	)
);

flx_gql_mutation(
	'flxChatConnectionQr',
	array(
		'description' => __( 'Asks for a pairing QR code. A line that is already open says so.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line,
		'output'      => array(
			'ok'    => $flxc_f( 'Boolean', __( 'The server answered.', 'flx-chat' ) ),
			'qr'    => $flxc_f( 'String', __( 'QR image, base64 or data address. Empty when none.', 'flx-chat' ) ),
			'code'  => $flxc_f( 'String', __( 'Pairing code. Empty when none.', 'flx-chat' ) ),
			'state' => $flxc_f( 'String', __( 'Line state.', 'flx-chat' ) ),
			'error' => $flxc_f( 'String', __( 'Error. Empty when none.', 'flx-chat' ) ),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Settings_Service::line_qr( FLXC_Val::str( $input['id'] ) );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
			return array(
				'ok'    => ! empty( $r['ok'] ),
				'qr'    => FLXC_Val::str( $r['qr'] ?? '' ),
				'code'  => FLXC_Val::str( $r['code'] ?? '' ),
				'state' => FLXC_Val::str( $r['state'] ?? '' ),
				'error' => FLXC_Val::str( $r['error'] ?? '' ),
			);
		},
	)
);

flx_gql_mutation(
	'flxChatConnectionImport',
	array(
		'description' => __( 'Brings in the latest chats and their recent messages from the server.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line + array( 'chats' => $flxc_f( 'Int', __( 'How many chats, 1 to 200. 30 when omitted.', 'flx-chat' ) ) ),
		'output'      => array(
			'ok'       => $flxc_f( 'Boolean', __( 'The import ran.', 'flx-chat' ) ),
			'chats'    => $flxc_f( 'Int', __( 'Chats brought in.', 'flx-chat' ) ),
			'messages' => $flxc_f( 'Int', __( 'Messages brought in.', 'flx-chat' ) ),
			'error'    => $flxc_f( 'String', __( 'Error. Empty when none.', 'flx-chat' ) ),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Settings_Service::line_import( FLXC_Val::str( $input['id'] ), FLXC_Val::int( $input['chats'] ?? 30, 30 ) );
			if ( is_wp_error( $r ) ) {
				return $r;
			}
			return array(
				'ok'       => ! empty( $r['ok'] ),
				'chats'    => FLXC_Val::int( $r['chats'] ?? 0 ),
				'messages' => FLXC_Val::int( $r['messages'] ?? 0 ),
				'error'    => FLXC_Val::str( $r['error'] ?? '' ),
			);
		},
	)
);

flx_gql_mutation(
	'flxChatConnectionArchive',
	array(
		'description' => __( 'Folds a line into another one or into the general inbox. The history stays; chats with the same number become one chat.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line + array( 'into' => $flxc_f( 'String', __( 'Line to merge into. Empty is the general inbox.', 'flx-chat' ) ) ),
		'output'      => $flxc_after + array(
			'chats'  => $flxc_f( 'Int', __( 'Chats moved.', 'flx-chat' ) ),
			'merged' => $flxc_f( 'Int', __( 'Chats merged with an existing one.', 'flx-chat' ) ),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Settings_Service::line_archive( FLXC_Val::str( $input['id'] ), FLXC_Val::str( $input['into'] ?? '' ) );
			return is_wp_error( $r ) ? $r : $r + flxc_gql_settings_payload();
		},
	)
);

flx_gql_mutation(
	'flxChatConnectionUnarchive',
	array(
		'description' => __( 'Shows a merged account separately again.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_line,
		'output'      => $flxc_after,
		'resolve'     => static function ( array $input ) {
			$r = FLXC_Settings_Service::line_unarchive( FLXC_Val::str( $input['id'] ) );
			return is_wp_error( $r ) ? $r : flxc_gql_settings_payload();
		},
	)
);

flx_gql_mutation(
	'flxChatAiTest',
	array(
		'description' => __( 'Sends one short test message to the configured model. It spends a few tokens.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(),
		'output'      => array(
			'text' => $flxc_f( 'String', __( 'The model\'s answer.', 'flx-chat' ) ),
			'ms'   => $flxc_f( 'Int', __( 'Milliseconds it took.', 'flx-chat' ) ),
		),
		'resolve'     => static fn() => FLXC_Settings_Service::ai_test(),
	)
);
