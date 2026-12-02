<?php
/**
 * Bağlantılar: WhatsApp (Evolution) ve SMS (Netgsm); Flux Certificates'dan taşıma.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

function flxi_page_connections() {
	$edit = isset( $_GET['edit'] ) ? sanitize_text_field( wp_unslash( $_GET['edit'] ) ) : ''; // phpcs:ignore
	flxi_page_head( __( 'Connections', 'flx-mail' ), __( 'WhatsApp and SMS accounts in one place. Flux Certificates, Flux Chat and other plugins use these connections. Email settings are on the Settings tab.', 'flx-mail' ) );
	$types = flxi_connection_types();
	$tests = (array) get_option( 'flxi_conn_tests', array() );

	if ( 'new' === $edit && empty( $_GET['type'] ) ) { // phpcs:ignore
		flxi_connection_type_picker( $types );
		flxi_page_foot();
		return;
	}
	if ( '' !== $edit ) {
		flxi_connection_form( $edit, $types );
		flxi_page_foot();
		return;
	}

	if ( function_exists( 'flxi_wa_sync_all' ) ) {
		flxi_wa_sync_all( true ); // sunucuda yeni açılan hesaplar listeye gelsin (10 dk'da bir)
	}
	$all = flxi_list_connections();
	echo '<div class="flxi-conn-top"><p class="flxi-muted">' . esc_html__( 'Each row is one line. Press "Connect" to link a WhatsApp number or see its status.', 'flx-mail' ) . '</p><a class="button button-primary" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => 'new' ) ) ) . '">+ ' . esc_html__( 'Add connection', 'flx-mail' ) . '</a></div>';
	if ( ! $all ) {
		echo '<section class="flxi-card flxi-empty"><h2 class="flxi-card__title">' . esc_html__( 'No connections yet', 'flx-mail' ) . '</h2><p class="flxi-muted">' . esc_html__( 'Add a WhatsApp server or an SMS account to start sending.', 'flx-mail' ) . '</p><a class="button button-primary button-large" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => 'new' ) ) ) . '">+ ' . esc_html__( 'Add connection', 'flx-mail' ) . '</a></section>';
	}
	foreach ( array( 'whatsapp', 'sms' ) as $ch ) {
		$list = flxi_list_connections( $ch );
		if ( ! $list ) {
			continue;
		}
		// WhatsApp: sunucuya göre gruplanır (aynı sunucudaki numaralar bir arada).
		$groups = array();
		foreach ( $list as $c ) {
			$host = flxi_is_evo_type( $c['type'] ) ? (string) wp_parse_url( (string) ( $c['config']['base_url'] ?? '' ), PHP_URL_HOST ) : '';
			$key  = 'whatsapp' === $ch ? ( $host ? $c['type'] . '|' . $host : $c['type'] ) : 'sms';
			$groups[ $key ][] = $c;
		}
		echo '<section class="flxi-card flxi-conns"><div class="flxi-card__head"><h2 class="flxi-card__title">' . esc_html( flxi_channels()[ $ch ] ) . ' <span class="flxi-count">' . count( $list ) . '</span></h2></div>';
		foreach ( $groups as $rows ) {
			$first = $rows[0];
			$evo   = flxi_is_evo_type( $first['type'] );
			if ( 'whatsapp' === $ch ) {
				$host = $evo ? (string) wp_parse_url( (string) ( $first['config']['base_url'] ?? '' ), PHP_URL_HOST ) : '';
				echo '<div class="flxi-server"><div class="flxi-server__head"><div><strong>' . esc_html( $host ? $host : ( $types[ $first['type'] ]['label'] ?? $first['type'] ) ) . '</strong> <span class="flxi-muted">' . esc_html( trim( preg_replace( '/^(WhatsApp|SMS)\s*·\s*/u', '', $types[ $first['type'] ]['label'] ?? $first['type'] ) ) ) . '</span></div>';
				if ( $evo ) {
					echo '<a class="button-link" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => 'new', 'type' => $first['type'], 'copy' => $first['id'] ) ) ) . '">+ ' . esc_html__( 'Add account on this server', 'flx-mail' ) . '</a>';
				}
				echo '</div>';
			}
			echo '<ul class="flxi-list flxi-clist">';
			foreach ( $rows as $c ) {
				flxi_connection_row( $c, $types, $tests );
			}
			echo '</ul>';
			if ( 'whatsapp' === $ch ) {
				echo '</div>';
			}
		}
		echo '</section>';
	}

	flxi_wa_dialogs();

	if ( flxi_flxs_active() ) {
		echo '<p class="flxi-muted">' . esc_html__( 'Flux Certificates sends WhatsApp and SMS through the active connections here; certificate emails use the corporate template.', 'flx-mail' ) . '</p>';
	}
	flxi_page_foot();
}

