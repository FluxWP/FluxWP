<?php
/**
 * 1.71.0: token-friendly data questions for staff in the WhatsApp assistant.
 *
 * Rows never go to the model. The model writes WHAT it wants (filters, a report template); the server
 * queries, fills the template and sends the result straight to the staff member. The model only gets
 * counts, sums, a grouped summary and a few preview rows (phones masked), plus short handles kept in the
 * chat state:
 *  - R1, R2… result sets (the filter, not the rows; re-run on use, so they are always fresh),
 *  - F1, F2… spreadsheets the staff member sent (Excel / CSV; header + row count only),
 *  - T1, T2… report templates (text / Excel / CSV); "change the report" updates the same template.
 *
 * 1.74.0: referral people (`ref_contacts`, 1.72.0) as a filter / column / match key; saved report recipes
 * per staff member (query + template, re-run later with "send my weekly report"); PDF output (Flux
 * Certificates' TCPDF); organization scope (`flxc_staff_org_data`: the data of everyone in the same Flux Roles
 * organization).
 *
 * Access is decided here, never by the model: a staff member sees only donations they referred; users
 * with `flx_reports_view` / `flx_bagis_view` (and admins) see all. `flxc_staff_query_scope_users` lets
 * a package widen "own" to a list of users (e.g. the same organization).
 *
 * GPL v2 or later.
 *
 * @flx-lazy flx_role_caps_supported, flxc_staff_query_scope_users, flxc_jobs_poked, flxc_jobs_tick
 * @flx-lazy-order 46
 * @package FLX_Cagri
 */

defined( 'ABSPATH' ) || exit;

/** Tools are offered only with Flux Donate and the setting on. */
function flxc_sq_on__lazy() {
	return (int) flxc_setting( 'staff_query_on' ) && function_exists( 'flxb_table' ) && class_exists( 'FLXB_Donations' );
}

/** Most rows a query reads (setting, 100–20000). */
function flxc_sq_max_rows() {
	return min( 20000, max( 100, (int) flxc_setting( 'staff_query_max' ) ) );
}

/** Preview rows the model sees (setting, 0–10). */
function flxc_sq_preview_n() {
	return min( 10, max( 0, (int) flxc_setting( 'staff_query_preview' ) ) );
}

add_filter(
	'flx_role_caps_supported',
	static function ( $caps ) {
		return array_merge( (array) $caps, array( 'flxc_staff_org_data' ) );
	}
);

