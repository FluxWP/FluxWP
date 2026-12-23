<?php
/**
 * Uygulamanın ana sayfası (WordPress Başlangıç karşılığı): GET flxapp/v1/dashboard.
 *
 *   { cards: [ { id, title, value, sub?, icon, tone?, open?, url? } ],
 *     lists: [ { id, title, icon, open?, url?, items: [ { title, sub?, meta?, url? } ] } ] }
 *
 * `value` metindir (biçimlendirilmiş sayı/tutar). `open`: menü slug'ı ya da `mod:<modül>` (uygulama o ekranı açar),
 * `url`: panel sayfası (uygulama içinde web görünümünde açılır). `tone`: accent | warn.
 * WordPress çekirdeği ve WooCommerce kartları burada; paketler `flxapp_dashboard` filtresiyle kendi kart/listesini ekler:
 *
 *   add_filter( 'flxapp_dashboard', function ( $d, $user ) {
 *       if ( user_can( $user, 'flxb_manage' ) ) {
 *           $d['cards'][] = array( 'id' => 'flxb-today', 'title' => __( 'Bugünkü bağış', 'flx-donate' ), 'value' => '1.250 ₺', 'icon' => 'heart', 'open' => 'mod:flxb-review' );
 *       }
 *       return $d;
 *   }, 10, 2 );
 *
 * Kart ve liste sırası `order` (varsayılan 50) ile belirlenir. Her kart kullanıcının yetkisine göre eklenir.
 *
 * @flx-lazy rest_api_init
 * @flx-lazy-order 25
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/rest.php';

add_action(
	'rest_api_init',
	function () {
		register_rest_route( 'flxapp/v1', '/dashboard', array( 'methods' => 'GET', 'callback' => 'flxapp_rest_dashboard', 'permission_callback' => 'flxapp_logged_in' ) );
	}
);

function flxapp_rest_dashboard() {
	$u = wp_get_current_user();
	$d = array(
		'cards' => array(),
		'lists' => array(),
	);
	$d = flxapp_dash_wp( $d, $u );
	$d = flxapp_dash_wc( $d, $u );
	$d = (array) apply_filters( 'flxapp_dashboard', $d, $u );
	foreach ( array( 'cards', 'lists' ) as $k ) {
		$rows = array_values( array_filter( (array) ( $d[ $k ] ?? array() ), 'is_array' ) );
		foreach ( $rows as $i => $row ) {
			$rows[ $i ] = flxapp_dash_target( $row );
			foreach ( (array) ( $row['items'] ?? array() ) as $j => $it ) {
				$rows[ $i ]['items'][ $j ] = flxapp_dash_target( $it );
			}
		}
		usort( $rows, fn( $a, $b ) => ( (int) ( $a['order'] ?? 50 ) ) <=> ( (int) ( $b['order'] ?? 50 ) ) );
		$d[ $k ] = $rows;
	}
	return $d;
}

/**
 * `open` hedefini §6 sözdizimine çevirir: eski `mod:<id>` → `module:<id>`, çıplak menü slug'ı → `menu:<slug>`;
 * `open` yoksa `url`'den `web:<admin yolu>`. Hedefi uygulamada yoksa uygulama `url`'i web görünümünde açar.
 */
function flxapp_dash_target( array $row ) {
	$open = (string) ( $row['open'] ?? '' );
	if ( 0 === strpos( $open, 'mod:' ) ) {
		$open = 'module:' . substr( $open, 4 );
	} elseif ( '' !== $open && false === strpos( $open, ':' ) && ! in_array( $open, array( 'more', 'search', 'notifications', 'accounts', 'settings' ), true ) ) {
		$open = 'menu:' . $open;
	}
	if ( '' === $open && ! empty( $row['url'] ) && 0 === strpos( (string) $row['url'], admin_url() ) ) {
		$open = 'web:' . substr( (string) $row['url'], strlen( admin_url() ) );
	}
	if ( '' !== $open ) {
		$row['open'] = $open;
	}
	return $row;
}

