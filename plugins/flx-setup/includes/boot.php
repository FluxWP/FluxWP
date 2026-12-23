<?php
/**
 * What has to be in place on every request: hooks that always fire and the small functions behind them.
 * The files named below hold the rest and load when they are needed (tools/lazy).
 *
 * @package flx-setup
 */

defined( 'ABSPATH' ) || exit;

/* ---------- includes/engine.php ---------- */

/** Kendiliğinden başlayan (güncelleme sonrası) çalıştırma yarıda kaldıysa sürdürür: 2 dakika sonra, en çok 3 kez. */
add_action( 'admin_init', 'flxk_resume_auto', 4 );
function flxk_resume_auto() {
	if ( wp_doing_ajax() || ! current_user_can( flxk_cap() ) ) {
		return;
	}
	foreach ( flxk_unfinished() as $id => $u ) {
		if ( empty( $u['auto'] ) || time() - (int) $u['at'] < 2 * MINUTE_IN_SECONDS ) {
			continue;
		}
		$run = flxk_run( $id );
		if ( $run && (int) ( $run['job']['tries'] ?? 0 ) < 3 ) {
			flxk_run_continue( $id );
		}
		return;
	}
}

/**
 * "auto": true migration'lar güncellemeden sonra kendiliğinden uygulanır.
 * Migration "requires": {"plugins": [...]} bildirirse eksik eklentiler önce kurulup etkinleştirilir; migration
 * hepsi etkin olana kadar bekler (atlandı sayılmaz) ve bir sonraki istekte, eklentinin içerik türleri
 * kayıtlıyken uygulanır. Kurma denemesi saatte bir kez yapılır.
 */
add_action( 'admin_init', 'flxk_auto_migrations' );

function flxk_auto_migrations() {
	if ( wp_doing_ajax() || ! current_user_can( flxk_cap() ) || flxk_unfinished() ) {
		return;
	}
	foreach ( array_keys( flxk_state() ) as $id ) {
		foreach ( flxk_pending_migrations( $id ) as $m ) {
			if ( empty( $m['auto'] ) ) {
				continue;
			}
			$need = flxk_inactive_plugins( (array) ( $m['requires'] ?? array() ) );
			if ( $need ) {
				$key = 'flxk_req_' . md5( $id . '|' . $m['id'] );
				if ( ! get_transient( $key ) ) {
					set_transient( $key, 1, HOUR_IN_SECONDS );
					flxk_install_plugins( $need );
				}
				continue;
			}
			flxk_apply_migration( $id, $m['id'], array( 'auto' => true ) );
		}
	}
}

/** Eklenti güncellemesinden sonra: ayarları eşitle, sonra "auto" migration'lar (aşağıda) çalışır. */
add_action( 'admin_init', 'flxk_sync_presets', 9 );
function flxk_sync_presets() {
	if ( wp_doing_ajax() || ! current_user_can( flxk_cap() ) || flxk_unfinished() || ! apply_filters( 'flxk_auto_sync', true ) ) {
		return;
	}
	foreach ( array_keys( flxk_state() ) as $id ) {
		flxk_sync_preset( $id );
	}
}

add_action( 'init', 'flxk_register_patterns', 20 );
function flxk_register_patterns() {
	foreach ( array_keys( flxk_state() ) as $id ) {
		$p = flxk_get_preset( $id );
		if ( ! $p || empty( $p['theme']['patterns'] ) ) {
			continue;
		}
		if ( ! WP_Block_Pattern_Categories_Registry::get_instance()->is_registered( 'flxk-' . $id ) ) {
			register_block_pattern_category( 'flxk-' . $id, array( 'label' => (string) $p['name'] ) );
		}
		$ctx = flxk_context( $p, $id );
		foreach ( (array) $p['theme']['patterns'] as $slug => $def ) {
			$def = is_array( $def ) && isset( $def['body'] ) ? $def : array( 'body' => $def );
			register_block_pattern(
				( false === strpos( $slug, '/' ) ? $id . '/' . $slug : $slug ),
				array(
					'title'      => (string) ( $def['title'] ?? $slug ),
					'categories' => array_merge( array( 'flxk-' . $id ), (array) ( $def['categories'] ?? array() ) ),
					'content'    => flxk_resolve( flxk_body_to_markup( $def['body'] ), $ctx ),
					'blockTypes' => (array) ( $def['blockTypes'] ?? array() ),
				)
			);
		}
	}
}

/* ---------- includes/presets.php ---------- */

add_action( 'admin_init', 'flxk_process_install_queue', 5 );
function flxk_process_install_queue() {
	$q = (array) get_option( 'flxk_install_queue', array() );
	if ( ! $q || ! current_user_can( flxk_cap() ) || wp_doing_ajax() || flxk_unfinished() ) {
		return;
	}
	$fresh = flxk_site_is_fresh();
	$left  = array();
	foreach ( $q as $id ) {
		if ( flxk_state( $id ) ) {
			continue;
		}
		if ( ! flxk_get_preset( $id ) ) {
			$left[] = $id; // Ön ayar henüz yüklenmedi (eklenti sırası); sonraki istekte.
			continue;
		}
		if ( $fresh ) {
			flxk_apply_preset( $id, 'apply', array(), null, array( 'auto' => true ) );
		} else {
			$left[] = $id;
		}
	}
	update_option( 'flxk_install_queue', $left, false );
	if ( $fresh ) {
		set_transient( 'flxk_notice', array( 'ok', __( 'Preset applied to the empty site.', 'flx-setup' ) ), 60 );
	}
}
