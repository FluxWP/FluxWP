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
				echo '<div class="flxi-server"><div class="flxi-server__head"><div><strong>' . esc_html( $host ? $host : ( $types[ $first['type'] ]['label'] ?? $first['type'] ) ) . '</strong> <span class="flxi-muted">' . esc_html( flxi_connection_brand( $first['type'], $types[ $first['type'] ] ?? array( 'label' => $first['type'] ) )['name'] ) . '</span></div>';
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


/**
 * Bağlantı türünün kısa adı, tek cümlelik açıklaması ve ikonu (tür seçimi, sunucu başlığı, form başlığı).
 * Adlar marka adıdır (çevrilmez); filtreyle eklenen türlerde etiket ve yardım metninin ilk cümlesi kullanılır.
 *
 * @return array{name:string,desc:string,icon:string}
 */
function flxi_connection_brand( $type, array $def ) {
	$wa  = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
	$sms = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.7 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 11h7M8.5 14h4"/></svg>';
	$map = array(
		'evolution' => array( 'Evolution API', __( 'Your own Evolution API server.', 'flx-mail' ) ),
		'flxwpapi'  => array( 'Flux WPAPI', __( 'Flux bridge that runs as a Node.js app on Hostinger.', 'flx-mail' ) ),
		'openwa'    => array( 'OpenWA', __( 'Lightweight Flux bridge in front of an OpenWA server.', 'flx-mail' ) ),
		'gowa'      => array( 'GOWA', __( 'Lightweight Flux bridge in front of a GOWA server.', 'flx-mail' ) ),
		'wacloud'   => array( 'WhatsApp Cloud API', __( 'Meta\'s official WhatsApp Cloud API; no extra server.', 'flx-mail' ) ),
		'netgsm'    => array( 'Netgsm', __( 'Send SMS through Netgsm.', 'flx-mail' ) ),
	);
	$name = isset( $map[ $type ] ) ? $map[ $type ][0] : trim( (string) preg_replace( '/^(WhatsApp|SMS)\s*[·\-]?\s*/u', '', (string) $def['label'] ) );
	if ( isset( $map[ $type ] ) ) {
		$desc = $map[ $type ][1];
	} else {
		$help = preg_split( '/(?<=[.!?])\s/u', (string) ( $def['help'] ?? '' ) );
		$desc = (string) ( $help[0] ?? '' );
	}
	return array(
		'name' => '' !== $name ? $name : (string) $def['label'],
		'desc' => $desc,
		'icon' => 'sms' === ( $def['channel'] ?? '' ) ? $sms : $wa,
	);
}

/** Tür kartındaki rozet: kaç hat bağlı. */
function flxi_type_badge( $n ) {
	if ( ! $n ) {
		return '';
	}
	if ( $n['on'] ) {
		/* translators: %d: bağlı hat sayısı */
		return '<span class="flxi-pick__badge is-on">' . esc_html( sprintf( __( 'Connected: %d', 'flx-mail' ), $n['on'] ) ) . '</span>';
	}
	/* translators: %d: tanımlı hat sayısı */
	return '<span class="flxi-pick__badge">' . esc_html( sprintf( __( 'Not connected: %d', 'flx-mail' ), $n['all'] ) ) . '</span>';
}