/** Adım 1: bağlantı türü seçimi. */
function flxi_connection_type_picker( array $types ) {
	echo '<div class="flxi-wiz"><ol class="flxi-steps"><li class="is-on"><span>1</span> ' . esc_html__( 'Type', 'flx-mail' ) . '</li><li><span>2</span> ' . esc_html__( 'Server and key', 'flx-mail' ) . '</li><li><span>3</span> ' . esc_html__( 'Account', 'flx-mail' ) . '</li></ol>';
	foreach ( array( 'whatsapp', 'sms' ) as $ch ) {
		echo '<h2 class="flxi-card__title flxi-pick-h">' . esc_html( flxi_channels()[ $ch ] ) . '</h2><div class="flxi-pick">';
		foreach ( $types as $tp => $td ) {
			if ( $ch !== $td['channel'] ) {
				continue;
			}
			$short = trim( preg_replace( '/^(WhatsApp|SMS)\s*·\s*/u', '', $td['label'] ) );
			$help  = preg_split( '/(?<=[.!?])\s/u', (string) $td['help'] );
			echo '<a class="flxi-pick__card" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => 'new', 'type' => $tp ) ) ) . '"><span class="flxi-pick__ic" aria-hidden="true">' . esc_html( 'whatsapp' === $ch ? 'WA' : 'SMS' ) . '</span><strong>' . esc_html( $short ) . '</strong><small>' . esc_html( $help[0] ?? '' ) . '</small></a>';
		}
		echo '</div>';
	}
	echo '<p><a class="button" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar' ) ) . '">' . esc_html__( 'Cancel', 'flx-mail' ) . '</a></p></div>';
}

