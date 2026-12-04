<?php
/**
 * Flux POS GraphQL contract tests. The documents are the persisted operations the POS screen sends
 * (plugins/flx-payment/graphql/persisted-queries.json). No provider is called: account tests and refunds
 * would need a live test account.
 *
 *   wp eval-file tools/tests/wp-graphql/flx-payment/contract-test.php
 */

require dirname( __DIR__ ) . '/lib.php';

echo "Flux POS GraphQL\n";

$GLOBALS['flxpos_ops'] = array();
foreach ( (array) json_decode( (string) file_get_contents( FLXPOS_DIR . 'graphql/persisted-queries.json' ), true ) as $doc ) {
	if ( preg_match( '/^(?:#[^\n]*\n)*(?:query|mutation) (Flx\w+)/', $doc, $m ) ) {
		$GLOBALS['flxpos_ops'][ $m[1] ] = $doc;
	}
}
flxt_same( 23, count( $GLOBALS['flxpos_ops'] ), 'Flux Payment ships 23 persisted operations' );

function flxpos_t_op( string $name, array $vars = array(), int $user = 0 ): array {
	return flxt_gql( $GLOBALS['flxpos_ops'][ $name ], $vars, $user );
}

$admin = (int) get_user_by( 'login', 'admin' )->ID;
$sub   = (int) wp_insert_user( array( 'user_login' => 'flxpos_sub', 'user_pass' => wp_generate_password(), 'role' => 'subscriber' ) );
delete_option( 'flxpos_accounts' );

// Access.
$r = flxpos_t_op( 'FlxPosAccounts' );
flxt_same( 'UNAUTHENTICATED', flxt_code( $r ), 'accounts: visitor → UNAUTHENTICATED' );
$r = flxpos_t_op( 'FlxPosAccounts', array(), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'accounts: subscriber → FORBIDDEN' );
$r = flxpos_t_op( 'FlxPosMethodsUpdate', array( 'input' => array( 'order' => array() ) ), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'methods update: subscriber → FORBIDDEN' );

// Catalog.
$r   = flxpos_t_op( 'FlxPosAccounts', array(), $admin );
$ids = array_column( (array) ( $r['data']['flxPosProviders'] ?? array() ), 'id' );
flxt_ok( empty( $r['errors'] ), 'accounts: admin reads', $r['errors'] ?? null );
flxt_ok( in_array( 'esnekpos', $ids, true ) && in_array( 'iyzico', $ids, true ), 'catalog has EsnekPOS and iyzico' );
flxt_same( array(), $r['data']['flxPosAccounts'] ?? null, 'no account yet' );

delete_option( 'woocommerce_flxpos_card_settings' );
// Add an EsnekPOS account: the secret is write-only.
$r = flxpos_t_op(
	'FlxPosAccountSave',
	array(
		'input' => array(
			'provider' => 'esnekpos',
			'label'    => 'Test EsnekPOS',
			'enabled'  => true,
			'test'     => true,
			'creds'    => array(
				array( 'key' => 'merchant', 'value' => 'TEST1234' ),
				array( 'key' => 'merchant_key', 'value' => 'SECRET-ABCD-9876' ),
			),
		),
	),
	$admin
);
$acc = $r['data']['flxPosAccountSave']['account'] ?? null;
flxt_ok( is_array( $acc ) && '' !== $acc['id'], 'save: account added', $r );
$creds = array_column( (array) ( $acc['creds'] ?? array() ), null, 'key' );
flxt_same( 'TEST1234', $creds['merchant']['value'] ?? null, 'save: plain field comes back' );
flxt_same( '', $creds['merchant_key']['value'] ?? null, 'save: secret is not returned' );
flxt_same( true, $creds['merchant_key']['isSet'] ?? null, 'save: secret is marked saved' );
flxt_same( '••••9876', $creds['merchant_key']['mask'] ?? null, 'save: secret mask shows the last 4' );
flxt_ok( ! str_contains( wp_json_encode( $r ), 'SECRET-ABCD' ), 'save: the secret appears nowhere in the answer' );
flxt_ok( ! str_contains( (string) wp_json_encode( get_option( 'flxpos_accounts' ) ), 'SECRET-ABCD' ), 'save: the secret is stored encrypted' );