/** Adım 1: bağlantı türü seçimi. */
function flxi_connection_type_picker( array $types ) {
	$have = array();
	foreach ( flxi_list_connections() as $c ) {
		$st = flxi_is_evo_type( $c['type'] ) || 'wacloud' === $c['type'] ? flxi_wa_cached_state( $c['id'] )['state'] : ( $c['active'] ? 'open' : '' );
		$have[ $c['type'] ]['all'] = ( $have[ $c['type'] ]['all'] ?? 0 ) + 1;
		$have[ $c['type'] ]['on']  = ( $have[ $c['type'] ]['on'] ?? 0 ) + ( 'open' === $st ? 1 : 0 );
	}
	echo '<div class="flxi-wiz"><ol class="flxi-steps"><li class="is-on"><span>1</span> ' . esc_html__( 'Type', 'flx-mail' ) . '</li><li><span>2</span> ' . esc_html__( 'Server and account', 'flx-mail' ) . '</li><li><span>3</span> ' . esc_html__( 'Scan QR', 'flx-mail' ) . '</li></ol>';
	foreach ( array( 'whatsapp', 'sms' ) as $ch ) {
		echo '<h2 class="flxi-card__title flxi-pick-h">' . esc_html( flxi_channels()[ $ch ] ) . '</h2><div class="flxi-pick">';
		foreach ( $types as $tp => $td ) {
			if ( $ch !== $td['channel'] ) {
				continue;
			}
			$b = flxi_connection_brand( $tp, $td );
			echo '<a class="flxi-pick__card" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar', array( 'edit' => 'new', 'type' => $tp ) ) ) . '"><span class="flxi-pick__ic flxi-pick__ic--' . esc_attr( $ch ) . '">' . $b['icon'] . '</span><span class="flxi-pick__txt"><strong>' . esc_html( $b['name'] ) . '</strong><small>' . esc_html( $b['desc'] ) . '</small>' . flxi_type_badge( $have[ $tp ] ?? null ) . '</span></a>'; // phpcs:ignore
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
	$short = flxi_connection_brand( $type, $def )['name'];
	// 1.34.4: ekranın başında geri bağlantısı (altta kalan Vazgeç'e inmeden dönülür).
	echo '<p class="flxi-back"><a class="button" href="' . esc_url( flxi_admin_url( 'flxi-baglantilar' ) ) . '">← ' . esc_html__( 'Connections', 'flx-mail' ) . '</a></p>';
	if ( ! $conn ) {
		echo '<div class="flxi-wiz"><ol class="flxi-steps"><li class="is-done"><span>✓</span> ' . esc_html__( 'Type', 'flx-mail' ) . '</li><li class="is-on"><span>2</span> ' . esc_html( $evo ? __( 'Server and account', 'flx-mail' ) : __( 'Details', 'flx-mail' ) ) . '</li>' . ( $evo ? '<li><span>3</span> ' . esc_html__( 'Scan QR', 'flx-mail' ) . '</li>' : '' ) . '</ol></div>';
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
	$servers = array();
	if ( $evo && ! $conn && ! $copy ) {
		foreach ( flxi_list_connections( 'whatsapp' ) as $o ) {
			$k = untrailingslashit( (string) ( $o['config']['base_url'] ?? '' ) );
			if ( $o['type'] === $type && $k ) {
				$servers[ $k ] = array( 'id' => $o['id'], 'n' => ( $servers[ $k ]['n'] ?? 0 ) + 1 );
			}
		}
	}
	if ( $servers ) {
		echo '<label class="flxi-field"><span>' . esc_html__( 'Server', 'flx-mail' ) . '</span><select name="copy_from" data-wa-copy>';
		foreach ( $servers as $k => $sv ) {
			/* translators: 1: sunucu adresi, 2: hat sayısı */
			printf( '<option value="%d" selected>%s</option>', (int) $sv['id'], esc_html( sprintf( __( '%1$s · %2$d connection(s)', 'flx-mail' ), wp_parse_url( $k, PHP_URL_HOST ), $sv['n'] ) ) );
		}
		echo '<option value="">' . esc_html__( '+ Add a new server', 'flx-mail' ) . '</option></select></label>';
	}
	if ( $copy ) {
		/* translators: %s: sunucu adresi */
		echo '<p class="flxi-callout">' . esc_html( sprintf( __( 'Same server: %s. The address and API key are not asked again; the next step picks or creates the account.', 'flx-mail' ), wp_parse_url( (string) $copy['config']['base_url'], PHP_URL_HOST ) ) ) . '</p>';
	}
	$adv    = '';
	$vis    = '';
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
		if ( ! empty( $f['required'] ) || ( $evo && ! $conn && 'instance' === $f['key'] ) ) {
			echo $render( $f ); // phpcs:ignore
			if ( 'instance' === $f['key'] ) {
				echo '<label class="flxi-field"><span>' . esc_html__( 'Phone number (optional)', 'flx-mail' ) . '</span><input type="tel" name="wa_number" placeholder="905301234567" autocomplete="off"><small>' . esc_html__( 'Leave empty to scan the QR. If you enter it, a pairing code is shown next to the QR.', 'flx-mail' ) . '</small></label>'; // phpcs:ignore
			}
		} elseif ( $conn && in_array( $f['key'], array( 'crm_heading', 'crm_import' ), true ) ) {
			// 1.34.3: CRM aktarımı ve kendine yazma testi gelişmiş ayarlarda saklanmaz; bağlantıyı düzenlerken açıkta görünür.
			$vis .= $render( $f );
		} else {
			$adv .= $render( $f );
		}
	}
	echo $vis; // phpcs:ignore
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
		if ( ! $no_inst ) {
			echo '<button type="button" class="button-link" data-wa-provider="' . (int) $c['id'] . '" data-wa-name="' . esc_attr( $c['name'] ) . '">' . esc_html__( 'Provider settings', 'flx-mail' ) . '</button>';
		}
		echo '<button type="button" class="button-link" data-wa-restart="' . (int) $c['id'] . '">' . esc_html__( 'Restart', 'flx-mail' ) . '</button>';
		echo '<button type="button" class="button-link" data-wa-logout="' . (int) $c['id'] . '">' . esc_html__( 'Log the number out', 'flx-mail' ) . '</button>';
		if ( 'flxwpapi' === $c['type'] ) {
			echo '<button type="button" class="button-link" data-wa-server="' . (int) $c['id'] . '">' . esc_html__( 'Server settings', 'flx-mail' ) . '</button>';
		}
	}
	if ( ! $c['is_default'] ) {
		echo flxi_post_button( 'flxi_default_connection', array( 'id' => $c['id'] ), __( 'Make default', 'flx-mail' ) ); // phpcs:ignore
	}
	// 1.34.3: silme seçenekleri menüde dağınık durmaz; "Sil…" ayrı pencere açar (flxi-del-dialog), seçenekler orada.
	echo '<hr><button type="button" class="button-link flxi-danger" data-flxi-delete data-name="' . esc_attr( $c['name'] ) . '">' . esc_html__( 'Delete…', 'flx-mail' ) . '</button>';
	echo flxi_delete_template( $c, $evo ); // phpcs:ignore
	echo '</div></details><span class="flxi-status" aria-live="polite"></span></div></li>';
}