function flxapp_dash_num( $n ) {
	return number_format_i18n( (float) $n );
}

/** Kısa tarih: bugün saat, yoksa gün ay. */
function flxapp_dash_when( $gmt ) {
	$ts = is_numeric( $gmt ) ? (int) $gmt : strtotime( $gmt . ' UTC' );
	if ( ! $ts ) {
		return '';
	}
	return wp_date( 'Y-m-d' ) === wp_date( 'Y-m-d', $ts ) ? flx_date( $ts, 'time' ) : flx_date( $ts, 'short' );
}

/* ───────── WordPress çekirdeği ───────── */

function flxapp_dash_wp( $d, $u ) {
	if ( user_can( $u, 'edit_posts' ) ) {
		$pc            = wp_count_posts( 'post' );
		$d['cards'][]  = array(
			'id'    => 'wp-posts',
			'title' => __( 'Posts', 'flx-app' ),
			'value' => flxapp_dash_num( $pc->publish ?? 0 ),
			/* translators: %s: taslak sayısı */
			'sub'   => (int) ( $pc->draft ?? 0 ) ? sprintf( __( '%s drafts', 'flx-app' ), flxapp_dash_num( $pc->draft ) ) : '',
			'icon'  => 'post',
			'open'  => 'screen:core/posts',
			'url'   => admin_url( 'edit.php' ),
			'order' => 60,
		);
		$drafts = get_posts(
			array(
				'post_type'      => array( 'post', 'page' ),
				'post_status'    => 'draft',
				'author'         => $u->ID,
				'posts_per_page' => 5,
				'orderby'        => 'modified',
				'no_found_rows'  => true,
			)
		);
		if ( $drafts ) {
			$d['lists'][] = array(
				'id'    => 'wp-drafts',
				'title' => __( 'My drafts', 'flx-app' ),
				'icon'  => 'post',
				'open'  => 'screen:core/posts',
				'url'   => admin_url( 'edit.php?post_status=draft&author=' . $u->ID ),
				'order' => 60,
				'items' => array_map(
					fn( $p ) => array(
						'title' => get_the_title( $p ) !== '' ? get_the_title( $p ) : __( '(no title)', 'flx-app' ),
						'meta'  => flxapp_dash_when( $p->post_modified_gmt ),
						'open'  => 'screen:core/' . ( 'page' === $p->post_type ? 'page' : 'post' ),
						'params' => array( 'id' => $p->ID ),
						'url'   => get_edit_post_link( $p->ID, 'raw' ),
					),
					$drafts
				),
			);
		}
	}
	if ( user_can( $u, 'edit_pages' ) ) {
		$pg           = wp_count_posts( 'page' );
		$d['cards'][] = array(
			'id'    => 'wp-pages',
			'title' => __( 'Pages', 'flx-app' ),
			'value' => flxapp_dash_num( $pg->publish ?? 0 ),
			'icon'  => 'page',
			'open'  => 'screen:core/pages',
			'url'   => admin_url( 'edit.php?post_type=page' ),
			'order' => 62,
		);
	}
	if ( user_can( $u, 'moderate_comments' ) ) {
		$cc           = wp_count_comments();
		$wait         = (int) $cc->moderated;
		$d['cards'][] = array(
			'id'    => 'wp-comments',
			'title' => __( 'Pending comments', 'flx-app' ),
			'value' => flxapp_dash_num( $wait ),
			/* translators: %s: onaylı yorum sayısı */
			'sub'   => sprintf( __( '%s approved', 'flx-app' ), flxapp_dash_num( $cc->approved ) ),
			'icon'  => 'comment',
			'tone'  => $wait ? 'warn' : '',
			'open'  => 'screen:core/comments',
			'url'   => admin_url( 'edit-comments.php' . ( $wait ? '?comment_status=moderated' : '' ) ),
			'order' => 40,
		);
		$recent = get_comments(
			array(
				'number' => 5,
				'status' => 'all',
				'type'   => 'comment',
			)
		);
		if ( $recent ) {
			$d['lists'][] = array(
				'id'    => 'wp-comments',
				'title' => __( 'Recent comments', 'flx-app' ),
				'icon'  => 'comment',
				'url'   => admin_url( 'edit-comments.php' ),
				'order' => 70,
				'items' => array_map(
					fn( $c ) => array(
						'title' => wp_trim_words( wp_strip_all_tags( $c->comment_content ), 12 ),
						'sub'   => $c->comment_author . ' · ' . get_the_title( $c->comment_post_ID ),
						'meta'  => '0' === $c->comment_approved ? __( 'Pending', 'flx-app' ) : flxapp_dash_when( $c->comment_date_gmt ),
						'open'  => 'screen:core/comment',
						'params' => array( 'id' => (int) $c->comment_ID ),
						'url'   => admin_url( 'comment.php?action=editcomment&c=' . $c->comment_ID ),
					),
					$recent
				),
			);
		}
	}
	if ( user_can( $u, 'upload_files' ) ) {
		$m            = wp_count_attachments();
		$total        = 0;
		foreach ( (array) $m as $k => $v ) {
			$total += 'trash' === $k ? 0 : (int) $v;
		}
		$d['cards'][] = array(
			'id'    => 'wp-media',
			'title' => __( 'Media', 'flx-app' ),
			'value' => flxapp_dash_num( $total ),
			'icon'  => 'media',
			'open'  => 'screen:core/media',
			'url'   => admin_url( 'upload.php' ),
			'order' => 64,
		);
	}
	if ( user_can( $u, 'list_users' ) ) {
		$uc           = count_users();
		$d['cards'][] = array(
			'id'    => 'wp-users',
			'title' => __( 'Users', 'flx-app' ),
			'value' => flxapp_dash_num( $uc['total_users'] ?? 0 ),
			'icon'  => 'users',
			'open'  => 'screen:core/users',
			'url'   => admin_url( 'users.php' ),
			'order' => 66,
		);
	}
	if ( user_can( $u, 'update_plugins' ) || user_can( $u, 'update_themes' ) || user_can( $u, 'update_core' ) ) {
		$up = wp_get_update_data();
		$n  = (int) ( $up['counts']['total'] ?? 0 );
		if ( $n ) {
			$d['cards'][] = array(
				'id'    => 'wp-updates',
				'title' => __( 'Updates', 'flx-app' ),
				'value' => flxapp_dash_num( $n ),
				'icon'  => 'update',
				'tone'  => 'warn',
				'open'  => 'web:update-core.php',
				'url'   => admin_url( 'update-core.php' ),
				'order' => 45,
			);
		}
	}
	return $d;
}

