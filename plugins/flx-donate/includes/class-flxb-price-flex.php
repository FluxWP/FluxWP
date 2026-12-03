<?php
/**
 * Flux Donate 2.61.0: starting prices and extra gifts on a donation type.
 *
 * Type meta:
 * - `price_from` (bool): the option prices are starting prices. A higher unit price may be given
 *   (e.g. 6,000 → 7,000 per unit); a lower one is refused. Recorded as donation meta
 *   `price_up` { base, price } and the column `price_up` ((price − base) × quantity).
 * - `extras` (list of { key, label, i18n: { lang: label } }): extra gifts that can be added to an
 *   order of this type with their own amount (e.g. "Zakat 1,000"). Recorded as donation meta
 *   `extras` [ { key, label, amount } ] and the column `extra_amount`; the donation amount includes
 *   them, its items (tracked records) do not.
 *
 * Both are set in the type editor ("Price and extra gifts" card) or by a preset, and used by every
 * channel that records a gift (Add donation, Flux Chat assistant and staff). Reports: metrics
 * `extra` and `price_up` (report "Extra gifts and above starting price").
 *
 * GPL v2 or later.
 *
 * @package FLX_Bagis
 */

defined( 'ABSPATH' ) || exit;

class FLXB_Price_Flex {

	public static function init() {
		add_action( 'flxb_type_fields', array( __CLASS__, 'card' ), 15 );
		add_filter( 'flxb_type_meta_clean', array( __CLASS__, 'clean_meta' ), 10, 2 );
	}

	/** Are this type's option prices starting prices? */
	public static function on( $type ) {
		return is_array( $type ) && ! empty( FLXB_Types::meta( $type, 'price_from', false ) );
	}

	/**
	 * Extra gifts this type allows: key => label (in $lang when translated).
	 *
	 * @return array<string,string>
	 */
	public static function extras( $type, $lang = '' ) {
		$out  = array();
		$lang = strtolower( substr( (string) $lang, 0, 2 ) );
		foreach ( (array) ( is_array( $type ) ? FLXB_Types::meta( $type, 'extras', array() ) : array() ) as $x ) {
			if ( ! is_array( $x ) || '' === (string) ( $x['key'] ?? '' ) ) {
				continue;
			}
			$label = (string) ( $x['label'] ?? $x['key'] );
			if ( '' !== $lang && ! empty( $x['i18n'][ $lang ] ) ) {
				$label = (string) $x['i18n'][ $lang ];
			}
			$out[ (string) $x['key'] ] = $label;
		}
		return $out;
	}

	/**
	 * The unit price to charge: the option's price, or a higher one on a starting-price type.
	 *
	 * @param array      $type     Type.
	 * @param array      $opt      Option.
	 * @param string     $currency Currency ('' = the type's).
	 * @param float|null $given    Asked unit price; null/0 = the option's.
	 * @return array{unit: float, base: float}|WP_Error
	 */
	public static function unit_price( array $type, array $opt, $currency = '', $given = null ) {
		$cur  = '' === (string) $currency ? (string) $type['currency'] : (string) $currency;
		$base = (float) FLXB_Types::option_price( $type, $opt, $cur );
		$want = null === $given ? 0.0 : round( (float) $given, 2 );
		if ( $want <= 0 || abs( $want - $base ) < 0.005 ) {
			return array( 'unit' => $base, 'base' => $base );
		}
		if ( ! self::on( $type ) ) {
			/* translators: %s: unit price */
			return new WP_Error( 'flxb_price', sprintf( __( 'The unit price of this option is fixed: %s.', 'flx-donate' ), flxb_money( $base, $cur ) ) );
		}
		if ( $want < $base ) {
			/* translators: %s: starting price */
			return new WP_Error( 'flxb_price', sprintf( __( 'The unit price cannot be below the starting price of %s.', 'flx-donate' ), flxb_money( $base, $cur ) ) );
		}
		return array( 'unit' => $want, 'base' => $base );
	}

	/**
	 * Clean extra gifts asked for an order of this type.
	 *
	 * @param array $type Type.
	 * @param mixed $raw  [ { key (or label), amount } ].
	 * @return array{rows: list<array{key: string, label: string, amount: float}>, total: float}|WP_Error
	 */
	public static function clean_extras( array $type, $raw, $lang = '' ) {
		$rows  = array();
		$total = 0.0;
		if ( ! is_array( $raw ) || ! $raw ) {
			return array( 'rows' => $rows, 'total' => $total );
		}
		$allowed = self::extras( $type, $lang );
		$plain   = self::extras( $type );
		foreach ( $raw as $x ) {
			if ( ! is_array( $x ) ) {
				continue;
			}
			$amount = round( (float) str_replace( ',', '.', (string) ( $x['amount'] ?? 0 ) ), 2 );
			if ( $amount <= 0 ) {
				continue;
			}
			$key = self::find_key( $allowed + $plain, (string) ( $x['key'] ?? ( $x['label'] ?? '' ) ) );
			if ( '' === $key ) {
				return new WP_Error(
					'flxb_extra',
					$allowed
						/* translators: %s: allowed extra gifts */
						? sprintf( __( 'This extra gift is not offered with this donation type. Offered: %s.', 'flx-donate' ), implode( ', ', $allowed ) )
						: __( 'This donation type takes no extra gifts.', 'flx-donate' )
				);
			}
			if ( isset( $rows[ $key ] ) ) {
				$rows[ $key ]['amount'] = round( $rows[ $key ]['amount'] + $amount, 2 );
			} else {
				$rows[ $key ] = array( 'key' => $key, 'label' => $allowed[ $key ] ?? $plain[ $key ], 'amount' => $amount );
			}
			$total += $amount;
		}
		return array( 'rows' => array_values( $rows ), 'total' => round( $total, 2 ) );
	}