/** "Sil…" penceresinin içeriği: seçenekler ve onay düğmesi (admin.js bunu pencereye koyar). */
function flxi_delete_template( array $c, $evo ) {
	$id     = (int) $c['id'];
	$notice = (string) apply_filters( 'flxi_connection_delete_notice', '', $id );
	$checks = (array) apply_filters( 'flxi_connection_delete_options', array(), $id );
	$o      = '<template data-flxi-del-tpl><form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="flxi-del">';
	$o     .= wp_nonce_field( 'flxi_delete_connection', '_wpnonce', true, false ) . '<input type="hidden" name="action" value="flxi_delete_connection"><input type="hidden" name="id" value="' . $id . '">';
	$o     .= '<p>' . esc_html( sprintf( /* translators: %s: connection name */ __( 'Delete the connection "%s"?', 'flx-mail' ), (string) $c['name'] ) ) . '</p>';
	if ( '' !== $notice ) {
		$o .= '<p class="flxi-muted">' . esc_html( $notice ) . '</p>';
	}
	if ( $evo ) {
		$o .= '<fieldset class="flxi-del__opts"><label class="flxi-del__opt"><input type="radio" name="remote" value="0" checked><span><strong>' . esc_html__( 'Delete the connection only', 'flx-mail' ) . '</strong><small>' . esc_html__( 'The number stays on the server; you can add it again later without a QR scan.', 'flx-mail' ) . '</small></span></label>';
		$o .= '<label class="flxi-del__opt"><input type="radio" name="remote" value="1"><span><strong>' . esc_html__( 'Also delete from the server', 'flx-mail' ) . '</strong><small>' . esc_html__( 'The session, message history and contacts are deleted on the server; adding it again needs a QR scan.', 'flx-mail' ) . '</small></span></label></fieldset>';
	}
	foreach ( $checks as $name => $text ) {
		$o .= '<label class="flxi-del__opt"><input type="checkbox" name="' . esc_attr( $name ) . '" value="1"><span><strong>' . esc_html( $text ) . '</strong></span></label>';
	}
	$o .= '<div class="flxi-actions"><button type="button" class="button button-large" data-close>' . esc_html__( 'Cancel', 'flx-mail' ) . '</button> <button type="submit" class="button button-large flxi-del__go">' . esc_html__( 'Delete', 'flx-mail' ) . '</button></div></form></template>';
	return $o;
}