/** Adım 2: yalnız gerekli alanlar; gelişmiş ayarlar katlanır. Sunucu türlerinde önce test, sonra hesap adımı. */
function flxi_connection_form( $edit, array $types ) {
	$conn = 'new' === $edit ? null : flxi_get_connection( (int) $edit );
	$type = $conn ? $conn['type'] : sanitize_key( wp_unslash( $_GET['type'] ?? 'evolution' ) ); // phpcs:ignore
	if ( ! isset( $types[ $type ] ) ) {
		$type = 'evolution';
	}
	$def  = $types[ $type ];
	$evo  = flxi_is_evo_type( $type );
	$copy = ( $evo && ! $conn && ! empty( $_GET['copy'] ) ) ? flxi_get_connection( (int) $_GET['copy'] ) : null; // phpcs:ignore
	if ( $copy && $copy['type'] !== $type ) {
		$copy = null;
	}
	$short = trim( preg_replace( '/^(WhatsApp|SMS)\s*·\s*/u', '', $def['label'] ) );
	if ( ! $conn ) {
		echo '<div class="flxi-wiz"><ol class="flxi-steps"><li class="is-done"><span>✓</span> ' . esc_html__( 'Type', 'flx-mail' ) . '</li><li class="is-on"><span>2</span> ' . esc_html( $evo ? __( 'Server and key', 'flx-mail' ) : __( 'Details', 'flx-mail' ) ) . '</li>' . ( $evo ? '<li><span>3</span> ' . esc_html__( 'Account', 'flx-mail' ) . '</li>' : '' ) . '</ol></div>';
	}
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="flxi-card flxi-narrow flxi-connform" autocomplete="off"' . ( $evo ? ' data-wa-formtest="' . (int) ( $conn['id'] ?? 0 ) . '"' : '' ) . '>';
	wp_nonce_field( 'flxi_save_connection' );
	echo '<input type="hidden" name="action" value="flxi_save_connection"><input type="hidden" name="id" value="' . (int) ( $conn['id'] ?? 0 ) . '"><input type="hidden" name="type" value="' . esc_attr( $type ) . '">';
	if ( $copy ) {
		echo '<input type="hidden" name="copy_from" value="' . (int) $copy['id'] . '">';
	}
	echo '<h2 class="flxi-card__title">' . esc_html( $short ) . '</h2><p class="flxi-muted">' . esc_html( $def['help'] ) . '</p>';
	if ( 'wacloud' === $type ) {
		flxi_wacloud_limits_note();
	}
	echo '<label class="flxi-field"><span>' . esc_html__( 'Connection name', 'flx-mail' ) . '</span><input type="text" name="name" value="' . esc_attr( $conn['name'] ?? ( $copy ? '' : $short ) ) . '" placeholder="' . esc_attr( $short ) . '"></label>';
	if ( $copy ) {
		/* translators: %s: sunucu adresi */
		echo '<p class="flxi-callout">' . esc_html( sprintf( __( 'Same server: %s. The address and API key are not asked again; the next step picks or creates the account.', 'flx-mail' ), wp_parse_url( (string) $copy['config']['base_url'], PHP_URL_HOST ) ) ) . '</p>';
	}
	$adv    = '';
	$render = function ( array $f ) use ( $conn, $evo ) {
		$val = $conn['config'][ $f['key'] ] ?? ( $f['default'] ?? '' );
		$nm  = 'cfg[' . $f['key'] . ']';
		if ( 'heading' === $f['type'] ) {
			return '<h3 class="flxi-form-sub">' . esc_html( $f['label'] ) . '</h3>' . ( ! empty( $f['help'] ) ? '<p class="flxi-muted">' . esc_html( $f['help'] ) . '</p>' : '' );
		}
		if ( 'checkbox' === $f['type'] ) {
			return '<div class="flxi-field">' . flxi_switch( $nm, $val, $f['label'] ) . ( ! empty( $f['help'] ) ? '<small>' . esc_html( $f['help'] ) . '</small>' : '' ) . '</div>'; // phpcs:ignore
		}
		$o = '<label class="flxi-field"' . ( $evo && in_array( $f['key'], array( 'base_url', 'api_key' ), true ) ? ' data-wa-server' : '' ) . '><span>' . esc_html( $f['label'] ) . ( ! empty( $f['required'] ) ? ' <em aria-hidden="true">*</em>' : '' ) . '</span>';
		if ( 'select' === $f['type'] ) {
			$o .= '<select name="' . esc_attr( $nm ) . '">';
			foreach ( $f['options'] as $ov => $ol ) {
				$o .= sprintf( '<option value="%s"%s>%s</option>', esc_attr( $ov ), selected( (string) $val, (string) $ov, false ), esc_html( $ol ) );
			}
			$o .= '</select>';
		} elseif ( 'password' === $f['type'] ) {
			$o .= '<input type="password" name="' . esc_attr( $nm ) . '" value="" autocomplete="new-password" placeholder="' . esc_attr( $val ? flxi_mask( $val ) . ' · ' . __( 'type to change', 'flx-mail' ) : '' ) . '"' . ( ! empty( $f['required'] ) && ! $val ? ' required' : '' ) . '>';
		} else {
			$o .= '<input type="' . ( 'number' === $f['type'] ? 'number' : ( 'url' === $f['type'] ? 'url' : 'text' ) ) . '" name="' . esc_attr( $nm ) . '" value="' . esc_attr( $val ) . '" placeholder="' . esc_attr( $f['placeholder'] ?? '' ) . '"' . ( ! empty( $f['required'] ) ? ' required' : '' ) . '>';
		}
		if ( ! empty( $f['help'] ) ) {
			$o .= '<small>' . esc_html( $f['help'] ) . '</small>';
		}
		return $o . '</label>';
	};
	foreach ( $def['fields'] as $f ) {
		if ( $copy && in_array( $f['key'], array( 'base_url', 'api_key' ), true ) ) {
			continue;
		}
		if ( ! empty( $f['required'] ) ) {
			echo $render( $f ); // phpcs:ignore
		} else {
			$adv .= $render( $f );
		}
	}
	if ( $evo ) {
		echo '<div class="flxi-testbox" data-wa-testbox hidden aria-live="polite"></div>';
	}
	if ( $conn ) {
		$adv .= '<div class="flxi-field">' . flxi_switch( 'active', $conn['active'], __( 'Active', 'flx-mail' ) ) . '</div>';
	} else {
		echo '<input type="hidden" name="active" value="1">';
	}
	if ( $adv ) {
		echo '<details class="flxi-adv"' . ( $conn ? '' : '' ) . '><summary>' . esc_html__( 'Advanced settings', 'flx-mail' ) . '</summary><div class="flxi-adv__body">' . $adv . '</div></details>'; // phpcs:ignore
	}
	$go = ! $evo || $copy ? ( $conn ? __( 'Save', 'flx-mail' ) : ( $evo ? __( 'Continue', 'flx-mail' ) : __( 'Save', 'flx-mail' ) ) ) : ( $conn ? __( 'Test and save', 'flx-mail' ) : __( 'Test and continue', 'flx-mail' ) );
	echo '<div class="flxi-actions"><button class="button button-primary button-large" data-wa-go>' . esc_html( $go ) . '</button> <a class="button button-large" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar', $conn ? array() : array( 'edit' => 'new' ) ) ) . '">' . esc_html( $conn ? __( 'Cancel', 'flx-mail' ) : __( 'Back', 'flx-mail' ) ) . '</a></div></form>';
}