/* ───────── WooCommerce ───────── */

/** Sipariş listesi adresi: HPOS açıksa wc-orders, değilse klasik shop_order listesi. */
function flxapp_dash_orders_url( $status = '' ) {
	$hpos = class_exists( '\\Automattic\\WooCommerce\\Utilities\\OrderUtil' ) && \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
	$base = $hpos ? 'admin.php?page=wc-orders' : 'edit.php?post_type=shop_order';
	return admin_url( $base . ( $status ? '&' . ( $hpos ? 'status' : 'post_status' ) . '=' . $status : '' ) );
}

/** wc_get_orders varsayılan türleri (view-orders; iade kayıtları da girer). */
function flxapp_dash_wc_types() {
	$types = function_exists( 'wc_get_order_types' ) ? wc_get_order_types( 'view-orders' ) : array( 'shop_order' );
	return array_values( array_filter( array_map( 'strval', (array) $types ) ) );
}

/**
 * Toplam ve adet. Hata olursa null (çağıran nesne döngüsüne düşer).
 * Tarih sınırı wc_get_orders ile aynı: yerel günün başı, date_created_gmt / post_date_gmt.
 * İade satırının toplamı eksi olduğu için SUM, eski get_total() döngüsü gibi netler.
 *
 * @param bool  $dated     true ise $gmt'den sonrası.
 * @param array $statuses  wc- önekli durumlar.
 * @param string $gmt      Y-m-d H:i:s, UTC.
 * @return array|null sum, count
 */
