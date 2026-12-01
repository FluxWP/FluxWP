<?php
/**
 * Flux Donate admin GraphQL (part b7): the Tracking page of the wp-admin screen (tracking module): the list
 * with its bulk steps and one item's page. Loaded only on flx_gql_register. Resolvers call
 * FLXB_Admin_Track_Service.
 *
 * Rights (fail closed, the classic ones):
 * - flxDonationTrack, flxDonationTrackItem: FLXB_Track::can_view().
 * - every mutation: FLXB_Track::can().
 *
 * @package FLX_Bagis
 */

defined( 'ABSPATH' ) || exit;

/**
 * A tracking mutation: input fields, `message` output and the resolver.
 *
 * @param array<string,array{0:string,1:string}> $input   Input fields.
 * @param callable                                $resolve Input → result.
 * @param array<string,array{0:string,1:string}> $output  Output fields besides message.
 * @return array<string,mixed>
 */
function flxb_gql_track_mutation( string $description, array $input, callable $resolve, array $output = array() ): array {
	return array(
		'description' => $description,
		'cap'         => static fn(): bool => FLXB_Admin_Track_Service::can(),
		'input'       => flxb_gql_admin_fields( $input ),
		'output'      => flxb_gql_admin_fields( array( 'message' => array( 'String', __( 'Result for the notice; null when refused (see errors).', 'flx-donate' ) ) ) + $output ),
		'resolve'     => static function ( $in ) use ( $resolve ) {
			return $resolve( flxb_gql_args( is_array( $in ) ? $in : array() ) );
		},
	);
}