// Edit with an empty secret keeps it.
$r     = flxpos_t_op(
	'FlxPosAccountSave',
	array(
		'input' => array(
			'id'       => $acc['id'],
			'provider' => 'esnekpos',
			'label'    => 'EsnekPOS',
			'enabled'  => true,
			'test'     => true,
			'creds'    => array(
				array( 'key' => 'merchant', 'value' => 'TEST1234' ),
				array( 'key' => 'merchant_key', 'value' => '' ),
			),
			'installments' => array( array( 'count' => 3, 'rate' => 4.5 ) ),
		),
	),
	$admin
);
$acc2  = $r['data']['flxPosAccountSave']['account'] ?? array();
$creds = array_column( (array) ( $acc2['creds'] ?? array() ), null, 'key' );
flxt_same( true, $creds['merchant_key']['isSet'] ?? null, 'edit: empty secret keeps the saved one' );
flxt_same( 'EsnekPOS', $acc2['label'] ?? null, 'edit: label changed' );
flxt_same( array( array( 'count' => 3, 'rate' => 4.5 ) ), $acc2['installments'] ?? null, 'edit: installment table saved' );
flxt_same( 1, count( $r['data']['flxPosAccountSave']['accounts'] ?? array() ), 'edit: still one account' );

// Unknown provider is an input error.
$r = flxpos_t_op( 'FlxPosAccountSave', array( 'input' => array( 'provider' => 'nope' ) ), $admin );
flxt_same( 'provider', $r['data']['flxPosAccountSave']['errors'][0]['field'] ?? null, 'save: unknown provider → field error' );

// Settings round trip.
$r = flxpos_t_op( 'FlxPosSettingsUpdate', array( 'input' => array( 'cardTitle' => 'Kartla öde', 'cardAccount' => $acc['id'], 'showBrands' => false ) ), $admin );
$s = $r['data']['flxPosSettingsUpdate']['settings'] ?? array();
flxt_same( 'Kartla öde', $s['cardTitle'] ?? null, 'settings: title saved' );
flxt_same( $acc['id'], $s['cardAccount'] ?? null, 'settings: default account saved' );
flxt_same( false, $s['showBrands'] ?? null, 'settings: brands off' );

flxt_same( 'yes', get_option( 'woocommerce_flxpos_card_settings' )['enabled'] ?? null, 'first card account turns the card method on' );
update_option( 'woocommerce_flxpos_card_settings', array( 'enabled' => 'no' ) );
$r = flxpos_t_op( 'FlxPosAccountSave', array( 'input' => array( 'id' => $acc['id'], 'provider' => 'esnekpos', 'label' => 'Test EsnekPOS 2' ) ), $admin );
flxt_same( 'no', get_option( 'woocommerce_flxpos_card_settings' )['enabled'] ?? null, 'a method the admin turned off stays off' );

// Methods and transactions read.
$r = flxpos_t_op( 'FlxPosMethods', array(), $admin );
flxt_ok( empty( $r['errors'] ) && is_array( $r['data']['flxPosMethods']['methods'] ?? null ), 'methods: admin reads', $r['errors'] ?? null );
$r = flxpos_t_op( 'FlxPosTxns', array( 'first' => 10 ), $admin );
flxt_ok( empty( $r['errors'] ) && array() === ( $r['data']['flxPosTxns']['nodes'] ?? null ), 'txns: empty list', $r['errors'] ?? null );

// Delete.
$r = flxpos_t_op( 'FlxPosAccountDelete', array( 'input' => array( 'id' => $acc['id'] ) ), $admin );
flxt_same( array(), $r['data']['flxPosAccountDelete']['accounts'] ?? null, 'delete: account removed' );
$r = flxpos_t_op( 'FlxPosAccountDelete', array( 'input' => array( 'id' => 'missing' ) ), $admin );
flxt_ok( ! empty( $r['data']['flxPosAccountDelete']['errors'] ) || ! empty( $r['errors'] ), 'delete: unknown id → error' );