	/** Key of an extra gift from its key or label ("Zekât", "zekat", "Zakat"). */
	private static function find_key( array $allowed, $asked ) {
		$asked = trim( (string) $asked );
		if ( '' === $asked ) {
			return 1 === count( $allowed ) ? (string) array_key_first( $allowed ) : '';
		}
		$norm = static function ( $s ) {
			return sanitize_key( remove_accents( mb_strtolower( (string) $s ) ) );
		};
		$a = $norm( $asked );
		foreach ( $allowed as $k => $label ) {
			if ( $a === $norm( $k ) || $a === $norm( $label ) ) {
				return (string) $k;
			}
		}
		return '';
	}

	/**
	 * Donation meta for a starting price above the base and the extra gifts.
	 *
	 * @param array $extras clean_extras() rows.
	 * @return array<string,mixed>
	 */
	public static function meta_for( $base, $unit, array $extras ) {
		$m = array();
		if ( (float) $unit - (float) $base >= 0.005 ) {
			$m['price_up'] = array(
				'base'  => round( (float) $base, 2 ),
				'price' => round( (float) $unit, 2 ),
			);
		}
		if ( $extras ) {
			$m['extras'] = array_values( $extras );
		}
		return $m;
	}

	/**
	 * Column values from donation meta: extra_amount (sum of the extras) and price_up ((price − base) × quantity).
	 *
	 * @return array{extra_amount: float, price_up: float}
	 */
	public static function columns( $meta, $qty ) {
		$meta  = is_array( $meta ) ? $meta : array();
		$extra = 0.0;
		foreach ( (array) ( $meta['extras'] ?? array() ) as $x ) {
			$extra += is_array( $x ) ? (float) ( $x['amount'] ?? 0 ) : 0;
		}
		$up = 0.0;
		if ( ! empty( $meta['price_up'] ) && is_array( $meta['price_up'] ) ) {
			$up = max( 0, (float) ( $meta['price_up']['price'] ?? 0 ) - (float) ( $meta['price_up']['base'] ?? 0 ) ) * max( 1, (int) $qty );
		}
		return array(
			'extra_amount' => round( $extra, 4 ),
			'price_up'     => round( $up, 4 ),
		);
	}

	/** Write the columns of a donation from its stored meta (after meta was added later, e.g. Add donation). */
	public static function stamp( $donation_id ) {
		$d = FLXB_Donations::get( (int) $donation_id );
		if ( ! $d ) {
			return;
		}
		global $wpdb;
		$wpdb->update( flxb_table( 'donations' ), self::columns( FLXB_Donations::meta( $d ), (int) $d['quantity'] ), array( 'id' => (int) $d['id'] ) );
	}

	/**
	 * Readable lines for the donation page and messages.
	 *
	 * @return list<array{label: string, value: string}>
	 */
	public static function facts( $meta, $currency ) {
		$meta = is_array( $meta ) ? $meta : array();
		$out  = array();
		if ( ! empty( $meta['price_up'] ) && is_array( $meta['price_up'] ) ) {
			$out[] = array(
				'label' => __( 'Unit price', 'flx-donate' ),
				/* translators: 1: unit price, 2: starting price */
				'value' => sprintf( __( '%1$s (starting price %2$s)', 'flx-donate' ), flxb_money( (float) $meta['price_up']['price'], $currency ), flxb_money( (float) $meta['price_up']['base'], $currency ) ),
			);
		}
		foreach ( (array) ( $meta['extras'] ?? array() ) as $x ) {
			if ( is_array( $x ) && (float) ( $x['amount'] ?? 0 ) > 0 ) {
				$out[] = array(
					'label' => __( 'Extra gift', 'flx-donate' ),
					'value' => (string) ( $x['label'] ?? $x['key'] ?? '' ) . ' · ' . flxb_money( (float) $x['amount'], $currency ),
				);
			}
		}
		return $out;
	}