/** Tek düğmelik POST formu. */
function flxi_post_button( $action, array $fields, $label, $confirm = '', $class = 'button-link', array $checks = array() ) {
	$o  = '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="flxi-inline-form">';
	$o .= wp_nonce_field( $action, '_wpnonce', true, false ) . '<input type="hidden" name="action" value="' . esc_attr( $action ) . '">';
	foreach ( $fields as $k => $v ) {
		$o .= '<input type="hidden" name="' . esc_attr( $k ) . '" value="' . esc_attr( $v ) . '">';
	}
	foreach ( $checks as $name => $text ) {
		$o .= '<label class="flxi-inline-check"><input type="checkbox" name="' . esc_attr( $name ) . '" value="1"> ' . esc_html( $text ) . '</label>';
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
		$wnum = preg_replace( '/\D/', '', (string) wp_unslash( $_POST['wa_number'] ?? '' ) ); // phpcs:ignore
		$res  = flxi_save_connection( $id, $type, sanitize_text_field( wp_unslash( $_POST['name'] ?? '' ) ), $cfg, ! empty( $_POST['active'] ) );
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
					flxi_redirect( flxi_admin_url( 'flxi-baglantilar', array( 'wa_connect' => $res, 'wa_number' => $wnum ) ), $msg );
				}
			}
		}
		if ( ! $id && flxi_is_evo_type( $type ) ) {
			// Yeni numara: liste açılınca QR penceresi kendiliğinden gelir.
			flxi_redirect( flxi_admin_url( 'flxi-baglantilar', array( 'wa_connect' => $res, 'wa_number' => $wnum ) ), __( 'Connection saved. Scan the QR to finish.', 'flx-mail' ) );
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
		flxi_delete_connection( $id, array( 'purge_chat' => ! empty( $_POST['purge_chat'] ) ) );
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
	echo '<div class="flxi-wa__done" data-wa-done hidden><p><strong>' . esc_html__( 'Setup complete', 'flx-mail' ) . '</strong><br><span class="flxi-muted">' . esc_html__( 'The number is connected. You can send a test message now or finish.', 'flx-mail' ) . '</span></p><div class="flxi-actions"><button type="button" class="button" data-wa-done-test>' . esc_html__( 'Test', 'flx-mail' ) . '</button> <button type="button" class="button button-primary" data-wa-done-close>' . esc_html__( 'Finish', 'flx-mail' ) . '</button></div></div>';
	echo '<ol class="flxi-wa__steps" data-wa-steps><li>' . esc_html__( 'Open WhatsApp on the phone.', 'flx-mail' ) . '</li><li>' . esc_html__( 'Settings › Linked devices › Link a device.', 'flx-mail' ) . '</li><li>' . esc_html__( 'Scan this QR. The code refreshes by itself.', 'flx-mail' ) . '</li></ol>';
	echo '<details class="flxi-wa__pair" data-wa-pair><summary>' . esc_html__( 'Link with a code instead (phone number)', 'flx-mail' ) . '</summary><div class="flxi-wa__pairrow"><input type="tel" data-wa-number placeholder="905301234567" aria-label="' . esc_attr__( 'Phone number', 'flx-mail' ) . '"><button type="button" class="button" data-wa-paircode>' . esc_html__( 'Get code', 'flx-mail' ) . '</button></div><small>' . esc_html__( 'Type this code in WhatsApp › Linked devices › Link a device › "Link with phone number instead".', 'flx-mail' ) . '</small></details>';
	echo '</div></dialog>';
	echo '<dialog class="flxi-dialog flxi-wa-dialog flxi-wac-dialog" id="flxi-wac-setup" aria-labelledby="flxi-wac-title"><div class="flxi-dialog__head"><h2 id="flxi-wac-title"></h2>' . $close . '</div><div class="flxi-wa" data-wac-body></div><div class="flxi-wa flxi-wac-limits">'; // phpcs:ignore
	flxi_wacloud_limits_note();
	echo '</div></dialog>';
	echo '<dialog class="flxi-dialog flxi-wa-dialog flxi-test-dialog" id="flxi-test-dialog" aria-labelledby="flxi-test-title"><div class="flxi-dialog__head"><h2 id="flxi-test-title"></h2>' . $close . '</div><div class="flxi-wa flxi-test" data-test-body></div></dialog>'; // phpcs:ignore
	echo '<dialog class="flxi-dialog flxi-wa-dialog flxi-prov-dialog" id="flxi-prov" aria-labelledby="flxi-prov-title"><div class="flxi-dialog__head"><h2 id="flxi-prov-title"></h2>' . $close . '</div><div class="flxi-wa" data-prov-body></div></dialog>'; // phpcs:ignore
	echo '<dialog class="flxi-dialog flxi-wa-dialog flxi-del-dialog" id="flxi-del-dialog" aria-labelledby="flxi-del-title"><div class="flxi-dialog__head"><h2 id="flxi-del-title">' . esc_html__( 'Delete connection', 'flx-mail' ) . '</h2>' . $close . '</div><div class="flxi-wa" data-del-body></div></dialog>'; // phpcs:ignore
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
