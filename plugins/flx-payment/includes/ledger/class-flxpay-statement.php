<?php
/**
 * Banka ekstresi yükleme: internet şubesinden inen dosya (.xls, .xlsx, .csv, HTML tablo) okunur, banka düzeni tanınır
 * (FLXPAY_Statement_Layouts), her satır önce önizlenir, onaydan sonra seçilen hesaba hareket olarak yazılır.
 *
 * - Giriş (+) gelir, çıkış (−) gider olur; açıklamadan gönderen adı, gönderen IBAN'ı ve bankanın FAST/EFT referansı
 *   okunur (banka işlem no).
 * - Aynı satır ikinci kez yazılmaz: uniq = stmt:<hesap>:<satırın izi>; aynı banka işlem no'su olan hareket varsa
 *   satır "zaten var" sayılır.
 * - Hesap seçilmezse dosyanın başındaki IBAN'la bulunur.
 * - Yazılan gelirler eşleştirmeye gider (FLXPAY_Match).
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/class-flxpay-moves.php';

final class FLXPAY_Statement {

	const MAX_BYTES = 5242880;

	/** @return array<string,string> */
	public static function status_labels() {
		return array(
			'new'   => __( 'Yeni', 'flx-payment' ),
			'same'  => __( 'Zaten var', 'flx-payment' ),
			'error' => __( 'Hatalı', 'flx-payment' ),
		);
	}

	/** @return array<int,array{value:string,label:string}> */
	public static function banks() {
		$out = array();
		foreach ( FLXPAY_Statement_Layouts::all() as $id => $l ) {
			$out[] = array(
				'value' => (string) $id,
				'label' => (string) $l['name'],
			);
		}
		return $out;
	}

	/**
	 * Dosyayı okur, satırları denetler; $apply ise yeni satırları yazar.
	 *
	 * @param string $bytes   Dosya içeriği.
	 * @param string $name    Dosya adı.
	 * @param int    $account Hesap; 0 = dosyadaki IBAN'dan.
	 * @param string $bank    Düzen; '' = içerikten tanı.
	 * @param bool   $apply   Yaz.
	 * @return array<string,mixed>|WP_Error
	 */
	public static function run( $bytes, $name, $account, $bank, $apply ) {
		if ( strlen( (string) $bytes ) > self::MAX_BYTES ) {
			return new WP_Error( 'flxpay_statement', __( 'Dosya 5 MB\'tan büyük.', 'flx-payment' ) );
		}
		$ext = strtolower( pathinfo( (string) $name, PATHINFO_EXTENSION ) );
		if ( ! in_array( $ext, array( 'xls', 'xlsx', 'csv', 'txt', 'htm', 'html' ), true ) ) {
			return new WP_Error( 'flxpay_statement', __( 'Ekstre .xls, .xlsx ya da .csv olmalı.', 'flx-payment' ) );
		}
		$file = FLXPAY_Sheet::temp( 'flxpay-statement.' . $ext );
		file_put_contents( $file, (string) $bytes ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$rows = FLXPAY_Statement_Sheet::read( $file, (string) $name );
		wp_delete_file( $file );
		if ( is_wp_error( $rows ) ) {
			return $rows;
		}
		$p = FLXPAY_Statement_Layouts::parse( (array) $rows, (string) $bank );
		if ( is_wp_error( $p ) ) {
			return $p;
		}
		$acc = (int) $account ? FLXPAY_Accounts::get( (int) $account ) : null;
		if ( ! $acc && '' !== (string) $p['iban'] ) {
			$acc = FLXPAY_Accounts::by_iban( (string) $p['iban'] );
		}
		if ( ! $acc ) {
			return new WP_Error(
				'flxpay_statement',
				'' !== (string) $p['iban']
					/* translators: %s: IBAN */
					? sprintf( __( 'Dosyadaki IBAN (%s) hiçbir hesapta yok; önce hesabı ekleyin ya da hesabı seçin.', 'flx-payment' ), FLXPAY_Accounts::iban_display( (string) $p['iban'] ) )
					: __( 'Ekstrenin hangi hesaba ait olduğunu seçin.', 'flx-payment' ),
				array( 'field' => 'account' )
			);
		}
		if ( '' !== (string) $p['iban'] && '' !== (string) $acc['iban'] && FLXPAY_Accounts::iban_clean( (string) $acc['iban'] ) !== (string) $p['iban'] ) {
			/* translators: 1: IBAN in the file, 2: account name */
			return new WP_Error( 'flxpay_statement', sprintf( __( 'Dosyadaki IBAN (%1$s) "%2$s" hesabının değil.', 'flx-payment' ), FLXPAY_Accounts::iban_display( (string) $p['iban'] ), (string) $acc['name'] ), array( 'field' => 'account' ) );
		}
		$labels = self::status_labels();
		$out    = array();
		$counts = array(
			'new'   => 0,
			'same'  => 0,
			'error' => 0,
		);
		foreach ( (array) $p['items'] as $it ) {
			$x    = FLXPAY_Statement_Layouts::explain( (string) $it['desc'] );
			$ref  = '' !== (string) $it['ref'] ? (string) $it['ref'] : $x['ref'];
			$uniq = 'stmt:' . (int) $acc['id'] . ':' . substr( sha1( implode( '|', array( $it['date'], $it['time'], $it['amount'], $ref, $it['desc'] ) ) ), 0, 24 );
			$cur  = (string) $it['currency'];
			$st   = 'new';
			$msg  = '';
			if ( 0.0 === (float) $it['amount'] ) {
				$st  = 'error';
				$msg = __( 'Tutar sıfır.', 'flx-payment' );
			} elseif ( '' !== $cur && 'TRY' !== $cur && $cur !== (string) $acc['currency'] ) {
				$st = 'error';
				/* translators: 1: row currency, 2: account currency */
				$msg = sprintf( __( 'Satırın birimi %1$s, hesabın %2$s.', 'flx-payment' ), $cur, (string) $acc['currency'] );
			} elseif ( FLXPAY_Moves::by_uniq( $uniq ) ) {
				$st = 'same';
			} elseif ( '' !== $ref && FLXPAY_Moves::by_bank_ref( $ref ) ) {
				$st = 'same';
				/* translators: %s: bank transaction number */
				$msg = sprintf( __( 'Banka işlem no %s başka bir harekette.', 'flx-payment' ), $ref );
			}
			$id = 0;
			if ( $apply && 'new' === $st ) {
				$in = (float) $it['amount'] > 0;
				$r  = flxpay_record_move(
					array(
						'uniq'         => $uniq,
						'kind'         => $in ? 'in' : 'out',
						'to_account'   => $in ? (int) $acc['id'] : 0,
						'from_account' => $in ? 0 : (int) $acc['id'],
						'amount'       => abs( (float) $it['amount'] ),
						'date'         => (string) $it['date'],
						'bank_ref'     => $ref,
						'party'        => $x['party'],
						'party_iban'   => $x['iban'],
						'note'         => (string) $it['desc'],
						'status'       => 'confirmed',
					)
				);
				if ( is_wp_error( $r ) ) {
					$st  = 'flxpay_move_dup' === $r->get_error_code() ? 'same' : 'error';
					$msg = $r->get_error_message();
				} else {
					$id = (int) $r;
				}
			}
			++$counts[ $st ];
			$out[] = array(
				'row'         => (int) $it['row'],
				'date'        => (string) $it['date'] . ( '' !== (string) $it['time'] ? ' ' . $it['time'] : '' ),
				'amountLabel' => ( (float) $it['amount'] > 0 ? '+' : '−' ) . FLXPAY_Accounts::money( abs( (float) $it['amount'] ), (string) $acc['currency'] ),
				'party'       => $x['party'],
				'partyIban'   => FLXPAY_Accounts::iban_display( $x['iban'] ),
				'bankRef'     => $ref,
				'description' => (string) $it['desc'],
				'status'      => $st,
				'statusLabel' => (string) $labels[ $st ],
				'message'     => $msg,
				'moveId'      => $id,
			);
		}
		return array(
			'applied'     => (bool) $apply,
			'bank'        => (string) $p['bank'],
			'bankLabel'   => FLXPAY_Statement_Layouts::name( (string) $p['bank'] ),
			'account'     => (int) $acc['id'],
			'accountName' => (string) $acc['name'],
			'created'     => $counts['new'],
			'same'        => $counts['same'],
			'failed'      => $counts['error'],
			'rows'        => $out,
		);
	}
}
