<?php
/**
 * Accounts to and from Excel: download every account, download an empty template, upload a filled file.
 *
 * An upload is read first and every row is checked before anything is written (preview); the second call
 * writes the rows that passed. Checks: the IBAN is valid and belongs to one account only (in the file and
 * on the site), the staff member exists (e-mail, user name or name), an organization or partner is matched by
 * its name whatever the case and accents, and made when it does not exist yet (Flux Donate), a person has
 * one cash account per currency. A row whose IBAN (or cash account) already exists updates that account.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Accounts_Import {

	/**
	 * Columns: key => [header, width, aliases (folded)].
	 *
	 * @return array<string,array{0:string,1:int,2:string[]}>
	 */
	public static function columns() {
		return array(
			'kind'       => array( __( 'Tür', 'flx-payment' ), 16, array( 'tur', 'turu', 'hesap turu', 'type', 'kind' ) ),
			'name'       => array( __( 'Ad', 'flx-payment' ), 28, array( 'ad', 'adi', 'hesap adi', 'name', 'account' ) ),
			'currency'   => array( __( 'Para birimi', 'flx-payment' ), 10, array( 'para birimi', 'doviz', 'birim', 'currency' ) ),
			'iban'       => array( 'IBAN', 34, array( 'iban', 'hesap no', 'hesap numarasi' ) ),
			'bank'       => array( __( 'Banka', 'flx-payment' ), 20, array( 'banka', 'banka adi', 'bank' ) ),
			'holder'     => array( __( 'Hesap sahibi', 'flx-payment' ), 26, array( 'hesap sahibi', 'alici', 'alici adi', 'holder', 'account holder' ) ),
			'owner_type' => array( __( 'Sahip türü', 'flx-payment' ), 22, array( 'sahip turu', 'kimin', 'owner type' ) ),
			'owner'      => array( __( 'Sahip', 'flx-payment' ), 28, array( 'sahip', 'sahibi', 'kurum', 'personel', 'owner' ) ),
			'opening'    => array( __( 'Açılış bakiyesi', 'flx-payment' ), 16, array( 'acilis bakiyesi', 'acilis', 'bakiye', 'opening balance', 'opening' ) ),
			'opening_at' => array( __( 'Açılış tarihi', 'flx-payment' ), 14, array( 'acilis tarihi', 'tarih', 'opening date' ) ),
			'active'     => array( __( 'Durum', 'flx-payment' ), 10, array( 'durum', 'aktif', 'status', 'active' ) ),
			'note'       => array( __( 'Not', 'flx-payment' ), 30, array( 'not', 'aciklama', 'note' ) ),
		);
	}

	/**
	 * The xlsx file: every account, or an empty template with two example rows.
	 *
	 * @return array{filename:string,data:string}|WP_Error data is base64.
	 */
	public static function sheet( $template ) {
		$cols = self::columns();
		$head = array();
		foreach ( $cols as $c ) {
			$head[] = array( $c[0], $c[1] );
		}
		$kinds  = FLXPAY_Accounts::kinds();
		$owners = FLXPAY_Accounts::owner_types();
		$rows   = array();
		if ( $template ) {
			$rows[] = array( $kinds['bank'], '', 'TRY', 'TR00 0000 0000 0000 0000 0000 00', __( 'Banka adı', 'flx-payment' ), __( 'Hesaptaki ad', 'flx-payment' ), $owners['site'], '', '0', '', __( 'Aktif', 'flx-payment' ), __( 'Bu örnek satırı değiştirin', 'flx-payment' ) );
			$rows[] = array( $kinds['cash'], '', 'EUR', '', '', '', $owners['user'], __( 'personelin e-postası ya da adı', 'flx-payment' ), '0', '', __( 'Aktif', 'flx-payment' ), '' );
			$rows[] = array( $kinds['bank'], '', 'USD', '', '', '', __( 'Kurum', 'flx-payment' ), __( 'Kurum adı (yoksa oluşturulur)', 'flx-payment' ), '', '', '', '' );
		} else {
			foreach ( FLXPAY_Accounts::all() as $a ) {
				$owner = '';
				if ( 'user' === $a['owner_type'] ) {
					$u     = get_userdata( (int) $a['owner_id'] );
					$owner = $u ? (string) $u->user_email : '';
				} elseif ( 'partner' === $a['owner_type'] ) {
					$owner = FLXPAY_Accounts::partner_name( (int) $a['owner_id'] );
				}
				$rows[] = array(
					$kinds[ $a['kind'] ] ?? $a['kind'],
					(string) $a['name'],
					(string) $a['currency'],
					'' !== (string) $a['iban'] ? FLXPAY_Accounts::iban_display( (string) $a['iban'] ) : '',
					(string) $a['bank'],
					(string) $a['holder'],
					$owners[ $a['owner_type'] ] ?? $a['owner_type'],
					$owner,
					0.0 !== (float) $a['opening'] ? rtrim( rtrim( number_format( (float) $a['opening'], 4, '.', '' ), '0' ), '.' ) : '',
					$a['opening_at'] ? (string) $a['opening_at'] : '',
					(int) $a['active'] ? __( 'Aktif', 'flx-payment' ) : __( 'Pasif', 'flx-payment' ),
					(string) $a['note'],
				);
			}
		}
		$bytes = FLXPAY_Sheet::bytes( __( 'Hesaplar', 'flx-payment' ), $head, $rows );
		if ( is_wp_error( $bytes ) ) {
			return $bytes;
		}
		return array(
			'filename' => ( $template ? 'accounts-template' : 'accounts-' . wp_date( 'Y-m-d' ) ) . '.xlsx',
			'data'     => base64_encode( $bytes ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode
		);
	}

	/** A text of a cell → a value of the list (label in any language, or the key). */
	private static function pick( $text, array $labels, array $extra = array() ) {
		$f = flxpay_fold( $text );
		if ( '' === $f ) {
			return '';
		}
		foreach ( $labels as $k => $l ) {
			if ( flxpay_fold( $l ) === $f || $k === $f ) {
				return (string) $k;
			}
		}
		foreach ( $extra as $k => $words ) {
			foreach ( $words as $w ) {
				if ( $w === $f ) {
					return (string) $k;
				}
			}
		}
		return null;
	}

	/** A staff member from an e-mail, a user name or a full name (only when one person has it). */
	private static function find_user( $v ) {
		$v = trim( (string) $v );
		if ( '' === $v ) {
			return null;
		}
		if ( ctype_digit( $v ) && get_userdata( (int) $v ) ) {
			return get_userdata( (int) $v );
		}
		$u = is_email( $v ) ? get_user_by( 'email', $v ) : get_user_by( 'login', $v );
		if ( $u ) {
			return $u;
		}
		$f     = flxpay_fold( $v );
		$found = array();
		foreach ( get_users( array( 'fields' => array( 'ID', 'display_name' ), 'number' => 3000 ) ) as $x ) {
			if ( flxpay_fold( $x->display_name ) === $f ) {
				$found[] = (int) $x->ID;
			}
		}
		return 1 === count( $found ) ? get_userdata( $found[0] ) : ( count( $found ) > 1 ? false : null );
	}

	/**
	 * Read an uploaded file; with $apply, write the rows that passed.
	 *
	 * @param string $bytes Raw file.
	 * @param string $name  File name (its extension picks the reader).
	 * @return array{rows:array<int,array<string,mixed>>,counts:array<string,int>,applied:bool}|WP_Error
	 */
	public static function run( $bytes, $name, $apply ) {
		$rows = FLXPAY_Sheet::read_bytes( $bytes, $name );
		if ( is_wp_error( $rows ) ) {
			return $rows;
		}
		if ( count( $rows ) < 2 ) {
			return new WP_Error( 'flxpay_import', __( 'Dosyada başlığın altında satır yok.', 'flx-payment' ) );
		}
		/* Header → columns, by the header texts of any language or their aliases. */
		$map  = array();
		$cols = self::columns();
		foreach ( (array) array_shift( $rows ) as $i => $h ) {
			$f = flxpay_fold( $h );
			foreach ( $cols as $k => $c ) {
				if ( ! isset( $map[ $k ] ) && ( flxpay_fold( $c[0] ) === $f || in_array( $f, $c[2], true ) ) ) {
					$map[ $k ] = (int) $i;
					break;
				}
			}
		}
		if ( ! isset( $map['kind'] ) && ! isset( $map['iban'] ) ) {
			return new WP_Error( 'flxpay_import', __( 'Başlık satırı tanınmadı; şablondan başlayın.', 'flx-payment' ) );
		}
		$kinds  = FLXPAY_Accounts::kinds();
		$owners = FLXPAY_Accounts::owner_types();
		$out    = array();
		$seen   = array();
		$counts = array( 'new' => 0, 'update' => 0, 'same' => 0, 'error' => 0 );
		$made   = array(); // partners made in this run: folded name => id
		foreach ( $rows as $n => $r ) {
			$cell = static fn( $k ) => isset( $map[ $k ] ) ? trim( (string) ( $r[ $map[ $k ] ] ?? '' ) ) : '';
			$line = $n + 2;
			$res  = array(
				'line'    => $line,
				'action'  => 'error',
				'name'    => $cell( 'name' ),
				'kind'    => '',
				'iban'    => '',
				'owner'   => '',
				'message' => '',
			);
			$iban = FLXPAY_Accounts::iban_clean( $cell( 'iban' ) );
			$kind = self::pick( $cell( 'kind' ), $kinds, array( 'bank' => array( 'banka', 'iban', 'havale' ), 'cash' => array( 'nakit', 'kasa' ), 'pos' => array( 'pos', 'sanal pos', 'kart' ), 'gold' => array( 'altin' ) ) );
			$kind = '' === $kind ? ( '' !== $iban ? 'bank' : null ) : $kind;
			if ( null === $kind ) {
				/* translators: %s: cell text */
				$res['message'] = sprintf( __( 'Bilinmeyen tür "%s".', 'flx-payment' ), $cell( 'kind' ) );
				$out[]          = $res;
				++$counts['error'];
				continue;
			}
			$res['kind'] = $kinds[ $kind ];
			$res['iban'] = '' !== $iban ? FLXPAY_Accounts::iban_display( $iban ) : '';
			if ( '' !== $iban && isset( $seen[ $iban ] ) ) {
				/* translators: %d: row number */
				$res['message'] = sprintf( __( 'Aynı IBAN %d. satırda da var.', 'flx-payment' ), $seen[ $iban ] );
				$out[]          = $res;
				++$counts['error'];
				continue;
			}
			if ( '' !== $iban ) {
				$seen[ $iban ] = $line;
			}
			/* Owner. */
			$ot_text  = $cell( 'owner_type' );
			$ot_fold  = flxpay_fold( $ot_text );
			$ot       = self::pick( $ot_text, $owners, array( 'site' => array( 'ana hesap', 'site', 'dernek', 'vakif' ), 'user' => array( 'personel', 'calisan', 'staff' ), 'partner' => array( 'kurum', 'is ortagi', 'organization', 'partner', 'uygulama yeri' ) ) );
			$ot       = '' === $ot ? ( '' !== $cell( 'owner' ) ? 'user' : 'site' ) : $ot;
			$owner_id = 0;
			$msg      = array();
			if ( null === $ot ) {
				/* translators: %s: cell text */
				$res['message'] = sprintf( __( 'Bilinmeyen sahip türü "%s".', 'flx-payment' ), $ot_text );
				$out[]          = $res;
				++$counts['error'];
				continue;
			}
			if ( 'user' === $ot ) {
				$u = self::find_user( $cell( 'owner' ) );
				if ( ! $u ) {
					$res['message'] = false === $u
						/* translators: %s: name */
						? sprintf( __( '"%s" adında birden çok kullanıcı var; e-posta adresini yazın.', 'flx-payment' ), $cell( 'owner' ) )
						/* translators: %s: cell text */
						: sprintf( __( '"%s" adında kullanıcı yok; önce personeli ekleyin ya da e-postasını yazın.', 'flx-payment' ), $cell( 'owner' ) );
					$out[] = $res;
					++$counts['error'];
					continue;
				}
				$owner_id     = (int) $u->ID;
				$res['owner'] = (string) $u->display_name;
			} elseif ( 'partner' === $ot ) {
				$pname = $cell( 'owner' );
				if ( '' === $pname ) {
					$res['message'] = __( 'Kurumun ya da iş ortağının adını yazın.', 'flx-payment' );
					$out[]          = $res;
					++$counts['error'];
					continue;
				}
				if ( ! class_exists( 'FLXB_Partners' ) ) {
					$res['message'] = __( 'Kurum ve iş ortakları için Flux Donate gerekli.', 'flx-payment' );
					$out[]          = $res;
					++$counts['error'];
					continue;
				}
				$p = FLXB_Partners::find( $pname );
				if ( $p ) {
					$owner_id     = (int) $p['id'];
					$res['owner'] = (string) $p['name'];
				} elseif ( isset( $made[ flxpay_fold( $pname ) ] ) ) {
					$owner_id     = $made[ flxpay_fold( $pname ) ];
					$res['owner'] = $pname;
				} else {
					$service      = false !== strpos( $ot_fold, 'ortag' ) || false !== strpos( $ot_fold, 'uygulama' ) || 'partner' === $ot_fold;
					$res['owner'] = $pname;
					/* translators: %s: organization name */
					$msg[] = sprintf( __( 'Yeni kurum oluşturulacak: "%s".', 'flx-payment' ), $pname );
					if ( $apply ) {
						$pid = FLXB_Partners::save(
							array(
								'name'       => $pname,
								'is_source'  => $service ? 0 : 1,
								'is_service' => $service ? 1 : 0,
							)
						);
						if ( is_wp_error( $pid ) ) {
							$res['message'] = $pid->get_error_message();
							$out[]          = $res;
							++$counts['error'];
							continue;
						}
						$owner_id                             = (int) $pid;
						$made[ flxpay_fold( $pname ) ] = $owner_id;
					} else {
						$made[ flxpay_fold( $pname ) ] = 0;
					}
				}
			} else {
				$res['owner'] = $owners['site'];
			}
			$defs = FLXPAY_Accounts::kind_defs();
			$cur  = strtoupper( preg_replace( '/[^A-Za-z]/', '', $cell( 'currency' ) ) );
			$cur  = '' !== $defs[ $kind ]['unit'] ? $defs[ $kind ]['unit'] : ( 'TL' === $cur ? 'TRY' : $cur );
			$act = flxpay_fold( $cell( 'active' ) );
			$d   = array(
				'kind'       => $kind,
				'name'       => $cell( 'name' ),
				'currency'   => '' !== $cur ? $cur : flxpay_currency(),
				'iban'       => $iban,
				'bank'       => $cell( 'bank' ),
				'holder'     => $cell( 'holder' ),
				'owner_type' => $ot,
				'owner_id'   => $owner_id,
				'opening'    => str_replace( array( ' ', ',' ), array( '', '.' ), $cell( 'opening' ) ),
				'opening_at' => flxpay_date( $cell( 'opening_at' ) ),
				'active'     => in_array( $act, array( 'pasif', 'passive', 'kapali', 'hayir', 'no', '0', 'inactive' ), true ) ? 0 : 1,
				'note'       => $cell( 'note' ),
			);
			/* The account this row is: the same IBAN, else the person's cash account in that currency. */
			$have = '' !== $iban ? FLXPAY_Accounts::by_iban( $iban ) : null;
			if ( ! $have && 'cash' === $kind && 'site' !== $ot && $owner_id ) {
				$have = FLXPAY_Accounts::find_one( array( 'kind' => 'cash', 'owner_type' => $ot, 'owner_id' => $owner_id, 'currency' => $d['currency'] ) );
			}
			if ( ! $have && '' !== $d['name'] && '' === $iban ) {
				foreach ( FLXPAY_Accounts::all( array( 'kind' => $kind, 'owner_type' => $ot ) ) as $a ) {
					if ( (int) $a['owner_id'] === $owner_id && flxpay_fold( $a['name'] ) === flxpay_fold( $d['name'] ) ) {
						$have = $a;
						break;
					}
				}
			}
			if ( $have && ( (string) $have['owner_type'] !== $ot || ( $owner_id && (int) $have['owner_id'] !== $owner_id ) ) ) {
				/* translators: 1: account name, 2: its owner */
				$res['message'] = sprintf( __( 'Bu IBAN zaten %2$s sahibinin "%1$s" hesabı; bir IBAN yalnız bir hesaba ait olur.', 'flx-payment' ), (string) $have['name'], FLXPAY_Accounts::owner_name( $have ) );
				$out[]          = $res;
				++$counts['error'];
				continue;
			}
			if ( $have ) {
				/* Empty cells keep what is there. */
				foreach ( array( 'name', 'bank', 'holder', 'note', 'opening', 'opening_at' ) as $k ) {
					if ( '' === (string) $d[ $k ] ) {
						unset( $d[ $k ] );
					}
				}
				if ( '' === $cell( 'currency' ) ) {
					unset( $d['currency'] );
				}
				if ( '' === $cell( 'active' ) ) {
					unset( $d['active'] );
				}
				$same = true;
				foreach ( $d as $k => $v ) {
					$cur_v = 'opening' === $k ? (float) $have[ $k ] : (string) $have[ $k ];
					$new_v = 'opening' === $k ? (float) $v : (string) $v;
					if ( 'owner_id' === $k ? (int) $have[ $k ] !== (int) $v : $cur_v != $new_v ) { // phpcs:ignore Universal.Operators.StrictComparisons
						$same = false;
						break;
					}
				}
				$res['name'] = (string) $have['name'];
				if ( $same ) {
					$res['action']  = 'same';
					$res['message'] = __( 'Değişiklik yok.', 'flx-payment' );
					$out[]          = $res;
					++$counts['same'];
					continue;
				}
			}
			/* Check the row by saving into nothing: the same rules as the screen. */
			$err = self::check( $d, $have ? (int) $have['id'] : 0 );
			if ( '' !== $err ) {
				$res['message'] = $err;
				$out[]          = $res;
				++$counts['error'];
				continue;
			}
			$res['action'] = $have ? 'update' : 'new';
			if ( $apply ) {
				if ( 'partner' === $ot && ! $owner_id ) {
					$res['action']  = 'error';
					$res['message'] = __( 'Kurum oluşturulamadı.', 'flx-payment' );
					$out[]          = $res;
					++$counts['error'];
					continue;
				}
				$id = FLXPAY_Accounts::save( $d, $have ? (int) $have['id'] : 0 );
				if ( is_wp_error( $id ) ) {
					$res['action']  = 'error';
					$res['message'] = $id->get_error_message();
					$out[]          = $res;
					++$counts['error'];
					continue;
				}
				$res['name'] = (string) ( FLXPAY_Accounts::get( (int) $id )['name'] ?? $res['name'] );
			}
			$res['message'] = implode( ' ', $msg );
			$out[]          = $res;
			++$counts[ $res['action'] ];
		}
		return array(
			'rows'    => $out,
			'counts'  => $counts,
			'applied' => (bool) $apply,
		);
	}

	/** The checks FLXPAY_Accounts::save() runs, without writing. '' = fine. */
	private static function check( array $d, $id ) {
		$iban = (string) ( $d['iban'] ?? '' );
		$kind = (string) ( $d['kind'] ?? '' );
		$defs = FLXPAY_Accounts::kind_defs();
		if ( isset( $defs[ $kind ] ) && ! $defs[ $kind ]['active'] && ! $id ) {
			/* translators: %s: kind */
			return sprintf( __( '"%s" türü kapalı; Hesap türleri\'nden açın.', 'flx-payment' ), $defs[ $kind ]['label'] );
		}
		if ( '' !== $iban && ! FLXPAY_Accounts::iban_valid( $iban ) ) {
			/* translators: %s: IBAN */
			return sprintf( __( '%s IBAN\'ı geçerli değil; rakamları kontrol edin.', 'flx-payment' ), FLXPAY_Accounts::iban_display( $iban ) );
		}
		if ( '' === $iban && ! empty( $defs[ $kind ]['iban'] ) && ! $id ) {
			/* translators: %s: kind */
			return sprintf( __( '%s için IBAN yazın.', 'flx-payment' ), $defs[ $kind ]['label'] );
		}
		$cur = (string) ( $d['currency'] ?? '' );
		if ( '' !== $cur && ! preg_match( '/^[A-Z]{3,8}$/', $cur ) ) {
			/* translators: %s: currency */
			return sprintf( __( 'Bilinmeyen para birimi "%s"; TRY, EUR, USD, XAU (altın)… kullanın.', 'flx-payment' ), $cur );
		}
		return '';
	}
}
