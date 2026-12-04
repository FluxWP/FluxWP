<?php
/**
 * Flux Payment GraphQL: Payments › Accounts (FLXPAY_Ledger_Service). Loaded on flx_gql_register.
 *
 * Rights (fail closed): reading needs flx_ledger_view (or flx_ledger_manage / manage_options), every write and
 * the Excel upload flx_ledger_manage. The Excel download is a query that returns the file as base64.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

/**
 * A field that reads one key of the array its parent is.
 *
 * @return array<string,mixed>
 */
function flxpay_gql_f( string $type, string $desc, string $key ): array {
	return array(
		'type'        => $type,
		'description' => $desc,
		// A mutation that failed has only `errors`: its other non-null fields read empty values.
		'resolve'     => static fn( $src ) => is_array( $src ) && array_key_exists( $key, $src ) ? $src[ $key ] : flxpay_gql_empty( $type ),
	);
}

/** Empty value of a non-null GraphQL type (null for a nullable one). */
function flxpay_gql_empty( string $type ): mixed {
	if ( ! str_ends_with( $type, '!' ) ) {
		return null;
	}
	if ( str_starts_with( $type, '[' ) ) {
		return array();
	}
	return match ( rtrim( $type, '!' ) ) {
		'Int'     => 0,
		'Float'   => 0.0,
		'Boolean' => false,
		'String'  => '',
		default   => null,
	};
}

/**
 * Fields from [ name => [ type, description ] ], each reading its own key.
 *
 * @param array<string,array{0:string,1:string}> $f Fields.
 * @return array<string,array<string,mixed>>
 */
function flxpay_gql_fields( array $f ): array {
	$out = array();
	foreach ( $f as $k => $d ) {
		$out[ $k ] = flxpay_gql_f( $d[0], $d[1], $k );
	}
	return $out;
}

/**
 * Result or a typed GraphQL error.
 *
 * @param array<string,mixed>|WP_Error $r Service result.
 * @return array<string,mixed>
 */
function flxpay_gql_ok( array|WP_Error $r ): array {
	if ( $r instanceof WP_Error ) {
		throw flx_gql_from_wp_error( $r );
	}
	return $r;
}