/** Liste satırı: ad, durum rozeti, tek ana düğme ve ⋯ menüsü. */
function flxi_connection_row( array $c, array $types, array $tests ) {
	$t     = $tests[ $c['id'] ] ?? null;
	$evo   = flxi_is_evo_type( $c['type'] );
	$cloud = 'wacloud' === $c['type'];
	$st    = array( 'state' => '' );
	$no_inst = $evo && '' === (string) ( $c['config']['instance'] ?? '' );
	echo '<li class="flxi-row flxi-row--conn' . ( $c['active'] ? '' : ' is-off' ) . '"><div class="flxi-row__main"><strong class="flxi-row__title">' . esc_html( $c['name'] ) . '</strong> ';
	if ( $c['is_default'] ) {
		echo flxi_badge( __( 'Default', 'flx-mail' ), 'green' ); // phpcs:ignore
	}
	if ( ! $c['active'] ) {
		echo flxi_badge( __( 'Disabled', 'flx-mail' ), 'off' ); // phpcs:ignore
	}
	if ( $evo || $cloud ) {
		$st = flxi_wa_cached_state( $c['id'] );
		echo '<span class="flxi-wa-state" data-wa-state="' . (int) $c['id'] . '" data-state="' . esc_attr( $st['state'] ) . '">' . esc_html( flxi_wa_state_label( $st ) ) . '</span>';
	}
	if ( $cloud && '' === (string) ( $c['config']['app_secret'] ?? '' ) ) {
		echo ' ' . flxi_badge( __( 'App Secret missing · webhook off', 'flx-mail' ), 'amber' ); // phpcs:ignore
	}
	if ( $cloud ) {
		$detail = 'Phone ID ' . ( $c['config']['phone_id'] ?? '' );
	} elseif ( $evo ) {
		$detail = $no_inst ? __( 'no account yet', 'flx-mail' ) : (string) $c['config']['instance'];
	} else {
		$detail = trim( ( $c['config']['header'] ?? '' ) . ' · ' . ( $c['config']['username'] ?? '' ), ' ·' );
	}
	echo '<div class="flxi-row__desc">' . esc_html( $detail );
	if ( $t ) {
		echo ' · <span class="' . ( $t['ok'] ? 'flxi-ok' : 'flxi-err' ) . '">' . esc_html( $t['ok'] ? __( 'Test successful', 'flx-mail' ) : $t['error'] ) . '</span>';
	}
	if ( $c['origin'] ) {
		echo ' · <span class="flxi-muted">' . esc_html__( 'Migrated from Flux Certificates', 'flx-mail' ) . '</span>';
	}
	echo '</div></div><div class="flxi-row__actions flxi-conn-test">';
	$tattr = 'data-conn-test="' . (int) $c['id'] . '" data-type="' . esc_attr( $c['type'] ) . '" data-label="' . esc_attr( $types[ $c['type'] ]['label'] ?? $c['type'] ) . '" data-name="' . esc_attr( $c['name'] ) . '" data-scenarios="' . esc_attr( implode( ',', flxi_test_scenarios( $c['type'] ) ) ) . '"';
	if ( $cloud ) {
		echo '<button type="button" class="button button-primary" data-wac-setup="' . (int) $c['id'] . '" data-wa-name="' . esc_attr( $c['name'] ) . '">' . esc_html__( 'Setup', 'flx-mail' ) . '</button> ';
	}
	if ( $evo ) {
		// Bağlıyken gizli; durum değişince JS açar.
		echo '<button type="button" class="button button-primary flxi-wa-connect-main" data-wa-connect="' . (int) $c['id'] . '" data-wa-name="' . esc_attr( $c['name'] ) . '"' . ( $no_inst ? ' data-wa-pick="1"' : '' ) . ( 'open' === $st['state'] ? ' hidden' : '' ) . '>' . esc_html__( 'Connect', 'flx-mail' ) . '</button> ';
	}
	echo '<button type="button" class="button' . ( ( $evo && 'open' === $st['state'] ) || ! $evo ? ' button-primary' : '' ) . ' flxi-test-open" ' . $tattr . '>' . esc_html__( 'Test', 'flx-mail' ) . '</button>'; // phpcs:ignore
	echo '<details class="flxi-more"><summary class="button" aria-label="' . esc_attr__( 'More actions', 'flx-mail' ) . '">⋯</summary><div class="flxi-more__menu">';
	echo '<a href="' . esc_url( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => $c['id'] ) ) ) . '">' . esc_html__( 'Edit', 'flx-mail' ) . '</a>';
	if ( $evo ) {
		echo '<button type="button" class="button-link" data-wa-connect="' . (int) $c['id'] . '" data-wa-name="' . esc_attr( $c['name'] ) . '"' . ( $no_inst ? ' data-wa-pick="1"' : '' ) . '>' . esc_html__( 'Status / reconnect (QR)', 'flx-mail' ) . '</button>';
		echo '<button type="button" class="button-link" data-wa-connect="' . (int) $c['id'] . '" data-wa-name="' . esc_attr( $c['name'] ) . '" data-wa-pick="1">' . esc_html__( 'Change account (server list / new)', 'flx-mail' ) . '</button>';
<<<<<<< HEAD
		if ( ! $no_inst ) {
			echo '<button type="button" class="button-link" data-wa-provider="' . (int) $c['id'] . '" data-wa-name="' . esc_attr( $c['name'] ) . '">' . esc_html__( 'Provider settings', 'flx-mail' ) . '</button>';
		}
=======
>>>>>>> 41981dd020ac3c1cd27eb9be2b523588f6a39065
		echo '<button type="button" class="button-link" data-wa-restart="' . (int) $c['id'] . '">' . esc_html__( 'Restart', 'flx-mail' ) . '</button>';
		echo '<button type="button" class="button-link" data-wa-logout="' . (int) $c['id'] . '">' . esc_html__( 'Log the number out', 'flx-mail' ) . '</button>';
		if ( 'flxwpapi' === $c['type'] ) {
			echo '<button type="button" class="button-link" data-wa-server="' . (int) $c['id'] . '">' . esc_html__( 'Server settings', 'flx-mail' ) . '</button>';
		}
	}
	if ( ! $c['is_default'] ) {
		echo flxi_post_button( 'flxi_default_connection', array( 'id' => $c['id'] ), __( 'Make default', 'flx-mail' ) ); // phpcs:ignore
	}
	echo '<hr>' . flxi_post_button( 'flxi_delete_connection', array( 'id' => $c['id'] ), $evo ? __( 'Delete (number stays on the server)', 'flx-mail' ) : __( 'Delete', 'flx-mail' ), __( 'Delete this connection?', 'flx-mail' ) ); // phpcs:ignore
	if ( $evo ) {
		echo flxi_post_button( 'flxi_delete_connection', array( 'id' => $c['id'], 'remote' => 1 ), __( 'Also delete from the server', 'flx-mail' ), __( 'Also delete the number from the server? The session, message history and contacts are deleted on the server; adding it again needs a QR scan.', 'flx-mail' ), 'button-link flxi-danger' ); // phpcs:ignore
	}
	echo '</div></details><span class="flxi-status" aria-live="polite"></span></div></li>';
}