$flxb_track_types = array(
	'FlxDonationTrackTab'    => array(
		__( 'A status tab of the tracking list.', 'flx-donate' ),
		array(
			'value' => array( 'String!', __( 'Status; empty = all.', 'flx-donate' ) ),
			'label' => array( 'String!', __( 'Label.', 'flx-donate' ) ),
			'count' => array( 'String!', __( 'Items, formatted.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackAction' => array(
		__( 'A button of the page head.', 'flx-donate' ),
		array(
			'label'   => array( 'String!', __( 'Label.', 'flx-donate' ) ),
			'url'     => array( 'String!', __( 'Address.', 'flx-donate' ) ),
			'primary' => array( 'Boolean!', __( 'Main button.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackPay'    => array(
		__( 'Payment status of the gift.', 'flx-donate' ),
		array(
			'label' => array( 'String!', __( 'Status.', 'flx-donate' ) ),
			'tone'  => array( 'String!', __( 'Colour.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackTarget' => array(
		__( 'Target date of an item.', 'flx-donate' ),
		array(
			'date'  => array( 'String!', __( 'Day, formatted; empty without one.', 'flx-donate' ) ),
			'state' => array( 'String!', __( 'early, window, late, ok or empty.', 'flx-donate' ) ),
			'label' => array( 'String!', __( 'due or late; empty otherwise.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackRow'    => array(
		__( 'One item of the tracking list.', 'flx-donate' ),
		array(
			'databaseId'  => array( 'Int!', __( 'Item id.', 'flx-donate' ) ),
			'code'        => array( 'String!', __( 'Code.', 'flx-donate' ) ),
			'option'      => array( 'String!', __( 'Option.', 'flx-donate' ) ),
			'beneficiary' => array( 'String!', __( 'On behalf of.', 'flx-donate' ) ),
			'phone'       => array( 'String!', __( 'Owner phone, formatted.', 'flx-donate' ) ),
			'donationId'  => array( 'Int!', __( 'Donation id.', 'flx-donate' ) ),
			'donationUrl' => array( 'String!', __( 'The donation page.', 'flx-donate' ) ),
			'donor'       => array( 'String!', __( 'Donor name.', 'flx-donate' ) ),
			'pay'         => array( 'FlxDonationTrackPay', __( 'Payment status; null without one.', 'flx-donate' ) ),
			'target'      => array( 'FlxDonationTrackTarget!', __( 'Target date.', 'flx-donate' ) ),
			'place'       => array( 'String!', __( 'Partner name.', 'flx-donate' ) ),
			'status'      => array( 'String!', __( 'Status.', 'flx-donate' ) ),
			'tone'        => array( 'String!', __( 'Colour of the status.', 'flx-donate' ) ),
			'files'       => array( 'String!', __( 'Files and how many were sent; empty without any.', 'flx-donate' ) ),
			'cells'       => array( '[String!]!', __( 'HTML of the extra columns, in their order.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackList'   => array(
		__( 'The tracking list.', 'flx-donate' ),
		array(
			'title'        => array( 'String!', __( 'Page title.', 'flx-donate' ) ),
			'partnerLabel' => array( 'String!', __( 'What a partner is called.', 'flx-donate' ) ),
			'filesLabel'   => array( 'String!', __( 'What the files are called.', 'flx-donate' ) ),
			'canEdit'      => array( 'Boolean!', __( 'The viewer can change items.', 'flx-donate' ) ),
			'actions'      => array( '[FlxDonationTrackAction!]!', __( 'Buttons of the page head.', 'flx-donate' ) ),
			'tabs'         => array( '[FlxDonationTrackTab!]!', __( 'Status tabs with counts.', 'flx-donate' ) ),
			'types'        => array( '[FlxDonationChoice!]!', __( 'Tracked donation types; empty with one.', 'flx-donate' ) ),
			'places'       => array( '[FlxDonationChoice!]!', __( 'Partners.', 'flx-donate' ) ),
			'steps'        => array( '[FlxDonationChoice!]!', __( 'Steps of the bulk bar.', 'flx-donate' ) ),
			'columns'      => array( '[String!]!', __( 'Labels of the extra columns.', 'flx-donate' ) ),
			'items'        => array( '[FlxDonationTrackRow!]!', __( 'Items of the page.', 'flx-donate' ) ),
			'total'        => array( 'Int!', __( 'Items in all.', 'flx-donate' ) ),
			'totalLabel'   => array( 'String!', __( 'Items in all, as people read it.', 'flx-donate' ) ),
			'page'         => array( 'Int!', __( 'Page.', 'flx-donate' ) ),
			'perPage'      => array( 'Int!', __( 'Items per page.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackFlow'   => array(
		__( 'A step of the flow strip.', 'flx-donate' ),
		array(
			'label' => array( 'String!', __( 'Status.', 'flx-donate' ) ),
			'state' => array( 'String!', __( 'done, on or empty.', 'flx-donate' ) ),
			'date'  => array( 'String!', __( 'When, formatted; empty when not reached.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackRowHtml' => array(
		__( 'A label with its value as HTML.', 'flx-donate' ),
		array(
			'label' => array( 'String!', __( 'Label.', 'flx-donate' ) ),
			'html'  => array( 'String!', __( 'Value (escaped HTML).', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackStep'   => array(
		__( 'A status button of an item.', 'flx-donate' ),
		array(
			'step'    => array( 'String!', __( 'Step.', 'flx-donate' ) ),
			'label'   => array( 'String!', __( 'Label.', 'flx-donate' ) ),
			'tone'    => array( 'String!', __( 'primary, danger or empty.', 'flx-donate' ) ),
			'confirm' => array( 'String!', __( 'Question asked first; empty = none.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackFile'   => array(
		__( 'A file kept on an item.', 'flx-donate' ),
		array(
			'att'  => array( 'Int!', __( 'Attachment id; 0 for a document made on request (see key).', 'flx-donate' ) ),
			'key'  => array( 'String!', __( 'Key of a document made on request (e.g. the prayer PDF); empty for a media library file.', 'flx-donate' ) ),
			'url'  => array( 'String!', __( 'Address (inline, for the preview).', 'flx-donate' ) ),
			'downloadUrl' => array( 'String!', __( 'Address that downloads the file.', 'flx-donate' ) ),
			'kind' => array( 'String!', __( 'video, image, audio, pdf or file.', 'flx-donate' ) ),
			'name' => array( 'String!', __( 'File name.', 'flx-donate' ) ),
			'meta' => array( 'String!', __( 'When and by whom.', 'flx-donate' ) ),
			'sent' => array( '[String!]!', __( 'Where and when it was sent.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackEvent'  => array(
		__( 'A line of the history.', 'flx-donate' ),
		array(
			'date'  => array( 'String!', __( 'When, formatted.', 'flx-donate' ) ),
			'event' => array( 'String!', __( 'Event key.', 'flx-donate' ) ),
			'label' => array( 'String!', __( 'Event.', 'flx-donate' ) ),
			'more'  => array( 'String!', __( 'Details; empty without.', 'flx-donate' ) ),
			'note'  => array( 'String!', __( 'Note.', 'flx-donate' ) ),
			'user'  => array( 'String!', __( 'Who.', 'flx-donate' ) ),
		),
	),
	'FlxDonationTrackItem'   => array(
		__( 'One tracked item.', 'flx-donate' ),
		array(
			'databaseId'     => array( 'Int!', __( 'Item id.', 'flx-donate' ) ),
			'code'           => array( 'String!', __( 'Code.', 'flx-donate' ) ),
			'title'          => array( 'String!', __( 'Page title.', 'flx-donate' ) ),
			'subtitle'       => array( 'String!', __( 'Option.', 'flx-donate' ) ),
			'listTitle'      => array( 'String!', __( 'Title of the list.', 'flx-donate' ) ),
			'partnerLabel'   => array( 'String!', __( 'What a partner is called.', 'flx-donate' ) ),
			'filesLabel'     => array( 'String!', __( 'What the files are called.', 'flx-donate' ) ),
			'itemLabel'      => array( 'String!', __( 'What one item is called.', 'flx-donate' ) ),
			'assignLabel'    => array( 'String!', __( 'Button: send to partner.', 'flx-donate' ) ),
			'status'         => array( 'String!', __( 'Status.', 'flx-donate' ) ),
			'statusKey'      => array( 'String!', __( 'Status key.', 'flx-donate' ) ),
			'tone'           => array( 'String!', __( 'Colour of the status.', 'flx-donate' ) ),
			'canceled'       => array( 'Boolean!', __( 'Canceled.', 'flx-donate' ) ),
			'late'           => array( 'Boolean!', __( 'Past the target date and not completed.', 'flx-donate' ) ),
			'canEdit'        => array( 'Boolean!', __( 'The viewer can change it.', 'flx-donate' ) ),
			'canAssign'      => array( 'Boolean!', __( 'It can be sent to a partner now.', 'flx-donate' ) ),
			'flow'           => array( '[FlxDonationTrackFlow!]!', __( 'Flow strip.', 'flx-donate' ) ),
			'details'        => array( '[FlxDonationTrackRowHtml!]!', __( 'Details.', 'flx-donate' ) ),
			'beneficiary'    => array( 'String!', __( 'On behalf of.', 'flx-donate' ) ),
			'phone'          => array( 'String!', __( 'Owner phone as stored.', 'flx-donate' ) ),
			'targetDate'     => array( 'String!', __( 'Target day (Y-m-d); empty without one.', 'flx-donate' ) ),
			'donationStatus' => array( 'String!', __( 'Status of the donation; empty without one.', 'flx-donate' ) ),
			'donationTone'   => array( 'String!', __( 'Colour of the donation status.', 'flx-donate' ) ),
			'payment'        => array( '[FlxDonationTrackRowHtml!]!', __( 'Donation and payment.', 'flx-donate' ) ),
			'unpaid'         => array( 'Boolean!', __( 'The payment is not received yet.', 'flx-donate' ) ),
			'places'         => array( '[FlxDonationChoice!]!', __( 'Partners it can go to.', 'flx-donate' ) ),
			'actions'        => array( '[FlxDonationTrackStep!]!', __( 'Status buttons.', 'flx-donate' ) ),
			'files'          => array( '[FlxDonationTrackFile!]!', __( 'Files.', 'flx-donate' ) ),
			'docs'           => array( '[FlxDonationTrackFile!]!', __( 'Documents made on request (e.g. the prayer PDF); not kept in the media library.', 'flx-donate' ) ),
			'myPhone'        => array( 'String!', __( 'The viewer\'s own WhatsApp number; empty without one.', 'flx-donate' ) ),
			'filesHint'      => array( 'String!', __( 'Hint of the files card.', 'flx-donate' ) ),
			'canSend'        => array( 'Boolean!', __( 'Files can be sent to the owner over WhatsApp.', 'flx-donate' ) ),
			'sendHint'       => array( 'String!', __( 'Why files cannot be sent; empty when they can.', 'flx-donate' ) ),
			'ownerPhone'     => array( 'String!', __( 'Where files go, formatted.', 'flx-donate' ) ),
			'uploadUrl'      => array( 'String!', __( 'Form address of a file upload; empty without the right.', 'flx-donate' ) ),
			'uploadNonce'    => array( 'String!', __( 'Nonce of a file upload.', 'flx-donate' ) ),
			'islands'        => array( '[String!]!', __( 'Ids of the cards printed with the page (extra tabs).', 'flx-donate' ) ),
			'history'        => array( '[FlxDonationTrackEvent!]!', __( 'History.', 'flx-donate' ) ),
		),
	),
);
/* 2.49.0: the board (Tracking › Board). */
$flxb_track_types['FlxDonationTrackCard']   = array(
	__( 'A card of the tracking board.', 'flx-donate' ),
	array(
		'databaseId'     => array( 'Int!', __( 'Item id.', 'flx-donate' ) ),
		'code'           => array( 'String!', __( 'Code.', 'flx-donate' ) ),
		'column'         => array( 'String!', __( 'Board column (pre, paid, approved, sent, delivered, closed).', 'flx-donate' ) ),
		'status'         => array( 'String!', __( 'Status key.', 'flx-donate' ) ),
		'option'         => array( 'String!', __( 'Option.', 'flx-donate' ) ),
		'beneficiary'    => array( 'String!', __( 'On behalf of.', 'flx-donate' ) ),
		'donor'          => array( 'String!', __( 'Donor name.', 'flx-donate' ) ),
		'donationId'     => array( 'Int!', __( 'Donation id.', 'flx-donate' ) ),
		'amount'         => array( 'String!', __( 'Amount of the item, formatted; empty without one.', 'flx-donate' ) ),
		'pay'            => array( 'FlxDonationTrackPay', __( 'Payment status before approval; null after.', 'flx-donate' ) ),
		'place'          => array( 'String!', __( 'Partner name.', 'flx-donate' ) ),
		'typeId'         => array( 'Int!', __( 'Donation type.', 'flx-donate' ) ),
		'cost'           => array( 'String!', __( 'What the partner is paid for it, formatted; empty before it is sent.', 'flx-donate' ) ),
		'target'         => array( 'FlxDonationTrackTarget!', __( 'Target date.', 'flx-donate' ) ),
		'late'           => array( 'Boolean!', __( 'Past the target date and not completed.', 'flx-donate' ) ),
		'since'          => array( 'Int!', __( 'When it entered its column (Unix time).', 'flx-donate' ) ),
		'files'          => array( 'Int!', __( 'Files kept on the item.', 'flx-donate' ) ),
		'filesSent'      => array( 'Int!', __( 'Files sent to the owner.', 'flx-donate' ) ),
		'media'          => array( '[FlxDonationTrackFile!]!', __( 'Quick-button documents and videos of the card (PDF first, then videos).', 'flx-donate' ) ),
		'consentMissing' => array( 'Boolean!', __( 'The type needs the donor\'s proxy consent and the gift has none.', 'flx-donate' ) ),
		'url'            => array( 'String!', __( 'The item page.', 'flx-donate' ) ),
	),
);
$flxb_track_types['FlxDonationTrackPrice']  = array(
	__( 'The price agreed with a partner for a donation type.', 'flx-donate' ),
	array(
		'place'    => array( 'String!', __( 'Partner ref.', 'flx-donate' ) ),
		'typeId'   => array( 'Int!', __( 'Donation type.', 'flx-donate' ) ),
		'price'    => array( 'Float!', __( 'Price.', 'flx-donate' ) ),
		'currency' => array( 'String!', __( 'Currency (ISO code).', 'flx-donate' ) ),
		'text'     => array( 'String!', __( 'Price, formatted.', 'flx-donate' ) ),
	),
);
$flxb_track_types['FlxDonationTrackColumn'] = array(
	__( 'A column of the tracking board.', 'flx-donate' ),
	array(
		'key'      => array( 'String!', __( 'Column key.', 'flx-donate' ) ),
		'label'    => array( 'String!', __( 'Label.', 'flx-donate' ) ),
		'count'    => array( 'Int!', __( 'Items in the column.', 'flx-donate' ) ),
		'note'     => array( 'String!', __( 'Short summary (late, waiting long…); empty without one.', 'flx-donate' ) ),
		'noteTone' => array( 'String!', __( 'danger, warn, ok or empty.', 'flx-donate' ) ),
		'more'     => array( 'Int!', __( 'Items not shown.', 'flx-donate' ) ),
		'items'    => array( '[FlxDonationTrackCard!]!', __( 'Cards, the longest waiting first (closed: newest first).', 'flx-donate' ) ),
	),
);
$flxb_track_types['FlxDonationTrackBoard']  = array(
	__( 'The tracking board.', 'flx-donate' ),
	array(
		'title'        => array( 'String!', __( 'Page title.', 'flx-donate' ) ),
		'partnerLabel' => array( 'String!', __( 'What a partner is called.', 'flx-donate' ) ),
		'filesLabel'   => array( 'String!', __( 'What the files are called.', 'flx-donate' ) ),
		'canEdit'      => array( 'Boolean!', __( 'The viewer can move items.', 'flx-donate' ) ),
		'canPay'       => array( 'Boolean!', __( 'The viewer can mark a gift paid.', 'flx-donate' ) ),
		'canSend'      => array( 'Boolean!', __( 'The viewer can send files over WhatsApp (Flux Chat is installed).', 'flx-donate' ) ),
		'myPhone'      => array( 'String!', __( 'The viewer\'s own WhatsApp number; empty without one.', 'flx-donate' ) ),
		'consentLock'  => array( 'Boolean!', __( 'Items without proxy consent cannot be sent to a partner.', 'flx-donate' ) ),
		'closeDays'    => array( 'Int!', __( 'Days after which a delivered item closes by itself; 0 = only by hand.', 'flx-donate' ) ),
		'now'          => array( 'Int!', __( 'Server time (Unix), for the live timers.', 'flx-donate' ) ),
		'types'        => array( '[FlxDonationChoice!]!', __( 'Tracked donation types; empty with one.', 'flx-donate' ) ),
		'places'       => array( '[FlxDonationChoice!]!', __( 'Partners.', 'flx-donate' ) ),
		'prices'       => array( '[FlxDonationTrackPrice!]!', __( 'Agreed prices of the partners per donation type.', 'flx-donate' ) ),
		'currencies'   => array( '[String!]!', __( 'Currencies a partner can be paid in.', 'flx-donate' ) ),
		'years'        => array( '[FlxDonationChoice!]!', __( 'Years to filter by.', 'flx-donate' ) ),
		'steps'        => array( '[FlxDonationChoice!]!', __( 'Words of the steps (pay, approve, assign, revoke, done, delivered, close, reopen, reset).', 'flx-donate' ) ),
		'columns'      => array( '[FlxDonationTrackColumn!]!', __( 'Columns in flow order.', 'flx-donate' ) ),
	),
);
foreach ( $flxb_track_types as $flxb_name => $flxb_def ) {
	flx_gql_type(
		$flxb_name,
		array(
			'description' => $flxb_def[0],
			'fields'      => flxb_gql_admin_fields( $flxb_def[1] ),
		)
	);
}
unset( $flxb_track_types, $flxb_name, $flxb_def );

flx_gql_input(
	'FlxDonationTrackFilter',
	array(
		'description' => __( 'Filter of the tracking list.', 'flx-donate' ),
		'fields'      => flxb_gql_admin_fields(
			array(
				'status' => array( 'String', __( 'Status; empty = all.', 'flx-donate' ) ),
				'place'  => array( 'String', __( 'Partner ref.', 'flx-donate' ) ),
				'typeId' => array( 'Int', __( 'Donation type.', 'flx-donate' ) ),
				'paid'   => array( 'String', __( '"1" paid, "0" not paid, empty = any.', 'flx-donate' ) ),
				'due'    => array( 'Boolean', __( 'Only items due now, by target date.', 'flx-donate' ) ),
				'search' => array( 'String', __( 'Code, name, phone, donation no.', 'flx-donate' ) ),
			)
		),
	)
);

flx_gql_query(
	'flxDonationTrack',
	array(
		'type'        => 'FlxDonationTrackList!',
		'description' => __( 'The tracking list.', 'flx-donate' ),
		'cap'         => static fn(): bool => FLXB_Admin_Track_Service::can_view(),
		'args'        => array(
			'filter' => array(
				'type'        => 'FlxDonationTrackFilter',
				'description' => __( 'Filter.', 'flx-donate' ),
			),
			'page'   => array(
				'type'        => 'Int',
				'description' => __( 'Page (from 1).', 'flx-donate' ),
			),
		),
		'resolve'     => static function ( $root, $args ): array {
			unset( $root );
			$a = flxb_gql_args( is_array( $args ) ? $args : array() );
			$f = is_array( $a['filter'] ?? null ) ? flxb_gql_args( $a['filter'] ) : array();
			return FLXB_Admin_Track_Service::list( $f, max( 1, flxb_gql_int( $a['page'] ?? 1 ) ) );
		},
	)
);

flx_gql_input(
	'FlxDonationTrackBoardFilter',
	array(
		'description' => __( 'Filter of the tracking board.', 'flx-donate' ),
		'fields'      => flxb_gql_admin_fields(
			array(
				'search'       => array( 'String', __( 'Code, name, phone, donation no.', 'flx-donate' ) ),
				'searchColumn' => array( 'String', __( 'Column that columnSearch applies to.', 'flx-donate' ) ),
				'columnSearch' => array( 'String', __( 'Search inside one column only (code, name, phone).', 'flx-donate' ) ),
				'typeId' => array( 'Int', __( 'Donation type.', 'flx-donate' ) ),
				'place'  => array( 'String', __( 'Partner ref.', 'flx-donate' ) ),
				'year'   => array( 'Int', __( 'Year the item was recorded.', 'flx-donate' ) ),
				'late'   => array( 'Boolean', __( 'Only items past their target date.', 'flx-donate' ) ),
			)
		),
	)
);

flx_gql_query(
	'flxDonationTrackBoard',
	array(
		'type'        => 'FlxDonationTrackBoard!',
		'description' => __( 'The tracking board: one column per stage.', 'flx-donate' ),
		'cap'         => static fn(): bool => FLXB_Admin_Track_Service::can_view(),
		'args'        => array(
			'filter' => array(
				'type'        => 'FlxDonationTrackBoardFilter',
				'description' => __( 'Filter.', 'flx-donate' ),
			),
			'expand' => array(
				'type'        => '[String!]',
				'description' => __( 'Columns to show in full.', 'flx-donate' ),
			),
		),
		'resolve'     => static function ( $root, $args ): array {
			unset( $root );
			$a  = flxb_gql_args( is_array( $args ) ? $args : array() );
			$f  = is_array( $a['filter'] ?? null ) ? flxb_gql_args( $a['filter'] ) : array();
			$ex = array_values( array_map( 'flxb_gql_str', is_array( $a['expand'] ?? null ) ? $a['expand'] : array() ) );
			return FLXB_Admin_Track_Service::board( $f, $ex );
		},
	)
);

flx_gql_query(
	'flxDonationTrackItem',
	array(
		'type'        => 'FlxDonationTrackItem',
		'description' => __( 'One tracked item; null when it does not exist.', 'flx-donate' ),
		'cap'         => static fn(): bool => FLXB_Admin_Track_Service::can_view(),
		'args'        => array(
			'id' => array(
				'type'        => 'Int!',
				'description' => __( 'Item id.', 'flx-donate' ),
			),
		),
		'resolve'     => static function ( $root, $args ): ?array {
			unset( $root );
			$a = flxb_gql_args( is_array( $args ) ? $args : array() );
			return FLXB_Admin_Track_Service::item( max( 0, flxb_gql_int( $a['id'] ?? 0 ) ) );
		},
	)
);

flx_gql_mutation(
	'flxDonationTrackApply',
	flxb_gql_track_mutation(
		__( 'Applies a step to items (approve, assign, revoke, done, delivered, cancel, reset).', 'flx-donate' ),
		array(
			'ids'   => array( '[Int!]!', __( 'Items.', 'flx-donate' ) ),
			'step'  => array( 'String!', __( 'Step.', 'flx-donate' ) ),
			'place' => array( 'String!', __( 'Partner ref of assign; empty otherwise.', 'flx-donate' ) ),
			'note'  => array( 'String!', __( 'Note for the history.', 'flx-donate' ) ),
		),
		static fn( array $in ) => FLXB_Admin_Track_Service::apply(
			array_values( array_map( 'flxb_gql_int', is_array( $in['ids'] ?? null ) ? $in['ids'] : array() ) ),
			flxb_gql_str( $in['step'] ?? '' ),
			flxb_gql_str( $in['place'] ?? '' ),
			flxb_gql_str( $in['note'] ?? '' )
		),
		array( 'warning' => array( 'Boolean', __( 'Some items were skipped (the message says why).', 'flx-donate' ) ) )
	)
);

flx_gql_mutation(
	'flxDonationTrackMove',
	flxb_gql_track_mutation(
		__( 'Moves items to a board column, running every step between (or the way back).', 'flx-donate' ),
		array(
			'ids'        => array( '[Int!]!', __( 'Items.', 'flx-donate' ) ),
			'to'         => array( 'String!', __( 'Column: pre, paid, approved, sent, delivered or closed.', 'flx-donate' ) ),
			'place'      => array( 'String', __( 'Partner ref when it goes to a partner.', 'flx-donate' ) ),
			'targetDate' => array( 'String', __( 'Target day (Y-m-d) when it goes to a partner.', 'flx-donate' ) ),
			'note'       => array( 'String', __( 'Note for the history.', 'flx-donate' ) ),
			'consent'    => array( 'Boolean', __( 'The donor\'s proxy consent was taken by staff (phone, face to face): record it.', 'flx-donate' ) ),
			'cost'         => array( 'Float', __( 'Price paid to the partner instead of the agreed one; null = agreed.', 'flx-donate' ) ),
			'costCurrency' => array( 'String', __( 'Currency of that price.', 'flx-donate' ) ),
		),
		static fn( array $in ) => FLXB_Admin_Track_Service::move(
			array_values( array_map( 'flxb_gql_int', is_array( $in['ids'] ?? null ) ? $in['ids'] : array() ) ),
			flxb_gql_str( $in['to'] ?? '' ),
			array(
				'place'      => flxb_gql_str( $in['place'] ?? '' ),
				'targetDate' => flxb_gql_str( $in['targetDate'] ?? '' ),
				'note'       => flxb_gql_str( $in['note'] ?? '' ),
				'consent'    => ! empty( $in['consent'] ),
				'cost'       => is_numeric( $in['cost'] ?? null ) ? (float) $in['cost'] : null,
				'currency'   => flxb_gql_str( $in['costCurrency'] ?? '' ),
			)
		),
		array( 'warning' => array( 'Boolean', __( 'Some items were skipped (the message says why).', 'flx-donate' ) ) )
	)
);

flx_gql_mutation(
	'flxDonationTrackConsent',
	flxb_gql_track_mutation(
		__( 'Records the donor\'s proxy (vekâlet) taken after the record was opened (phone, face to face, WhatsApp).', 'flx-donate' ),
		array(
			'ids'        => array( '[Int!]', __( 'Items.', 'flx-donate' ) ),
			'donationId' => array( 'Int', __( 'Or a donation.', 'flx-donate' ) ),
			'how'        => array( 'String', __( 'How it was taken, for the history.', 'flx-donate' ) ),
		),
		static fn( array $in ) => FLXB_Admin_Track_Service::consent(
			array_values( array_map( 'flxb_gql_int', is_array( $in['ids'] ?? null ) ? $in['ids'] : array() ) ),
			max( 0, flxb_gql_int( $in['donationId'] ?? 0 ) ),
			flxb_gql_str( $in['how'] ?? '' )
		)
	)
);

flx_gql_mutation(
	'flxDonationTrackEdit',
	flxb_gql_track_mutation(
		__( 'Saves who an item is on behalf of, the owner phone and the target date.', 'flx-donate' ),
		array(
			'id'         => array( 'Int!', __( 'Item id.', 'flx-donate' ) ),
			'name'       => array( 'String!', __( 'On behalf of.', 'flx-donate' ) ),
			'phone'      => array( 'String!', __( 'Owner phone; empty = donor phone.', 'flx-donate' ) ),
			'targetDate' => array( 'String!', __( 'Target day (Y-m-d); empty = none.', 'flx-donate' ) ),
		),
		static fn( array $in ) => FLXB_Admin_Track_Service::edit( flxb_gql_int( $in['id'] ?? 0 ), flxb_gql_str( $in['name'] ?? '' ), flxb_gql_str( $in['phone'] ?? '' ), flxb_gql_str( $in['targetDate'] ?? '' ) )
	)
);

flx_gql_mutation(
	'flxDonationTrackNote',
	flxb_gql_track_mutation(
		__( 'Adds a note to an item\'s history.', 'flx-donate' ),
		array(
			'id'   => array( 'Int!', __( 'Item id.', 'flx-donate' ) ),
			'note' => array( 'String!', __( 'Note.', 'flx-donate' ) ),
		),
		static fn( array $in ) => FLXB_Admin_Track_Service::note( flxb_gql_int( $in['id'] ?? 0 ), flxb_gql_str( $in['note'] ?? '' ) )
	)
);

flx_gql_mutation(
	'flxDonationTrackFileSend',
	flxb_gql_track_mutation(
		__( 'Sends a file or a document of an item over WhatsApp: to the owner (default), to yourself or to a number.', 'flx-donate' ),
		array(
			'id'    => array( 'Int!', __( 'Item id.', 'flx-donate' ) ),
			'att'   => array( 'Int', __( 'Attachment id.', 'flx-donate' ) ),
			'doc'   => array( 'String', __( 'Key of a document made on request (instead of att).', 'flx-donate' ) ),
			'to'    => array( 'String', __( 'owner (default), me or number.', 'flx-donate' ) ),
			'phone' => array( 'String', __( 'The number when to is number.', 'flx-donate' ) ),
		),
		static fn( array $in ) => FLXB_Admin_Track_Service::file_send( flxb_gql_int( $in['id'] ?? 0 ), flxb_gql_int( $in['att'] ?? 0 ), flxb_gql_str( $in['doc'] ?? '' ), flxb_gql_str( $in['to'] ?? '' ), flxb_gql_str( $in['phone'] ?? '' ) )
	)
);

flx_gql_mutation(
	'flxDonationTrackFileRemove',
	flxb_gql_track_mutation(
		__( 'Removes a file from an item; it stays in the media library.', 'flx-donate' ),
		array(
			'id'  => array( 'Int!', __( 'Item id.', 'flx-donate' ) ),
			'att' => array( 'Int!', __( 'Attachment id.', 'flx-donate' ) ),
		),
		static fn( array $in ) => FLXB_Admin_Track_Service::file_remove( flxb_gql_int( $in['id'] ?? 0 ), flxb_gql_int( $in['att'] ?? 0 ) )
	)
);