function flxapp_dash_wc_aggregate( $dated, array $statuses, $gmt ) {
	global $wpdb;
	$types = flxapp_dash_wc_types();
	if ( ! $types || ! $statuses ) {
		return null;
	}
	$hpos = class_exists( '\Automattic\WooCommerce\Utilities\OrderUtil' ) && \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
	$in_t = implode( ',', array_fill( 0, count( $types ), '%s' ) );
	$in_s = implode( ',', array_fill( 0, count( $statuses ), '%s' ) );
	$args = array_merge( $types, $statuses );
	if ( $hpos ) {
		$table = class_exists( '\Automattic\WooCommerce\Internal\DataStores\Orders\OrdersTableDataStore' )
			? \Automattic\WooCommerce\Internal\DataStores\Orders\OrdersTableDataStore::get_orders_table_name()
			: $wpdb->prefix . 'wc_orders';
		$sum   = $dated ? 'COALESCE(SUM(total_amount), 0)' : '0';
		$sql   = "SELECT COUNT(*) AS n, {$sum} AS total FROM {$table} WHERE type IN ($in_t) AND status IN ($in_s)";
		if ( $dated ) {
			$sql   .= ' AND date_created_gmt >= %s';
			$args[] = $gmt;
		}
	} else {
		$sum = $dated ? "COALESCE(SUM(CAST((SELECT pm.meta_value FROM {$wpdb->postmeta} pm WHERE pm.post_id = p.ID AND pm.meta_key = '_order_total' LIMIT 1) AS DECIMAL(20,6))), 0)" : '0';
		$sql = "SELECT COUNT(*) AS n, {$sum} AS total FROM {$wpdb->posts} p WHERE p.post_type IN ($in_t) AND p.post_status IN ($in_s)";
		if ( $dated ) {
			$sql   .= ' AND p.post_date_gmt >= %s';
			$args[] = $gmt;
		}
	}
	$wpdb->last_error = '';
	$row              = $wpdb->get_row( $wpdb->prepare( $sql, $args ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
	if ( '' !== $wpdb->last_error || ! is_object( $row ) ) {
		return null;
	}
	return array(
		'sum'   => (float) $row->total,
		'count' => (int) $row->n,
	);
}

/** Sabit anahtar; aralık ve sorgu biçimi değerin içinde. 60 sn. */
function flxapp_dash_wc_remember( $key, $range, array $shape, $compute ) {
	$cached = get_transient( $key );
	if ( is_array( $cached ) && ( $cached['range'] ?? null ) === $range && ( $cached['shape'] ?? null ) === $shape && isset( $cached['count'] ) ) {
		return $cached;
	}
	$value          = $compute();
	$value['range'] = $range;
	$value['shape'] = $shape;
	set_transient( $key, $value, 60 );
	return $value;
}

function flxapp_dash_wc_shape( array $statuses ) {
	$hpos = class_exists( '\Automattic\WooCommerce\Utilities\OrderUtil' ) && \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
	return array(
		'hpos'     => $hpos ? 1 : 0,
		'statuses' => array_values( $statuses ),
		'types'    => flxapp_dash_wc_types(),
	);
}

function flxapp_dash_wc_paid( array $statuses, $start ) {
	$gmt = gmdate( 'Y-m-d H:i:s', (int) $start );
	return flxapp_dash_wc_remember(
		'flxapp_dash_wc_paid',
		$gmt,
		flxapp_dash_wc_shape( $statuses ),
		function () use ( $statuses, $start, $gmt ) {
			$row = flxapp_dash_wc_aggregate( true, $statuses, $gmt );
			if ( is_array( $row ) ) {
				return $row;
			}
			$today = wc_get_orders(
				array(
					'limit'        => 500,
					'status'       => $statuses,
					'date_created' => '>=' . $start,
					'return'       => 'objects',
				)
			);
			$sum = 0.0;
			foreach ( $today as $o ) {
				$sum += (float) $o->get_total();
			}
			return array(
				'sum'   => $sum,
				'count' => count( $today ),
			);
		}
	);
}

function flxapp_dash_wc_waiting() {
	$statuses = array( 'wc-on-hold', 'wc-pending' );
	return flxapp_dash_wc_remember(
		'flxapp_dash_wc_wait',
		'',
		flxapp_dash_wc_shape( $statuses ),
		function () use ( $statuses ) {
			$row = flxapp_dash_wc_aggregate( false, $statuses, '' );
			if ( is_array( $row ) ) {
				return $row;
			}
			$waiting = wc_get_orders(
				array(
					'limit'  => -1,
					'status' => $statuses,
					'return' => 'ids',
				)
			);
			return array(
				'sum'   => 0.0,
				'count' => count( $waiting ),
			);
		}
	);
}

function flxapp_dash_wc( $d, $u ) {
	if ( ! function_exists( 'wc_get_orders' ) || ! ( user_can( $u, 'edit_shop_orders' ) || user_can( $u, 'manage_woocommerce' ) ) ) {
		return $d;
	}
	$paid  = function_exists( 'wc_get_is_paid_statuses' ) ? wc_get_is_paid_statuses() : array( 'processing', 'completed' );
	$paid  = array_map( fn( $s ) => 'wc-' . $s, (array) $paid );
	$start = ( new DateTimeImmutable( 'today', wp_timezone() ) )->getTimestamp();
	$today = flxapp_dash_wc_paid( $paid, $start );
	$sum   = (float) $today['sum'];
	$cur          = get_woocommerce_currency();
	$d['cards'][] = array(
		'id'    => 'wc-today',
		'title' => __( 'Today\'s orders', 'flx-app' ),
		'value' => html_entity_decode( wp_strip_all_tags( wc_price( $sum, array( 'currency' => $cur ) ) ), ENT_QUOTES, 'UTF-8' ),
		/* translators: %s: sipariş sayısı */
		'sub'   => sprintf( __( '%s orders', 'flx-app' ), flxapp_dash_num( $today['count'] ) ),
		'icon'  => 'cart',
		'tone'  => 'accent',
		'open'  => 'screen:woo/orders',
		'url'   => flxapp_dash_orders_url(),
		'order' => 10,
	);
	$n       = (int) flxapp_dash_wc_waiting()['count'];
	$d['cards'][] = array(
		'id'    => 'wc-waiting',
		'title' => __( 'Awaiting payment', 'flx-app' ),
		'value' => flxapp_dash_num( $n ),
		'icon'  => 'clock',
		'tone'  => $n ? 'warn' : '',
		'open'  => 'screen:woo/orders',
		'url'   => flxapp_dash_orders_url( 'wc-on-hold' ),
		'order' => 20,
	);
	$recent = wc_get_orders(
		array(
			'limit'   => 6,
			'orderby' => 'date',
			'order'   => 'DESC',
			'type'    => 'shop_order',
			'return'  => 'objects',
		)
	);
	if ( $recent ) {
		$d['lists'][] = array(
			'id'    => 'wc-orders',
			'title' => __( 'Recent orders', 'flx-app' ),
			'icon'  => 'cart',
			'url'   => flxapp_dash_orders_url(),
			'order' => 10,
			'items' => array_map(
				function ( $o ) {
					$name = trim( $o->get_formatted_billing_full_name() );
					return array(
						'title' => '#' . $o->get_order_number() . ( '' !== $name ? ' · ' . $name : '' ),
						'sub'   => wc_get_order_status_name( $o->get_status() ) . ' · ' . flxapp_dash_when( $o->get_date_created() ? $o->get_date_created()->getTimestamp() : 0 ),
						'meta'  => html_entity_decode( wp_strip_all_tags( $o->get_formatted_order_total() ), ENT_QUOTES, 'UTF-8' ),
						'open'  => 'screen:woo/order',
						'params' => array( 'id' => $o->get_id() ),
						'url'   => $o->get_edit_order_url(),
					);
				},
				$recent
			),
		);
	}
	return $d;
}