// Payments › Accounts.
$r = flxpos_t_op( 'FlxPaymentAccounts' );
flxt_same( 'UNAUTHENTICATED', flxt_code( $r ), 'ledger: visitor → UNAUTHENTICATED' );
$r = flxpos_t_op( 'FlxPaymentAccounts', array(), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'ledger: subscriber → FORBIDDEN' );
$r = flxpos_t_op( 'FlxPaymentAccountSave', array( 'input' => array( 'kind' => 'bank' ) ), $sub );
flxt_same( 'FORBIDDEN', flxt_code( $r ), 'ledger save: subscriber → FORBIDDEN' );
$r = flxpos_t_op( 'FlxPaymentAccounts', array(), $admin );
$d = $r['data']['flxPaymentAccounts'] ?? array();
flxt_ok( empty( $r['errors'] ) && true === ( $d['canManage'] ?? null ) && true === ( $d['canPos'] ?? null ), 'ledger: admin reads and manages', $r['errors'] ?? null );
flxt_ok( in_array( 'bank', array_column( (array) ( $d['kinds'] ?? array() ), 'value' ), true ), 'ledger: bank kind is offered' );

$iban = 'TR69 0001 0000 0000 0000 0000 00';
$r    = flxpos_t_op( 'FlxPaymentAccountSave', array( 'input' => array( 'kind' => 'bank', 'name' => 'Test bank', 'currency' => 'TRY', 'iban' => $iban, 'bank' => 'Test' ) ), $admin );
$id   = (int) ( $r['data']['flxPaymentAccountSave']['databaseId'] ?? 0 );
flxt_ok( $id > 0 && array() === ( $r['data']['flxPaymentAccountSave']['errors'] ?? null ), 'ledger save: bank account added', $r );
$r = flxpos_t_op( 'FlxPaymentAccountSave', array( 'input' => array( 'kind' => 'bank', 'name' => 'Copy', 'currency' => 'TRY', 'iban' => $iban ) ), $admin );
flxt_ok( ! empty( $r['data']['flxPaymentAccountSave']['errors'] ), 'ledger save: the same IBAN twice → error', $r );
$r = flxpos_t_op( 'FlxPaymentAccountSave', array( 'input' => array( 'kind' => 'bank', 'name' => 'Bad', 'currency' => 'TRY', 'iban' => 'TR690001000000000000000001' ) ), $admin );
flxt_ok( ! empty( $r['data']['flxPaymentAccountSave']['errors'] ), 'ledger save: invalid IBAN → error', $r );
$r = flxpos_t_op( 'FlxPaymentAccountSave', array( 'input' => array( 'kind' => 'bank', 'name' => 'No IBAN', 'currency' => 'TRY' ) ), $admin );
flxt_ok( ! empty( $r['data']['flxPaymentAccountSave']['errors'] ), 'ledger save: bank without IBAN → error', $r );

// Account types: a custom kind with its own unit.
$kinds   = array_map(
	static fn( $k ) => array( 'key' => $k['key'], 'label' => $k['label'], 'unit' => $k['unit'], 'unitLabel' => $k['unitLabel'], 'iban' => $k['iban'], 'active' => $k['active'] ),
	(array) ( $d['kindDefs'] ?? array() )
);
$kinds[] = array( 'key' => '', 'label' => 'Gümüş', 'unit' => 'XAG', 'unitLabel' => 'gr gümüş', 'iban' => false, 'active' => true );
$r       = flxpos_t_op( 'FlxPaymentKindsSave', array( 'input' => array( 'kinds' => $kinds ) ), $admin );
flxt_same( array(), $r['data']['flxPaymentKindsSave']['errors'] ?? null, 'kinds: custom kind saved' );
$r    = flxpos_t_op( 'FlxPaymentAccounts', array(), $admin );
$defs = array_column( (array) ( $r['data']['flxPaymentAccounts']['kindDefs'] ?? array() ), null, 'unit' );
$key  = (string) ( $defs['XAG']['key'] ?? '' );
flxt_ok( '' !== $key, 'kinds: the new kind is listed' );
$r   = flxpos_t_op( 'FlxPaymentAccountSave', array( 'input' => array( 'kind' => $key, 'name' => 'Kasa gümüş', 'currency' => 'TRY' ) ), $admin );
$sid = (int) ( $r['data']['flxPaymentAccountSave']['databaseId'] ?? 0 );
$r   = flxpos_t_op( 'FlxPaymentAccounts', array(), $admin );
$row = array_column( (array) ( $r['data']['flxPaymentAccounts']['items'] ?? array() ), null, 'databaseId' )[ $sid ] ?? array();
flxt_same( 'XAG', $row['currency'] ?? null, 'kinds: an account of a unit kind takes the unit' );