	/** One line: "Zakat 1,000 ₺ · Sadaqah 500 ₺" ('' when none). */
	public static function extras_text( $meta, $currency ) {
		$parts = array();
		foreach ( (array) ( ( is_array( $meta ) ? $meta : array() )['extras'] ?? array() ) as $x ) {
			if ( is_array( $x ) && (float) ( $x['amount'] ?? 0 ) > 0 ) {
				$parts[] = (string) ( $x['label'] ?? $x['key'] ?? '' ) . ' ' . flxb_money( (float) $x['amount'], $currency );
			}
		}
		return implode( ' · ', $parts );
	}

	/* ------------------------------------------------------------------
	 * Type editor
	 * ------------------------------------------------------------------ */

	/** `flxb_type_meta_clean`: price_from (bool) and extras (list, or the editor's text: one per line "Zekât | Zakat"). */
	public static function clean_meta( $out, $m ) {
		$out = (array) $out;
		$m   = (array) $m;
		if ( array_key_exists( 'price_from', $m ) ) {
			$out['price_from'] = ! empty( $m['price_from'] );
		}
		if ( array_key_exists( 'extras_text', $m ) ) {
			$list = array();
			foreach ( preg_split( '/\r\n|\r|\n/', (string) $m['extras_text'] ) as $line ) {
				$bits  = array_map( 'trim', explode( '|', $line ) );
				$label = sanitize_text_field( $bits[0] ?? '' );
				if ( '' === $label ) {
					continue;
				}
				$row = array( 'label' => $label );
				if ( '' !== ( $bits[1] ?? '' ) ) {
					$row['i18n'] = array( 'en' => sanitize_text_field( $bits[1] ) );
				}
				$list[] = $row;
			}
			$m['extras'] = $list;
		}
		if ( array_key_exists( 'extras', $m ) ) {
			$list = array();
			$seen = array();
			foreach ( array_slice( (array) $m['extras'], 0, 10 ) as $x ) {
				if ( ! is_array( $x ) ) {
					continue;
				}
				$label = mb_substr( sanitize_text_field( (string) ( $x['label'] ?? '' ) ), 0, 60 );
				$key   = sanitize_key( remove_accents( mb_strtolower( (string) ( $x['key'] ?? $label ) ) ) );
				if ( '' === $label || '' === $key || isset( $seen[ $key ] ) ) {
					continue;
				}
				$seen[ $key ] = 1;
				$row          = array( 'key' => $key, 'label' => $label );
				foreach ( (array) ( $x['i18n'] ?? array() ) as $lang => $tr ) {
					$lang = strtolower( sanitize_key( (string) $lang ) );
					$tr   = mb_substr( sanitize_text_field( (string) $tr ), 0, 60 );
					if ( preg_match( '/^[a-z]{2,3}$/', $lang ) && '' !== $tr ) {
						$row['i18n'][ $lang ] = $tr;
					}
				}
				$list[] = $row;
			}
			$out['extras'] = $list;
		}
		return $out;
	}

	/** Type editor card (island): starting price switch and the extra gifts. */
	public static function card( $t ) {
		if ( ! is_array( $t ) ) {
			return;
		}
		$text = array();
		foreach ( (array) FLXB_Types::meta( $t, 'extras', array() ) as $x ) {
			if ( is_array( $x ) && '' !== (string) ( $x['label'] ?? '' ) ) {
				$text[] = $x['label'] . ( ! empty( $x['i18n']['en'] ) ? ' | ' . $x['i18n']['en'] : '' );
			}
		}
		echo '<section class="flxb-card"><div class="flxb-card__head"><div><h2 class="flxb-card__title">' . esc_html__( 'Price and extra gifts', 'flx-donate' ) . '</h2><p class="flxb-card__hint">' . esc_html__( 'Used when staff or the WhatsApp assistant record a gift and on Add donation.', 'flx-donate' ) . '</p></div></div><div class="flxb-form">';
		echo '<input type="hidden" name="meta[price_from]" value="0"><label class="flxb-switch"><input type="checkbox" name="meta[price_from]" value="1"' . checked( self::on( $t ), true, false ) . '><span class="flxb-switch__ui" aria-hidden="true"></span>' . esc_html__( 'Option prices are starting prices (a higher unit price may be given)', 'flx-donate' ) . '</label>';
		echo '<p class="flxb-help">' . esc_html__( 'E.g. a starting price of 6,000 may be recorded as 7,000 per unit if the donor wishes; a lower price is refused. The difference is shown on the donation and in the reports.', 'flx-donate' ) . '</p>';
		echo '<div class="flxb-field"><label for="flxb-extras">' . esc_html__( 'Extra gifts', 'flx-donate' ) . '</label><textarea id="flxb-extras" name="meta[extras_text]" rows="3" placeholder="' . esc_attr__( 'Zakat | Zakat', 'flx-donate' ) . '">' . esc_textarea( implode( "\n", $text ) ) . '</textarea><p class="flxb-help">' . esc_html__( 'One per line; after "|" the English name. The donor may add any amount of these on top (e.g. 6,000 + 1,000 zakat); the amount is added to the payment and tracked separately.', 'flx-donate' ) . '</p></div>';
		echo '</div></section>';
	}
}
