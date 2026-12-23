<?php
/**
 * Flux Chat GraphQL schema, part 4: the AI assistant page (instructions, documents, AI editor, test chat, work
 * summary, contact memory, background jobs). Loaded on flx_gql_register after schema-settings.php; everything goes
 * through FLXC_Assistant_Service. Every root field is for a call center manager.
 *
 * Open structures stay FlxJSON: the state of the test chat (kept by the screen, its keys belong to the assistant and
 * to other plugins) and the arguments and result of a tool call.
 *
 * @package FLX_Chat
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/bot-editor.php';
require_once dirname( __DIR__ ) . '/bot-studio.php';
require_once dirname( __DIR__ ) . '/jobs.php';

$flxc_manage = static fn(): bool => FLXC_Val::bool( flxc_can_manage() );
/** Field from a type and a description. */
$flxc_f = static fn( string $type, string $description ): array => array( 'type' => $type, 'description' => $description );
/** Time field from a unix time (or milliseconds) under another key. */
$flxc_time = static fn( string $key, bool $ms, string $description ): array => array(
	'type'        => 'FlxDateTime',
	'description' => $description,
	'resolve'     => static function ( $r ) use ( $key, $ms ): ?array {
		$v = FLXC_Val::int( flx_gql_arr( $r )[ $key ] ?? 0 );
		return flxc_gql_ts( $ms ? intdiv( $v, 1000 ) : $v );
	},
);
/** Field read from another key of the row. */
$flxc_from = static fn( string $type, string $key, string $description ): array => array(
	'type'        => $type,
	'description' => $description,
	'resolve'     => static fn( $r ) => flx_gql_arr( $r )[ $key ] ?? null,
);

/** What was asked for is gone. */
function flxc_gql_gone( string $message ): WP_Error {
	return new WP_Error( 'flxc_not_found', $message, array( 'status' => 404 ) );
}

/* ---------- usage ---------- */