// Excel.
$r = flxpos_t_op( 'FlxPaymentAccountsSheet', array( 'template' => true ), $admin );
flxt_ok( str_ends_with( (string) ( $r['data']['flxPaymentAccountsSheet']['filename'] ?? '' ), '.xlsx' ) && '' !== ( $r['data']['flxPaymentAccountsSheet']['data'] ?? '' ), 'sheet: template is an xlsx', $r['errors'] ?? null );
$r = flxpos_t_op( 'FlxPaymentAccountsImport', array( 'input' => array( 'file' => 'bm90IGEgZmlsZQ==', 'name' => 'x.pdf', 'apply' => false ) ), $admin );
flxt_ok( ! empty( $r['data']['flxPaymentAccountsImport']['errors'] ), 'import: wrong file type → error', $r );

// Moves: income, transfer, duplicate bank number, balances, void.
$cash = FLXPAY_Accounts::cash_of( 'site', 0, 'TRY' );
$r    = flxpos_t_op( 'FlxPaymentMoveSave', array( 'input' => array( 'kind' => 'in', 'toAccount' => $id, 'amount' => '1.250,50', 'bankRef' => 'FAST-1', 'party' => 'Ali' ) ), $admin );
$mid  = (int) ( $r['data']['flxPaymentMoveSave']['databaseId'] ?? 0 );
flxt_ok( $mid > 0 && str_starts_with( (string) ( $r['data']['flxPaymentMoveSave']['ref'] ?? '' ), 'PAY-' ), 'moves: income added with a reference', $r );
$r = flxpos_t_op( 'FlxPaymentMoveSave', array( 'input' => array( 'kind' => 'in', 'toAccount' => $id, 'amount' => '10', 'bankRef' => 'FAST-1' ) ), $admin );
flxt_same( 'CONFLICT', $r['data']['flxPaymentMoveSave']['errors'][0]['code'] ?? null, 'moves: the same bank number twice → CONFLICT' );
$r = flxpos_t_op( 'FlxPaymentMoveSave', array( 'input' => array( 'kind' => 'transfer', 'fromAccount' => $id, 'toAccount' => $cash, 'amount' => '250.50' ) ), $admin );
$tid = (int) ( $r['data']['flxPaymentMoveSave']['databaseId'] ?? 0 );
flxt_ok( $tid > 0, 'moves: transfer added', $r );
$r = flxpos_t_op( 'FlxPaymentMoveSave', array( 'input' => array( 'kind' => 'transfer', 'fromAccount' => $id, 'toAccount' => $id, 'amount' => '1' ) ), $admin );
flxt_ok( ! empty( $r['data']['flxPaymentMoveSave']['errors'] ), 'moves: transfer to the same account → error' );
$r   = flxpos_t_op( 'FlxPaymentAccounts', array(), $admin );
$bal = array_column( (array) ( $r['data']['flxPaymentAccounts']['items'] ?? array() ), 'balance', 'databaseId' );
flxt_same( 1000.0, (float) ( $bal[ $id ] ?? -1 ), 'moves: bank balance = 1250.50 − 250.50' );
flxt_same( 250.5, (float) ( $bal[ $cash ] ?? -1 ), 'moves: cash balance = 250.50' );
$r = flxpos_t_op( 'FlxPaymentMoves', array( 'account' => $id ), $admin );
flxt_same( 2, $r['data']['flxPaymentMoves']['total'] ?? null, 'moves: two moves on the bank account' );
$r = flxpos_t_op( 'FlxPaymentMoveVoid', array( 'input' => array( 'id' => $tid ) ), $admin );
flxt_same( array(), $r['data']['flxPaymentMoveVoid']['errors'] ?? null, 'moves: transfer voided' );
$r   = flxpos_t_op( 'FlxPaymentAccounts', array(), $admin );
$bal = array_column( (array) ( $r['data']['flxPaymentAccounts']['items'] ?? array() ), 'balance', 'databaseId' );
flxt_same( 1250.5, (float) ( $bal[ $id ] ?? -1 ), 'moves: a void move no longer counts' );
$again = flxpay_record_move( array( 'uniq' => 'test:1', 'kind' => 'in', 'to_account' => $cash, 'amount' => 5 ) );
$same  = flxpay_record_move( array( 'uniq' => 'test:1', 'kind' => 'in', 'to_account' => $cash, 'amount' => 7 ) );
flxt_same( $again, $same, 'moves: the same uniq updates instead of adding' );
// Bank statement: preview, write, and the same file again writes nothing.
$csv  = base64_encode( "Hesap: TR69 0001 0000 0000 0000 0000 00\nTarih;Açıklama;Tutar;Bakiye\n04.12.2026;FAST - VELI CAN Ref No: XYZ99887;300,00;1000\n04.12.2026;Masraf;-15;985\n" ); // phpcs:ignore
$st   = static fn( bool $apply ) => flxpos_t_op( 'FlxPaymentStatementImport', array( 'input' => array( 'file' => $csv, 'name' => 'ekstre.csv', 'apply' => $apply ) ), $admin );
$r    = $st( false );
$x    = $r['data']['flxPaymentStatementImport'] ?? array();
flxt_ok( $id === ( $x['account'] ?? 0 ) && 2 === ( $x['created'] ?? 0 ) && false === ( $x['applied'] ?? true ), 'statement: preview finds the account by the IBAN in the file', $r );
flxt_same( array( 'VELI CAN', 'XYZ99887' ), array( $x['rows'][0]['party'] ?? '', $x['rows'][0]['bankRef'] ?? '' ), 'statement: sender and bank number read from the description' );
$r = $st( true );
flxt_same( 2, $r['data']['flxPaymentStatementImport']['created'] ?? null, 'statement: two lines written', $r );
$r = $st( true );
flxt_same( array( 0, 2 ), array( $r['data']['flxPaymentStatementImport']['created'] ?? -1, $r['data']['flxPaymentStatementImport']['same'] ?? -1 ), 'statement: the same file again writes nothing' );
$sm = FLXPAY_Moves::by_bank_ref( 'XYZ99887' );
flxt_ok( $sm && 'in' === $sm['kind'] && 300.0 === (float) $sm['amount'], 'statement: money in became income' );
foreach ( (array) FLXPAY_Moves::query( array( 's' => 'Masraf' ) )['rows'] as $o ) {
	FLXPAY_Moves::void( (int) $o['id'] );
}
if ( $sm ) {
	FLXPAY_Moves::void( (int) $sm['id'] );
}