/** 1.74.0: users of the same Flux Roles organization (for `flxc_staff_org_data`). */
add_filter(
	'flxc_staff_query_scope_users',
	static function ( $users, $id ) {
		if ( ! function_exists( 'flxr_user_org' ) || ! flxc_staff_can( $id, 'flxc_staff_org_data' ) ) {
			return $users;
		}
		$org = flxr_user_org( (int) $id['user_id'] );
		if ( ! $org ) {
			return $users;
		}
		$same = get_users( array( 'meta_key' => 'flx_org', 'meta_value' => (string) $org, 'fields' => 'ID', 'number' => 500 ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
		return array_values( array_unique( array_merge( (array) $users, array_map( 'intval', (array) $same ) ) ) );
	},
	10,
	2
);

/**
 * Referrer user ids this staff member may see; null = everyone.
 *
 * @return int[]|null
 */
function flxc_sq_scope_users( array $id ) {
	if ( flxc_staff_can( $id, 'flx_reports_view' ) || flxc_staff_can( $id, 'flx_bagis_view' ) ) {
		return null;
	}
	// staff filter ("Ayşe'nin kayıtları") is honoured inside this list only.
	$users = apply_filters( 'flxc_staff_query_scope_users', array( (int) $id['user_id'] ), $id );
	$users = array_values( array_filter( array_map( 'intval', (array) $users ) ) );
	return $users ? $users : array( (int) $id['user_id'] );
}

/* ---------- Fields ---------- */

/** Report columns: key => label. Keys are what templates use ({donor}, {amount}…). */
function flxc_sq_fields( $source = 'donations' ) {
	$f = array(
		'no'          => __( 'Record no.', 'flx-chat' ),
		'date'        => __( 'Date', 'flx-chat' ),
		'donor'       => __( 'Donor', 'flx-chat' ),
		'phone'       => __( 'Phone', 'flx-chat' ),
		'what'        => __( 'Donation', 'flx-chat' ),
		'qty'         => __( 'Quantity', 'flx-chat' ),
		'amount'      => __( 'Amount', 'flx-chat' ),
		'currency'    => __( 'Currency', 'flx-chat' ),
		'status'      => __( 'Payment', 'flx-chat' ),
		'staff'       => __( 'Staff', 'flx-chat' ),
		'referral'    => __( 'Referrer', 'flx-chat' ),
		'target_date' => __( 'Requested date', 'flx-chat' ),
	);
	if ( 'shares' === $source ) {
		$f['beneficiary'] = __( 'On behalf of', 'flx-chat' );
		$f['code']        = __( 'Code', 'flx-chat' );
		$f['stage']       = __( 'Stage', 'flx-chat' );
		$f['place']       = __( 'Place', 'flx-chat' );
	}
	if ( 'donors' === $source ) {
		$f = array(
			'donor'       => __( 'Donor', 'flx-chat' ),
			'phone'       => __( 'Phone', 'flx-chat' ),
			'count'       => __( 'Donations', 'flx-chat' ),
			'paid_sum'    => __( 'Paid', 'flx-chat' ),
			'pending_sum' => __( 'Waiting for payment', 'flx-chat' ),
			'last_date'   => __( 'Last donation', 'flx-chat' ),
			'staff'       => __( 'Staff', 'flx-chat' ),
		);
	}
	return $f;
}

/** Fields a result can be grouped by. */
function flxc_sq_group_keys( $source ) {
	$k = array( 'status', 'what', 'staff', 'month', 'day', 'donor', 'referral' );
	if ( 'shares' === $source ) {
		$k = array_merge( $k, array( 'stage', 'place', 'beneficiary' ) );
	}
	return 'donors' === $source ? array( 'staff' ) : $k;
}

/* ---------- Query ---------- */

/** Clean filter spec from tool arguments (also what a result set stores). */
function flxc_sq_spec( array $a ) {
	$src  = in_array( $a['source'] ?? '', array( 'donations', 'shares', 'donors' ), true ) ? (string) $a['source'] : 'donations';
	$spec = array( 'source' => $src );
	$per  = (string) ( $a['period'] ?? '' );
	if ( in_array( $per, array( 'today', 'yesterday', 'week', 'month', 'year', 'all' ), true ) ) {
		$spec['period'] = $per;
	}
	foreach ( array( 'from', 'to' ) as $k ) {
		if ( ! empty( $a[ $k ] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', (string) $a[ $k ] ) ) {
			$spec[ $k ] = (string) $a[ $k ];
		}
	}
	$st = (string) ( $a['status'] ?? '' );
	if ( in_array( $st, array( 'paid', 'pending', 'canceled', 'refunded' ), true ) ) {
		$spec['status'] = $st;
	}
	$sg = (string) ( $a['stage'] ?? '' );
	if ( 'shares' === $src && in_array( $sg, array( 'pre', 'paid', 'approved', 'sent', 'delivered', 'closed', 'canceled', 'open' ), true ) ) {
		$spec['stage'] = $sg;
	}
	foreach ( array( 'type', 'search', 'place', 'beneficiary', 'staff', 'referral' ) as $k ) {
		if ( isset( $a[ $k ] ) && '' !== trim( (string) $a[ $k ] ) ) {
			$spec[ $k ] = mb_substr( sanitize_text_field( (string) $a[ $k ] ), 0, 80 );
		}
	}
	if ( ! empty( $a['type_id'] ) ) {
		$spec['type_id'] = (int) $a['type_id'];
	}
	// Values the staff member typed in the message (numbers or names), matched against donor / beneficiary.
	if ( ! empty( $a['match'] ) && is_array( $a['match'] ) ) {
		$vals = array_slice( array_values( array_filter( array_map( 'sanitize_text_field', array_map( 'strval', $a['match'] ) ) ) ), 0, 500 );
		if ( $vals ) {
			$spec['match'] = $vals;
		}
	}
	if ( ! empty( $a['match_file'] ) && preg_match( '/^F\d{1,3}$/', (string) $a['match_file'] ) ) {
		$spec['match_file'] = (string) $a['match_file'];
		$spec['match_col']  = mb_substr( sanitize_text_field( (string) ( $a['match_column'] ?? '' ) ), 0, 80 );
	}
	if ( isset( $a['not_in'] ) && $a['not_in'] ) {
		$spec['not_in'] = 1; // list values that matched nothing instead
	}
	$gb = (string) ( $a['group_by'] ?? '' );
	if ( in_array( $gb, flxc_sq_group_keys( $src ), true ) ) {
		$spec['group_by'] = $gb;
	}
	return $spec;
}

/** Short human text of a spec (shown to the model with the handle, ~1 line). */
function flxc_sq_spec_text( array $s ) {
	$p = array( $s['source'] );
	foreach ( array( 'period', 'status', 'stage', 'type', 'type_id', 'search', 'place', 'beneficiary', 'staff', 'referral', 'from', 'to', 'match_file', 'group_by' ) as $k ) {
		if ( isset( $s[ $k ] ) ) {
			$p[] = $k . '=' . $s[ $k ];
		}
	}
	if ( ! empty( $s['match'] ) ) {
		$p[] = 'match=' . count( $s['match'] ) . ' values';
	}
	return implode( ', ', $p );
}

/** Type ids whose title contains the text. */
function flxc_sq_type_ids( $text ) {
	global $wpdb;
	$like = '%' . $wpdb->esc_like( (string) $text ) . '%';
	return array_map( 'intval', (array) $wpdb->get_col( $wpdb->prepare( 'SELECT id FROM ' . flxb_table( 'types' ) . ' WHERE title LIKE %s OR slug LIKE %s LIMIT 50', $like, $like ) ) ); // phpcs:ignore WordPress.DB.PreparedSQL
}

/** Last 10 digits of a phone (matching key). */
function flxc_sq_tail( $v ) {
	$d = preg_replace( '/\D+/', '', (string) $v );
	return strlen( $d ) >= 7 ? substr( $d, -10 ) : '';
}

/** Name matching key: lower case, Turkish letters folded, single spaces. */
function flxc_sq_name_key__lazy( $v ) {
	$v = mb_strtolower( str_replace( array( 'I', 'İ' ), array( 'ı', 'i' ), trim( (string) $v ) ) );
	$v = strtr( $v, array( 'ı' => 'i', 'ş' => 's', 'ğ' => 'g', 'ü' => 'u', 'ö' => 'o', 'ç' => 'c', 'â' => 'a', 'î' => 'i', 'û' => 'u' ) );
	return trim( preg_replace( '/\s+/', ' ', preg_replace( '/[^\p{L}\p{N} ]+/u', ' ', $v ) ) );
}

/**
 * Rows of a spec, already scoped to what this staff member may see.
 *
 * @return array|WP_Error { rows, truncated, unmatched }
 */
function flxc_sq_rows( array $spec, array $id, $chat, array $state ) {
	global $wpdb;
	$src   = $spec['source'];
	$x     = flxb_table( 'donations' );
	$d     = flxb_table( 'donors' );
	$where = array( '1=1' );
	$prm   = array();
	$users = flxc_sq_scope_users( $id );
	if ( ! empty( $spec['staff'] ) ) {
		$uids  = get_users( array( 'search' => '*' . $spec['staff'] . '*', 'search_columns' => array( 'display_name', 'user_login' ), 'fields' => 'ID', 'number' => 20 ) );
		$uids  = array_map( 'intval', (array) $uids );
		$users = null === $users ? $uids : array_values( array_intersect( $users, $uids ) );
		if ( ! $users ) {
			return array( 'rows' => array(), 'truncated' => false, 'unmatched' => array() );
		}
	}
	if ( null !== $users ) {
		$where[] = 'x.ref_user_id IN (' . implode( ',', array_fill( 0, count( $users ), '%d' ) ) . ')';
		$prm     = array_merge( $prm, $users );
	}
	list( $from, $to ) = flxc_staff_period( (string) ( $spec['period'] ?? 'all' ) );
	$from = $spec['from'] ?? $from;
	$to   = $spec['to'] ?? ( '' !== $from && '' === $to ? wp_date( 'Y-m-d' ) : $to );
	if ( '' !== $from && function_exists( 'flxb_local_day_to_utc' ) ) {
		$where[] = 'x.created_at >= %s';
		$prm[]   = flxb_local_day_to_utc( $from );
		$where[] = 'x.created_at <= %s';
		$prm[]   = flxb_local_day_to_utc( $to, true );
	}
	$st = (string) ( $spec['status'] ?? '' );
	if ( 'paid' === $st ) {
		$where[] = "x.status IN ('completed','partially_refunded')";
	} elseif ( 'refunded' === $st ) {
		$where[] = "x.status IN ('refunded','partially_refunded')";
	} elseif ( '' !== $st ) {
		$where[] = 'x.status = %s';
		$prm[]   = 'canceled' === $st ? 'canceled' : 'pending';
	}
	$tids = ! empty( $spec['type_id'] ) ? array( (int) $spec['type_id'] ) : ( ! empty( $spec['type'] ) ? flxc_sq_type_ids( $spec['type'] ) : array() );
	if ( ( ! empty( $spec['type'] ) || ! empty( $spec['type_id'] ) ) && ! $tids ) {
		return array( 'rows' => array(), 'truncated' => false, 'unmatched' => array() );
	}
	$ta = 'shares' === $src ? 'i' : 'x';
	if ( $tids ) {
		$where[] = "{$ta}.type_id IN (" . implode( ',', array_map( 'intval', $tids ) ) . ')';
	}
	if ( ! empty( $spec['search'] ) ) {
		$like    = '%' . $wpdb->esc_like( $spec['search'] ) . '%';
		$tail    = flxc_sq_tail( $spec['search'] );
		$or      = array( 'd.name LIKE %s' );
		$prm[]   = $like;
		if ( '' !== $tail ) {
			$or[]  = "REPLACE(REPLACE(REPLACE(REPLACE(d.phone,' ',''),'-',''),'(',''),')','') LIKE %s";
			$prm[] = '%' . $wpdb->esc_like( $tail ) . '%';
		}
		if ( 'shares' === $src ) {
			$or[]  = 'i.beneficiary_name LIKE %s';
			$prm[] = $like;
			$or[]  = 'i.code = %s';
			$prm[] = strtoupper( $spec['search'] );
		}
		if ( ctype_digit( $spec['search'] ) && strlen( $spec['search'] ) < 9 ) {
			$or[]  = 'x.id = %d';
			$prm[] = (int) $spec['search'];
		}
		$where[] = '(' . implode( ' OR ', $or ) . ')';
	}
	if ( 'shares' === $src ) {
		foreach ( array( 'place' => 'i.place_name', 'beneficiary' => 'i.beneficiary_name' ) as $k => $col ) {
			if ( ! empty( $spec[ $k ] ) ) {
				$where[] = "{$col} LIKE %s";
				$prm[]   = '%' . $wpdb->esc_like( $spec[ $k ] ) . '%';
			}
		}
		$sg = (string) ( $spec['stage'] ?? '' );
		if ( 'canceled' === $sg ) {
			$where[] = "i.status = 'canceled'";
		} elseif ( 'closed' === $sg ) {
			$where[] = "i.status IN ('done','delivered') AND i.closed_at IS NOT NULL";
		} elseif ( 'delivered' === $sg ) {
			$where[] = "i.status IN ('done','delivered') AND i.closed_at IS NULL";
		} elseif ( in_array( $sg, array( 'approved', 'sent' ), true ) ) {
			$where[] = 'i.status = %s';
			$prm[]   = $sg;
		} elseif ( 'pre' === $sg ) {
			$where[] = "i.status = 'pending' AND x.status NOT IN ('completed','partially_refunded')";
		} elseif ( 'paid' === $sg ) {
			$where[] = "i.status = 'pending' AND x.status IN ('completed','partially_refunded')";
		} elseif ( 'open' === $sg ) {
			$where[] = "i.status <> 'canceled' AND i.closed_at IS NULL";
		}
	}
	if ( ! empty( $spec['referral'] ) ) {
		$where[] = "x.meta LIKE '%ref_contacts%'"; // exact match in PHP below (names are JSON-escaped)
	}
	$max = flxc_sq_max_rows();
	$w   = implode( ' AND ', $where );
	if ( 'shares' === $src ) {
		$i   = flxb_table( 'items' );
		$sql = "SELECT i.id AS item_id, i.code, i.beneficiary_name, i.status AS item_status, i.closed_at, i.place_name, i.target_date, i.quantity AS iqty, i.amount AS iamount, i.currency AS icur, i.type_id AS itype, i.option_label AS ioption,
			x.id, x.created_at, x.status, x.ref_user_id, x.type_id, x.option_label, x.quantity, x.meta, d.id AS donor_id, d.name AS donor_name, d.phone AS donor_phone
			FROM {$i} i JOIN {$x} x ON x.id = i.donation_id LEFT JOIN {$d} d ON d.id = x.donor_id WHERE {$w} ORDER BY x.created_at DESC, i.id ASC LIMIT " . ( $max + 1 );
	} else {
		$sql = "SELECT x.id, x.created_at, x.status, x.amount, x.currency, x.quantity, x.type_id, x.option_label, x.ref_user_id, x.meta, d.id AS donor_id, d.name AS donor_name, d.phone AS donor_phone
			FROM {$x} x LEFT JOIN {$d} d ON d.id = x.donor_id WHERE {$w} ORDER BY x.created_at DESC, x.id DESC LIMIT " . ( $max + 1 );
	}
	$raw = $prm ? $wpdb->get_results( $wpdb->prepare( $sql, $prm ), ARRAY_A ) : $wpdb->get_results( $sql, ARRAY_A ); // phpcs:ignore WordPress.DB.PreparedSQL
	$raw = (array) $raw;
	$cut = count( $raw ) > $max;
	if ( $cut ) {
		$raw = array_slice( $raw, 0, $max );
	}
	$rows = array_map(
		static function ( $r ) use ( $src ) {
			return flxc_sq_row( $r, $src );
		},
		$raw
	);
	if ( ! empty( $spec['referral'] ) ) {
		$want = flxc_sq_tail( $spec['referral'] );
		$want = '' !== $want ? 'p:' . $want : flxc_sq_name_key( $spec['referral'] );
		$rows = array_values(
			array_filter(
				$rows,
				static function ( $r ) use ( $want ) {
					foreach ( $r['ref_keys'] as $k ) {
						if ( 0 === strpos( $want, 'p:' ) ? $k === $want : ( 0 === strpos( $k, 'n:' ) && false !== strpos( $k, $want ) ) ) {
							return true;
						}
					}
					return false;
				}
			)
		);
	}
	$unmatched = array();
	$vals      = $spec['match'] ?? array();
	if ( ! empty( $spec['match_file'] ) ) {
		$fv = flxc_sq_file_values( $spec['match_file'], (string) ( $spec['match_col'] ?? '' ), $chat, $state );
		if ( is_wp_error( $fv ) ) {
			return $fv;
		}
		$vals = array_merge( $vals, $fv );
	}
	if ( $vals ) {
		list( $rows, $unmatched ) = flxc_sq_match( $rows, $vals, ! empty( $spec['not_in'] ) );
	}
	if ( 'donors' === $src ) {
		$rows = flxc_sq_donors( $rows );
	}
	return array( 'rows' => $rows, 'truncated' => $cut, 'unmatched' => $unmatched );
}

/** One normalized row (raw values; formatting happens when rendering). */
function flxc_sq_row( array $r, $src ) {
	static $users = array();
	$uid = (int) $r['ref_user_id'];
	if ( ! isset( $users[ $uid ] ) ) {
		$u              = $uid ? get_userdata( $uid ) : null;
		$users[ $uid ] = $u ? (string) $u->display_name : '';
	}
	$paid = in_array( (string) $r['status'], array( 'completed', 'partially_refunded' ), true );
	$row  = array(
		'no'          => (int) $r['id'],
		'date'        => (string) $r['created_at'],
		'donor'       => (string) ( $r['donor_name'] ?? '' ),
		'donor_id'    => (int) ( $r['donor_id'] ?? 0 ),
		'phone'       => flxc_normalize_phone( (string) ( $r['donor_phone'] ?? '' ) ),
		'what'        => flxc_sq_title( (int) $r['type_id'], (string) $r['option_label'] ),
		'qty'         => (int) $r['quantity'],
		'amount'      => (float) ( $r['amount'] ?? 0 ),
		'currency'    => (string) ( $r['currency'] ?? '' ),
		'status'      => (string) $r['status'],
		'paid'        => $paid,
		'staff'       => $users[ $uid ],
		'target_date' => '',
	);
	$meta            = flxc_decode( (string) ( $r['meta'] ?? '' ) );
	$row['referral'] = '';
	$row['ref_keys'] = array();
	foreach ( (array) ( $meta['ref_contacts'] ?? array() ) as $rc ) {
		if ( ! is_array( $rc ) ) {
			continue;
		}
		$rn  = (string) ( $rc['name'] ?? '' );
		$rp  = (string) ( $rc['phone'] ?? '' );
		$row['referral'] .= ( '' !== $row['referral'] ? ', ' : '' ) . trim( $rn . ( '' !== $rp ? ' (' . flxc_format_phone( $rp ) . ')' : '' ) );
		if ( '' !== flxc_sq_tail( $rp ) ) {
			$row['ref_keys'][] = 'p:' . flxc_sq_tail( $rp );
		}
		if ( '' !== $rn ) {
			$row['ref_keys'][] = 'n:' . flxc_sq_name_key( $rn );
		}
	}
	if ( ! empty( $meta['target_date'] ) ) {
		$row['target_date'] = (string) $meta['target_date'];
	}
	if ( 'shares' === $src ) {
		$row['no']          = (int) $r['id'];
		$row['item']        = (int) $r['item_id'];
		$row['code']        = (string) $r['code'];
		$row['beneficiary'] = (string) $r['beneficiary_name'];
		$row['what']        = flxc_sq_title( (int) $r['itype'], (string) $r['ioption'] );
		$row['qty']         = (int) $r['iqty'];
		$row['amount']      = (float) $r['iamount'];
		$row['currency']    = (string) $r['icur'];
		$row['place']       = (string) $r['place_name'];
		$row['target_date'] = '' !== (string) $r['target_date'] ? (string) $r['target_date'] : $row['target_date'];
		$row['stage_key']   = class_exists( 'FLXB_Track' )
			? FLXB_Track::column_of( array( 'status' => $r['item_status'], 'closed_at' => $r['closed_at'] ), $paid )
			: (string) $r['item_status'];
		$row['stage']       = '' === $row['stage_key']
			? __( 'Canceled', 'flx-chat' )
			: ( class_exists( 'FLXB_Track' ) ? FLXB_Track::label( 'col_' . $row['stage_key'], (int) $r['itype'] ) : $row['stage_key'] );
	}
	return $row;
}

/** Donation title of a type + option (cached per request). */
function flxc_sq_title( $type_id, $option ) {
	static $c = array();
	$k = $type_id . '|' . $option;
	if ( ! isset( $c[ $k ] ) ) {
		$c[ $k ] = flxc_staff_donation_title( array( 'type_id' => $type_id, 'option_label' => $option, 'quantity' => 1 ) );
	}
	return $c[ $k ];
}

/**
 * Keep rows whose donor phone / donor name / beneficiary matches one of the values.
 *
 * @return array [ rows, values that matched nothing ]
 */
function flxc_sq_match( array $rows, array $vals, $not_in ) {
	$want = array();
	foreach ( $vals as $v ) {
		$t = flxc_sq_tail( $v );
		$k = '' !== $t ? 'p:' . $t : 'n:' . flxc_sq_name_key( $v );
		if ( 'n:' !== $k ) {
			$want[ $k ] = $v;
		}
	}
	$hit  = array();
	$keep = array();
	foreach ( $rows as $r ) {
		$keys = array( 'p:' . flxc_sq_tail( $r['phone'] ), 'n:' . flxc_sq_name_key( $r['donor'] ) );
		if ( isset( $r['beneficiary'] ) ) {
			$keys[] = 'n:' . flxc_sq_name_key( $r['beneficiary'] );
		}
		$keys = array_merge( $keys, (array) ( $r['ref_keys'] ?? array() ) );
		$m = false;
		foreach ( $keys as $k ) {
			if ( isset( $want[ $k ] ) ) {
				$hit[ $k ] = true;
				$m         = true;
			}
		}
		if ( $m ) {
			$keep[] = $r;
		}
	}
	$miss = array_values( array_diff_key( $want, $hit ) );
	// not_in: the answer is the values with no record ("who in this list has not donated").
	if ( $not_in ) {
		$keep = array_map(
			static function ( $v ) {
				$t = flxc_sq_tail( $v );
				return array( 'no' => 0, 'date' => '', 'donor' => '' !== $t ? '' : (string) $v, 'phone' => '' !== $t ? flxc_normalize_phone( $v ) : '', 'what' => '', 'qty' => 0, 'amount' => 0.0, 'currency' => '', 'status' => '', 'paid' => false, 'staff' => '', 'target_date' => '' );
			},
			$miss
		);
	}
	return array( $keep, $miss );
}

/** Donation rows → one row per donor (cari). */
function flxc_sq_donors( array $rows ) {
	$by = array();
	foreach ( $rows as $r ) {
		$k = $r['donor_id'] ? 'd' . $r['donor_id'] : 'p' . $r['phone'] . $r['donor'];
		if ( ! isset( $by[ $k ] ) ) {
			$by[ $k ] = array( 'donor' => $r['donor'], 'phone' => $r['phone'], 'count' => 0, 'paid_sum' => 0.0, 'pending_sum' => 0.0, 'currency' => $r['currency'], 'last_date' => $r['date'], 'staff' => $r['staff'], 'amount' => 0.0, 'status' => '' );
		}
		++$by[ $k ]['count'];
		if ( $r['paid'] ) {
			$by[ $k ]['paid_sum'] += $r['amount'];
		} elseif ( 'pending' === $r['status'] ) {
			$by[ $k ]['pending_sum'] += $r['amount'];
		}
		$by[ $k ]['amount'] = $by[ $k ]['paid_sum'];
		if ( $r['date'] > $by[ $k ]['last_date'] ) {
			$by[ $k ]['last_date'] = $r['date'];
		}
	}
	return array_values( $by );
}

/** Totals of rows (per currency for money). */
function flxc_sq_totals( array $rows, $src ) {
	$t = array( 'count' => count( $rows ), 'units' => 0, 'paid' => array(), 'pending' => array() );
	foreach ( $rows as $r ) {
		$cur = '' !== (string) ( $r['currency'] ?? '' ) ? $r['currency'] : ( function_exists( 'flxb_default_currency' ) ? flxb_default_currency() : 'TRY' );
		if ( 'donors' === $src ) {
			$t['paid'][ $cur ]    = ( $t['paid'][ $cur ] ?? 0 ) + $r['paid_sum'];
			$t['pending'][ $cur ] = ( $t['pending'][ $cur ] ?? 0 ) + $r['pending_sum'];
			continue;
		}
		$t['units'] += (int) $r['qty'];
		if ( $r['paid'] ) {
			$t['paid'][ $cur ] = ( $t['paid'][ $cur ] ?? 0 ) + $r['amount'];
		} elseif ( 'pending' === $r['status'] ) {
			$t['pending'][ $cur ] = ( $t['pending'][ $cur ] ?? 0 ) + $r['amount'];
		}
	}
	return $t;
}

function flxc_sq_money_list( array $by_cur ) {
	$o = array();
	foreach ( $by_cur as $cur => $v ) {
		if ( $v > 0 ) {
			$o[] = flxc_money( $v, $cur );
		}
	}
	return $o ? implode( ' + ', $o ) : flxc_money( 0 );
}

/** Group key of a row. */
function flxc_sq_group_of( array $r, $by ) {
	switch ( $by ) {
		case 'status':
			return flxc_staff_status_label( $r['status'] );
		case 'month':
			return substr( flxc_sq_local( $r['date'] ), 0, 7 );
		case 'day':
			return substr( flxc_sq_local( $r['date'] ), 0, 10 );
		case 'referral':
			// Name only: group keys go to the model, phones do not.
			$first = trim( (string) preg_replace( '/\s*\([^)]*\)/', '', (string) strtok( (string) ( $r['referral'] ?? '' ), ',' ) ) );
			return '' !== $first ? $first : '—';
	}
	$v = (string) ( $r[ $by ] ?? '' );
	return '' !== $v ? $v : '—';
}

/** Rows → [ key => [n, paid, units] ] (largest first). */
function flxc_sq_groups( array $rows, $by, $limit = 0 ) {
	$g = array();
	foreach ( $rows as $r ) {
		$k       = flxc_sq_group_of( $r, $by );
		$g[ $k ] = $g[ $k ] ?? array( 'key' => $k, 'n' => 0, 'units' => 0, 'paid' => array() );
		++$g[ $k ]['n'];
		$g[ $k ]['units'] += (int) ( $r['qty'] ?? 0 );
		if ( ! empty( $r['paid'] ) ) {
			$cur                      = (string) $r['currency'];
			$g[ $k ]['paid'][ $cur ] = ( $g[ $k ]['paid'][ $cur ] ?? 0 ) + $r['amount'];
		}
	}
	if ( ! in_array( $by, array( 'month', 'day' ), true ) ) {
		uasort(
			$g,
			static function ( $a, $b ) {
				return $b['n'] <=> $a['n'];
			}
		);
	} else {
		ksort( $g );
	}
	return $limit ? array_slice( $g, 0, $limit, true ) : $g;
}

/** UTC datetime → site-local "Y-m-d H:i". */
function flxc_sq_local( $utc ) {
	if ( '' === (string) $utc ) {
		return '';
	}
	$ts = strtotime( $utc . ' UTC' );
	return $ts ? wp_date( 'Y-m-d H:i', $ts ) : (string) $utc;
}

/** Masked phone for the model: "…22 33". */
function flxc_sq_mask( $phone ) {
	$d = preg_replace( '/\D+/', '', (string) $phone );
	return strlen( $d ) >= 4 ? '…' . substr( $d, -4 ) : '';
}

/* ---------- Handles in the chat state ---------- */

/** Store a handle (R / F / T) and return its name; keeps the newest 8 of each kind. */
function flxc_sq_put( array &$state, $kind, array $data, $name = '' ) {
	$state['sq']           = (array) ( $state['sq'] ?? array() );
	$state['sq'][ $kind ]  = (array) ( $state['sq'][ $kind ] ?? array() );
	$state['sq']['n']      = (array) ( $state['sq']['n'] ?? array() );
	if ( '' === $name || ! isset( $state['sq'][ $kind ][ $name ] ) ) {
		$state['sq']['n'][ $kind ] = (int) ( $state['sq']['n'][ $kind ] ?? 0 ) + 1;
		$name                      = $kind . $state['sq']['n'][ $kind ];
	}
	$data['at']                    = time();
	$state['sq'][ $kind ][ $name ] = $data;
	if ( count( $state['sq'][ $kind ] ) > 8 ) {
		$state['sq'][ $kind ] = array_slice( $state['sq'][ $kind ], -8, null, true );
	}
	return $name;
}

function flxc_sq_get( array $state, $kind, $name ) {
	return isset( $state['sq'][ $kind ][ $name ] ) ? (array) $state['sq'][ $kind ][ $name ] : null;
}

/** Newest handle of a kind. */
function flxc_sq_last( array $state, $kind ) {
	$all = (array) ( $state['sq'][ $kind ] ?? array() );
	if ( ! $all ) {
		return '';
	}
	uasort(
		$all,
		static function ( $a, $b ) {
			return (int) $a['at'] <=> (int) $b['at'];
		}
	);
	return (string) array_key_last( $all );
}

/** Prompt lines listing the live handles (one short line each; nothing from the rows). */
function flxc_sq_prompt_lines__lazy( array $state ) {
	$out = array();
	foreach ( array( 'R', 'F', 'T' ) as $k ) {
		foreach ( (array) ( $state['sq'][ $k ] ?? array() ) as $n => $h ) {
			if ( time() - (int) ( $h['at'] ?? 0 ) > 2 * DAY_IN_SECONDS ) {
				continue;
			}
			$out[] = $n . ': ' . (string) ( $h['label'] ?? '' );
		}
	}
	return $out;
}

/* ---------- Spreadsheets the staff member sent ---------- */

/** Newest incoming Excel / CSV document in this chat (last 3 days), or the given message. */
function flxc_sq_find_doc__lazy( $chat, $msg_id = 0 ) {
	if ( $msg_id ) {
		$m = flxc_get_message( (int) $msg_id );
		return $m && (int) $m['chat_id'] === (int) $chat['id'] && 'in' === $m['direction'] && 'document' === $m['type'] ? $m : null;
	}
	$cut = ( time() - 3 * DAY_IN_SECONDS ) * 1000;
	foreach ( array_reverse( flxc_recent_messages( (int) $chat['id'], 72, 30, 200 ) ) as $m ) {
		if ( (int) $m['ts'] < $cut ) {
			break;
		}
		if ( 'in' === $m['direction'] && 'document' === $m['type'] && preg_match( '/\.(xlsx|csv|tsv|txt)$/i', (string) $m['media_name'] ) ) {
			return $m;
		}
	}
	return null;
}

/** Test chat: spreadsheets attached there are kept for a day under a key in the sandbox state. */
function flxc_sq_sandbox_doc_put__lazy( array &$state, $name, $data_url ) {
	$bin = base64_decode( (string) substr( $data_url, (int) strpos( $data_url, ',' ) + 1 ), true );
	if ( false === $bin || strlen( $bin ) > 5 * MB_IN_BYTES ) {
		return;
	}
	$key = 'flxc_sqd_' . substr( sha1( $bin ), 0, 20 );
	set_transient( $key, base64_encode( $bin ), DAY_IN_SECONDS );
	$state['sq_tdocs']   = array_slice( array_merge( (array) ( $state['sq_tdocs'] ?? array() ), array( array( 'name' => sanitize_file_name( $name ), 'key' => $key ) ) ), -3 );
}

/**
 * Parse a spreadsheet to rows (first non-empty row = header). Returns [ name, header, rows ].
 *
 * @return array|WP_Error
 */
function flxc_sq_parse( $path, $name ) {
	if ( ! class_exists( 'FLXB_Import' ) ) {
		return new WP_Error( 'flxc_sq', 'Excel okuyucu yok (Flux Donate).' );
	}
	$ext    = strtolower( pathinfo( (string) $name, PATHINFO_EXTENSION ) );
	$sheets = in_array( $ext, array( 'csv', 'tsv', 'txt' ), true ) ? FLXB_Import::read_csv( $path, 20000 ) : FLXB_Import::read_xlsx( $path, 20000 );
	if ( is_wp_error( $sheets ) ) {
		return $sheets;
	}
	foreach ( (array) $sheets as $sheet => $rows ) {
		$rows = array_values( array_filter( (array) $rows, static function ( $r ) {
			return '' !== trim( implode( '', array_map( 'strval', (array) $r ) ) );
		} ) );
		if ( ! $rows ) {
			continue;
		}
		$head = array_map( 'trim', array_map( 'strval', (array) array_shift( $rows ) ) );
		return array( 'sheet' => (string) $sheet, 'header' => $head, 'rows' => $rows );
	}
	return new WP_Error( 'flxc_sq', 'Dosyada satır yok.' );
}

/** Read a file handle's source to rows. */
function flxc_sq_file_load__lazy( array $h, $chat ) {
	if ( ! empty( $h['tkey'] ) ) {
		$b64 = get_transient( (string) $h['tkey'] );
		if ( ! $b64 ) {
			return new WP_Error( 'flxc_sq', 'Test dosyasının süresi doldu; yeniden ekleyin.' );
		}
		require_once ABSPATH . 'wp-admin/includes/file.php'; // wp_tempnam(): only the panel's own pages load it.
		$tmp = wp_tempnam( 'flxc-sq' );
		file_put_contents( $tmp, base64_decode( $b64 ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$r = flxc_sq_parse( $tmp, (string) $h['name'] );
		wp_delete_file( $tmp );
		return $r;
	}
	$m = flxc_sq_find_doc( $chat, (int) ( $h['msg'] ?? 0 ) );
	if ( ! $m ) {
		return new WP_Error( 'flxc_sq', 'Dosya bulunamadı.' );
	}
	$path = flxc_message_media_path( $m );
	return is_wp_error( $path ) ? $path : flxc_sq_parse( $path, (string) $m['media_name'] );
}

/** Column index by header name (case/accents ignored) or letter (A, B…). -1 if none. */
function flxc_sq_col( array $head, $col ) {
	$want = flxc_sq_name_key( $col );
	foreach ( $head as $i => $h ) {
		if ( '' !== $want && flxc_sq_name_key( $h ) === $want ) {
			return (int) $i;
		}
	}
	if ( preg_match( '/^[A-Za-z]{1,2}$/', (string) $col ) ) {
		$n = 0;
		foreach ( str_split( strtoupper( $col ) ) as $c ) {
			$n = $n * 26 + ( ord( $c ) - 64 );
		}
		return $n - 1;
	}
	return -1;
}

/** Guess the phone column, else the name column. */
function flxc_sq_guess_col( array $head, array $rows ) {
	$best = array( -1, 0 );
	foreach ( $head as $i => $h ) {
		$n = 0;
		foreach ( array_slice( $rows, 0, 30 ) as $r ) {
			$n += '' !== flxc_sq_tail( (string) ( $r[ $i ] ?? '' ) ) && strlen( preg_replace( '/\D+/', '', (string) ( $r[ $i ] ?? '' ) ) ) >= 10 ? 1 : 0;
		}
		if ( $n > $best[1] ) {
			$best = array( (int) $i, $n );
		}
	}
	if ( $best[0] >= 0 ) {
		return $best[0];
	}
	foreach ( $head as $i => $h ) {
		if ( preg_match( '/ad|isim|name|bagisci|kisi/u', flxc_sq_name_key( $h ) ) ) {
			return (int) $i;
		}
	}
	return 0;
}

/** Values of a file handle's match column. */
function flxc_sq_file_values( $name, $col, $chat, array $state ) {
	$h = flxc_sq_get( $state, 'F', $name );
	if ( ! $h ) {
		return new WP_Error( 'flxc_sq', $name . ' yok; önce staff_file_read.' );
	}
	$p = flxc_sq_file_load( $h, $chat );
	if ( is_wp_error( $p ) ) {
		return $p;
	}
	$i = '' !== $col ? flxc_sq_col( $p['header'], $col ) : (int) ( $h['col'] ?? -1 );
	if ( $i < 0 ) {
		$i = flxc_sq_guess_col( $p['header'], $p['rows'] );
	}
	$out = array();
	foreach ( $p['rows'] as $r ) {
		$v = trim( (string) ( $r[ $i ] ?? '' ) );
		if ( '' !== $v ) {
			$out[] = $v;
		}
	}
	return $out;
}

/* ---------- Tools ---------- */

/** Tool definitions (added to the staff list). */
function flxc_sq_tool_defs__lazy( $f ) {
	$src = array( 'type' => 'string', 'enum' => array( 'donations', 'shares', 'donors' ), 'description' => 'donations = bağış kayıtları; shares = hisse / kurban satırları (kimin adına, aşama, uygulama yeri); donors = cari (ödeyen kişi bazında toplam).' );
	$q   = array(
		'source'       => $src,
		'period'       => array( 'type' => 'string', 'enum' => array( 'today', 'yesterday', 'week', 'month', 'year', 'all' ) ),
		'from'         => array( 'type' => 'string', 'description' => 'YYYY-MM-DD (period yerine)' ),
		'to'           => array( 'type' => 'string', 'description' => 'YYYY-MM-DD' ),
		'status'       => array( 'type' => 'string', 'enum' => array( 'paid', 'pending', 'canceled', 'refunded' ), 'description' => 'Ödeme durumu' ),
		'stage'        => array( 'type' => 'string', 'enum' => array( 'pre', 'paid', 'approved', 'sent', 'delivered', 'closed', 'canceled', 'open' ), 'description' => 'Yalnız shares: pano aşaması (pre ödenmemiş ön kayıt, paid ödendi, approved onaylandı/vekâlet, sent uygulama yerinde, delivered video geldi, closed kapandı, open kapanmamış hepsi)' ),
		'type'         => array( 'type' => 'string', 'description' => 'Tür adı parçası (kurban, fidan…)' ),
		'search'       => array( 'type' => 'string', 'description' => 'Bağışçı adı / telefon / kimin adına / kod / bağış no' ),
		'beneficiary'  => array( 'type' => 'string', 'description' => 'Yalnız shares: kimin adına' ),
		'place'        => array( 'type' => 'string', 'description' => 'Yalnız shares: uygulama yeri' ),
		'staff'        => array( 'type' => 'string', 'description' => 'Personel adı (yönetici ya da kurum verisini gören personel)' ),
		'referral'     => array( 'type' => 'string', 'description' => 'Referans kişi adı ya da numarası (kayda eklenen referans kişiler; cari değil)' ),
		'match'        => array( 'type' => 'array', 'items' => array( 'type' => 'string' ), 'description' => 'Mesajda verilen numaralar ya da adlar; bunlarla eşleşen kayıtlar (cari, kimin adına ya da referans kişi).' ),
		'match_file'   => array( 'type' => 'string', 'description' => 'staff_file_read tutamacı (F1); dosyadaki numara/ad sütunuyla eşleştirir.' ),
		'match_column' => array( 'type' => 'string', 'description' => 'Dosya sütun başlığı ya da harfi; boşsa telefon sütunu tahmin edilir.' ),
		'not_in'       => array( 'type' => 'boolean', 'description' => 'true: listedekilerden kaydı OLMAYANLAR ("bu listede kim bağış yapmamış").' ),
		'group_by'     => array( 'type' => 'string', 'enum' => array( 'status', 'what', 'staff', 'month', 'day', 'donor', 'referral', 'stage', 'place', 'beneficiary' ) ),
	);
	return array(
		$f(
			'staff_query',
			'PERSONEL VERİ SORGUSU: kayıtları SUNUCUDA süzer ve sayar; sana yalnız sayı, toplam, grup özeti ve birkaç örnek satır döner, sonuç kümesi R1, R2… adıyla saklanır. "Kaç kurbanım ödenmedi", "Afrika\'daki hisseler", "Ali\'nin carisi", "bu numaralar bağış yapmış mı" gibi her soruda kullan. Tüm liste / Excel / döküm istenirse satırları KENDİN YAZMA: staff_report_send ile gönder. Kayıtlar yalnız bu personelin yetkisi kadardır.',
			$q
		),
		$f(
			'staff_file_read',
			'PERSONEL: sohbete atılan Excel/CSV dosyasının yalnız sütun başlıklarını, satır sayısını ve 2 örnek satırı okur; dosya F1, F2… adıyla saklanır. Sonra staff_query match_file=F1 ile eşleştir. Satırları tek tek isteme.',
			array(
				'message' => array( 'type' => 'integer', 'description' => 'Belirli bir mesaj no; boşsa son gelen Excel/CSV' ),
				'column'  => array( 'type' => 'string', 'description' => 'Eşleştirilecek sütun (başlık ya da harf); boşsa tahmin' ),
			)
		),
		$f(
			'staff_report_send',
			'PERSONEL RAPORU: bir sonuç kümesini (R1) şablona göre SUNUCU doldurur ve personele doğrudan gönderir (metin mesajı, Excel, CSV ya da PDF). Personel "bunu kaydet / her hafta bu raporu isteyeceğim" derse save_as=kısa ad: sorgu + şablon personelin kayıtlı raporu olur; sonra "haftalık raporum" deyince yalnız saved=ad ile çağır (sorgu bugüne göre yeniden çalışır, staff_query gerekmez). Silmek için forget=ad. Veri sana dönmez; yalnız "gönderildi, N satır" döner, satırları tekrar yazma. Şablon T1, T2… adıyla saklanır; personel "telefonu çıkar", "tutara göre sırala", "Excel olsun" derse aynı template ile yalnız değişen alanları ver, rapor yeniden üretilir. Alanlar (sütun / {yer tutucu}): no, date, donor, phone, what, qty, amount, currency, status, staff, referral, target_date; shares için beneficiary, code, stage, place; donors için donor, phone, count, paid_sum, pending_sum, last_date. Başlık/altlıkta {count} {units} {paid} {pending} {today} {title}.',
			array(
				'set'      => array( 'type' => 'string', 'description' => 'Sonuç kümesi (R1); boşsa şablonun son kümesi ya da en son sorgu' ),
				'template' => array( 'type' => 'string', 'description' => 'Güncellenecek şablon (T1); boşsa yeni şablon' ),
				'format'   => array( 'type' => 'string', 'enum' => array( 'text', 'xlsx', 'csv', 'pdf' ) ),
				'saved'    => array( 'type' => 'string', 'description' => 'Kayıtlı rapor adı: onun sorgusu + şablonu kullanılır' ),
				'save_as'  => array( 'type' => 'string', 'description' => 'Bu sorgu + şablonu personelin kayıtlı raporu olarak bu adla sakla (aynı ad güncellenir)' ),
				'forget'   => array( 'type' => 'string', 'description' => 'Bu adlı kayıtlı raporu sil (başka bir şey gönderilmez)' ),
				'schedule' => array(
					'type'        => 'object',
					'description' => 'Kayıtlı raporu (save_as ya da saved ile) düzenli gönder: "her sabah 9\'da", "her pazartesi", "ayın 1\'inde". freq=off zamanlamayı kaldırır.',
					'properties'  => array(
						'freq'    => array( 'type' => 'string', 'enum' => array( 'daily', 'weekly', 'monthly', 'off' ) ),
						'time'    => array( 'type' => 'string', 'description' => 'HH:MM (vars. 09:00)' ),
						'weekday' => array( 'type' => 'integer', 'description' => 'weekly: 1 Pazartesi … 7 Pazar' ),
						'day'     => array( 'type' => 'integer', 'description' => 'monthly: ayın günü (1-28)' ),
					),
				),
				'title'    => array( 'type' => 'string' ),
				'columns'  => array( 'type' => 'array', 'items' => array( 'type' => 'string' ), 'description' => 'Excel/CSV sütunları ve metin satırının varsayılanı' ),
				'line'     => array( 'type' => 'string', 'description' => 'Metin: satır kalıbı, ör. "{no}. {donor} – {what} – {amount} ({status})"' ),
				'header'   => array( 'type' => 'string', 'description' => 'Metin başı (yer tutucular olabilir)' ),
				'footer'   => array( 'type' => 'string', 'description' => 'Metin sonu, ör. "Toplam {count} kayıt, ödenen {paid}"' ),
				'sort'     => array( 'type' => 'string', 'description' => 'Sıralama alanı; "-amount" azalan' ),
				'group_by' => array( 'type' => 'string', 'enum' => array( '', 'status', 'what', 'staff', 'month', 'day', 'donor', 'referral', 'stage', 'place', 'beneficiary' ), 'description' => 'Metinde gruplu başlıklar + ara toplam' ),
				'limit'    => array( 'type' => 'integer', 'description' => 'En çok satır (0 = hepsi, ayar sınırı içinde)' ),
			)
		),
	);
}

function flxc_sq_tool__lazy( $name, array $id, array $a, $chat, array &$state, array &$ctx, $save, $sandbox = false ) {
	if ( ! flxc_sq_on() ) {
		return array( 'ok' => false, 'error' => 'Sorgu araçları kapalı.' );
	}
	switch ( $name ) {
		case 'staff_query':
			$r = flxc_sq_query_tool( $id, $a, $chat, $state, $save );
			if ( $sandbox && ! empty( $r['ok'] ) ) {
				// 1.89.0: test sohbetinde sorgu gerçek kayıtları salt okunur gösterir; işlemler yalnız test kayıtlarında.
				$r['note'] = trim( (string) ( $r['note'] ?? '' ) . ' Test sohbeti: bu satırlar gerçek kayıtlardır, yalnız okunur; iptal / ödeme / düzeltme gibi işlemler bunlarda yapılmaz.' );
			}
			return $r;
		case 'staff_file_read':
			return flxc_sq_file_tool( $a, $chat, $state, $save );
		case 'staff_report_send':
			return flxc_sq_report_tool( $id, $a, $chat, $state, $ctx, $save, $sandbox );
	}
	return array( 'ok' => false, 'error' => 'Bilinmeyen araç.' );
}

function flxc_sq_query_tool( array $id, array $a, $chat, array &$state, $save ) {
	$spec = flxc_sq_spec( $a );
	$res  = flxc_sq_rows( $spec, $id, $chat, $state );
	if ( is_wp_error( $res ) ) {
		return array( 'ok' => false, 'error' => $res->get_error_message() );
	}
	$rows = $res['rows'];
	$tot  = flxc_sq_totals( $rows, $spec['source'] );
	$name = flxc_sq_put( $state, 'R', array( 'spec' => $spec, 'label' => flxc_sq_spec_text( $spec ) . ' → ' . $tot['count'] ) );
	$save( $state );
	$out = array(
		'ok'      => true,
		'set'     => $name,
		'count'   => $tot['count'],
		'paid'    => flxc_sq_money_list( $tot['paid'] ),
		'pending' => flxc_sq_money_list( $tot['pending'] ),
	);
	if ( 'donors' !== $spec['source'] ) {
		$out['units'] = $tot['units'];
	}
	if ( ! empty( $spec['group_by'] ) ) {
		$out['groups'] = array_values(
			array_map(
				static function ( $g ) {
					return array( 'key' => $g['key'], 'n' => $g['n'], 'units' => $g['units'], 'paid' => flxc_sq_money_list( $g['paid'] ) );
				},
				flxc_sq_groups( $rows, $spec['group_by'], 20 )
			)
		);
	}
	$pn = flxc_sq_preview_n();
	if ( $pn && $rows ) {
		$out['preview'] = array_map( 'flxc_sq_preview_row', array_slice( $rows, 0, $pn ) );
	}
	if ( ! empty( $res['unmatched'] ) && empty( $spec['not_in'] ) ) {
		$out['unmatched']   = count( $res['unmatched'] );
		$out['unmatched_e'] = array_slice( array_map( 'flxc_sq_mask_value', $res['unmatched'] ), 0, 5 );
	}
	if ( $res['truncated'] ) {
		$out['note'] = 'Satır sınırına ulaşıldı (' . flxc_sq_max_rows() . '); dönemi ya da süzgeci daralt.';
	} elseif ( $tot['count'] > $pn ) {
		$out['note'] = 'Önizleme ilk ' . $pn . ' satır. Tam liste istenirse staff_report_send set=' . $name . '.';
	}
	return $out;
}

/** Preview row for the model: few fields, masked phone. */
function flxc_sq_preview_row( array $r ) {
	$o = array();
	foreach ( array( 'no', 'donor', 'beneficiary', 'what', 'stage', 'place', 'count' ) as $k ) {
		// referral is shown by name only (its phones stay on the server).
		if ( isset( $r[ $k ] ) && '' !== (string) $r[ $k ] && 0 !== $r[ $k ] ) {
			$o[ $k ] = $r[ $k ];
		}
	}
	if ( isset( $r['paid_sum'] ) ) {
		$o['paid'] = flxc_money( $r['paid_sum'], (string) $r['currency'] );
	} elseif ( ! empty( $r['amount'] ) ) {
		$o['amount'] = flxc_money( $r['amount'], (string) $r['currency'] );
		$o['status'] = flxc_staff_status_label( $r['status'] );
	}
	if ( '' !== (string) ( $r['phone'] ?? '' ) ) {
		$o['phone'] = flxc_sq_mask( $r['phone'] );
	}
	if ( '' !== (string) ( $r['referral'] ?? '' ) ) {
		$o['referral'] = trim( preg_replace( '/\s*\([^)]*\)/', '', (string) $r['referral'] ) );
	}
	return $o;
}

function flxc_sq_mask_value( $v ) {
	return '' !== flxc_sq_tail( $v ) ? flxc_sq_mask( $v ) : (string) $v;
}

function flxc_sq_file_tool( array $a, $chat, array &$state, $save ) {
	$h = null;
	if ( ! empty( $state['sq_tdocs'] ) && empty( $a['message'] ) ) {
		$td = (array) end( $state['sq_tdocs'] );
		$h  = array( 'name' => (string) $td['name'], 'tkey' => (string) $td['key'] );
	} else {
		$m = flxc_sq_find_doc( $chat, (int) ( $a['message'] ?? 0 ) );
		if ( $m ) {
			$h = array( 'name' => (string) $m['media_name'], 'msg' => (int) $m['id'] );
		}
	}
	if ( ! $h ) {
		return array( 'ok' => false, 'error' => 'Son 3 günde gelen Excel (.xlsx) ya da CSV dosyası yok. Personelden dosyayı göndermesini iste (eski .xls ise Excel\'de .xlsx olarak kaydetsin).' );
	}
	$p = flxc_sq_file_load( $h, $chat );
	if ( is_wp_error( $p ) ) {
		return array( 'ok' => false, 'error' => $p->get_error_message() );
	}
	$col = ! empty( $a['column'] ) ? flxc_sq_col( $p['header'], (string) $a['column'] ) : -1;
	$col = $col >= 0 ? $col : flxc_sq_guess_col( $p['header'], $p['rows'] );
	$h  += array( 'col' => $col, 'label' => $h['name'] . ', ' . count( $p['rows'] ) . ' satır, eşleştirme sütunu: ' . ( $p['header'][ $col ] ?? '?' ) );
	$name = flxc_sq_put( $state, 'F', $h );
	$save( $state );
	$sample = array();
	foreach ( array_slice( $p['rows'], 0, 2 ) as $r ) {
		$sample[] = array_map( 'flxc_sq_mask_value', array_map( 'strval', array_slice( (array) $r, 0, 8 ) ) );
	}
	return array(
		'ok'           => true,
		'file'         => $name,
		'name'         => $h['name'],
		'rows'         => count( $p['rows'] ),
		'columns'      => array_slice( $p['header'], 0, 30 ),
		'match_column' => $p['header'][ $col ] ?? '',
		'sample'       => $sample,
	);
}

/* ---------- Reports ---------- */

/** Template params from args, merged over an existing template. */
function flxc_sq_template( array $a, array $old = array() ) {
	$t = $old + array( 'format' => 'text', 'title' => '', 'columns' => array(), 'line' => '', 'header' => '', 'footer' => '', 'sort' => '', 'group_by' => '', 'limit' => 0 );
	if ( isset( $a['format'] ) && in_array( $a['format'], array( 'text', 'xlsx', 'csv', 'pdf' ), true ) ) {
		$t['format'] = $a['format'];
	}
	foreach ( array( 'title', 'header', 'footer', 'line' ) as $k ) {
		if ( isset( $a[ $k ] ) ) {
			$t[ $k ] = mb_substr( sanitize_textarea_field( (string) $a[ $k ] ), 0, 'line' === $k ? 300 : 600 );
		}
	}
	if ( isset( $a['columns'] ) && is_array( $a['columns'] ) ) {
		$t['columns'] = array_slice( array_values( array_filter( array_map( 'sanitize_key', array_map( 'strval', $a['columns'] ) ) ) ), 0, 20 );
	}
	if ( isset( $a['sort'] ) ) {
		$t['sort'] = preg_replace( '/[^a-z_\-]/', '', (string) $a['sort'] );
	}
	if ( isset( $a['group_by'] ) ) {
		$t['group_by'] = sanitize_key( (string) $a['group_by'] );
	}
	if ( isset( $a['limit'] ) ) {
		$t['limit'] = max( 0, (int) $a['limit'] );
	}
	return $t;
}

/** Display value of a field. */
function flxc_sq_cell( array $r, $k ) {
	switch ( $k ) {
		case 'date':
		case 'last_date':
			return isset( $r[ $k ] ) ? flxc_sq_local( $r[ $k ] ) : '';
		case 'amount':
		case 'paid_sum':
		case 'pending_sum':
			return isset( $r[ $k ] ) && '' !== (string) $r['currency'] ? flxc_money( (float) $r[ $k ], (string) $r['currency'] ) : '';
		case 'status':
			return '' !== (string) ( $r['status'] ?? '' ) ? flxc_staff_status_label( $r['status'] ) : '';
		case 'phone':
			return '' !== (string) ( $r['phone'] ?? '' ) ? flxc_format_phone( $r['phone'] ) : '';
		case 'no':
			return ! empty( $r['no'] ) ? (string) $r['no'] : '';
	}
	return isset( $r[ $k ] ) && ! is_array( $r[ $k ] ) ? (string) $r[ $k ] : '';
}

/** Raw value for a spreadsheet cell (numbers stay numbers). */
function flxc_sq_raw( array $r, $k ) {
	if ( in_array( $k, array( 'amount', 'paid_sum', 'pending_sum', 'qty', 'count' ), true ) ) {
		return isset( $r[ $k ] ) ? (float) $r[ $k ] : '';
	}
	return flxc_sq_cell( $r, $k );
}

/** Fill {placeholders} of a line from a row. */
function flxc_sq_fill( $tpl, array $r, array $extra = array() ) {
	return preg_replace_callback(
		'/\{([a-z_]+)\}/',
		static function ( $m ) use ( $r, $extra ) {
			return array_key_exists( $m[1], $extra ) ? (string) $extra[ $m[1] ] : flxc_sq_cell( $r, $m[1] );
		},
		(string) $tpl
	);
}

function flxc_sq_sort( array $rows, $sort ) {
	if ( '' === (string) $sort ) {
		return $rows;
	}
	$desc = '-' === $sort[0];
	$k    = ltrim( $sort, '-' );
	usort(
		$rows,
		static function ( $a, $b ) use ( $k, $desc ) {
			$x = $a[ $k ] ?? '';
			$y = $b[ $k ] ?? '';
			$c = is_numeric( $x ) && is_numeric( $y ) ? ( (float) $x <=> (float) $y ) : strcmp( flxc_sq_name_key( (string) $x ), flxc_sq_name_key( (string) $y ) );
			return $desc ? -$c : $c;
		}
	);
	return $rows;
}

/** WhatsApp messages of a text report (each under ~3500 chars). */
function flxc_sq_render_text( array $t, array $rows, array $vars, $src ) {
	$fields = flxc_sq_fields( $src );
	$cols   = $t['columns'] ? $t['columns'] : array_slice( array_keys( $fields ), 0, 5 );
	$line   = '' !== $t['line'] ? $t['line'] : implode( ' · ', array_map( static function ( $c ) {
		return '{' . $c . '}';
	}, $cols ) );
	if ( '' === $t['line'] && false === strpos( $line, '{no}' ) ) {
		$line = '{n}. ' . $line;
	}
	$parts = array();
	if ( '' !== $t['title'] ) {
		$parts[] = '*' . $t['title'] . '*';
	}
	if ( '' !== $t['header'] ) {
		$parts[] = flxc_sq_fill( $t['header'], array(), $vars );
	}
	$body = array();
	$i    = 0;
	if ( '' !== $t['group_by'] ) {
		foreach ( flxc_sq_groups( $rows, $t['group_by'] ) as $g ) {
			$body[] = '';
			$body[] = '*' . $g['key'] . '* (' . $g['n'] . ( $g['paid'] ? ', ' . flxc_sq_money_list( $g['paid'] ) : '' ) . ')';
			foreach ( $rows as $r ) {
				if ( flxc_sq_group_of( $r, $t['group_by'] ) === $g['key'] ) {
					$body[] = flxc_sq_fill( $line, $r, array( 'n' => ++$i ) );
				}
			}
		}
	} else {
		foreach ( $rows as $r ) {
			$body[] = flxc_sq_fill( $line, $r, array( 'n' => ++$i ) );
		}
	}
	$foot = '' !== $t['footer'] ? flxc_sq_fill( $t['footer'], array(), $vars ) : sprintf( /* translators: 1: count, 2: paid */ __( 'Total %1$d records · paid %2$s', 'flx-chat' ), $vars['count'], $vars['paid'] );
	$msgs = array();
	$cur  = trim( implode( "\n", $parts ) );
	foreach ( $body as $b ) {
		if ( mb_strlen( $cur ) + mb_strlen( $b ) > 3500 ) {
			$msgs[] = rtrim( $cur );
			$cur    = '';
		}
		$cur .= ( '' !== $cur ? "\n" : '' ) . $b;
	}
	$cur   .= "\n\n" . $foot;
	$msgs[] = trim( $cur );
	return $msgs;
}

/** Rows → .xlsx bytes (one sheet, inline strings, bold header). */
function flxc_sq_xlsx__lazy( array $head, array $rows, $sheet = 'Rapor' ) {
	if ( ! class_exists( 'ZipArchive' ) ) {
		return '';
	}
	$esc  = static function ( $s ) {
		return htmlspecialchars( preg_replace( '/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', (string) $s ), ENT_XML1 | ENT_QUOTES, 'UTF-8' );
	};
	$col  = static function ( $i ) {
		$s = '';
		for ( $i++; $i > 0; $i = intdiv( $i - 1, 26 ) ) {
			$s = chr( 65 + ( $i - 1 ) % 26 ) . $s;
		}
		return $s;
	};
	$xml  = '';
	$all  = array_merge( array( $head ), $rows );
	foreach ( $all as $ri => $r ) {
		$xml .= '<row r="' . ( $ri + 1 ) . '">';
		foreach ( array_values( $r ) as $ci => $v ) {
			$ref = $col( $ci ) . ( $ri + 1 );
			if ( $ri && ( is_int( $v ) || is_float( $v ) ) ) {
				$xml .= '<c r="' . $ref . '"><v>' . $v . '</v></c>';
			} else {
				$xml .= '<c r="' . $ref . '" t="inlineStr"' . ( $ri ? '' : ' s="1"' ) . '><is><t xml:space="preserve">' . $esc( flx_csv_cell( (string) $v ) ) . '</t></is></c>';
			}
		}
		$xml .= '</row>';
	}
	require_once ABSPATH . 'wp-admin/includes/file.php'; // wp_tempnam(): only the panel's own pages load it.
	$tmp = wp_tempnam( 'flxc-sq.xlsx' );
	$zip = new ZipArchive();
	if ( true !== $zip->open( $tmp, ZipArchive::OVERWRITE ) ) {
		return '';
	}
	$zip->addFromString( '[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' );
	$zip->addFromString( '_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' );
	$zip->addFromString( 'xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' . $esc( mb_substr( preg_replace( '#[\\\\/?*\[\]:]#', ' ', $sheet ), 0, 31 ) ) . '" sheetId="1" r:id="rId1"/></sheets></workbook>' );
	$zip->addFromString( 'xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' );
	$zip->addFromString( 'xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>' );
	$zip->addFromString( 'xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>' . $xml . '</sheetData></worksheet>' );
	$zip->close();
	$bin = (string) file_get_contents( $tmp ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	wp_delete_file( $tmp );
	return $bin;
}

/* ---------- Saved report recipes (per staff member) ---------- */

/**
 * Saved recipes of a staff member: key => [ name, spec, t, at ]. Test chat: kept in the sandbox state.
 *
 * @return array
 */
function flxc_sq_saved( array $id, array $state, $sandbox ) {
	$all = $sandbox ? ( $state['sq_saved'] ?? array() ) : get_user_meta( (int) $id['user_id'], 'flxc_sq_saved', true );
	return is_array( $all ) ? $all : array();
}

function flxc_sq_saved_put( array $id, array &$state, $sandbox, array $all ) {
	$all = array_slice( $all, -20, null, true );
	if ( $sandbox ) {
		$state['sq_saved'] = $all;
	} else {
		update_user_meta( (int) $id['user_id'], 'flxc_sq_saved', $all );
	}
}

/** Saved recipe names for the prompt (names only). */
function flxc_sq_saved_names__lazy( array $id, array $state, $sandbox ) {
	return array_values( wp_list_pluck( flxc_sq_saved( $id, $state, $sandbox ), 'name' ) );
}

function flxc_sq_report_tool( array $id, array $a, $chat, array &$state, array &$ctx, $save, $sandbox = false ) {
	$saved = flxc_sq_saved( $id, $state, $sandbox );
	if ( ! empty( $a['forget'] ) ) {
		$k = flxc_sq_name_key( (string) $a['forget'] );
		if ( ! isset( $saved[ $k ] ) ) {
			return array( 'ok' => false, 'error' => 'Bu adla kayıtlı rapor yok. Kayıtlılar: ' . implode( ', ', wp_list_pluck( $saved, 'name' ) ) );
		}
		unset( $saved[ $k ] );
		flxc_sq_saved_put( $id, $state, $sandbox, $saved );
		$save( $state );
		return array( 'ok' => true, 'note' => 'Kayıtlı rapor silindi.' );
	}
	$recipe = null;
	if ( ! empty( $a['saved'] ) ) {
		$recipe = $saved[ flxc_sq_name_key( (string) $a['saved'] ) ] ?? null;
		if ( ! $recipe ) {
			return array( 'ok' => false, 'error' => 'Bu adla kayıtlı rapor yok. Kayıtlılar: ' . implode( ', ', wp_list_pluck( $saved, 'name' ) ) );
		}
	}
	$tname = ! empty( $a['template'] ) && preg_match( '/^T\d{1,3}$/', (string) $a['template'] ) ? (string) $a['template'] : '';
	$old   = '' !== $tname ? flxc_sq_get( $state, 'T', $tname ) : null;
	if ( '' !== $tname && ! $old ) {
		return array( 'ok' => false, 'error' => $tname . ' yok; template vermeden yeni şablonla gönder.' );
	}
	if ( $recipe && empty( $a['set'] ) ) {
		// A saved recipe re-runs its own query today and becomes the current set again.
		$spec = (array) $recipe['spec'];
		$set  = flxc_sq_put( $state, 'R', array( 'spec' => $spec, 'label' => flxc_sq_spec_text( $spec ) . ' (' . $recipe['name'] . ')' ) );
		$old  = $old ? $old : array( 't' => (array) $recipe['t'] );
	} else {
		$set = ! empty( $a['set'] ) ? (string) $a['set'] : (string) ( $old['set'] ?? flxc_sq_last( $state, 'R' ) );
		$rs  = '' !== $set ? flxc_sq_get( $state, 'R', $set ) : null;
		if ( ! $rs ) {
			return array( 'ok' => false, 'error' => 'Sonuç kümesi yok; önce staff_query.' );
		}
		$spec = (array) $rs['spec'];
	}
	$res  = flxc_sq_rows( $spec, $id, $chat, $state );
	if ( is_wp_error( $res ) ) {
		return array( 'ok' => false, 'error' => $res->get_error_message() );
	}
	$t    = flxc_sq_template( $a, $old ? (array) $old['t'] : array() );
	$src  = $spec['source'];
	$rows = flxc_sq_sort( $res['rows'], $t['sort'] );
	if ( $t['limit'] ) {
		$rows = array_slice( $rows, 0, $t['limit'] );
	}
	$tot  = flxc_sq_totals( $rows, $src );
	$vars = array(
		'count'   => $tot['count'],
		'units'   => $tot['units'],
		'paid'    => flxc_sq_money_list( $tot['paid'] ),
		'pending' => flxc_sq_money_list( $tot['pending'] ),
		'today'   => wp_date( 'j F Y' ),
		'title'   => $t['title'],
	);
	if ( 'pdf' === $t['format'] && count( $rows ) > 2000 ) {
		return array( 'ok' => false, 'error' => count( $rows ) . ' satır PDF için çok uzun (en çok 2000). format=xlsx ile gönder ya da limit ver.' );
	}
	if ( 'text' === $t['format'] && count( $rows ) > 300 ) {
		return array( 'ok' => false, 'error' => count( $rows ) . ' satır mesajla gönderilemeyecek kadar uzun (en çok 300). format=xlsx ile gönder ya da limit ver; personele kısaca söyle.' );
	}
	$fields = flxc_sq_fields( $src );
	$cols   = array_values( array_filter( $t['columns'] ? $t['columns'] : array_keys( $fields ), static function ( $c ) use ( $fields ) {
		return isset( $fields[ $c ] );
	} ) );
	$base   = sanitize_file_name( ( '' !== $t['title'] ? $t['title'] : __( 'Report', 'flx-chat' ) ) . '-' . wp_date( 'Y-m-d' ) );
	if ( 'text' === $t['format'] ) {
		foreach ( flxc_sq_render_text( $t, $rows, $vars, $src ) as $m ) {
			$ctx['after'][] = $m;
		}
	} else {
		$head = array_map(
			static function ( $c ) use ( $fields ) {
				return $fields[ $c ];
			},
			$cols
		);
		$data = array_map(
			static function ( $r ) use ( $cols ) {
				return array_map(
					static function ( $c ) use ( $r ) {
						return flxc_sq_raw( $r, $c );
					},
					$cols
				);
			},
			$rows
		);
		if ( 'pdf' === $t['format'] ) {
			$disp = array_map(
				static function ( $r ) use ( $cols ) {
					return array_map(
						static function ( $c ) use ( $r ) {
							return flxc_sq_cell( $r, $c );
						},
						$cols
					);
				},
				$rows
			);
			$foot = '' !== $t['footer'] ? flxc_sq_fill( $t['footer'], array(), $vars ) : sprintf( /* translators: 1: count, 2: paid */ __( 'Total %1$d records · paid %2$s', 'flx-chat' ), $vars['count'], $vars['paid'] );
			$bin  = flxc_sq_pdf( '' !== $t['title'] ? $t['title'] : __( 'Report', 'flx-chat' ), '' !== $t['header'] ? flxc_sq_fill( $t['header'], array(), $vars ) : '', $head, $disp, $foot );
			if ( '' === $bin ) {
				return array( 'ok' => false, 'error' => 'PDF üretilemedi (Flux PDF & Certificates kurulu değil). Excel ya da metin olarak gönder.' );
			}
			$mime = 'application/pdf';
		} elseif ( 'xlsx' === $t['format'] ) {
			$bin  = flxc_sq_xlsx( $head, $data, '' !== $t['title'] ? $t['title'] : __( 'Report', 'flx-chat' ) );
			$mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
		} else {
			$fh = fopen( 'php://temp', 'w+' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
			fwrite( $fh, "\xEF\xBB\xBF" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
			foreach ( array_merge( array( $head ), $data ) as $r ) {
				fputcsv( $fh, array_map( 'flx_csv_cell', $r ), ';', '"', '\\' );
			}
			rewind( $fh );
			$bin  = (string) stream_get_contents( $fh );
			fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions
			$mime = 'text/csv';
		}
		if ( '' === $bin ) {
			return array( 'ok' => false, 'error' => 'Dosya üretilemedi (sunucuda zip yok). Metin olarak gönder.' );
		}
		$ctx['files'][] = array(
			'name'    => $base . '.' . $t['format'],
			'mime'    => $mime,
			'data'    => 'data:' . $mime . ';base64,' . base64_encode( $bin ),
			'caption' => '' !== $t['header'] ? flxc_sq_fill( $t['header'], array(), $vars ) : ( '' !== $t['title'] ? $t['title'] : '' ) . ' (' . $tot['count'] . ')',
		);
	}
	$fmt   = $t['format'];
	$label = $fmt . ', ' . $set . ', ' . ( $cols ? implode( '/', 'text' === $fmt && '' !== $t['line'] ? array( $t['line'] ) : $cols ) : '' ) . ( '' !== $t['sort'] ? ', sort ' . $t['sort'] : '' ) . ( '' !== $t['group_by'] ? ', group ' . $t['group_by'] : '' );
	$tname = flxc_sq_put( $state, 'T', array( 't' => $t, 'set' => $set, 'label' => '' !== $t['title'] ? $t['title'] . ' (' . $label . ')' : $label ), $tname );
	$kept  = '';
	if ( ! empty( $a['save_as'] ) ) {
		$sname = mb_substr( sanitize_text_field( (string) $a['save_as'] ), 0, 60 );
		$k     = flxc_sq_name_key( $sname );
		if ( '' !== $k ) {
			unset( $spec['match'], $spec['match_file'], $spec['match_col'] ); // a list from one chat is not part of a recipe
			$saved[ $k ] = array( 'name' => $sname, 'spec' => $spec, 't' => $t, 'at' => time() );
			flxc_sq_saved_put( $id, $state, $sandbox, $saved );
			$kept = $sname;
		}
	}
	// 1.81.0 (Ahmet): kayıtlı raporun zamanlaması (personelin kendi sohbetine; flxc_sq_sched_run).
	$sched = '';
	if ( isset( $a['schedule'] ) && is_array( $a['schedule'] ) ) {
		$sk = '' !== $kept ? flxc_sq_name_key( $kept ) : ( ! empty( $a['saved'] ) ? flxc_sq_name_key( (string) $a['saved'] ) : '' );
		if ( '' !== $sk && isset( $saved[ $sk ] ) ) {
			$sc = flxc_sq_sched_clean( (array) $a['schedule'] );
			if ( $sc ) {
				$sc['chat']              = $sandbox ? 0 : (int) ( $chat['id'] ?? 0 );
				$saved[ $sk ]['sched'] = $sc;
				$sched                 = flxc_sq_sched_text( $sc );
			} else {
				unset( $saved[ $sk ]['sched'] );
				$sched = 'off';
			}
			flxc_sq_saved_put( $id, $state, $sandbox, $saved );
		}
	}
	$save( $state );
	return array(
		'ok'       => true,
		'schedule' => $sched,
		'template' => $tname,
		'rows'     => $tot['count'],
		'format'   => $fmt,
		'saved_as' => $kept,
		'note'     => 'Rapor sistemden ayrı mesaj' . ( 'text' === $fmt ? 'lar' : ' (dosya)' ) . ' olarak gidiyor; satırları tekrar yazma, tek kısa cümle yaz. Düzeltme istenirse template=' . $tname . '.',
	);
}

/**
 * Table → PDF bytes with Flux PDF & Certificates' TCPDF and its Arimo font (Turkish letters). '' when missing.
 *
 * @param string[]   $head
 * @param string[][] $rows
 */
function flxc_sq_pdf( $title, $intro, array $head, array $rows, $foot ) {
	if ( ! function_exists( 'flxs_load_tcpdf' ) || ! function_exists( 'flxs_font_file' ) || ! function_exists( 'flxs_upload_dir' ) ) {
		return '';
	}
	try {
		flxs_load_tcpdf();
		$dir = flxs_upload_dir()['dir'] . '/fonts/';
		if ( ! is_dir( $dir ) ) {
			wp_mkdir_p( $dir );
		}
		$font = TCPDF_FONTS::addTTFfont( flxs_font_file( 'arimo' ), 'TrueTypeUnicode', '', 32, $dir );
		$bold = TCPDF_FONTS::addTTFfont( flxs_font_file( 'arimo-bold' ), 'TrueTypeUnicode', '', 32, $dir );
		if ( ! $font ) {
			return '';
		}
		$pdf = new TCPDF( count( $head ) > 5 ? 'L' : 'P', 'mm', 'A4', true, 'UTF-8', false );
		$pdf->setPrintHeader( false );
		$pdf->setPrintFooter( false );
		$pdf->SetMargins( 12, 12, 12 );
		$pdf->SetAutoPageBreak( true, 12 );
		$pdf->SetTitle( $title );
		$pdf->SetCreator( 'Flux Chat' );
		$pdf->AddFont( $font, '', $dir . $font . '.php' );
		// Bold text (headings, <th>, <b>) uses the same family with the B style.
		$pdf->AddFont( $font, 'B', $dir . ( $bold ? $bold : $font ) . '.php' );
		$pdf->AddFont( $font, 'I', $dir . $font . '.php' );
		$pdf->AddFont( $font, 'BI', $dir . ( $bold ? $bold : $font ) . '.php' );
		$pdf->AddPage();
		$e    = static function ( $v ) {
			return esc_html( (string) $v );
		};
		$html = '<h2>' . $e( $title ) . '</h2>';
		$html .= '' !== trim( (string) $intro ) ? '<p>' . nl2br( $e( $intro ) ) . '</p>' : '';
		$html .= '<p style="color:#666;font-size:8pt;">' . $e( wp_date( 'j F Y H:i' ) ) . '</p>';
		$html .= '<table cellpadding="3" border="0.2" style="font-size:8pt;"><thead><tr style="background-color:#eeeeee;">';
		foreach ( $head as $h ) {
			$html .= '<th><b>' . $e( $h ) . '</b></th>';
		}
		$html .= '</tr></thead><tbody>';
		foreach ( $rows as $i => $r ) {
			$html .= '<tr' . ( $i % 2 ? ' style="background-color:#f7f7f7;"' : '' ) . '>';
			foreach ( $r as $v ) {
				$html .= '<td>' . $e( $v ) . '</td>';
			}
			$html .= '</tr>';
		}
		$html .= '</tbody></table><p><b>' . $e( $foot ) . '</b></p>';
		$pdf->SetFont( $font, '', 9 );
		$pdf->writeHTML( $html, true, false, true, false, '' );
		return (string) $pdf->Output( '', 'S' );
	} catch ( \Throwable $ex ) {
		return '';
	}
}

/* ---------- 1.81.0: zamanlanmış kişisel rapor ---------- */

/** @return array|null { freq, time, weekday, day } ya da null (kapalı) */
function flxc_sq_sched_clean( array $s ) {
	$freq = in_array( (string) ( $s['freq'] ?? '' ), array( 'daily', 'weekly', 'monthly' ), true ) ? (string) $s['freq'] : '';
	if ( '' === $freq ) {
		return null;
	}
	$time = preg_match( '/^(\d{1,2}):(\d{2})$/', (string) ( $s['time'] ?? '' ), $m ) && (int) $m[1] < 24 && (int) $m[2] < 60 ? sprintf( '%02d:%02d', (int) $m[1], (int) $m[2] ) : '09:00';
	return array(
		'freq'    => $freq,
		'time'    => $time,
		'weekday' => max( 1, min( 7, (int) ( $s['weekday'] ?? 1 ) ) ),
		'day'     => max( 1, min( 28, (int) ( $s['day'] ?? 1 ) ) ),
		'last'    => '',
	);
}

function flxc_sq_sched_text( array $s ) {
	$days = array( 1 => 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar' );
	if ( 'weekly' === $s['freq'] ) {
		return 'her ' . $days[ (int) $s['weekday'] ] . ' ' . $s['time'];
	}
	if ( 'monthly' === $s['freq'] ) {
		return 'her ayın ' . (int) $s['day'] . '\'i ' . $s['time'];
	}
	return 'her gün ' . $s['time'];
}

/** Bugün bu zamanlamanın günü ve saati geldi mi (bugün henüz gönderilmediyse). */
function flxc_sq_sched_due( array $s ) {
	$today = wp_date( 'Y-m-d' );
	if ( ( $s['last'] ?? '' ) === $today ) {
		return false;
	}
	list( $h, $i ) = array_map( 'intval', explode( ':', (string) $s['time'] ) );
	if ( (int) wp_date( 'G' ) * 60 + (int) wp_date( 'i' ) < $h * 60 + $i ) {
		return false;
	}
	if ( 'weekly' === $s['freq'] && (int) wp_date( 'N' ) !== (int) $s['weekday'] ) {
		return false;
	}
	if ( 'monthly' === $s['freq'] && (int) wp_date( 'j' ) !== (int) $s['day'] ) {
		return false;
	}
	return true;
}

/** Panel / webhook dürtmesinde (en çok 5 dk'da bir): vakti gelen kayıtlı raporlar personelin sohbetine gider. */
function flxc_sq_sched_run() {
	if ( ! function_exists( 'flxc_sq_on' ) || ! flxc_sq_on() || get_transient( 'flxc_sq_sched' ) ) {
		return;
	}
	set_transient( 'flxc_sq_sched', 1, 5 * MINUTE_IN_SECONDS );
	if ( ! flxc_lock_acquire( 'sq_sched', 240 ) ) {
		return;
	}
	try {
		foreach ( get_users( array( 'meta_key' => 'flxc_sq_saved', 'fields' => 'ID', 'number' => 300 ) ) as $uid ) { // phpcs:ignore WordPress.DB.SlowDBQuery
			$all = get_user_meta( (int) $uid, 'flxc_sq_saved', true );
			if ( ! is_array( $all ) ) {
				continue;
			}
			foreach ( $all as $k => $r ) {
				$sc = isset( $r['sched'] ) && is_array( $r['sched'] ) ? $r['sched'] : null;
				if ( ! $sc || empty( $sc['chat'] ) || ! flxc_sq_sched_due( $sc ) ) {
					continue;
				}
				$all[ $k ]['sched']['last'] = wp_date( 'Y-m-d' );
				update_user_meta( (int) $uid, 'flxc_sq_saved', $all );
				$chat  = flxc_get_chat( (int) $sc['chat'] );
				$state = $chat ? flxc_bot_state( $chat ) : array();
				$id    = $chat ? flxc_staff_identity( $chat, $state ) : null;
				if ( ! $id || (int) $id['user_id'] !== (int) $uid || flxc_chat_blocked( $chat ) ) {
					continue; // personel artık yetkili değil ya da sohbet başka kişinin
				}
				$ctx  = array( 'after' => array(), 'files' => array() );
				$save = static function ( $st ) use ( $chat ) {
					flxc_bot_save_state( (int) $chat['id'], $st );
				};
				$res = flxc_sq_report_tool( $id, array( 'saved' => (string) $r['name'] ), $chat, $state, $ctx, $save, false );
				if ( empty( $res['ok'] ) ) {
					continue;
				}
				flxc_send( $chat, array( 'type' => 'text', 'body' => '🗓️ ' . (string) $r['name'], 'source' => 'bot', 'user_id' => 0, 'preview' => false ) );
				flxc_sq_flush_ctx( $chat, $ctx );
			}
		}
	} finally {
		flxc_lock_release( 'sq_sched' );
	}
}
add_action( 'flxc_jobs_poked', 'flxc_sq_sched_run' );
add_action( 'flxc_jobs_tick', 'flxc_sq_sched_run' );

/** Asistan turu dışında üretilen rapor mesajlarını ve dosyalarını gönderir. */
function flxc_sq_flush_ctx( $chat, array $ctx ) {
	foreach ( (array) ( $ctx['after'] ?? array() ) as $i => $t ) {
		$t = trim( (string) $t );
		if ( '' !== $t ) {
			flxc_send( $chat, array( 'type' => 'text', 'body' => $t, 'source' => 'bot', 'user_id' => 0, 'preview' => false, 'delay' => $i ? 900 : 0 ) );
		}
	}
	foreach ( (array) ( $ctx['files'] ?? array() ) as $f ) {
		if ( ! is_array( $f ) || empty( $f['name'] ) || empty( $f['data'] ) || ! preg_match( '/^data:[^;,]+(?:;[^;,]+)*;base64,(.+)$/s', (string) $f['data'], $dm ) ) {
			continue;
		}
		$bin = base64_decode( $dm[1], true );
		require_once ABSPATH . 'wp-admin/includes/file.php'; // wp_tempnam(): only the panel's own pages load it.
		$tmp = false !== $bin ? wp_tempnam( sanitize_file_name( (string) $f['name'] ) ) : '';
		if ( ! $tmp || false === file_put_contents( $tmp, $bin ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions
			continue;
		}
		flxc_send( $chat, array( 'type' => 'document', 'body' => (string) ( $f['caption'] ?? '' ), 'file' => $tmp, 'mime' => (string) ( $f['mime'] ?? 'application/octet-stream' ), 'name' => (string) $f['name'], 'source' => 'bot', 'user_id' => 0, 'delay' => 900 ) );
	}
}