flx_gql_type(
	'FlxChatAiShare',
	array(
		'description' => __( 'A part of the input tokens.', 'flx-chat' ),
		'fields'      => array(
			'name'    => $flxc_f( 'String!', __( 'Part key, heading or tool name.', 'flx-chat' ) ),
			'tokens'  => $flxc_f( 'Int!', __( 'Tokens.', 'flx-chat' ) ),
			'percent' => $flxc_f( 'Float!', __( 'Share of the whole; 0 for headings and tools.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatAiContext',
	array(
		'description' => __( 'Where the input tokens of an answer came from.', 'flx-chat' ),
		'fields'      => array(
			'total' => $flxc_f( 'Int!', __( 'Input tokens.', 'flx-chat' ) ),
			'calls' => $flxc_f( 'Int!', __( 'Model calls.', 'flx-chat' ) ),
			'parts' => $flxc_f( '[FlxChatAiShare!]!', __( 'By part.', 'flx-chat' ) ),
			'heads' => $flxc_f( '[FlxChatAiShare!]!', __( 'Largest instruction sections.', 'flx-chat' ) ),
			'tools' => $flxc_f( '[FlxChatAiShare!]!', __( 'Largest tool definitions.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatAiUsage',
	array(
		'description' => __( 'AI use: tokens, requests and cost.', 'flx-chat' ),
		'fields'      => array(
			'tokensIn'   => $flxc_f( 'Int!', __( 'Input tokens.', 'flx-chat' ) ),
			'tokensOut'  => $flxc_f( 'Int!', __( 'Output tokens.', 'flx-chat' ) ),
			'calls'      => $flxc_f( 'Int!', __( 'Requests.', 'flx-chat' ) ),
			'cost'       => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'estimated'  => $flxc_f( 'Boolean!', __( 'The cost is an estimate.', 'flx-chat' ) ),
			'model'      => $flxc_f( 'String!', __( 'Model.', 'flx-chat' ) ),
			'cacheRead'  => $flxc_f( 'Int!', __( 'Tokens read from the prompt cache.', 'flx-chat' ) ),
			'cacheWrite' => $flxc_f( 'Int!', __( 'Tokens written to the prompt cache.', 'flx-chat' ) ),
			'fullCost'   => $flxc_f( 'Float!', __( 'Cost without the cache.', 'flx-chat' ) ),
			'context'    => $flxc_f( 'FlxChatAiContext', __( 'Input breakdown, when measured.', 'flx-chat' ) ),
		),
	)
);

/* ---------- page ---------- */

flx_gql_enum(
	'FlxChatDocMode',
	array(
		'description' => __( 'How the assistant uses a document.', 'flx-chat' ),
		'values'      => array(
			'ALWAYS' => array( 'value' => 'always', 'description' => __( 'Added to the instructions of every reply.', 'flx-chat' ) ),
			'TOOL'   => array( 'value' => 'tool', 'description' => __( 'Read when needed.', 'flx-chat' ) ),
			'OFF'    => array( 'value' => 'off', 'description' => __( 'Not used.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatPromptVersion',
	array(
		'description' => __( 'A saved version of the assistant instructions.', 'flx-chat' ),
		'fields'      => array(
			'id'   => $flxc_f( 'String!', __( 'Version id.', 'flx-chat' ) ),
			'note' => $flxc_f( 'String!', __( 'Change note.', 'flx-chat' ) ),
			'by'   => $flxc_f( 'String!', __( 'Saved by.', 'flx-chat' ) ),
			'at'   => $flxc_time( 'at', false, __( 'Saved at.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatPrompt',
	array(
		'description' => __( 'Assistant instructions: the live text and its versions.', 'flx-chat' ),
		'fields'      => array(
			'active'   => $flxc_f( 'String!', __( 'Live version id. Empty is the built-in text.', 'flx-chat' ) ),
			'text'     => $flxc_f( 'String!', __( 'Live text.', 'flx-chat' ) ),
			'versions' => $flxc_f( '[FlxChatPromptVersion!]!', __( 'Versions, newest first, at most 40. Texts: flxChatPromptText.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatAssistantDoc',
	array(
		'description' => __( 'A document the assistant can use.', 'flx-chat' ),
		'fields'      => array(
			'id'      => $flxc_f( 'String!', __( 'Document id.', 'flx-chat' ) ),
			'title'   => $flxc_f( 'String!', __( 'Title.', 'flx-chat' ) ),
			'slug'    => $flxc_f( 'String!', __( 'Short name used in the instructions.', 'flx-chat' ) ),
			'mode'    => $flxc_f( 'FlxChatDocMode!', __( 'Use.', 'flx-chat' ) ),
			'excerpt' => $flxc_f( 'String!', __( 'Start of the content.', 'flx-chat' ) ) + array( 'resolve' => static fn( $d ): string => mb_substr( FLXC_Val::str( flx_gql_arr( $d )['body'] ?? '' ), 0, 220 ) ),
			'body'    => $flxc_f( 'String!', __( 'Content, Markdown.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestPerson',
	array(
		'description' => __( 'A staff member the test chat can write as.', 'flx-chat' ),
		'fields'      => array(
			'databaseId' => $flxc_from( 'Int!', 'id', __( 'User id.', 'flx-chat' ) ),
			'name'       => $flxc_f( 'String!', __( 'Name and role.', 'flx-chat' ) ),
			'short'      => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'phone'      => $flxc_f( 'String!', __( 'Number.', 'flx-chat' ) ),
			'tail'       => $flxc_f( 'String!', __( 'Last digits of the number, to find the tab of a message.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestSeed',
	array(
		'description' => __( 'Sample data another plugin offers for the test chat.', 'flx-chat' ),
		'fields'      => array(
			'id'    => $flxc_f( 'String!', __( 'Seed id.', 'flx-chat' ) ),
			'label' => $flxc_f( 'String!', __( 'Button text.', 'flx-chat' ) ),
			'desc'  => $flxc_f( 'String!', __( 'Explanation.', 'flx-chat' ) ),
			'icon'  => $flxc_f( 'String!', __( 'Emoji.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestAction',
	array(
		'description' => __( 'A ready sentence for the test chat.', 'flx-chat' ),
		'fields'      => array(
			'role'  => $flxc_f( 'String!', __( 'Role it is for; * is everyone.', 'flx-chat' ) ),
			'label' => $flxc_f( 'String!', __( 'Button text.', 'flx-chat' ) ),
			'text'  => $flxc_f( 'String!', __( 'What is written.', 'flx-chat' ) ),
			'icon'  => $flxc_f( 'String!', __( 'Emoji.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatAssistant',
	array(
		'description' => __( 'The AI assistant page.', 'flx-chat' ),
		'fields'      => array(
			'ready'       => $flxc_f( 'Boolean!', __( 'An AI key and a model are set.', 'flx-chat' ) ),
			'enabled'     => $flxc_f( 'Boolean!', __( 'The assistant answers chats.', 'flx-chat' ) ),
			'problem'     => $flxc_f( 'String!', __( 'Why it cannot answer, if anything.', 'flx-chat' ) ),
			'testOnly'    => $flxc_f( 'Boolean!', __( 'It answers only the test numbers.', 'flx-chat' ) ),
			'model'       => $flxc_f( 'String!', __( 'Model of the assistant.', 'flx-chat' ) ),
			'modelEdit'   => $flxc_f( 'String!', __( 'Model of the editor and the evaluator.', 'flx-chat' ) ),
			'cacheMode'   => $flxc_f( 'String!', __( 'Claude prompt cache: off, 5m or 1h.', 'flx-chat' ) ),
			'hasClaude'   => $flxc_f( 'Boolean!', __( 'An Anthropic key is saved, so the cache can be chosen.', 'flx-chat' ) ),
			'month'       => $flxc_f( 'FlxChatAiUsage!', __( 'AI use of this month, all features.', 'flx-chat' ) ),
			'roles'       => $flxc_f( '[FlxChatChoice!]!', __( 'Roles the assistant knows.', 'flx-chat' ) ),
			'thinkLevels' => $flxc_f( '[FlxChatChoice!]!', __( 'Thinking levels.', 'flx-chat' ) ),
			'staff'       => $flxc_f( '[FlxChatTestPerson!]!', __( 'People the test chat can write as.', 'flx-chat' ) ),
			'sharedKeys'  => $flxc_f( '[String!]!', __( 'Test state keys all people of a test share.', 'flx-chat' ) ),
			'seeds'       => $flxc_f( '[FlxChatTestSeed!]!', __( 'Sample data of other plugins.', 'flx-chat' ) ),
			'actions'     => $flxc_f( '[FlxChatTestAction!]!', __( 'Ready sentences of other plugins.', 'flx-chat' ) ),
			'prompt'      => $flxc_f( 'FlxChatPrompt!', __( 'Instructions.', 'flx-chat' ) ),
			'docs'        => $flxc_f( '[FlxChatAssistantDoc!]!', __( 'Documents, at most 50.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatAssistantCloud',
	array(
		'description' => __( 'Flux Cloud AI credit state.', 'flx-chat' ),
		'fields'      => array(
			'state'        => $flxc_f( 'String!', __( 'none, ready, empty, off, unreachable or lost.', 'flx-chat' ) ),
			'message'      => $flxc_f( 'String!', __( 'What to tell.', 'flx-chat' ) ),
			'buyUrl'       => $flxc_f( 'String!', __( 'Where credits are bought.', 'flx-chat' ) ),
			'reconnectUrl' => $flxc_f( 'String!', __( 'Where the site is connected again.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatPromptTemplate',
	array(
		'description' => __( 'A message the server writes, not the model.', 'flx-chat' ),
		'fields'      => array(
			'key'   => $flxc_f( 'String!', __( 'Key.', 'flx-chat' ) ),
			'label' => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'text'  => $flxc_f( 'String!', __( 'Sample.', 'flx-chat' ) ),
		),
	)
);

/* ---------- chats and work summary ---------- */

flx_gql_type(
	'FlxChatAssistantChat',
	array(
		'description' => __( 'A chat the assistant wrote in.', 'flx-chat' ),
		'fields'      => array(
			'databaseId'   => $flxc_from( 'Int!', 'id', __( 'Chat id.', 'flx-chat' ) ),
			'title'        => $flxc_f( 'String!', __( 'Name or number.', 'flx-chat' ) ),
			'phone'        => $flxc_f( 'String!', __( 'Number.', 'flx-chat' ) ),
			'status'       => $flxc_f( 'String!', __( 'Assistant in this chat: on, paused, off or empty (out of scope).', 'flx-chat' ) ),
			'closed'       => $flxc_f( 'Boolean!', __( 'The chat is closed.', 'flx-chat' ) ) + array( 'resolve' => static fn( $c ): bool => 'closed' === ( flx_gql_arr( $c )['chat'] ?? '' ) ),
			'calledAs'     => $flxc_from( 'String!', 'hitap', __( 'How the assistant addresses the person.', 'flx-chat' ) ),
			'fullName'     => $flxc_from( 'String!', 'full', __( 'Full name.', 'flx-chat' ) ),
			'order'        => $flxc_f( 'String!', __( 'Chosen donation.', 'flx-chat' ) ),
			'donationId'   => $flxc_from( 'Int!', 'donation', __( 'Donation opened, or 0.', 'flx-chat' ) ),
			'messageCount' => $flxc_from( 'Int!', 'botMsgs', __( 'Assistant messages.', 'flx-chat' ) ),
			'lastAt'       => $flxc_time( 'lastTs', true, __( 'Last message.', 'flx-chat' ) ),
			'note'         => $flxc_f( 'String!', __( 'Last system note.', 'flx-chat' ) ),
			'url'          => $flxc_f( 'String!', __( 'Chat address.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatAssistantChats',
	array(
		'description' => __( 'A page of assistant chats.', 'flx-chat' ),
		'fields'      => array(
			'nodes'   => $flxc_f( '[FlxChatAssistantChat!]!', __( 'Chats, 40 per page.', 'flx-chat' ) ),
			'hasMore' => $flxc_f( 'Boolean!', __( 'More follow.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatMemoryPerson',
	array(
		'description' => __( 'A contact with saved memory.', 'flx-chat' ),
		'fields'      => array(
			'chatId'    => $flxc_from( 'Int!', 'chat', __( 'Chat id.', 'flx-chat' ) ),
			'title'     => $flxc_f( 'String!', __( 'Name or number.', 'flx-chat' ) ),
			'phone'     => $flxc_f( 'String!', __( 'Number.', 'flx-chat' ) ),
			'facts'     => $flxc_f( 'Int!', __( 'Saved facts.', 'flx-chat' ) ),
			'summaries' => $flxc_f( 'Int!', __( 'Chat summaries.', 'flx-chat' ) ),
			'tokens'    => $flxc_f( 'Int!', __( 'Tokens read on every reply, about.', 'flx-chat' ) ),
			'updated'   => $flxc_time( 'updated', true, __( 'Last change.', 'flx-chat' ) ),
			'url'       => $flxc_f( 'String!', __( 'Chat address.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatMemoryStats',
	array(
		'description' => __( 'Contact memory totals.', 'flx-chat' ),
		'fields'      => array(
			'people'    => $flxc_f( 'Int!', __( 'Contacts with memory.', 'flx-chat' ) ),
			'facts'     => $flxc_f( 'Int!', __( 'Saved facts.', 'flx-chat' ) ),
			'summaries' => $flxc_f( 'Int!', __( 'Chat summaries.', 'flx-chat' ) ),
			'tokens'    => $flxc_f( 'Int!', __( 'Tokens, about.', 'flx-chat' ) ),
			'top'       => $flxc_f( '[FlxChatMemoryPerson!]!', __( 'Contacts with the most memory.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatAssistantDay',
	array(
		'description' => __( 'Assistant work on a day.', 'flx-chat' ),
		'fields'      => array(
			'day'        => $flxc_f( 'String!', __( 'Day, YYYY-MM-DD.', 'flx-chat' ) ),
			'cost'       => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'tokensIn'   => $flxc_f( 'Int!', __( 'Input tokens.', 'flx-chat' ) ),
			'tokensOut'  => $flxc_f( 'Int!', __( 'Output tokens.', 'flx-chat' ) ),
			'turns'      => $flxc_f( 'Int!', __( 'Answers.', 'flx-chat' ) ),
			'priceLists' => $flxc_f( 'Int!', __( 'Chats that got the price list.', 'flx-chat' ) ),
			'donations'  => $flxc_f( 'Int!', __( 'Donation records.', 'flx-chat' ) ),
			'handoffs'   => $flxc_f( 'Int!', __( 'Handoffs.', 'flx-chat' ) ),
			'receipts'   => $flxc_f( 'Int!', __( 'Receipts read.', 'flx-chat' ) ),
		),
	)
);
$flxc_stats = array(
	'calls'           => __( 'Model requests.', 'flx-chat' ),
	'tokensIn'        => __( 'Input tokens.', 'flx-chat' ),
	'tokensOut'       => __( 'Output tokens.', 'flx-chat' ),
	'turns'           => __( 'Questions answered.', 'flx-chat' ),
	'messages'        => __( 'Messages sent.', 'flx-chat' ),
	'people'          => __( 'People answered.', 'flx-chat' ),
	'priceLists'      => __( 'Chats that got the price list.', 'flx-chat' ),
	'donations'       => __( 'Donation records opened.', 'flx-chat' ),
	'confirmed'       => __( 'Of those, paid.', 'flx-chat' ),
	'pending'         => __( 'Of those, awaiting payment.', 'flx-chat' ),
	'handoffs'        => __( 'Handoffs to the team.', 'flx-chat' ),
	'errors'          => __( 'Errors.', 'flx-chat' ),
	'receiptsRead'    => __( 'Receipts read.', 'flx-chat' ),
	'receiptsMatched' => __( 'Receipts that matched.', 'flx-chat' ),
	'receiptsWrong'   => __( 'Receipts that did not match.', 'flx-chat' ),
	'summaries'       => __( 'Chats summarized.', 'flx-chat' ),
	'optouts'         => __( 'People who opted out.', 'flx-chat' ),
	'reminders'       => __( 'Reminders sent.', 'flx-chat' ),
	'paylinks'        => __( 'Payment links sent again.', 'flx-chat' ),
	'verified'        => __( 'Contacts verified.', 'flx-chat' ),
	'verifiedPhone'   => __( 'Numbers verified.', 'flx-chat' ),
	'verifiedEmail'   => __( 'E-mails verified.', 'flx-chat' ),
	'codesEmail'      => __( 'Codes sent by e-mail.', 'flx-chat' ),
	'codesWhatsapp'   => __( 'Codes sent by WhatsApp.', 'flx-chat' ),
	'codesSms'        => __( 'Codes sent by SMS.', 'flx-chat' ),
	'codesWrong'      => __( 'Wrong codes.', 'flx-chat' ),
	'codesExpired'    => __( 'Expired codes.', 'flx-chat' ),
	'codesFailed'     => __( 'Codes that could not be sent.', 'flx-chat' ),
	'codesLocked'     => __( 'People locked out after wrong codes.', 'flx-chat' ),
	'certResent'      => __( 'Certificates sent again.', 'flx-chat' ),
	'canceled'        => __( 'Donations the assistant canceled.', 'flx-chat' ),
);
$flxc_ints  = array();
foreach ( $flxc_stats as $flxc_k => $flxc_d ) {
	$flxc_ints[ $flxc_k ] = $flxc_f( 'Int!', $flxc_d );
}
flx_gql_type(
	'FlxChatAssistantStats',
	array(
		'description' => __( 'Assistant work in a range. Test chats and benchmarks are not counted.', 'flx-chat' ),
		'fields'      => $flxc_ints + array(
			'cost'   => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'amount' => $flxc_f( 'String!', __( 'Total of the paid donations.', 'flx-chat' ) ),
			'since'  => $flxc_f( 'String!', __( 'First counted day.', 'flx-chat' ) ),
			'memory' => $flxc_f( 'FlxChatMemoryStats', __( 'Contact memory.', 'flx-chat' ) ),
			'models' => $flxc_f( '[FlxChatAiUsage!]!', __( 'By model, most expensive first.', 'flx-chat' ) ),
			'days'   => $flxc_f( '[FlxChatAssistantDay!]!', __( 'By day, newest first.', 'flx-chat' ) ),
		),
	)
);
flx_gql_enum(
	'FlxChatStatsRange',
	array(
		'description' => __( 'Range of the work summary.', 'flx-chat' ),
		'values'      => array(
			'TODAY'  => array( 'value' => 'today' ),
			'DAYS7'  => array( 'value' => '7', 'description' => __( 'Last 7 days.', 'flx-chat' ) ),
			'DAYS30' => array( 'value' => '30', 'description' => __( 'Last 30 days.', 'flx-chat' ) ),
			'MONTH'  => array( 'value' => 'month', 'description' => __( 'This month.', 'flx-chat' ) ),
			'ALL'    => array( 'value' => 'all' ),
		),
	)
);

/* ---------- test chat ---------- */

flx_gql_type(
	'FlxChatTestCode',
	array(
		'description' => __( 'Verification code of the test. It was not sent.', 'flx-chat' ),
		'fields'      => array(
			'code'    => $flxc_f( 'String!', __( 'Code.', 'flx-chat' ) ),
			'to'      => $flxc_f( 'String!', __( 'Number or e-mail.', 'flx-chat' ) ),
			'channel' => $flxc_f( 'String!', __( 'Channel.', 'flx-chat' ) ),
			'until'   => $flxc_f( 'String!', __( 'Valid until, HH:MM.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestDonation',
	array(
		'description' => __( 'A donation that exists only in the test.', 'flx-chat' ),
		'fields'      => array(
			'index'      => $flxc_f( 'Int!', __( 'Position in the test state.', 'flx-chat' ) ),
			'databaseId' => $flxc_from( 'Int!', 'id', __( 'Test number.', 'flx-chat' ) ),
			'title'      => $flxc_f( 'String!', __( 'What.', 'flx-chat' ) ),
			'amount'     => $flxc_f( 'String!', __( 'Amount.', 'flx-chat' ) ),
			'method'     => $flxc_f( 'String!', __( 'Payment method.', 'flx-chat' ) ),
			'status'     => $flxc_f( 'String!', __( 'pending, completed or canceled.', 'flx-chat' ) ),
			'date'       => $flxc_f( 'String!', __( 'Date.', 'flx-chat' ) ),
			'sample'     => $flxc_f( 'Boolean!', __( 'Sample of an earlier donation.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestReminder',
	array(
		'description' => __( 'A reminder that exists only in the test.', 'flx-chat' ),
		'fields'      => array(
			'title' => $flxc_f( 'String!', __( 'Title.', 'flx-chat' ) ),
			'task'  => $flxc_f( 'String!', __( 'What to do.', 'flx-chat' ) ),
			'when'  => $flxc_f( 'String!', __( 'Rule.', 'flx-chat' ) ),
			'next'  => $flxc_f( 'String!', __( 'Next time.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestBackground',
	array(
		'description' => __( 'What a test holds besides the messages.', 'flx-chat' ),
		'fields'      => array(
			'code'          => $flxc_f( 'FlxChatTestCode', __( 'Verification code waiting.', 'flx-chat' ) ),
			'donations'     => $flxc_f( '[FlxChatTestDonation!]!', __( 'Donations.', 'flx-chat' ) ),
			'memory'        => $flxc_f( '[FlxChatChoice!]!', __( 'Remembered facts: value is the name, label the content.', 'flx-chat' ) ),
			'reminders'     => $flxc_f( '[FlxChatTestReminder!]!', __( 'Reminders.', 'flx-chat' ) ),
			'reminderDraft' => $flxc_f( 'String!', __( 'Reminder waiting for a yes.', 'flx-chat' ) ),
			'phones'        => $flxc_f( '[String!]!', __( 'Verified numbers.', 'flx-chat' ) ),
			'emails'        => $flxc_f( '[String!]!', __( 'Verified e-mails.', 'flx-chat' ) ),
			'locked'        => $flxc_f( 'Boolean!', __( 'Code checks are locked for a day.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestReply',
	array(
		'description' => __( 'A message of the assistant.', 'flx-chat' ),
		'fields'      => array(
			'text'  => $flxc_f( 'String!', __( 'Text.', 'flx-chat' ) ),
			'auto'  => $flxc_f( 'Boolean!', __( 'Written by the system, not the model.', 'flx-chat' ) ),
			'image' => $flxc_f( 'String!', __( 'Picture as a data address, or empty.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestFile',
	array(
		'description' => __( 'A file the assistant made.', 'flx-chat' ),
		'fields'      => array(
			'name' => $flxc_f( 'String!', __( 'File name.', 'flx-chat' ) ),
			'data' => $flxc_f( 'String!', __( 'Content as a data address.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestOutgoing',
	array(
		'description' => __( 'A message meant for another person of the test.', 'flx-chat' ),
		'fields'      => array(
			'to'   => $flxc_f( 'String!', __( 'Number.', 'flx-chat' ) ),
			'name' => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'role' => $flxc_f( 'String!', __( 'Role.', 'flx-chat' ) ),
			'text' => $flxc_f( 'String!', __( 'Text.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestCall',
	array(
		'description' => __( 'A tool the assistant used.', 'flx-chat' ),
		'fields'      => array(
			'tool'   => $flxc_f( 'String!', __( 'Tool name.', 'flx-chat' ) ),
			'args'   => $flxc_f( 'FlxJSON', __( 'What the model sent. The shape depends on the tool.', 'flx-chat' ) ),
			'result' => $flxc_f( 'FlxJSON', __( 'What the tool returned. The shape depends on the tool.', 'flx-chat' ) ),
			'ok'     => $flxc_f( 'Boolean!', __( 'The tool did not report an error.', 'flx-chat' ) ),
		),
	)
);
flx_gql_input(
	'FlxChatTestMessageInput',
	array(
		'description' => __( 'An earlier message of the test chat.', 'flx-chat' ),
		'fields'      => array(
			'role'    => $flxc_f( 'String!', __( 'user or assistant.', 'flx-chat' ) ),
			'content' => $flxc_f( 'String!', __( 'Text.', 'flx-chat' ) ),
		),
	)
);
flx_gql_input(
	'FlxChatTestFileInput',
	array(
		'description' => __( 'A file attached in the test chat.', 'flx-chat' ),
		'fields'      => array(
			'name' => $flxc_f( 'String!', __( 'File name.', 'flx-chat' ) ),
			'data' => $flxc_f( 'String!', __( 'Content as a data address, at most 11 MB.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestTab',
	array(
		'description' => __( 'A person a seed adds to the test.', 'flx-chat' ),
		'fields'      => array(
			'role'  => $flxc_f( 'String!', __( 'Role.', 'flx-chat' ) ),
			'label' => $flxc_f( 'String!', __( 'Tab name.', 'flx-chat' ) ),
			'name'  => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'phone' => $flxc_f( 'String!', __( 'Number.', 'flx-chat' ) ),
		),
	)
);

/* ---------- AI editor ---------- */

flx_gql_type(
	'FlxChatEditorSessionItem',
	array(
		'description' => __( 'A saved session of the AI editor.', 'flx-chat' ),
		'fields'      => array(
			'databaseId' => $flxc_from( 'Int!', 'id', __( 'Session id.', 'flx-chat' ) ),
			'title'      => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'archived'   => $flxc_f( 'Boolean!', __( 'In the archive.', 'flx-chat' ) ) + array( 'resolve' => static fn( $s ): bool => 'archived' === ( flx_gql_arr( $s )['status'] ?? '' ) ),
			'updated'    => $flxc_f( 'String!', __( 'Last change, site time.', 'flx-chat' ) ),
			'hasDraft'   => $flxc_f( 'Boolean!', __( 'A draft waits.', 'flx-chat' ) ) + array( 'resolve' => static fn( $s ): bool => FLXC_Val::bool( flx_gql_arr( $s )['draft'] ?? false ) ),
		),
	)
);
flx_gql_type(
	'FlxChatEditorEntry',
	array(
		'description' => __( 'A line of the editor conversation.', 'flx-chat' ),
		'fields'      => array(
			'kind' => $flxc_f( 'String!', __( 'user, ai, tool, proposal, note or error.', 'flx-chat' ) ),
			'text' => $flxc_f( 'String!', __( 'Text.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTestMessage',
	array(
		'description' => __( 'A message of the editor\'s own test.', 'flx-chat' ),
		'fields'      => array(
			'role'    => $flxc_f( 'String!', __( 'user or assistant.', 'flx-chat' ) ),
			'content' => $flxc_f( 'String!', __( 'Text.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatEditorSession',
	array(
		'description' => __( 'A session of the AI editor.', 'flx-chat' ),
		'fields'      => array(
			'databaseId'  => $flxc_from( 'Int!', 'id', __( 'Session id.', 'flx-chat' ) ),
			'title'       => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'archived'    => $flxc_f( 'Boolean!', __( 'In the archive.', 'flx-chat' ) ) + array( 'resolve' => static fn( $s ): bool => 'archived' === ( flx_gql_arr( $s )['status'] ?? '' ) ),
			'log'         => $flxc_f( '[FlxChatEditorEntry!]!', __( 'Conversation.', 'flx-chat' ) ),
			'base'        => $flxc_f( 'String!', __( 'Text the session started from.', 'flx-chat' ) ),
			'draft'       => $flxc_f( 'String', __( 'Proposed text.', 'flx-chat' ) ),
			'pending'     => $flxc_f( 'String', __( 'A chat the AI asks to read. Null when nothing waits.', 'flx-chat' ) ),
			'usage'       => $flxc_f( 'FlxChatAiUsage!', __( 'AI use of the session.', 'flx-chat' ) ),
			'testHistory' => $flxc_f( '[FlxChatTestMessage!]!', __( 'The AI\'s own test.', 'flx-chat' ) ),
			'background'  => $flxc_f( 'FlxChatTestBackground', __( 'State of that test.', 'flx-chat' ) ),
		),
	)
);
flx_gql_enum(
	'FlxChatEditorFilter',
	array(
		'description' => __( 'Which editor sessions are listed.', 'flx-chat' ),
		'values'      => array(
			'ACTIVE'   => array( 'value' => 'active' ),
			'ARCHIVED' => array( 'value' => 'archived' ),
			'ALL'      => array( 'value' => 'all' ),
		),
	)
);
flx_gql_enum(
	'FlxChatEditorDraft',
	array(
		'description' => __( 'What happened to the draft of a session.', 'flx-chat' ),
		'values'      => array(
			'PUBLISHED' => array( 'value' => 'published' ),
			'SAVED'     => array( 'value' => 'saved' ),
			'DISCARDED' => array( 'value' => 'discarded' ),
		),
	)
);
flx_gql_input(
	'FlxChatEditorApproval',
	array(
		'description' => __( 'Answer to a request to read a chat.', 'flx-chat' ),
		'fields'      => array(
			'ok'     => $flxc_f( 'Boolean!', __( 'Allowed.', 'flx-chat' ) ),
			'always' => $flxc_f( 'Boolean', __( 'For the whole session.', 'flx-chat' ) ),
		),
	)
);

/* ---------- memory of a contact, jobs ---------- */

flx_gql_type(
	'FlxChatMemoryItem',
	array(
		'description' => __( 'A fact or a summary about a contact.', 'flx-chat' ),
		'fields'      => array(
			'databaseId' => $flxc_from( 'Int!', 'id', __( 'Record id.', 'flx-chat' ) ),
			'key'        => $flxc_f( 'String!', __( 'Name.', 'flx-chat' ) ),
			'value'      => $flxc_f( 'String!', __( 'Content.', 'flx-chat' ) ),
			'summary'    => $flxc_f( 'Boolean!', __( 'A chat summary.', 'flx-chat' ) ) + array( 'resolve' => static fn( $i ): bool => 'summary' === ( flx_gql_arr( $i )['kind'] ?? '' ) ),
			'created'    => $flxc_time( 'created', true, __( 'Saved.', 'flx-chat' ) ),
			'updated'    => $flxc_time( 'updated', true, __( 'Last change.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatContactMemory',
	array(
		'description' => __( 'What the assistant remembers about a contact.', 'flx-chat' ),
		'fields'      => array(
			'items'  => $flxc_f( '[FlxChatMemoryItem!]!', __( 'Records.', 'flx-chat' ) ),
			'tokens' => $flxc_f( 'Int!', __( 'Tokens read on every reply, about.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatJob',
	array(
		'description' => __( 'A background job.', 'flx-chat' ),
		'fields'      => array(
			'databaseId' => $flxc_from( 'Int!', 'id', __( 'Job id.', 'flx-chat' ) ),
			'kind'       => $flxc_f( 'String!', __( 'reply, reminder or summary.', 'flx-chat' ) ),
			'status'     => $flxc_f( 'String!', __( 'queued, running, done, skipped, error or stale.', 'flx-chat' ) ),
			'title'      => $flxc_f( 'String!', __( 'Chat.', 'flx-chat' ) ),
			'url'        => $flxc_f( 'String!', __( 'Chat address.', 'flx-chat' ) ),
			'attempts'   => $flxc_f( 'Int!', __( 'Attempts.', 'flx-chat' ) ),
			'created'    => $flxc_time( 'created', true, __( 'Queued.', 'flx-chat' ) ),
			'started'    => $flxc_time( 'started', true, __( 'Started.', 'flx-chat' ) ),
			'finished'   => $flxc_time( 'finished', true, __( 'Finished.', 'flx-chat' ) ),
			'ms'         => $flxc_f( 'Int!', __( 'Duration in milliseconds.', 'flx-chat' ) ),
			'cost'       => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'tokens'     => $flxc_f( 'Int!', __( 'Tokens.', 'flx-chat' ) ),
			'note'       => $flxc_f( 'String!', __( 'Note; cont means it goes on from an earlier turn.', 'flx-chat' ) ),
			'manual'     => $flxc_f( 'Boolean!', __( 'Asked for by a person.', 'flx-chat' ) ),
			'hasTrace'   => $flxc_from( 'Boolean!', 'trace', __( 'A trace can be opened.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatJobs',
	array(
		'description' => __( 'Background work of the assistant.', 'flx-chat' ),
		'fields'      => array(
			'enabled'      => $flxc_f( 'Boolean!', __( 'Chat summaries are on.', 'flx-chat' ) ),
			'max'          => $flxc_f( 'Int!', __( 'Most jobs at once.', 'flx-chat' ) ),
			'reserved'     => $flxc_f( 'Int!', __( 'Workers kept for replies.', 'flx-chat' ) ),
			'hours'        => $flxc_f( 'Int!', __( 'Silent hours before a summary.', 'flx-chat' ) ),
			'window'       => $flxc_f( 'String!', __( 'When summaries run.', 'flx-chat' ) ),
			'working'      => $flxc_f( 'Int!', __( 'Workers busy; a benchmark is one.', 'flx-chat' ) ),
			'replying'     => $flxc_f( 'Int!', __( 'Chats being answered.', 'flx-chat' ) ),
			'summarizing'  => $flxc_f( 'Int!', __( 'Chats being summarized.', 'flx-chat' ) ),
			'queued'       => $flxc_f( 'Int!', __( 'In the queue.', 'flx-chat' ) ),
			'waiting'      => $flxc_f( 'Int!', __( 'Chats not silent for long enough.', 'flx-chat' ) ),
			'doneToday'    => $flxc_f( 'Int!', __( 'Summaries today.', 'flx-chat' ) ),
			'costToday'    => $flxc_f( 'Float!', __( 'Their cost in USD.', 'flx-chat' ) ),
			'pausedReason' => $flxc_f( 'String!', __( 'Why summaries wait half an hour, or empty.', 'flx-chat' ) ),
			'nodes'        => $flxc_f( '[FlxChatJob!]!', __( 'Last 50 jobs.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTraceTool',
	array(
		'description' => __( 'A tool call of a turn.', 'flx-chat' ),
		'fields'      => array(
			'name'   => $flxc_f( 'String!', __( 'Tool.', 'flx-chat' ) ),
			'args'   => $flxc_f( 'String!', __( 'Arguments, personal data masked.', 'flx-chat' ) ),
			'result' => $flxc_f( 'String!', __( 'Result, personal data masked.', 'flx-chat' ) ),
			'ms'     => $flxc_f( 'Int!', __( 'Duration in milliseconds.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatTraceStep',
	array(
		'description' => __( 'A model request of a turn.', 'flx-chat' ),
		'fields'      => array(
			'model'     => $flxc_f( 'String!', __( 'Model.', 'flx-chat' ) ),
			'ms'        => $flxc_f( 'Int!', __( 'Duration in milliseconds.', 'flx-chat' ) ),
			'tokensIn'  => $flxc_f( 'Int!', __( 'Input tokens.', 'flx-chat' ) ),
			'tokensOut' => $flxc_f( 'Int!', __( 'Output tokens.', 'flx-chat' ) ),
			'cost'      => $flxc_f( 'Float!', __( 'Cost in USD.', 'flx-chat' ) ),
			'thinking'  => $flxc_f( 'String!', __( 'Thinking summary.', 'flx-chat' ) ),
			'text'      => $flxc_f( 'String!', __( 'Text it wrote.', 'flx-chat' ) ),
			'tools'     => $flxc_f( '[FlxChatTraceTool!]!', __( 'Tools it used.', 'flx-chat' ) ),
		),
	)
);
flx_gql_type(
	'FlxChatJobTrace',
	array(
		'description' => __( 'What an assistant turn did.', 'flx-chat' ),
		'fields'      => array(
			'text'       => $flxc_f( 'String!', __( 'As plain text, to copy.', 'flx-chat' ) ),
			'thinkLevel' => $flxc_f( 'String!', __( 'Thinking level.', 'flx-chat' ) ),
			'loop'       => $flxc_f( 'Boolean!', __( 'A repeated tool call was stopped.', 'flx-chat' ) ),
			'continued'  => $flxc_f( 'Boolean!', __( 'Time ran out and it went on in the background.', 'flx-chat' ) ),
			'error'      => $flxc_f( 'String!', __( 'Error.', 'flx-chat' ) ),
			'steps'      => $flxc_f( '[FlxChatTraceStep!]!', __( 'Steps.', 'flx-chat' ) ),
		),
	)
);

/* ---------- queries ---------- */

flx_gql_query(
	'flxChatAssistant',
	array(
		'type'        => 'FlxChatAssistant!',
		'description' => __( 'What the AI assistant page opens with.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Assistant_Service::screen(),
	)
);
flx_gql_query(
	'flxChatAssistantCloud',
	array(
		'type'        => 'FlxChatAssistantCloud!',
		'description' => __( 'Flux Cloud AI credits. May ask Flux Cloud.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Assistant_Service::cloud(),
	)
);
flx_gql_query(
	'flxChatPromptText',
	array(
		'type'        => 'String!',
		'description' => __( 'Text of an instructions version.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'id' => $flxc_f( 'String!', __( 'Version id. Empty is the built-in text.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ) => FLXC_Assistant_Service::prompt_text( FLXC_Val::str( $args['id'] ) ) ?? flxc_gql_gone( __( 'Version not found.', 'flx-chat' ) ),
	)
);
flx_gql_query(
	'flxChatPromptTemplates',
	array(
		'type'        => '[FlxChatPromptTemplate!]!',
		'description' => __( 'Samples of the messages the server writes.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Assistant_Service::templates(),
	)
);
flx_gql_query(
	'flxChatAssistantDoc',
	array(
		'type'        => 'FlxChatAssistantDoc!',
		'description' => __( 'A document with its content.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'id' => $flxc_f( 'String!', __( 'Document id.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ) => FLXC_Assistant_Service::doc( FLXC_Val::str( $args['id'] ) ) ?? flxc_gql_gone( __( 'Document not found.', 'flx-chat' ) ),
	)
);
flx_gql_query(
	'flxChatAssistantStats',
	array(
		'type'        => 'FlxChatAssistantStats!',
		'description' => __( 'Work summary of the assistant.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'range' => $flxc_f( 'FlxChatStatsRange!', __( 'Range.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ): array => FLXC_Assistant_Service::stats( FLXC_Val::str( $args['range'] ) ),
	)
);
flx_gql_query(
	'flxChatAssistantChats',
	array(
		'type'        => 'FlxChatAssistantChats!',
		'description' => __( 'Chats the assistant wrote in, newest first.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'offset' => $flxc_f( 'Int', __( 'How many to skip.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ): array => FLXC_Assistant_Service::chats( FLXC_Val::int( $args['offset'] ?? 0 ) ),
	)
);
flx_gql_query(
	'flxChatEditorSessions',
	array(
		'type'        => '[FlxChatEditorSessionItem!]!',
		'description' => __( 'The viewer\'s AI editor sessions, newest first, at most 100.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array(
			'filter' => $flxc_f( 'FlxChatEditorFilter', __( 'Which ones. ACTIVE when left out.', 'flx-chat' ) ),
			'search' => $flxc_f( 'String', __( 'Part of the name.', 'flx-chat' ) ),
		),
		'resolve'     => static fn( $root, array $args ): array => FLXC_Assistant_Service::sessions( FLXC_Val::str( $args['filter'] ?? '', 'active' ), FLXC_Val::str( $args['search'] ?? '' ) ),
	)
);
flx_gql_query(
	'flxChatEditorSession',
	array(
		'type'        => 'FlxChatEditorSession!',
		'description' => __( 'One AI editor session.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'id' => $flxc_f( 'Int!', __( 'Session id.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ) => FLXC_Assistant_Service::session( FLXC_Val::int( $args['id'] ) ) ?? flxc_gql_gone( __( 'Session not found.', 'flx-chat' ) ),
	)
);
flx_gql_query(
	'flxChatMemoryStats',
	array(
		'type'        => 'FlxChatMemoryStats!',
		'description' => __( 'Contact memory totals and the contacts with the most of it.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Assistant_Service::memory_stats(),
	)
);
flx_gql_query(
	'flxChatContactMemory',
	array(
		'type'        => 'FlxChatContactMemory!',
		'description' => __( 'What is remembered about the contact of a chat.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'chatId' => $flxc_f( 'Int!', __( 'Chat id.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ): array => FLXC_Desk_Service::memory( flxc_gql_visible( FLXC_Val::int( $args['chatId'] ) ) ),
	)
);
flx_gql_query(
	'flxChatJobs',
	array(
		'type'        => 'FlxChatJobs!',
		'description' => __( 'Background jobs. Also starts what waits, at most every 20 seconds.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'resolve'     => static fn(): array => FLXC_Assistant_Service::jobs(),
	)
);
flx_gql_query(
	'flxChatJobTrace',
	array(
		'type'        => 'FlxChatJobTrace!',
		'description' => __( 'Thinking, tools, time and tokens of an assistant turn.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'args'        => array( 'id' => $flxc_f( 'Int!', __( 'Job id.', 'flx-chat' ) ) ),
		'resolve'     => static fn( $root, array $args ) => FLXC_Assistant_Service::job_trace( FLXC_Val::int( $args['id'] ) ) ?? flxc_gql_gone( __( 'No trace for this job.', 'flx-chat' ) ),
	)
);

/* ---------- mutations ---------- */

$flxc_prompt_out = array( 'prompt' => $flxc_f( 'FlxChatPrompt', __( 'Instructions after the change.', 'flx-chat' ) ) );
$flxc_docs_out   = array( 'docs' => $flxc_f( '[FlxChatAssistantDoc!]', __( 'Documents after the change.', 'flx-chat' ) ) );
$flxc_session    = array( 'session' => $flxc_f( 'FlxChatEditorSession', __( 'Session after the change.', 'flx-chat' ) ) );
$flxc_month      = array( 'month' => $flxc_f( 'FlxChatAiUsage', __( 'AI use of this month.', 'flx-chat' ) ) );
$flxc_int_id     = array( 'id' => $flxc_f( 'Int!', __( 'Id.', 'flx-chat' ) ) );

flx_gql_mutation(
	'flxChatPromptSave',
	array(
		'description' => __( 'Saves the instructions as a new version.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'text'     => $flxc_f( 'String!', __( 'Text, at most 30000 characters.', 'flx-chat' ) ),
			'note'     => $flxc_f( 'String', __( 'Change note.', 'flx-chat' ) ),
			'activate' => $flxc_f( 'Boolean!', __( 'Make it live.', 'flx-chat' ) ),
		),
		'output'      => $flxc_prompt_out,
		'resolve'     => static function ( array $input ) {
			$v = flxc_bot_prompt_add( FLXC_Val::str( $input['text'] ), FLXC_Val::str( $input['note'] ?? '' ), FLXC_Val::bool( $input['activate'] ) );
			return is_wp_error( $v ) ? $v : array( 'prompt' => FLXC_Assistant_Service::prompt() );
		},
	)
);
flx_gql_mutation(
	'flxChatPromptActivate',
	array(
		'description' => __( 'Makes a version live.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array( 'id' => $flxc_f( 'String!', __( 'Version id. Empty is the built-in text.', 'flx-chat' ) ) ),
		'output'      => $flxc_prompt_out,
		'resolve'     => static function ( array $input ) {
			$r = flxc_bot_prompt_activate( FLXC_Val::str( $input['id'] ) );
			return is_wp_error( $r ) ? $r : array( 'prompt' => FLXC_Assistant_Service::prompt() );
		},
	)
);
flx_gql_mutation(
	'flxChatPromptPreview',
	array(
		'description' => __( 'The whole text the model gets for a sample chat. Saves nothing.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'text'  => $flxc_f( 'String', __( 'Instructions; the live text when left out.', 'flx-chat' ) ),
			'state' => $flxc_f( 'FlxJSON', __( 'Test chat state.', 'flx-chat' ) ),
		),
		'output'      => array( 'text' => $flxc_f( 'String', __( 'System message.', 'flx-chat' ) ) ),
		'resolve'     => static fn( array $input ): array => array( 'text' => FLXC_Assistant_Service::full_prompt( isset( $input['text'] ) ? FLXC_Val::str( $input['text'] ) : null, FLXC_Val::arr( $input['state'] ?? null ) ) ),
	)
);
flx_gql_mutation(
	'flxChatAssistantDocSave',
	array(
		'description' => __( 'Adds a document or changes one.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'id'    => $flxc_f( 'String', __( 'Document id; left out for a new one.', 'flx-chat' ) ),
			'title' => $flxc_f( 'String!', __( 'Title.', 'flx-chat' ) ),
			'slug'  => $flxc_f( 'String', __( 'Short name; made from the title when empty.', 'flx-chat' ) ),
			'mode'  => $flxc_f( 'FlxChatDocMode!', __( 'Use.', 'flx-chat' ) ),
			'body'  => $flxc_f( 'String!', __( 'Content, at most 40000 characters.', 'flx-chat' ) ),
		),
		'output'      => $flxc_docs_out,
		'resolve'     => static function ( array $input ) {
			$d = flxc_bot_doc_save( $input );
			return is_wp_error( $d ) ? $d : array( 'docs' => FLXC_Assistant_Service::rows( flxc_bot_docs() ) );
		},
	)
);
flx_gql_mutation(
	'flxChatAssistantDocDelete',
	array(
		'description' => __( 'Deletes a document.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array( 'id' => $flxc_f( 'String!', __( 'Document id.', 'flx-chat' ) ) ),
		'output'      => $flxc_docs_out,
		'resolve'     => static function ( array $input ): array {
			flxc_bot_doc_delete( FLXC_Val::str( $input['id'] ) );
			return array( 'docs' => FLXC_Assistant_Service::rows( flxc_bot_docs() ) );
		},
	)
);
flx_gql_mutation(
	'flxChatTestTurn',
	array(
		'description' => __( 'One turn of the test chat with the real model. No record is made and no message is sent.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'history' => $flxc_f( '[FlxChatTestMessageInput!]!', __( 'Messages so far, the new one last.', 'flx-chat' ) ),
			'state'   => $flxc_f( 'FlxJSON', __( 'State of the previous turn.', 'flx-chat' ) ),
			'text'    => $flxc_f( 'String', __( 'Instructions to try; the live text when left out.', 'flx-chat' ) ),
			'model'   => $flxc_f( 'String', __( 'Model of this test only.', 'flx-chat' ) ),
			'cache'   => $flxc_f( 'String', __( 'Claude cache of this test only: off, 5m or 1h.', 'flx-chat' ) ),
			'files'   => $flxc_f( '[FlxChatTestFileInput!]', __( 'Files, at most 5.', 'flx-chat' ) ),
		),
		'output'      => $flxc_month + array(
			'replies'    => $flxc_f( '[FlxChatTestReply!]', __( 'Messages of the assistant.', 'flx-chat' ) ),
			'files'      => $flxc_f( '[FlxChatTestFile!]', __( 'Files it made.', 'flx-chat' ) ),
			'outbox'     => $flxc_f( '[FlxChatTestOutgoing!]', __( 'Messages for other people of the test.', 'flx-chat' ) ),
			'calls'      => $flxc_f( '[FlxChatTestCall!]', __( 'Tools it used.', 'flx-chat' ) ),
			'trace'      => $flxc_f( 'String', __( 'Trace text, when the state asks for it.', 'flx-chat' ) ),
			'reaction'   => $flxc_f( 'String', __( 'Emoji it left on the message.', 'flx-chat' ) ),
			'handoff'    => $flxc_f( 'Boolean', __( 'It handed the chat to the team.', 'flx-chat' ) ),
			'state'      => $flxc_f( 'FlxJSON', __( 'State to send with the next turn.', 'flx-chat' ) ),
			'background' => $flxc_f( 'FlxChatTestBackground', __( 'What the state holds.', 'flx-chat' ) ),
			'usage'      => $flxc_f( 'FlxChatAiUsage', __( 'AI use of the turn.', 'flx-chat' ) ),
			'userText'   => $flxc_f( 'String', __( 'The sent message as the model read it, when files were attached.', 'flx-chat' ) ),
		),
		'resolve'     => static fn( array $input ) => FLXC_Assistant_Service::test_turn(
			FLXC_Assistant_Service::rows( $input['history'] ),
			FLXC_Val::arr( $input['state'] ?? null ),
			isset( $input['text'] ) ? FLXC_Val::str( $input['text'] ) : null,
			FLXC_Val::str( $input['model'] ?? '' ),
			FLXC_Val::str( $input['cache'] ?? '' ),
			FLXC_Assistant_Service::rows( $input['files'] ?? array() )
		),
	)
);
flx_gql_mutation(
	'flxChatTestSeed',
	array(
		'description' => __( 'Fills the test chat with the sample data of another plugin.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'id'    => $flxc_f( 'String!', __( 'Seed id.', 'flx-chat' ) ),
			'state' => $flxc_f( 'FlxJSON', __( 'Test state.', 'flx-chat' ) ),
		),
		'output'      => array(
			'shared'  => $flxc_f( 'FlxJSON', __( 'State keys to set for everyone.', 'flx-chat' ) ),
			'tabs'    => $flxc_f( '[FlxChatTestTab!]', __( 'People to add.', 'flx-chat' ) ),
			'message' => $flxc_f( 'String', __( 'What was done.', 'flx-chat' ) ),
		),
		'resolve'     => static fn( array $input ) => FLXC_Assistant_Service::seed( FLXC_Val::str( $input['id'] ), FLXC_Val::arr( $input['state'] ?? null ) ),
	)
);
flx_gql_mutation(
	'flxChatEditorStep',
	array(
		'description' => __( 'One step of the editing AI: a new message, an answer to a read request, or going on. Call again while done is false.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(
			'id'      => $flxc_f( 'Int', __( 'Session id; left out for a new session.', 'flx-chat' ) ),
			'text'    => $flxc_f( 'String', __( 'New message.', 'flx-chat' ) ),
			'approve' => $flxc_f( 'FlxChatEditorApproval', __( 'Answer to a read request.', 'flx-chat' ) ),
			'model'   => $flxc_f( 'String', __( 'Model of this session only.', 'flx-chat' ) ),
		),
		'output'      => $flxc_session + $flxc_month + array( 'done' => $flxc_f( 'Boolean', __( 'Nothing is left to do.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ) {
			$approve = isset( $input['approve'] ) ? flx_gql_arr( $input['approve'] ) : null;
			return FLXC_Assistant_Service::session_step(
				FLXC_Val::int( $input['id'] ?? 0 ),
				FLXC_Val::str( $input['text'] ?? '' ),
				null === $approve ? null : array( 'ok' => ! empty( $approve['ok'] ), 'always' => ! empty( $approve['always'] ) ),
				FLXC_Val::str( $input['model'] ?? '' )
			);
		},
	)
);
flx_gql_mutation(
	'flxChatEditorSessionUpdate',
	array(
		'description' => __( 'Renames or archives a session, starts its test again, or notes what happened to its draft.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_int_id + array(
			'title'     => $flxc_f( 'String', __( 'New name.', 'flx-chat' ) ),
			'archived'  => $flxc_f( 'Boolean', __( 'To the archive or back.', 'flx-chat' ) ),
			'testReset' => $flxc_f( 'Boolean', __( 'Empty the test.', 'flx-chat' ) ),
			'draft'     => $flxc_f( 'FlxChatEditorDraft', __( 'What happened to the draft.', 'flx-chat' ) ),
		),
		'output'      => $flxc_session,
		'resolve'     => static function ( array $input ) {
			$in = array( 'title' => $input['title'] ?? null, 'test_reset' => $input['testReset'] ?? false, 'draft' => $input['draft'] ?? null );
			if ( isset( $input['archived'] ) ) {
				$in['status'] = FLXC_Val::bool( $input['archived'] ) ? 'archived' : 'active';
			}
			$s = FLXC_Assistant_Service::session_update( FLXC_Val::int( $input['id'] ), $in );
			return is_wp_error( $s ) ? $s : array( 'session' => $s );
		},
	)
);
flx_gql_mutation(
	'flxChatEditorSessionDelete',
	array(
		'description' => __( 'Deletes a session.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => $flxc_int_id,
		'output'      => array( 'deletedId' => $flxc_f( 'Int', __( 'Session id.', 'flx-chat' ) ) ),
		'resolve'     => static function ( array $input ) {
			$id = FLXC_Val::int( $input['id'] );
			return FLXC_Val::bool( flxc_editor_delete( $id ) ) ? array( 'deletedId' => $id ) : flxc_gql_gone( __( 'Session not found.', 'flx-chat' ) );
		},
	)
);
flx_gql_mutation(
	'flxChatJobsScan',
	array(
		'description' => __( 'Looks for silent chats now and starts the queue.', 'flx-chat' ),
		'cap'         => $flxc_manage,
		'input'       => array(),
		'output'      => array(
			'queued' => $flxc_f( 'Int', __( 'Chats put in the queue.', 'flx-chat' ) ),
			'jobs'   => $flxc_f( 'FlxChatJobs', __( 'Jobs after the scan.', 'flx-chat' ) ),
		),
		'resolve'     => static function (): array {
			$n = FLXC_Val::int( flxc_jobs_scan_now() );
			return array( 'queued' => $n, 'jobs' => FLXC_Assistant_Service::jobs() );
		},
	)
);