// Receipts: tied to the move with the same bank number; the same receipt again is a duplicate.
$rc = flxpay_receipt_register( array( 'payer' => 'Ali Veli', 'dekont_no' => 'FAST-1', 'amount' => '1250,50', 'source' => 'site' ) );
flxt_ok( $rc['id'] > 0 && $rc['move_id'] === $mid && array() === $rc['duplicates'], 'receipts: written and tied to the move by bank number', $rc );
$rc2 = flxpay_receipt_register( array( 'payer' => 'ali  VELİ', 'dekont_no' => 'fast 1', 'source' => 'whatsapp' ) );
flxt_same( 1, count( $rc2['duplicates'] ), 'receipts: the same receipt sent again is found' );
flxt_same( 2, count( (array) apply_filters( 'flx_dekont_seen', null, array( 'dekont_no' => 'FAST-1' ) ) ), 'receipts: flx_dekont_seen answers from the register' );
$r = flxpos_t_op( 'FlxPaymentReceipts', array( 'search' => 'FAST' ), $admin );
flxt_same( 2, $r['data']['flxPaymentReceipts']['total'] ?? null, 'receipts: listed', $r['errors'] ?? null );
$r = flxpos_t_op( 'FlxPaymentReceipts', array(), $sub );
flxt_ok( empty( $r['data']['flxPaymentReceipts'] ), 'receipts: closed to a subscriber' );