/** Tek düğmelik POST formu. */
function flxi_post_button( $action, array $fields, $label, $confirm = '', $class = 'button-link' ) {
	$o  = '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="flxi-inline-form">';
	$o .= wp_nonce_field( $action, '_wpnonce', true, false ) . '<input type="hidden" name="action" value="' . esc_attr( $action ) . '">';
	foreach ( $fields as $k => $v ) {
		$o .= '<input type="hidden" name="' . esc_attr( $k ) . '" value="' . esc_attr( $v ) . '">';
	}
	$o .= '<button type="submit" class="' . esc_attr( $class ) . '"' . ( $confirm ? ' data-flx-confirm="' . esc_attr( $confirm ) . '"' : '' ) . '>' . esc_html( $label ) . '</button></form>';
	return $o;
}

add_action(
	'admin_post_flxi_save_connection',
	function () {
		flxi_check( 'flxi_save_connection' );
		$id   = (int) ( $_POST['id'] ?? 0 );
		$type = sanitize_key( wp_unslash( $_POST['type'] ?? '' ) );
		$cfg  = (array) wp_unslash( $_POST['cfg'] ?? array() ); // phpcs:ignore
		$from = $id ? null : flxi_get_connection( (int) ( $_POST['copy_from'] ?? 0 ) );
		if ( $from && $from['type'] === $type ) {
			$cfg['base_url'] = $from['config']['base_url'] ?? '';
			$cfg['api_key']  = $from['config']['api_key'] ?? '';
		}
		if ( flxi_is_evo_type( $type ) ) {
			// Önce sunucu adresi + API anahtarı denenir; yeni bağlantı çalışmayan bilgiyle kaydedilmez.
			$prev = $id ? flxi_get_connection( $id ) : null;
			$try  = array(
				'base_url' => esc_url_raw( trim( (string) ( $cfg['base_url'] ?? '' ) ) ),
				'api_key'  => '' !== trim( (string) ( $cfg['api_key'] ?? '' ) ) ? trim( (string) $cfg['api_key'] ) : (string) ( $prev['config']['api_key'] ?? '' ),
				'instance' => sanitize_text_field( (string) ( $cfg['instance'] ?? '' ) ),
			);
			$same = $prev && untrailingslashit( $try['base_url'] ) === untrailingslashit( (string) $prev['config']['base_url'] ) && $try['api_key'] === (string) $prev['config']['api_key'];
			if ( $try['base_url'] && $try['api_key'] && ! $same ) {
				$ok = flxi_evolution_check_server( $try );
				if ( is_wp_error( $ok ) ) {
					/* translators: %s: hata */
					$msg = sprintf( __( 'Server test failed, not saved: %s', 'flx-mail' ), $ok->get_error_message() );
					flxi_redirect( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => $id ? $id : 'new', 'type' => $type ) ), '', $msg );
				}
			}
		}
		$res = flxi_save_connection( $id, $type, sanitize_text_field( wp_unslash( $_POST['name'] ?? '' ) ), $cfg, ! empty( $_POST['active'] ) );
		if ( is_wp_error( $res ) ) {
			flxi_redirect( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => $id ? $id : 'new', 'type' => $type ) ), '', $res->get_error_message() );
		}
		if ( ! $id && 'wacloud' === $type ) {
			flxi_redirect( flxi_admin_url( 'flxi-baglantilar', array( 'wac_setup' => $res ) ), __( 'Connection saved. Now enter the webhook address in your Meta app.', 'flx-mail' ) );
		}
		if ( flxi_is_evo_type( $type ) ) {
			$saved = flxi_get_connection( (int) $res );
			if ( $saved && ! empty( $saved['config']['sync_all'] ) ) {
				$sync = flxi_wa_sync_server( $saved );
				$now  = flxi_get_connection( (int) $res );
				if ( ! is_wp_error( $sync ) && ( $sync['added'] || $sync['linked'] ) ) {
					/* translators: %d: eklenen hesap sayısı */
					$msg = sprintf( __( 'Server test passed. Accounts added from the server: %d.', 'flx-mail' ), count( $sync['added'] ) + count( $sync['linked'] ) );
					if ( $now && '' !== (string) ( $now['config']['instance'] ?? '' ) && 'open' === flxi_wa_cached_state( $now['id'] )['state'] ) {
						flxi_redirect( flxi_admin_url( 'flxi-baglantilar' ), $msg );
					}
					flxi_redirect( flxi_admin_url( 'flxi-baglantilar', array( 'wa_connect' => $res ) ), $msg );
				}
			}
		}
		if ( ! $id && flxi_is_evo_type( $type ) ) {
			// Yeni numara: liste açılınca QR penceresi kendiliğinden gelir.
			flxi_redirect( flxi_admin_url( 'flxi-baglantilar', array( 'wa_connect' => $res ) ), __( 'Server test passed, connection saved. Now pick or create the WhatsApp account and scan the QR.', 'flx-mail' ) );
		}
		flxi_redirect( flxi_admin_url( 'flxi-baglantilar' ), __( 'Connection saved. Try it with "Test".', 'flx-mail' ) );
	}
);

