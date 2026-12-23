<?php
/**
 * Presets outside the screen: the install queue (a preset plugin that was just activated), labels and
 * requirement checks. Loaded on every request, because the Presets screen reads and writes over GraphQL,
 * which is not an admin request.
 *
 * @flx-lazy
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/registry.php';

/* ---------- İlk kurulum ---------- */

/** Ön ayar eklentisi etkinleşince çağırır: boş sitede kendiliğinden uygulanır, doluysa bildirim çıkar. */
function flxk_preset_activated__lazy( $id ) {
	$q   = (array) get_option( 'flxk_install_queue', array() );
	$q[] = sanitize_key( $id );
	update_option( 'flxk_install_queue', array_values( array_unique( $q ) ), false );
}

/** Boş site: yalnız WordPress'in örnek içeriği ve WooCommerce'in kendi sayfaları var, ön ayar uygulanmamış. */
function flxk_site_is_fresh__lazy() {
	if ( flxk_state() ) {
		return false;
	}
	$shop = array();
	foreach ( array( 'shop', 'cart', 'checkout', 'myaccount', 'refund_returns' ) as $name ) {
		$shop[] = (int) get_option( 'woocommerce_' . $name . '_page_id' );
	}
	foreach ( get_posts(
		array(
			'post_type'      => array( 'page', 'post' ),
			'post_status'    => 'publish',
			'posts_per_page' => 20,
			'no_found_rows'  => true,
		)
	) as $p ) {
		$sample = 1 === $p->ID || ( 2 === $p->ID && false !== strpos( $p->post_content, '/wp-admin/' ) );
		if ( ! $sample && ! in_array( $p->ID, $shop, true ) ) {
			return false;
		}
	}
	return true;
}

/** Ön ayarın görünen adı. */
function flxk_preset_label__lazy( $id ) {
	if ( FLXK_SITE === $id ) {
		return __( 'Site patches', 'flx-setup' );
	}
	$p = flxk_get_preset( $id );
	return $p ? (string) $p['name'] : (string) $id;
}

/** Kurulu olmayan gerekli tema/eklentiler. */
function flxk_requirements_missing__lazy( array $p ) {
	$miss = array();
	$req  = (array) ( $p['requires'] ?? array() );
	foreach ( (array) ( $req['plugins'] ?? array() ) as $r ) {
		$slug   = preg_replace( '/[<>=].*$/', '', (string) $r );
		$active = false;
		foreach ( (array) get_option( 'active_plugins', array() ) as $b ) {
			if ( dirname( $b ) === $slug ) {
				$active = true;
			}
		}
		if ( ! $active ) {
			$miss[] = $slug;
		}
	}
	if ( ! empty( $req['theme'] ) && get_stylesheet() !== $req['theme'] && get_template() !== $req['theme'] ) {
		/* translators: %s: tema */
		$miss[] = sprintf( __( 'theme %s', 'flx-setup' ), $req['theme'] );
	}
	return $miss;
}

/** What an operation will do; $done: what it did (history). */
function flxk_status_label__lazy( $s, $done = false ) {
	$l = $done ? array(
		'add'    => __( 'Added', 'flx-setup' ),
		'change' => __( 'Changed', 'flx-setup' ),
		'same'   => __( 'Same', 'flx-setup' ),
		'keep'   => __( 'Already filled, kept', 'flx-setup' ),
		'manual' => __( 'Changed by hand, kept', 'flx-setup' ),
	) : array(
		'add'    => __( 'Will be added', 'flx-setup' ),
		'change' => __( 'Will change', 'flx-setup' ),
		'same'   => __( 'Same', 'flx-setup' ),
		'keep'   => __( 'Filled, kept', 'flx-setup' ),
		'manual' => __( 'Changed manually, skipped', 'flx-setup' ),
	);
	return $l[ $s ] ?? $s;
}