// Matching: a package offers an open record; the rule suggestion is a draft until merged.
$cand = static function ( $list ) {
	$list[] = array( 'type' => 'test', 'id' => 9, 'label' => 'Test #9', 'amount' => 1250.5, 'currency' => 'TRY', 'party' => 'Ali', 'date' => current_time( 'Y-m-d' ), 'refs' => array( 'T-9' ) );
	return $list;
};
add_filter( 'flxpay_match_candidates', $cand, 10, 1 );
flxt_same( 1, FLXPAY_Match::run( $mid ), 'match: one draft suggestion' );
$r  = flxpos_t_op( 'FlxPaymentMatches', array(), $admin );
$mx = $r['data']['flxPaymentMatches']['nodes'][0] ?? array();
flxt_ok( 'test' === ( $mx['targetType'] ?? '' ) && 'draft' === ( $mx['status'] ?? '' ) && ( $mx['score'] ?? 0 ) >= 40 && count( (array) ( $mx['reasons'] ?? array() ) ) >= 2, 'match: listed as a draft with its reasons', $r );
$r = flxpos_t_op( 'FlxPaymentMatchDecide', array( 'input' => array( 'id' => (int) ( $mx['databaseId'] ?? 0 ), 'decision' => 'yes' ) ), $admin );
flxt_ok( ! empty( $r['data']['flxPaymentMatchDecide']['errors'] ), 'match: yes without a question → error' );
$r = flxpos_t_op( 'FlxPaymentMatchDecide', array( 'input' => array( 'id' => (int) ( $mx['databaseId'] ?? 0 ), 'decision' => 'accept' ) ), $sub );
flxt_ok( ! empty( $r['data']['flxPaymentMatchDecide']['errors'] ) || ! empty( $r['errors'] ), 'match: a subscriber cannot merge' );
$r = flxpos_t_op( 'FlxPaymentMatchDecide', array( 'input' => array( 'id' => (int) ( $mx['databaseId'] ?? 0 ), 'decision' => 'accept' ) ), $admin );
flxt_same( array(), $r['data']['flxPaymentMatchDecide']['errors'] ?? null, 'match: merged' );
$mv = FLXPAY_Moves::get( $mid );
flxt_ok( 'test' === ( $mv['link_type'] ?? '' ) && 9 === (int) ( $mv['link_id'] ?? 0 ), 'match: the move now belongs to the record' );
flxt_same( 0, FLXPAY_Match::run( $mid ), 'match: a merged payment is not suggested again' );
remove_filter( 'flxpay_match_candidates', $cand, 10 );

$r = flxpos_t_op( 'FlxPaymentAccountDelete', array( 'input' => array( 'id' => $id ) ), $admin );
flxt_ok( str_contains( (string) ( $r['data']['flxPaymentAccountDelete']['message'] ?? '' ), '' ) && null !== FLXPAY_Accounts::get( $id ), 'moves: an account with moves is switched off, not deleted' );

// Delete.
foreach ( array( $id, $sid ) as $x ) {
	$r = flxpos_t_op( 'FlxPaymentAccountDelete', array( 'input' => array( 'id' => $x ) ), $admin );
	flxt_same( array(), $r['data']['flxPaymentAccountDelete']['errors'] ?? null, 'ledger delete: account ' . $x . ' removed' );
}

// Shared IBAN: one account, more than one owner.
$u1   = (int) wp_insert_user( array( 'user_login' => 'flxpay_co1', 'user_pass' => wp_generate_password(), 'display_name' => 'Ortak Bir', 'role' => 'subscriber' ) );
$u2   = (int) wp_insert_user( array( 'user_login' => 'flxpay_co2', 'user_pass' => wp_generate_password(), 'display_name' => 'Ortak Iki', 'role' => 'subscriber' ) );
$co   = 'TR330006100519786457841326';
update_user_meta( $u1, 'flx_iban', $co );
update_user_meta( $u2, 'flx_iban', $co );
$coa  = FLXPAY_Accounts::by_iban( $co );
flxt_ok( is_array( $coa ) && $u1 === (int) $coa['owner_id'], 'co-owner: the first user owns the account' );
flxt_same( array( $u1, $u2 ), FLXPAY_Accounts::user_owners( (array) $coa ), 'co-owner: the second user co-owns the same account' );
flxt_ok( str_contains( FLXPAY_Accounts::owner_name( (array) $coa ), 'Ortak Iki' ), 'co-owner: owner name lists both' );
flxt_ok( isset( FLXPAY_Accounts::all( array( 'owner_type' => 'user', 'owner_id' => $u2 ) )[ (int) $coa['id'] ] ), 'co-owner: listed among the second user\'s accounts' );
flxt_same( array( $u1, $u2 ), FLXPAY_Match::staffs_of( array( 'party_iban' => $co ) ), 'co-owner: money from the shared IBAN counts for both staff' );
update_user_meta( $u2, 'flx_iban', '' );
flxt_same( array( $u1 ), FLXPAY_Accounts::user_owners( (array) $coa ), 'co-owner: clearing the IBAN drops the co-ownership' );
FLXPAY_Accounts::delete( (int) $coa['id'] );
wp_delete_user( $u1 );
wp_delete_user( $u2 );

wp_delete_user( $sub );
flxt_done();
