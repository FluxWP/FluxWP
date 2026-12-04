<?php
/**
 * Connections: WhatsApp (Evolution, Flux WPAPI, OpenWA, GOWA, Cloud API) and SMS (Netgsm).
 * 1.80.0: the screen is React (packages/modules/src/mail/Connections.tsx). PHP gives the data the screen opens
 * with (GraphQL flxMailConnections, preloaded) and the save, delete and default flows (GraphQL mutations).
 * The dialogs (QR, test, provider and server settings, Cloud API setup) use the flxi/v1 REST routes.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

/**
 * Short name and one-line description of a connection type (type picker, server head, form title).
 * Names are brand names (not translated); types added by the filter use their label and the first sentence of their help.
 *
 * @return array{name:string,desc:string}
 */
function flxi_connection_brand( $type, array $def ) {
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
	);
}

/** One-button POST form (Queue, Blocklist, campaign controls). */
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

/** Status badge text. */
function flxi_wa_state_label( array $st ) {
	switch ( $st['state'] ) {
		case 'open':
			return __( 'Connected', 'flx-mail' ) . ( ! empty( $st['me'] ) ? ' · ' . $st['me'] : '' );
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

/**
 * One list row as the screen shows it. Secrets are never returned: only their mask.
 *
 * @return array<string,mixed>
 */
function flxi_connection_item( array $c, array $types, array $tests ): array {
	$def     = $types[ $c['type'] ] ?? array( 'label' => $c['type'], 'fields' => array(), 'channel' => $c['channel'] );
	$evo     = flxi_is_evo_type( $c['type'] );
	$cloud   = 'wacloud' === $c['type'];
	$st      = $evo || $cloud ? flxi_wa_cached_state( $c['id'] ) : array( 'state' => '', 'me' => '' );
	$no_inst = $evo && '' === (string) ( $c['config']['instance'] ?? '' );
	if ( $cloud ) {
		$detail = 'Phone ID ' . ( $c['config']['phone_id'] ?? '' );
	} elseif ( $evo ) {
		$detail = $no_inst ? __( 'no account yet', 'flx-mail' ) : (string) $c['config']['instance'];
	} else {
		$detail = trim( ( $c['config']['header'] ?? '' ) . ' · ' . ( $c['config']['username'] ?? '' ), ' ·' );
	}
	$config  = array();
	$secrets = array();
	foreach ( (array) ( $def['fields'] ?? array() ) as $f ) {
		if ( 'heading' === $f['type'] ) {
			continue;
		}
		$v = $c['config'][ $f['key'] ] ?? ( $f['default'] ?? '' );
		if ( 'password' === $f['type'] ) {
			$secrets[ $f['key'] ] = flxi_mask( (string) $v );
		} else {
			$config[ $f['key'] ] = is_scalar( $v ) ? $v : '';
		}
	}
	$opts = array();
	foreach ( (array) apply_filters( 'flxi_connection_delete_options', array(), (int) $c['id'] ) as $name => $text ) {
		$opts[] = array(
			'name'  => (string) $name,
			'label' => (string) $text,
		);
	}
	$t = $tests[ $c['id'] ] ?? null;
	return array(
		'databaseId'       => (int) $c['id'],
		'name'             => (string) $c['name'],
		'type'             => (string) $c['type'],
		'channel'          => (string) $c['channel'],
		'active'           => (bool) $c['active'],
		'isDefault'        => (bool) $c['is_default'],
		'origin'           => '' !== (string) ( $c['origin'] ?? '' ),
		'host'             => $evo ? (string) wp_parse_url( (string) ( $c['config']['base_url'] ?? '' ), PHP_URL_HOST ) : '',
		'state'            => (string) $st['state'],
		'stateLabel'       => $evo || $cloud ? flxi_wa_state_label( $st ) : '',
		'detail'           => $detail,
		'testOk'           => is_array( $t ) ? ! empty( $t['ok'] ) : null,
		'testError'        => is_array( $t ) && empty( $t['ok'] ) ? (string) ( $t['error'] ?? '' ) : null,
		'appSecretMissing' => $cloud && '' === (string) ( $c['config']['app_secret'] ?? '' ),
		'noInstance'       => $no_inst,
		'scenarios'        => array_values( flxi_test_scenarios( $c['type'] ) ),
		'config'           => $config,
		'secrets'          => $secrets,
		'deleteNotice'     => (string) apply_filters( 'flxi_connection_delete_notice', '', (int) $c['id'] ),
		'deleteOptions'    => $opts,
	);
}

/**
 * Everything the Connections screen opens with: rows, types (with their form fields and how many lines use them).
 *
 * @return array<string,mixed>
 */
function flxi_connections_page_data(): array {
	if ( function_exists( 'flxi_wa_sync_all' ) ) {
		flxi_wa_sync_all( true ); // accounts opened on the server show up in the list (every 10 minutes)
	}
	$types = flxi_connection_types();
	$tests = (array) get_option( 'flxi_conn_tests', array() );
	$items = array();
	$have  = array();
	foreach ( flxi_list_connections() as $c ) {
		$items[] = flxi_connection_item( $c, $types, $tests );
		$st      = flxi_is_evo_type( $c['type'] ) || 'wacloud' === $c['type'] ? flxi_wa_cached_state( $c['id'] )['state'] : ( $c['active'] ? 'open' : '' );
		$have[ $c['type'] ]['all'] = ( $have[ $c['type'] ]['all'] ?? 0 ) + 1;
		$have[ $c['type'] ]['on']  = ( $have[ $c['type'] ]['on'] ?? 0 ) + ( 'open' === $st ? 1 : 0 );
	}
	$rows = array();
	foreach ( $types as $tp => $td ) {
		$b      = flxi_connection_brand( $tp, $td );
		$fields = array();
		foreach ( (array) ( $td['fields'] ?? array() ) as $f ) {
			$o = array();
			foreach ( (array) ( $f['options'] ?? array() ) as $ov => $ol ) {
				$o[] = array(
					'value' => (string) $ov,
					'label' => (string) $ol,
				);
			}
			$fields[] = array(
				'key'         => (string) $f['key'],
				'type'        => (string) $f['type'],
				'label'       => (string) ( $f['label'] ?? '' ),
				'help'        => (string) ( $f['help'] ?? '' ),
				'required'    => ! empty( $f['required'] ),
				'default'     => isset( $f['default'] ) && is_scalar( $f['default'] ) ? $f['default'] : '',
				'placeholder' => (string) ( $f['placeholder'] ?? '' ),
				'options'     => $o,
			);
		}
		$rows[] = array(
			'type'     => (string) $tp,
			'channel'  => (string) $td['channel'],
			'label'    => (string) $td['label'],
			'name'     => $b['name'],
			'desc'     => $b['desc'],
			'help'     => (string) ( $td['help'] ?? '' ),
			'evo'      => flxi_is_evo_type( $tp ),
			'fields'   => $fields,
			'countAll' => (int) ( $have[ $tp ]['all'] ?? 0 ),
			'countOn'  => (int) ( $have[ $tp ]['on'] ?? 0 ),
		);
	}
	return array(
		'items'        => $items,
		'types'        => $rows,
		'certificates' => function_exists( 'flxi_flxs_active' ) && flxi_flxs_active(),
		'siteName'     => (string) get_bloginfo( 'name' ),
		'sampleImage'  => FLXI_URL . 'assets/test/ornek.jpg',
		'sampleAudio'  => FLXI_URL . 'assets/test/ornek.ogg',
	);
}

/**
 * Saves a connection (the classic form's flow). Server types first try the address and API key: a new
 * connection is not saved with details that do not work.
 *
 * @param array<string,mixed> $in id, type, name, config, active, copyFrom, waNumber.
 * @return array{id:int,message:string,next:string,number:string}|WP_Error next: list, connect or wacSetup.
 */
function flxi_connection_save_flow( array $in ) {
	$id   = (int) ( $in['id'] ?? 0 );
	$type = sanitize_key( (string) ( $in['type'] ?? '' ) );
	$cfg  = is_array( $in['config'] ?? null ) ? $in['config'] : array();
	foreach ( $cfg as $k => $v ) {
		$cfg[ $k ] = is_bool( $v ) ? (int) $v : ( is_scalar( $v ) ? $v : '' );
	}
	$from = $id ? null : flxi_get_connection( (int) ( $in['copyFrom'] ?? 0 ) );
	if ( $from && $from['type'] === $type ) {
		$cfg['base_url'] = $from['config']['base_url'] ?? '';
		$cfg['api_key']  = $from['config']['api_key'] ?? '';
	}
	if ( flxi_is_evo_type( $type ) ) {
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
				return new WP_Error( 'flxi_server', sprintf( __( 'Server test failed, not saved: %s', 'flx-mail' ), $ok->get_error_message() ), array( 'status' => 400 ) );
			}
		}
	}
	$wnum = (string) preg_replace( '/\D/', '', (string) ( $in['waNumber'] ?? '' ) );
	$res  = flxi_save_connection( $id, $type, sanitize_text_field( (string) ( $in['name'] ?? '' ) ), $cfg, ! empty( $in['active'] ) );
	if ( is_wp_error( $res ) ) {
		return new WP_Error( 'flxi_save', $res->get_error_message(), array( 'status' => 400 ) );
	}
	$out = array(
		'id'      => (int) $res,
		'message' => __( 'Connection saved. Try it with "Test".', 'flx-mail' ),
		'next'    => 'list',
		'number'  => $wnum,
	);
	if ( ! $id && 'wacloud' === $type ) {
		$out['message'] = __( 'Connection saved. Now enter the webhook address in your Meta app.', 'flx-mail' );
		$out['next']    = 'wacSetup';
		return $out;
	}
	if ( flxi_is_evo_type( $type ) ) {
		$saved = flxi_get_connection( (int) $res );
		if ( $saved && ! empty( $saved['config']['sync_all'] ) ) {
			$sync = flxi_wa_sync_server( $saved );
			$now  = flxi_get_connection( (int) $res );
			if ( ! is_wp_error( $sync ) && ( $sync['added'] || $sync['linked'] ) ) {
				/* translators: %d: eklenen hesap sayısı */
				$out['message'] = sprintf( __( 'Server test passed. Accounts added from the server: %d.', 'flx-mail' ), count( $sync['added'] ) + count( $sync['linked'] ) );
				$out['next']    = $now && '' !== (string) ( $now['config']['instance'] ?? '' ) && 'open' === flxi_wa_cached_state( $now['id'] )['state'] ? 'list' : 'connect';
				return $out;
			}
		}
		if ( ! $id ) {
			// New number: the list opens with the QR dialog.
			$out['message'] = __( 'Connection saved. Scan the QR to finish.', 'flx-mail' );
			$out['next']    = 'connect';
		}
	}
	return $out;
}

/**
 * Deletes a connection; "remote" also deletes the account on the server. Options are the
 * flxi_connection_delete_options names the admin ticked (purge_chat).
 *
 * @param list<string> $options Ticked options.
 * @return string|WP_Error Message.
 */
function flxi_connection_delete_flow( int $id, bool $remote, array $options ) {
	if ( ! flxi_get_connection( $id ) ) {
		return new WP_Error( 'flxi_missing', __( 'Connection not found.', 'flx-mail' ), array( 'status' => 404 ) );
	}
	if ( function_exists( 'flxi_wa_sync_forget' ) ) {
		flxi_wa_sync_forget( flxi_get_connection( $id ) ); // the sync must not add this account again
	}
	if ( $remote ) {
		$r = flxi_wa_delete_remote( $id );
		if ( is_wp_error( $r ) ) {
			return new WP_Error( 'flxi_remote', $r->get_error_message(), array( 'status' => 400 ) );
		}
	}
	flxi_delete_connection( $id, array( 'purge_chat' => in_array( 'purge_chat', $options, true ) ) );
	return __( 'Connection deleted.', 'flx-mail' );
}