flx_gql_type(
	'FlxPaymentOption',
	array(
		'description' => __( 'A value with its label.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'value' => array( 'String!', __( 'Stored value.', 'flx-payment' ) ),
				'label' => array( 'String!', __( 'Label in the user\'s language.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentKind',
	array(
		'description' => __( 'A kind of account (bank account, cash, gold or one added on the screen).', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'key'       => array( 'String!', __( 'Key.', 'flx-payment' ) ),
				'label'     => array( 'String!', __( 'Name.', 'flx-payment' ) ),
				'unit'      => array( 'String!', __( 'Own unit code of every account of the kind (XAU); empty = the account picks its currency.', 'flx-payment' ) ),
				'unitLabel' => array( 'String!', __( 'How the unit is written after an amount (gr gold).', 'flx-payment' ) ),
				'iban'      => array( 'Boolean!', __( 'Accounts of the kind need an IBAN.', 'flx-payment' ) ),
				'active'    => array( 'Boolean!', __( 'Switched on: new accounts can use it.', 'flx-payment' ) ),
				'builtin'   => array( 'Boolean!', __( 'Comes with the plugin (key, unit and IBAN rule stay).', 'flx-payment' ) ),
				'accounts'  => array( 'Int!', __( 'Accounts of this kind.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentAccount',
	array(
		'description' => __( 'A money account: bank account, cash, virtual POS, gold or another kind.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'databaseId'     => array( 'Int!', __( 'Account id.', 'flx-payment' ) ),
				'kind'           => array( 'String!', __( 'Kind key.', 'flx-payment' ) ),
				'kindLabel'      => array( 'String!', __( 'Kind name.', 'flx-payment' ) ),
				'name'           => array( 'String!', __( 'Name.', 'flx-payment' ) ),
				'currency'       => array( 'String!', __( 'Currency or unit code.', 'flx-payment' ) ),
				'iban'           => array( 'String!', __( 'IBAN without spaces; empty without one.', 'flx-payment' ) ),
				'ibanDisplay'    => array( 'String!', __( 'IBAN grouped in fours.', 'flx-payment' ) ),
				'bank'           => array( 'String!', __( 'Bank name.', 'flx-payment' ) ),
				'holder'         => array( 'String!', __( 'Name on the account.', 'flx-payment' ) ),
				'ownerType'      => array( 'String!', __( 'site, partner or user.', 'flx-payment' ) ),
				'ownerTypeLabel' => array( 'String!', __( 'Owner type, as people read it.', 'flx-payment' ) ),
				'ownerId'        => array( 'Int!', __( 'Partner or user id; 0 for the site.', 'flx-payment' ) ),
				'ownerName'      => array( 'String!', __( 'Owner name.', 'flx-payment' ) ),
				'opening'        => array( 'String!', __( 'Opening balance as typed (dot decimals); empty for 0.', 'flx-payment' ) ),
				'openingLabel'   => array( 'String!', __( 'Opening balance, formatted.', 'flx-payment' ) ),
				'openingAt'      => array( 'String!', __( 'Opening date (Y-m-d); empty without one.', 'flx-payment' ) ),
				'active'         => array( 'Boolean!', __( 'Active.', 'flx-payment' ) ),
				'note'           => array( 'String!', __( 'Note.', 'flx-payment' ) ),
				'source'         => array( 'String!', __( 'Where the account came from (POS settings, WooCommerce, staff IBAN); empty when added here.', 'flx-payment' ) ),
				'balance'        => array( 'Float!', __( 'Balance: opening plus confirmed money in minus confirmed money out.', 'flx-payment' ) ),
				'balanceLabel'   => array( 'String!', __( 'Balance, formatted.', 'flx-payment' ) ),
				'pendingLabel'   => array( 'String!', __( 'Pending moves in and out, formatted; empty without any.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentAccounts',
	array(
		'description' => __( 'The Accounts tab of the Payments screen.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'canManage'   => array( 'Boolean!', __( 'The viewer can add, edit, delete and import.', 'flx-payment' ) ),
				'canPartners' => array( 'Boolean!', __( 'Organizations and partners can own accounts (Flux Donate is active).', 'flx-payment' ) ),
				'canPos'      => array( 'Boolean!', __( 'The viewer can manage payment methods, POS accounts and card transactions.', 'flx-payment' ) ),
				'kinds'       => array( '[FlxPaymentOption!]!', __( 'Kinds a new account can have (switched on).', 'flx-payment' ) ),
				'kindDefs'    => array( '[FlxPaymentKind!]!', __( 'Every kind, for the Account types editor.', 'flx-payment' ) ),
				'ownerTypes'  => array( '[FlxPaymentOption!]!', __( 'Owner types.', 'flx-payment' ) ),
				'currencies'  => array( '[String!]!', __( 'Currency and unit codes.', 'flx-payment' ) ),
				'users'       => array( '[FlxPaymentOption!]!', __( 'Staff that can own an account.', 'flx-payment' ) ),
				'partners'    => array( '[FlxPaymentOption!]!', __( 'Organizations and partners that can own an account.', 'flx-payment' ) ),
				'items'       => array( '[FlxPaymentAccount!]!', __( 'Accounts.', 'flx-payment' ) ),
				'categories'  => array( '[String!]!', __( 'Categories used before, for suggestions.', 'flx-payment' ) ),
				'banks'       => array( '[FlxPaymentOption!]!', __( 'Bank statement layouts that can be read.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentFile',
	array(
		'description' => __( 'A file to download.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'filename' => array( 'String!', __( 'File name.', 'flx-payment' ) ),
				'data'     => array( 'String!', __( 'Contents, base64.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentImportRow',
	array(
		'description' => __( 'One row of an uploaded accounts file and what happens to it.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'line'    => array( 'Int!', __( 'Row number in the file.', 'flx-payment' ) ),
				'action'  => array( 'String!', __( 'new, update, same or error.', 'flx-payment' ) ),
				'name'    => array( 'String!', __( 'Account name.', 'flx-payment' ) ),
				'kind'    => array( 'String!', __( 'Kind name.', 'flx-payment' ) ),
				'iban'    => array( 'String!', __( 'IBAN grouped in fours.', 'flx-payment' ) ),
				'owner'   => array( 'String!', __( 'Owner name.', 'flx-payment' ) ),
				'message' => array( 'String!', __( 'Why it fails, or what else happens (a new organization).', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentMove',
	array(
		'description' => __( 'A money move: income into an account, expense out of one, or a transfer between two.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'databaseId'    => array( 'Int!', __( 'Move id.', 'flx-payment' ) ),
				'ref'           => array( 'String!', __( 'Unique reference (PAY-000123).', 'flx-payment' ) ),
				'kind'          => array( 'String!', __( 'in, out or transfer.', 'flx-payment' ) ),
				'kindLabel'     => array( 'String!', __( 'Kind, as people read it.', 'flx-payment' ) ),
				'status'        => array( 'String!', __( 'pending, confirmed or void.', 'flx-payment' ) ),
				'statusLabel'   => array( 'String!', __( 'Status, as people read it.', 'flx-payment' ) ),
				'fromAccount'   => array( 'Int!', __( 'Account the money left; 0 for income.', 'flx-payment' ) ),
				'fromName'      => array( 'String!', __( 'Name of that account.', 'flx-payment' ) ),
				'toAccount'     => array( 'Int!', __( 'Account the money entered; 0 for an expense.', 'flx-payment' ) ),
				'toName'        => array( 'String!', __( 'Name of that account.', 'flx-payment' ) ),
				'amount'        => array( 'String!', __( 'Amount (dot decimals).', 'flx-payment' ) ),
				'amountLabel'   => array( 'String!', __( 'Amount, formatted.', 'flx-payment' ) ),
				'toAmount'      => array( 'String!', __( 'Amount that reached the other account (another currency).', 'flx-payment' ) ),
				'toAmountLabel' => array( 'String!', __( 'That amount, formatted; empty when the currency is the same.', 'flx-payment' ) ),
				'currency'      => array( 'String!', __( 'Currency or unit code.', 'flx-payment' ) ),
				'date'          => array( 'String!', __( 'Date (Y-m-d).', 'flx-payment' ) ),
				'bankRef'       => array( 'String!', __( 'Bank transaction number.', 'flx-payment' ) ),
				'category'      => array( 'String!', __( 'Category.', 'flx-payment' ) ),
				'party'         => array( 'String!', __( 'Who paid or was paid.', 'flx-payment' ) ),
				'partyIban'     => array( 'String!', __( 'IBAN of the sender or receiver, grouped; empty when unknown.', 'flx-payment' ) ),
				'linkLabel'     => array( 'String!', __( 'What the move belongs to (an order); empty without one.', 'flx-payment' ) ),
				'linkUrl'       => array( 'String!', __( 'Address of that record; empty without one.', 'flx-payment' ) ),
				'handover'      => array( 'Boolean!', __( 'Cash handed over to accounting.', 'flx-payment' ) ),
				'note'          => array( 'String!', __( 'Note.', 'flx-payment' ) ),
				'auto'          => array( 'Boolean!', __( 'Written by another package (an order, a refund); only the description can change.', 'flx-payment' ) ),
				'createdBy'     => array( 'String!', __( 'Who wrote it; empty when the system did.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentMoves',
	array(
		'description' => __( 'A page of moves, newest first.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'nodes' => array( '[FlxPaymentMove!]!', __( 'Moves.', 'flx-payment' ) ),
				'total' => array( 'Int!', __( 'Moves that match.', 'flx-payment' ) ),
				'page'  => array( 'Int!', __( 'This page.', 'flx-payment' ) ),
				'pages' => array( 'Int!', __( 'Pages.', 'flx-payment' ) ),
			)
		),
	)
);

$flxpay_view   = static fn(): bool => (bool) FLXPAY_Ledger::can_view();
$flxpay_manage = static fn(): bool => (bool) FLXPAY_Ledger::can_manage();

flx_gql_query(
	'flxPaymentAccounts',
	array(
		'type'        => 'FlxPaymentAccounts!',
		'description' => __( 'The accounts of the site and the choices of the account form.', 'flx-payment' ),
		'cap'         => $flxpay_view,
		'resolve'     => static function (): array {
			flx_gql_cache_tag( FLXPAY_Ledger_Service::CACHE_TAG );
			return flxpay_gql_ok( FLXPAY_Ledger_Service::screen() );
		},
	)
);

flx_gql_query(
	'flxPaymentAccountsSheet',
	array(
		'type'        => 'FlxPaymentFile!',
		'description' => __( 'The accounts as an Excel file, or the empty template to fill in.', 'flx-payment' ),
		'cap'         => $flxpay_view,
		'args'        => array(
			'template' => array(
				'type'        => 'Boolean!',
				'description' => __( 'true = the empty template with example rows.', 'flx-payment' ),
			),
		),
		'resolve'     => static function ( $root, array $args ): array {
			unset( $root );
			return flxpay_gql_ok( FLXPAY_Ledger_Service::sheet( ! empty( $args['template'] ) ) );
		},
	)
);

flx_gql_query(
	'flxPaymentMoves',
	array(
		'type'        => 'FlxPaymentMoves!',
		'description' => __( 'Moves, newest first. Void moves only when asked for.', 'flx-payment' ),
		'cap'         => $flxpay_view,
		'args'        => array(
			'account' => array( 'type' => 'Int', 'description' => __( 'Only moves of this account.', 'flx-payment' ) ),
			'kind'    => array( 'type' => 'String', 'description' => __( 'in, out or transfer.', 'flx-payment' ) ),
			'status'  => array( 'type' => 'String', 'description' => __( 'pending, confirmed or void; empty = all but void.', 'flx-payment' ) ),
			'search'  => array( 'type' => 'String', 'description' => __( 'Reference, bank transaction number, person, category or note.', 'flx-payment' ) ),
			'from'    => array( 'type' => 'String', 'description' => __( 'From this date (Y-m-d).', 'flx-payment' ) ),
			'to'      => array( 'type' => 'String', 'description' => __( 'Until this date (Y-m-d).', 'flx-payment' ) ),
			'page'    => array( 'type' => 'Int', 'description' => __( 'Page, from 1.', 'flx-payment' ) ),
		),
		'resolve'     => static function ( $root, array $args ): array {
			unset( $root );
			flx_gql_cache_tag( FLXPAY_Ledger_Service::CACHE_TAG );
			return FLXPAY_Ledger_Service::moves(
				array(
					'account' => flx_gql_int( $args['account'] ?? 0 ),
					'kind'    => flx_gql_str( $args['kind'] ?? '' ),
					'status'  => flx_gql_str( $args['status'] ?? '' ),
					'search'  => flx_gql_str( $args['search'] ?? '' ),
					'from'    => flx_gql_str( $args['from'] ?? '' ),
					'to'      => flx_gql_str( $args['to'] ?? '' ),
					'page'    => flx_gql_int( $args['page'] ?? 1 ),
				)
			);
		},
	)
);

flx_gql_mutation(
	'flxPaymentMoveSave',
	array(
		'description' => __( 'Adds a move (income, expense or transfer) or edits one. A bank transaction number can be used once.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'id'          => array( 'type' => 'Int', 'description' => __( 'Move id; 0 or empty adds one.', 'flx-payment' ) ),
			'kind'        => array( 'type' => 'String!', 'description' => __( 'in, out or transfer.', 'flx-payment' ) ),
			'fromAccount' => array( 'type' => 'Int', 'description' => __( 'Account the money leaves (expense, transfer).', 'flx-payment' ) ),
			'toAccount'   => array( 'type' => 'Int', 'description' => __( 'Account the money enters (income, transfer).', 'flx-payment' ) ),
			'amount'      => array( 'type' => 'String!', 'description' => __( 'Amount; 1.250,50 and 1250.50 both work.', 'flx-payment' ) ),
			'toAmount'    => array( 'type' => 'String', 'description' => __( 'Amount that reaches the other account when its currency differs.', 'flx-payment' ) ),
			'date'        => array( 'type' => 'String', 'description' => __( 'Date (Y-m-d); empty = today.', 'flx-payment' ) ),
			'bankRef'     => array( 'type' => 'String', 'description' => __( 'Bank transaction number.', 'flx-payment' ) ),
			'category'    => array( 'type' => 'String', 'description' => __( 'Category.', 'flx-payment' ) ),
			'party'       => array( 'type' => 'String', 'description' => __( 'Who paid or was paid.', 'flx-payment' ) ),
			'partyIban'   => array( 'type' => 'String', 'description' => __( 'IBAN of the sender or receiver.', 'flx-payment' ) ),
			'note'        => array( 'type' => 'String', 'description' => __( 'Note.', 'flx-payment' ) ),
			'pending'     => array( 'type' => 'Boolean', 'description' => __( 'Not confirmed yet (does not count in the balance).', 'flx-payment' ) ),
		),
		'output'      => array(
			'message'    => flxpay_gql_f( 'String!', __( 'Result for the notice.', 'flx-payment' ), 'message' ),
			'databaseId' => flxpay_gql_f( 'Int!', __( 'The saved move.', 'flx-payment' ), 'databaseId' ),
			'ref'        => flxpay_gql_f( 'String!', __( 'Its reference.', 'flx-payment' ), 'ref' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::save_move( $input ),
	)
);

flx_gql_mutation(
	'flxPaymentMoveVoid',
	array(
		'description' => __( 'Voids a move: it stays in the list but no longer counts.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'id' => array( 'type' => 'Int!', 'description' => __( 'Move id.', 'flx-payment' ) ),
		),
		'output'      => array(
			'message' => flxpay_gql_f( 'String!', __( 'Result for the notice.', 'flx-payment' ), 'message' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::void_move( flx_gql_int( $input['id'] ?? 0 ) ),
	)
);

flx_gql_mutation(
	'flxPaymentAccountSave',
	array(
		'description' => __( 'Adds an account or saves one. The IBAN must be valid and belong to no other account.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'id'        => array( 'type' => 'Int', 'description' => __( 'Account id; 0 or empty adds one.', 'flx-payment' ) ),
			'kind'      => array( 'type' => 'String!', 'description' => __( 'Kind key.', 'flx-payment' ) ),
			'name'      => array( 'type' => 'String', 'description' => __( 'Name; empty = made from the kind, bank, currency and owner.', 'flx-payment' ) ),
			'currency'  => array( 'type' => 'String', 'description' => __( 'Currency; a kind with its own unit ignores it.', 'flx-payment' ) ),
			'iban'      => array( 'type' => 'String', 'description' => __( 'IBAN; spaces are fine.', 'flx-payment' ) ),
			'bank'      => array( 'type' => 'String', 'description' => __( 'Bank name.', 'flx-payment' ) ),
			'holder'    => array( 'type' => 'String', 'description' => __( 'Name on the account.', 'flx-payment' ) ),
			'ownerType' => array( 'type' => 'String', 'description' => __( 'site, partner or user.', 'flx-payment' ) ),
			'ownerId'   => array( 'type' => 'Int', 'description' => __( 'Partner or user id.', 'flx-payment' ) ),
			'opening'   => array( 'type' => 'String', 'description' => __( 'Opening balance.', 'flx-payment' ) ),
			'openingAt' => array( 'type' => 'String', 'description' => __( 'Opening date (Y-m-d).', 'flx-payment' ) ),
			'active'    => array( 'type' => 'Boolean', 'description' => __( 'Active.', 'flx-payment' ) ),
			'note'      => array( 'type' => 'String', 'description' => __( 'Note.', 'flx-payment' ) ),
		),
		'output'      => array(
			'message'    => flxpay_gql_f( 'String!', __( 'Result for the notice.', 'flx-payment' ), 'message' ),
			'databaseId' => flxpay_gql_f( 'Int!', __( 'The saved account.', 'flx-payment' ), 'databaseId' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::save( $input ),
	)
);

flx_gql_mutation(
	'flxPaymentAccountDelete',
	array(
		'description' => __( 'Deletes an account; one with payments is switched off instead.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'id' => array( 'type' => 'Int!', 'description' => __( 'Account id.', 'flx-payment' ) ),
		),
		'output'      => array(
			'message' => flxpay_gql_f( 'String!', __( 'Result for the notice.', 'flx-payment' ), 'message' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::delete( flx_gql_int( $input['id'] ?? 0 ) ),
	)
);

flx_gql_input(
	'FlxPaymentKindInput',
	array(
		'description' => __( 'A kind of the Account types editor.', 'flx-payment' ),
		'fields'      => array(
			'key'       => array( 'type' => 'String', 'description' => __( 'Key; empty adds a new kind.', 'flx-payment' ) ),
			'label'     => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-payment' ) ),
			'unit'      => array( 'type' => 'String', 'description' => __( 'Own unit code (3–8 letters); empty = the account picks its currency.', 'flx-payment' ) ),
			'unitLabel' => array( 'type' => 'String', 'description' => __( 'How the unit is written after an amount.', 'flx-payment' ) ),
			'iban'      => array( 'type' => 'Boolean', 'description' => __( 'Accounts of the kind need an IBAN.', 'flx-payment' ) ),
			'active'    => array( 'type' => 'Boolean!', 'description' => __( 'Switched on.', 'flx-payment' ) ),
		),
	)
);

flx_gql_mutation(
	'flxPaymentKindsSave',
	array(
		'description' => __( 'Saves the account types: built-in ones change name and switch, added ones everything; one left out is removed when unused, otherwise switched off.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'kinds' => array( 'type' => '[FlxPaymentKindInput!]!', 'description' => __( 'Every kind in order.', 'flx-payment' ) ),
		),
		'output'      => array(
			'message' => flxpay_gql_f( 'String!', __( 'Result for the notice.', 'flx-payment' ), 'message' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::save_kinds( array_values( flx_gql_arr( $input['kinds'] ?? array() ) ) ),
	)
);

flx_gql_mutation(
	'flxPaymentAccountsImport',
	array(
		'description' => __( 'Reads an accounts file (xlsx or CSV) and checks every row; with apply, writes the rows that passed.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'file'  => array( 'type' => 'String!', 'description' => __( 'File contents, base64 (5 MB at most).', 'flx-payment' ) ),
			'name'  => array( 'type' => 'String!', 'description' => __( 'File name; its extension picks the reader.', 'flx-payment' ) ),
			'apply' => array( 'type' => 'Boolean!', 'description' => __( 'false = only check; true = write.', 'flx-payment' ) ),
		),
		'output'      => array(
			'applied' => flxpay_gql_f( 'Boolean!', __( 'The rows were written.', 'flx-payment' ), 'applied' ),
			'created' => flxpay_gql_f( 'Int!', __( 'New accounts.', 'flx-payment' ), 'created' ),
			'updated' => flxpay_gql_f( 'Int!', __( 'Accounts that change.', 'flx-payment' ), 'updated' ),
			'same'    => flxpay_gql_f( 'Int!', __( 'Rows without a change.', 'flx-payment' ), 'same' ),
			'failed'  => flxpay_gql_f( 'Int!', __( 'Rows that cannot be written.', 'flx-payment' ), 'failed' ),
			'rows'    => flxpay_gql_f( '[FlxPaymentImportRow!]!', __( 'Every row.', 'flx-payment' ), 'rows' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::import( flx_gql_str( $input['file'] ?? '' ), flx_gql_str( $input['name'] ?? '' ), ! empty( $input['apply'] ) ),
	)
);

flx_gql_type(
	'FlxPaymentReceipt',
	array(
		'description' => __( 'A receipt (bank slip) someone sent, with where it came from and what it belongs to.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'databaseId'  => array( 'Int!', __( 'Receipt id.', 'flx-payment' ) ),
				'payer'       => array( 'String!', __( 'Sender read on the receipt.', 'flx-payment' ) ),
				'dekontNo'    => array( 'String!', __( 'Receipt / transaction number.', 'flx-payment' ) ),
				'amountLabel' => array( 'String!', __( 'Amount, formatted; empty when unread.', 'flx-payment' ) ),
				'date'        => array( 'String!', __( 'Date written on the receipt.', 'flx-payment' ) ),
				'recipient'   => array( 'String!', __( 'Receiver read on the receipt.', 'flx-payment' ) ),
				'iban'        => array( 'String!', __( 'IBAN read on the receipt, grouped.', 'flx-payment' ) ),
				'source'      => array( 'String!', __( 'whatsapp, site, bank, manual…', 'flx-payment' ) ),
				'sourceLabel' => array( 'String!', __( 'Source, as people read it.', 'flx-payment' ) ),
				'moveRef'     => array( 'String!', __( 'Reference of the move it belongs to; empty without one.', 'flx-payment' ) ),
				'orderLabel'  => array( 'String!', __( 'Order / donation it was sent for; empty without one.', 'flx-payment' ) ),
				'orderUrl'    => array( 'String!', __( 'Address of that order; empty without one.', 'flx-payment' ) ),
				'twins'       => array( 'Int!', __( 'Other records of the same receipt (0 = sent once).', 'flx-payment' ) ),
				'createdAt'   => array( 'String!', __( 'When it was written.', 'flx-payment' ) ),
				'createdBy'   => array( 'String!', __( 'Who wrote it; empty when the system did.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentReceipts',
	array(
		'description' => __( 'A page of receipts, newest first.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'nodes'   => array( '[FlxPaymentReceipt!]!', __( 'Receipts.', 'flx-payment' ) ),
				'total'   => array( 'Int!', __( 'Receipts that match.', 'flx-payment' ) ),
				'page'    => array( 'Int!', __( 'This page.', 'flx-payment' ) ),
				'pages'   => array( 'Int!', __( 'Pages.', 'flx-payment' ) ),
				'sources' => array( '[FlxPaymentOption!]!', __( 'Sources for the filter.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentMatch',
	array(
		'description' => __( 'A suggestion: this payment belongs to that open record. Nothing changes until someone merges it.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'databaseId'        => array( 'Int!', __( 'Suggestion id.', 'flx-payment' ) ),
				'moveId'            => array( 'Int!', __( 'The payment (move) id.', 'flx-payment' ) ),
				'moveRef'           => array( 'String!', __( 'Its reference.', 'flx-payment' ) ),
				'moveDate'          => array( 'String!', __( 'Its date.', 'flx-payment' ) ),
				'moveAmountLabel'   => array( 'String!', __( 'Its amount, formatted.', 'flx-payment' ) ),
				'moveParty'         => array( 'String!', __( 'Who sent it.', 'flx-payment' ) ),
				'moveAccount'       => array( 'String!', __( 'Account it came into.', 'flx-payment' ) ),
				'moveNote'          => array( 'String!', __( 'Bank number and description.', 'flx-payment' ) ),
				'targetType'        => array( 'String!', __( 'Kind of the record (wc_order…).', 'flx-payment' ) ),
				'targetTypeLabel'   => array( 'String!', __( 'That kind, as people read it.', 'flx-payment' ) ),
				'targetId'          => array( 'Int!', __( 'Record id.', 'flx-payment' ) ),
				'targetLabel'       => array( 'String!', __( 'Record, as people read it.', 'flx-payment' ) ),
				'targetUrl'         => array( 'String!', __( 'Address of the record; empty without one.', 'flx-payment' ) ),
				'targetAmountLabel' => array( 'String!', __( 'Amount the record waits for, formatted.', 'flx-payment' ) ),
				'targetParty'       => array( 'String!', __( 'Name on the record.', 'flx-payment' ) ),
				'staffName'         => array( 'String!', __( 'Staff member of the record; empty without one.', 'flx-payment' ) ),
				'staffId'           => array( 'Int!', __( 'That user id; 0 without one.', 'flx-payment' ) ),
				'score'             => array( 'Int!', __( 'How sure (0–100).', 'flx-payment' ) ),
				'reasons'           => array( '[String!]!', __( 'Why it was suggested.', 'flx-payment' ) ),
				'source'            => array( 'String!', __( 'rule or ai.', 'flx-payment' ) ),
				'status'            => array( 'String!', __( 'draft, asked, accepted or rejected.', 'flx-payment' ) ),
				'statusLabel'       => array( 'String!', __( 'Status, as people read it.', 'flx-payment' ) ),
				'askedName'         => array( 'String!', __( 'Staff member who was asked; empty when nobody was.', 'flx-payment' ) ),
				'question'          => array( 'String!', __( 'The question the staff member reads.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_type(
	'FlxPaymentMatches',
	array(
		'description' => __( 'A page of matching suggestions.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'nodes' => array( '[FlxPaymentMatch!]!', __( 'Suggestions.', 'flx-payment' ) ),
				'total' => array( 'Int!', __( 'Suggestions that match.', 'flx-payment' ) ),
				'page'  => array( 'Int!', __( 'This page.', 'flx-payment' ) ),
				'pages' => array( 'Int!', __( 'Pages.', 'flx-payment' ) ),
				'ai'    => array( 'Boolean!', __( 'AI suggestions are switched on.', 'flx-payment' ) ),
				'users' => array( '[FlxPaymentOption!]!', __( 'Staff members who can be asked.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_query(
	'flxPaymentReceipts',
	array(
		'type'        => 'FlxPaymentReceipts!',
		'description' => __( 'Receipts sent from WhatsApp, the site or written by hand, newest first.', 'flx-payment' ),
		'cap'         => $flxpay_view,
		'args'        => array(
			'search' => array( 'type' => 'String', 'description' => __( 'Sender, receipt number, receiver or IBAN.', 'flx-payment' ) ),
			'source' => array( 'type' => 'String', 'description' => __( 'Only this source.', 'flx-payment' ) ),
			'linked' => array( 'type' => 'String', 'description' => __( 'yes = belongs to a move or order, no = not yet.', 'flx-payment' ) ),
			'page'   => array( 'type' => 'Int', 'description' => __( 'Page, from 1.', 'flx-payment' ) ),
		),
		'resolve'     => static function ( $root, array $args ): array {
			unset( $root );
			flx_gql_cache_tag( FLXPAY_Ledger_Service::CACHE_TAG );
			return FLXPAY_Ledger_Service::receipts(
				array(
					'search' => flx_gql_str( $args['search'] ?? '' ),
					'source' => flx_gql_str( $args['source'] ?? '' ),
					'linked' => flx_gql_str( $args['linked'] ?? '' ),
					'page'   => flx_gql_int( $args['page'] ?? 1 ),
				)
			);
		},
	)
);

flx_gql_query(
	'flxPaymentMatches',
	array(
		'type'        => 'FlxPaymentMatches!',
		'description' => __( 'Matching suggestions. Without the ledger right only the questions asked to the viewer.', 'flx-payment' ),
		'cap'         => static fn(): bool => is_user_logged_in(),
		'args'        => array(
			'status' => array( 'type' => 'String', 'description' => __( 'draft, asked, accepted or rejected; empty = waiting (draft and asked).', 'flx-payment' ) ),
			'mine'   => array( 'type' => 'Boolean', 'description' => __( 'Only the questions asked to the viewer.', 'flx-payment' ) ),
			'page'   => array( 'type' => 'Int', 'description' => __( 'Page, from 1.', 'flx-payment' ) ),
		),
		'resolve'     => static function ( $root, array $args ): array {
			unset( $root );
			flx_gql_cache_tag( FLXPAY_Ledger_Service::CACHE_TAG );
			return FLXPAY_Ledger_Service::matches(
				array(
					'status' => flx_gql_str( $args['status'] ?? '' ),
					'mine'   => ! empty( $args['mine'] ) || ! FLXPAY_Ledger::can_view(),
					'page'   => flx_gql_int( $args['page'] ?? 1 ),
				)
			);
		},
	)
);

flx_gql_mutation(
	'flxPaymentMatchDecide',
	array(
		'description' => __( 'Merges, rejects or asks a staff member about a suggestion; the staff member answers yes or no.', 'flx-payment' ),
		'cap'         => static fn(): bool => is_user_logged_in(),
		'input'       => array(
			'id'       => array( 'type' => 'Int!', 'description' => __( 'Suggestion id.', 'flx-payment' ) ),
			'decision' => array( 'type' => 'String!', 'description' => __( 'accept, reject, ask (with user), or yes / no (the answer of the staff member asked).', 'flx-payment' ) ),
			'user'     => array( 'type' => 'Int', 'description' => __( 'Staff member to ask.', 'flx-payment' ) ),
		),
		'output'      => array(
			'message' => flxpay_gql_f( 'String!', __( 'Result for the notice.', 'flx-payment' ), 'message' ),
		),
		'resolve'     => static function ( array $input ) {
			$decision = flx_gql_str( $input['decision'] ?? '' );
			if ( ! in_array( $decision, array( 'yes', 'no' ), true ) && ! FLXPAY_Ledger::can_manage() ) {
				return new WP_Error( 'flxpay_forbidden', __( 'Bu işlem için yetkiniz yok.', 'flx-payment' ), array( 'graphql_code' => 'FORBIDDEN' ) );
			}
			return FLXPAY_Ledger_Service::decide( flx_gql_int( $input['id'] ?? 0 ), $decision, flx_gql_int( $input['user'] ?? 0 ) );
		},
	)
);

flx_gql_type(
	'FlxPaymentStatementRow',
	array(
		'description' => __( 'One line of an uploaded bank statement and what happens to it.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'row'         => array( 'Int!', __( 'Line number in the file.', 'flx-payment' ) ),
				'date'        => array( 'String!', __( 'Date (and time).', 'flx-payment' ) ),
				'amountLabel' => array( 'String!', __( 'Amount with its sign, formatted.', 'flx-payment' ) ),
				'party'       => array( 'String!', __( 'Sender or receiver read from the description.', 'flx-payment' ) ),
				'partyIban'   => array( 'String!', __( 'IBAN read from the description.', 'flx-payment' ) ),
				'bankRef'     => array( 'String!', __( 'Bank transaction number.', 'flx-payment' ) ),
				'description' => array( 'String!', __( 'Description as the bank wrote it.', 'flx-payment' ) ),
				'status'      => array( 'String!', __( 'new, same or error.', 'flx-payment' ) ),
				'statusLabel' => array( 'String!', __( 'Status, as people read it.', 'flx-payment' ) ),
				'message'     => array( 'String!', __( 'Why the line is skipped; empty when fine.', 'flx-payment' ) ),
				'moveId'      => array( 'Int!', __( 'Move written for the line; 0 in the preview.', 'flx-payment' ) ),
			)
		),
	)
);

flx_gql_mutation(
	'flxPaymentStatementImport',
	array(
		'description' => __( 'Reads a bank statement (xls, xlsx, CSV) and checks every line; with apply, writes the new lines as moves of the account.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'file'    => array( 'type' => 'String!', 'description' => __( 'File contents, base64 (5 MB at most).', 'flx-payment' ) ),
			'name'    => array( 'type' => 'String!', 'description' => __( 'File name; its extension picks the reader.', 'flx-payment' ) ),
			'account' => array( 'type' => 'Int', 'description' => __( 'Account of the statement; empty = the IBAN in the file.', 'flx-payment' ) ),
			'bank'    => array( 'type' => 'String', 'description' => __( 'Layout of the bank; empty = recognized from the file.', 'flx-payment' ) ),
			'apply'   => array( 'type' => 'Boolean!', 'description' => __( 'false = only check; true = write.', 'flx-payment' ) ),
		),
		'output'      => array(
			'applied'     => flxpay_gql_f( 'Boolean!', __( 'The lines were written.', 'flx-payment' ), 'applied' ),
			'bank'        => flxpay_gql_f( 'String!', __( 'Layout used.', 'flx-payment' ), 'bank' ),
			'bankLabel'   => flxpay_gql_f( 'String!', __( 'That layout, as people read it.', 'flx-payment' ), 'bankLabel' ),
			'account'     => flxpay_gql_f( 'Int!', __( 'Account the lines go to.', 'flx-payment' ), 'account' ),
			'accountName' => flxpay_gql_f( 'String!', __( 'Its name.', 'flx-payment' ), 'accountName' ),
			'created'     => flxpay_gql_f( 'Int!', __( 'New lines.', 'flx-payment' ), 'created' ),
			'same'        => flxpay_gql_f( 'Int!', __( 'Lines already in the ledger.', 'flx-payment' ), 'same' ),
			'failed'      => flxpay_gql_f( 'Int!', __( 'Lines that cannot be written.', 'flx-payment' ), 'failed' ),
			'rows'        => flxpay_gql_f( '[FlxPaymentStatementRow!]!', __( 'Every line.', 'flx-payment' ), 'rows' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::statement( flx_gql_str( $input['file'] ?? '' ), flx_gql_str( $input['name'] ?? '' ), flx_gql_int( $input['account'] ?? 0 ), flx_gql_str( $input['bank'] ?? '' ), ! empty( $input['apply'] ) ),
	)
);

flx_gql_mutation(
	'flxPaymentMatchScan',
	array(
		'description' => __( 'Looks for matches now: for one payment, or for the unmatched income of the last 60 days.', 'flx-payment' ),
		'cap'         => $flxpay_manage,
		'input'       => array(
			'move' => array( 'type' => 'Int', 'description' => __( 'Only this payment (move id).', 'flx-payment' ) ),
		),
		'output'      => array(
			'message' => flxpay_gql_f( 'String!', __( 'Result for the notice.', 'flx-payment' ), 'message' ),
			'count'   => flxpay_gql_f( 'Int!', __( 'New suggestions.', 'flx-payment' ), 'count' ),
		),
		'resolve'     => static fn( array $input ) => FLXPAY_Ledger_Service::match_scan( flx_gql_int( $input['move'] ?? 0 ) ),
	)
);