add_action(
	'admin_post_flxi_delete_connection',
	function () {
		flxi_check( 'flxi_delete_connection' );
		$id = (int) ( $_POST['id'] ?? 0 );
		if ( function_exists( 'flxi_wa_sync_forget' ) ) {
			flxi_wa_sync_forget( flxi_get_connection( $id ) ); // eşitleme bu hesabı yeniden eklemesin
		}
		if ( ! empty( $_POST['remote'] ) ) {
			$r = flxi_wa_delete_remote( $id );
			if ( is_wp_error( $r ) ) {
				flxi_redirect( flxi_admin_url( 'flxi-baglantilar' ), '', $r->get_error_message() );
			}
		}
		flxi_delete_connection( $id );
		flxi_redirect( flxi_admin_url( 'flxi-baglantilar' ), __( 'Connection deleted.', 'flx-mail' ) );
	}
);

add_action(
	'admin_post_flxi_default_connection',
	function () {
		flxi_check( 'flxi_default_connection' );
		flxi_set_default_connection( (int) ( $_POST['id'] ?? 0 ) );
		flxi_redirect( flxi_admin_url( 'flxi-baglantilar' ), __( 'Default connection changed.', 'flx-mail' ) );
	}
);


/** Durum rozeti metni. */
function flxi_wa_state_label( array $st ) {
	switch ( $st['state'] ) {
		case 'open':
			return __( 'Connected', 'flx-mail' ) . ( $st['me'] ? ' · ' . $st['me'] : '' );
		case 'connecting':
			return __( 'Waiting for QR', 'flx-mail' );
		case 'close':
			return __( 'Not connected', 'flx-mail' );
		case 'missing':
			return __( 'Not on the server', 'flx-mail' );
		case 'new':
			return __( 'No account yet', 'flx-mail' );
		case 'error':
			return __( 'Server unreachable', 'flx-mail' );
	}
	return __( 'Status unknown', 'flx-mail' );
}

/** QR ve sunucu ayarları pencereleri (içeriği admin.js doldurur). */
function flxi_wa_dialogs() {
	$close = '<button type="button" class="button-link" data-close aria-label="' . esc_attr__( 'Close', 'flx-mail' ) . '"><span class="dashicons dashicons-no-alt"></span></button>';
	echo '<dialog class="flxi-dialog flxi-wa-dialog" id="flxi-wa-dialog" aria-labelledby="flxi-wa-title"><div class="flxi-dialog__head"><h2 id="flxi-wa-title"></h2>' . $close . '</div><div class="flxi-wa" data-wa-body>'; // phpcs:ignore
	echo '<p class="flxi-wa__state" data-wa-msg aria-live="polite"></p>';
	echo '<div class="flxi-wa__pick" data-wa-picker hidden><p class="flxi-muted">' . esc_html__( 'Which WhatsApp account on the server should this connection use?', 'flx-mail' ) . '</p><ul class="flxi-wa__list" data-wa-list></ul>';
	echo '<fieldset class="flxi-wa__new"><legend>' . esc_html__( 'New account', 'flx-mail' ) . '</legend><label class="flxi-field"><span>' . esc_html__( 'Account name (optional)', 'flx-mail' ) . '</span><input type="text" data-wa-newname pattern="[A-Za-z0-9][A-Za-z0-9_.\-]{0,63}" placeholder="' . esc_attr__( 'created automatically', 'flx-mail' ) . '"></label>';
	echo '<button type="button" class="button button-primary" data-wa-create>' . esc_html__( 'Create and connect', 'flx-mail' ) . '</button></fieldset></div>';
	echo '<div class="flxi-wa__qr" data-wa-qrbox><img data-wa-qr alt="' . esc_attr__( 'WhatsApp QR code', 'flx-mail' ) . '" width="264" height="264" hidden><div class="flxi-wa__code" data-wa-code hidden></div></div>';
	echo '<ol class="flxi-wa__steps" data-wa-steps><li>' . esc_html__( 'Open WhatsApp on the phone.', 'flx-mail' ) . '</li><li>' . esc_html__( 'Settings › Linked devices › Link a device.', 'flx-mail' ) . '</li><li>' . esc_html__( 'Scan this QR. The code refreshes by itself.', 'flx-mail' ) . '</li></ol>';
	echo '<details class="flxi-wa__pair" data-wa-pair><summary>' . esc_html__( 'Link with a code instead (phone number)', 'flx-mail' ) . '</summary><div class="flxi-wa__pairrow"><input type="tel" data-wa-number placeholder="905301234567" aria-label="' . esc_attr__( 'Phone number', 'flx-mail' ) . '"><button type="button" class="button" data-wa-paircode>' . esc_html__( 'Get code', 'flx-mail' ) . '</button></div><small>' . esc_html__( 'Type this code in WhatsApp › Linked devices › Link a device › "Link with phone number instead".', 'flx-mail' ) . '</small></details>';
	echo '</div></dialog>';
	echo '<dialog class="flxi-dialog flxi-wa-dialog flxi-wac-dialog" id="flxi-wac-setup" aria-labelledby="flxi-wac-title"><div class="flxi-dialog__head"><h2 id="flxi-wac-title"></h2>' . $close . '</div><div class="flxi-wa" data-wac-body></div><div class="flxi-wa flxi-wac-limits">'; // phpcs:ignore
	flxi_wacloud_limits_note();
	echo '</div></dialog>';
	echo '<dialog class="flxi-dialog flxi-wa-dialog flxi-test-dialog" id="flxi-test-dialog" aria-labelledby="flxi-test-title"><div class="flxi-dialog__head"><h2 id="flxi-test-title"></h2>' . $close . '</div><div class="flxi-wa flxi-test" data-test-body></div></dialog>'; // phpcs:ignore
	echo '<dialog class="flxi-dialog flxi-wa-dialog flxi-prov-dialog" id="flxi-prov" aria-labelledby="flxi-prov-title"><div class="flxi-dialog__head"><h2 id="flxi-prov-title"></h2>' . $close . '</div><div class="flxi-wa" data-prov-body></div></dialog>'; // phpcs:ignore
	echo '<dialog class="flxi-dialog flxi-wa-dialog" id="flxi-wa-server" aria-labelledby="flxi-wa-server-title"><div class="flxi-dialog__head"><h2 id="flxi-wa-server-title">' . esc_html__( 'Flux WPAPI server', 'flx-mail' ) . '</h2>' . $close . '</div><div class="flxi-wa" data-ws-body></div></dialog>'; // phpcs:ignore
}

/** Cloud API'de farklı/eksik olanlar (form ve kurulum penceresinde). */
function flxi_wacloud_limits_note() {
	echo '<div class="flxi-callout"><strong>' . esc_html__( 'What\'s different in Cloud API', 'flx-mail' ) . '</strong><ul>';
	echo '<li>' . esc_html__( '24-hour rule: if the person hasn\'t written in the last 24 hours, only a Meta-approved template can be sent.', 'flx-mail' ) . '</li>';
	echo '<li>' . esc_html__( 'No group messages: Call Center\'s team group mirror doesn\'t work on this line.', 'flx-mail' ) . '</li>';
	echo '<li>' . esc_html__( 'Sent messages can\'t be edited; past chats can\'t be imported.', 'flx-mail' ) . '</li>';
	echo '<li>' . esc_html__( '"Typing…" only shows while replying to an incoming message.', 'flx-mail' ) . '</li>';
	echo '<li>' . esc_html__( 'Cost: template messages and replies beyond 1000 a month are charged by Meta.', 'flx-mail' ) . '</li>';
	echo '<li>' . esc_html__( 'No ban risk; the number can stay in the WhatsApp Business app on the phone too (coexistence).', 'flx-mail' ) . '</li>';
	echo '</ul></div>';
}
