<?php
/**
 * Call center settings: reading and saving, WhatsApp lines, merged accounts, AI model list and test, groups
 * and the system check. The GraphQL settings screen uses it; the connection REST routes share the line actions.
 *
 * Secrets are write-only. An API key is never read back (only whether one is saved), the webhook address
 * (it carries ?t=<secret>) comes only from webhook_url_reveal().
 *
 * @package FLX_Chat
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/ai.php';
require_once dirname( __DIR__ ) . '/automation.php';
require_once dirname( __DIR__ ) . '/beneficiary.php';
require_once dirname( __DIR__ ) . '/bot-agent.php';
require_once dirname( __DIR__ ) . '/bot-groups.php';
require_once dirname( __DIR__ ) . '/bot.php';
require_once dirname( __DIR__ ) . '/conn-merge.php';
require_once dirname( __DIR__ ) . '/conn-purge.php';
require_once dirname( __DIR__ ) . '/connections.php';
require_once dirname( __DIR__ ) . '/evolution.php';
require_once dirname( __DIR__ ) . '/ingest.php';
require_once dirname( __DIR__ ) . '/integrations.php';
require_once dirname( __DIR__ ) . '/line-health.php';
require_once dirname( __DIR__ ) . '/mirror.php';
require_once dirname( __DIR__ ) . '/site-search.php';
require_once dirname( __DIR__ ) . '/system-checks.php';
require_once dirname( __DIR__ ) . '/verify.php';
require_once dirname( __DIR__ ) . '/wacloud.php';
require_once dirname( __DIR__ ) . '/widgets.php';

final class FLXC_Settings_Service {

	public const CACHE = 'flx-chat:settings';

	/**
	 * Plain settings: key => kind and its limits. The GraphQL fields, reading and saving all follow this table.
	 *
	 * b on/off, i number (min, max), f decimal (min, max), t one line, a several lines, h HH:MM (fallback),
	 * e one of (choices, fallback), m model id, phones / phone, amounts, iban, url, hex, key, ints, days, types.
	 *
	 * @return array<string,array{0:string,1?:int|float|string|list<string>,2?:int|float|string}>
	 */
	public static function defs(): array {
		return array(
			// General.
			'brand_name'            => array( 't' ),
			'accent'                => array( 'hex', '#00a884' ),
			'send_read'             => array( 'b' ),
			'agent_signature'       => array( 'b' ),
			'restrict_agents'       => array( 'b' ),
			'show_groups'           => array( 'b' ),
			'unify_phone'           => array( 'b' ),
			'delete_everyone_hours' => array( 'i', 0, 60 ),
			'poll_interval'         => array( 'i', 3, 60 ),
			'delete_data'           => array( 'b' ),
			// Auto replies.
			'welcome_enabled'       => array( 'b' ),
			'welcome_text'          => array( 'a' ),
			'away_enabled'          => array( 'b' ),
			'away_text'             => array( 'a' ),
			'away_days'             => array( 'days' ),
			'away_start'            => array( 'h', '09:00' ),
			'away_end'              => array( 'h', '18:00' ),
			'away_throttle'         => array( 'i', 1, 72 ),
			// Records.
			'agents_donations'      => array( 'b' ),
			'agents_certificates'   => array( 'b' ),
			'chips_bar'             => array( 'b' ),
			'msg_donation_pending'  => array( 'a' ),
			'msg_donation_done'     => array( 'a' ),
			'msg_receipt'           => array( 'a' ),
			'bank_text'             => array( 'a' ),
			// AI.
			'ai_provider'           => array( 'key' ),
			'ai_model'              => array( 'm' ),
			'ai_model_bot'          => array( 'm' ),
			'ai_model_vision'       => array( 'm' ),
			'ai_model_audio'        => array( 'm' ),
			'ai_temperature'        => array( 'f', 0, 1 ),
			'ai_auto_suggest'       => array( 'b' ),
			'ai_instructions'       => array( 'a' ),
			// Assistant.
			'bot_enabled'           => array( 'b' ),
			'bot_scope'             => array( 'e', array( 'all', 'away', 'unassigned' ), 'all' ),
			'bot_test_only'         => array( 'b' ),
			'bot_test_numbers'      => array( 'phones' ),
			'bot_pause_minutes'     => array( 'i', 1, 43200 ),
			'bot_pause_hours'       => array( 'i', 1, 720 ),
			'bot_daily_limit'       => array( 'i', 5, 500 ),
			'bot_staff_daily_limit' => array( 'i', 5, 2000 ),
			'bot_presets'           => array( 'amounts' ),
			'bot_context_hours'     => array( 'i', 1, 168 ),
			'bot_types'             => array( 'ints' ),
			'bot_receipt_ai'        => array( 'b' ),
			'bot_price_footer'      => array( 't' ),
			'bank_holder'           => array( 't' ),
			'bank_iban'             => array( 'iban' ),
			'bank_desc'             => array( 't' ),
			'donate_url'            => array( 'url' ),
			'pay_bank_with_card'    => array( 'b' ),
			'staff_own_iban'        => array( 'b' ),
			'staff_iban_donor'      => array( 'b' ),
			'staff_cash_trust'      => array( 'b' ),
			'staff_disappearing'    => array( 'e', array( '0', '86400', '604800' ), '0' ),
			'staff_new_numbers'     => array( 'i', 0, 1000 ),
			'staff_inst_remind'     => array( 'b' ),
			'staff_inst_time'       => array( 'h', '09:00' ),
			'bot_after_payment'     => array( 't' ),
			'bot_cancel_text'       => array( 'a' ),
			'bot_limit_text'        => array( 't' ),
			'bot_handoff_text'      => array( 't' ),
			'bot_fallback_text'     => array( 't' ),
			'bot_fallback_wait'     => array( 'i', 0, 45 ),
			'bot_time_budget'       => array( 'i', 20, 110 ),
			'bot_max_steps'         => array( 'i', 5, 100 ),
			'bot_reaction_confirm'  => array( 'b' ),
			'bot_notify_numbers'    => array( 'phones' ),
			'bot_handoff_words'     => array( 'a' ),
			'bot_lang_currency'     => array( 'currency' ),
			'bot_instructions'      => array( 'a' ),
			'bot_optout_text'       => array( 't' ),
			'mem_enabled'           => array( 'b' ),
			'mem_after_hours'       => array( 'i', 1, 168 ),
			'workers_max'           => array( 'i', 1, 30 ),
			'workers_reserved'      => array( 'i', 0, 30 ),
			'presence_on'           => array( 'b' ),
			'sync_gap_on'           => array( 'b' ),
			'mem_window_from'       => array( 'h', '03:00' ),
			'mem_window_to'         => array( 'h', '05:00' ),
			'bot_reactions'         => array( 'b' ),
			'bot_voice'             => array( 'b' ),
			'bot_voice_max'         => array( 'i', 10, 300 ),
			'bot_widgets'           => array( 'b' ),
			'benef_cert_notify'     => array( 'b' ),
			'benef_cert_text'       => array( 't' ),
			'rem_enabled'           => array( 'b' ),
			'rem_time'              => array( 'h', '09:00' ),
			'rem_max'               => array( 'i', 1, 50 ),
			'staff_on'              => array( 'b' ),
			'donor_msgs_to'         => array( 'e', array( 'staff', 'donor' ), 'staff' ),
			'donor_msgs_phone'      => array( 'phone' ),
			'ref_msgs'              => array( 'b' ),
			'ref_notify'            => array( 'b' ),
			'staff_donor_text'      => array( 't' ),
			'ref_cert_notify'       => array( 'b' ),
			'ref_cert_text'         => array( 't' ),
			'staff_cert_max'        => array( 'i', 0, 20 ),
			'staff_query_on'        => array( 'b' ),
			'staff_query_preview'   => array( 'i', 0, 10 ),
			'staff_query_max'       => array( 'i', 100, 20000 ),
			'email_verify'          => array( 'b' ),
			'verify_ttl'            => array( 'i', 1, 30 ),
			'verify_max_fails'      => array( 'i', 1, 10 ),
			'verify_phone_channel'  => array( 'e', array( 'auto', 'whatsapp', 'sms' ), 'auto' ),
			'verify_fail_text'      => array( 't' ),
			'verify_msg'            => array( 'a' ),
			'bot_site_search'       => array( 'b' ),
			'bot_site_types'        => array( 'types' ),
			'bot_site_exclude'      => array( 't' ),
			'mirror_group'          => array( 'group' ),
			'mirror_enabled'        => array( 'b' ),
			'notify_to_group'       => array( 'b' ),
		);
	}

	/**
	 * A stored list of rows as a typed list.
	 *
	 * @param mixed $v Value.
	 * @return list<array<string,mixed>>
	 */
	private static function rows( $v ): array {
		$out = array();
		foreach ( FLXC_Val::arr( $v ) as $row ) {
			if ( is_array( $row ) ) {
				/** @var array<string,mixed> $row */
				$out[] = $row;
			}
		}
		return $out;
	}

	/**
	 * @param mixed $v Value.
	 * @return list<int>
	 */
	private static function ints( $v ): array {
		return array_values( array_map( static fn( $x ): int => FLXC_Val::int( $x ), FLXC_Val::arr( $v ) ) );
	}

	/**
	 * @param mixed $v Value.
	 * @return list<string>
	 */
	private static function strings( $v ): array {
		return array_values( array_map( static fn( $x ): string => FLXC_Val::str( $x ), FLXC_Val::arr( $v ) ) );
	}

	/**
	 * Purges the settings and inbox caches after a settings or line change.
	 */
	public static function changed(): void {
		FLXC_Chat_Service::changed();
		if ( function_exists( 'flx_gql_purge' ) ) {
			flx_gql_purge( array( self::CACHE ) );
		}
	}

	/* ---------- reading ---------- */

	/**
	 * The stored value of every plain setting, by setting key.
	 *
	 * @return array<string,bool|int|float|string|list<int>|list<string>>
	 */
	public static function values(): array {
		$s   = FLXC_Val::arr( flxc_settings() );
		$out = array();
		foreach ( self::defs() as $key => $def ) {
			$v = $s[ $key ] ?? null;
			switch ( $def[0] ) {
				case 'b':
					$out[ $key ] = FLXC_Val::bool( $v );
					break;
				case 'i':
					$out[ $key ] = FLXC_Val::int( $v );
					break;
				case 'f':
					$out[ $key ] = FLXC_Val::float( $v );
					break;
				case 'ints':
				case 'days':
					$out[ $key ] = self::ints( $v );
					break;
				case 'types':
					$out[ $key ] = self::strings( $v );
					break;
				default:
					$out[ $key ] = FLXC_Val::str( $v );
			}
		}
		return $out;
	}

	/**
	 * Thinking level per role; '' (off) is given as "off".
	 *
	 * @return list<array{role:string,label:string,level:string}>
	 */
	public static function thinking(): array {
		$saved = FLXC_Val::arr( flxc_setting( 'bot_think' ) );
		$out   = array();
		foreach ( FLXC_Val::arr( flxc_bot_roles() ) as $role => $label ) {
			$level = FLXC_Val::str( $saved[ $role ] ?? 'low' );
			$out[] = array(
				'role'  => FLXC_Val::str( $role ),
				'label' => FLXC_Val::str( $label ),
				'level' => '' === $level ? 'off' : $level,
			);
		}
		return $out;
	}

	/**
	 * @return list<array{value:string,label:string}>
	 */
	public static function thinking_levels(): array {
		$out = array();
		foreach ( FLXC_Val::arr( flxc_bot_think_levels() ) as $id => $label ) {
			$out[] = array( 'value' => '' === $id ? 'off' : FLXC_Val::str( $id ), 'label' => FLXC_Val::str( $label ) );
		}
		return $out;
	}

	/**
	 * Groups the assistant answers in.
	 *
	 * @return list<array{id:string,level:string,trigger:string}>
	 */
	public static function bot_groups(): array {
		$out = array();
		foreach ( FLXC_Val::arr( flxc_bot_groups() ) as $jid => $g ) {
			$g     = FLXC_Val::arr( $g );
			$out[] = array(
				'id'      => FLXC_Val::str( $jid ),
				'level'   => FLXC_Val::str( $g['level'] ?? '' ),
				'trigger' => FLXC_Val::str( $g['trigger'] ?? 'mention' ),
			);
		}
		return $out;
	}

	/**
	 * @return list<array{id:string,name:string,color:string}>
	 */
	public static function labels(): array {
		$out = array();
		foreach ( self::rows( flxc_setting( 'labels' ) ) as $l ) {
			if ( '' !== FLXC_Val::str( $l['id'] ?? '' ) ) {
				$out[] = array(
					'id'    => FLXC_Val::str( $l['id'] ),
					'name'  => FLXC_Val::str( $l['name'] ?? '' ),
					'color' => FLXC_Val::str( $l['color'] ?? '', '#25d366' ),
				);
			}
		}
		return $out;
	}

	/**
	 * Live lines without any secret.
	 *
	 * @return list<array<string,mixed>>
	 */
	public static function lines(): array {
		$flxs = self::rows( flxc_flxs_evolution_providers() );
		$out  = array();
		foreach ( self::rows( flxc_connections() ) as $c ) {
			$id    = FLXC_Val::str( $c['id'] ?? '' );
			$own   = FLXC_Val::str( $c['source'] ?? '' );
			$count = FLXC_Val::arr( flxc_conn_data_counts( $id ) );
			$out[] = array(
				'id'            => $id,
				'label'         => FLXC_Val::str( $c['label'] ?? '' ),
				'source'        => self::source_value( $c ),
				'sources'       => self::source_choices( $c, $flxs ),
				'typeLabel'     => FLXC_Val::str( flxc_connection_type_label( $c ) ),
				'baseUrl'       => 'own' === $own ? FLXC_Val::str( $c['base_url'] ?? '' ) : '',
				'instance'      => 'own' === $own ? FLXC_Val::str( $c['instance'] ?? '' ) : '',
				'hasApiKey'     => '' !== FLXC_Val::str( $c['api_key'] ?? '' ),
				'selfChat'      => ! empty( $c['self_chat'] ),
				'state'         => FLXC_Val::str( flxc_connection_effective_state( $id ) ),
				'lastWebhookAt' => FLXC_Val::int( get_option( 'flxc_last_webhook_' . $id, 0 ) ),
				'virtual'       => FLXC_Val::bool( flxc_is_virtual_conn( $c ) ),
				'usable'        => FLXC_Val::bool( flxc_conn_usable( $id ) ),
				'chats'         => FLXC_Val::int( $count['chats'] ?? 0 ),
			);
		}
		return $out;
	}

	/**
	 * Accounts folded into another one or into the general inbox.
	 *
	 * @return list<array{id:string,label:string,into:string,archivedAt:int}>
	 */
	public static function archived(): array {
		$all = FLXC_Val::arr( flxc_connections( true ) );
		$out = array();
		foreach ( self::rows( flxc_archived_connections() ) as $c ) {
			$into   = FLXC_Val::str( $c['merged_into'] ?? '' );
			$target = '' !== $into ? FLXC_Val::arr( $all[ $into ] ?? null ) : array();
			$out[]  = array(
				'id'         => FLXC_Val::str( $c['id'] ?? '' ),
				'label'      => FLXC_Val::str( $c['label'] ?? '' ),
				'into'       => FLXC_Val::str( $target['label'] ?? '' ),
				'archivedAt' => FLXC_Val::int( $c['archived'] ?? 0 ),
			);
		}
		return $out;
	}

	/**
	 * The source a line uses: flxi:<id>, flxs:<id> or own.
	 *
	 * @param array<string,mixed> $c Connection row.
	 */
	public static function source_value( array $c ): string {
		$source = FLXC_Val::str( $c['source'] ?? 'own' );
		$flxs   = FLXC_Val::int( $c['flxs_id'] ?? 0 );
		if ( 'flxi' === $source && ! flxc_flxi_on() && $flxs > 0 ) {
			return 'flxs:' . $flxs; // Flux Mail is off: the provider used before the move.
		}
		return in_array( $source, array( 'flxi', 'flxs' ), true ) ? $source . ':' . FLXC_Val::int( $c['provider_id'] ?? 0 ) : 'own';
	}

	/**
	 * Source choices of a line: Flux Mail connections, (without Flux Mail) Flux Certificates providers, own details.
	 *
	 * @param array<string,mixed>|null       $c    Connection row, null for a new line.
	 * @param list<array<string,mixed>>|null $flxs Flux Certificates Evolution providers when already read.
	 * @return list<array{value:string,label:string}>
	 */
	public static function source_choices( ?array $c = null, ?array $flxs = null ): array {
		$flxs   = $flxs ?? self::rows( flxc_flxs_evolution_providers() );
		$source = FLXC_Val::str( $c['source'] ?? '' );
		$pid    = FLXC_Val::int( $c['provider_id'] ?? 0 );
		$hub    = FLXC_Val::bool( flxc_flxi_on() );
		$types  = array( 'evolution' => 'Evolution API', 'flxwpapi' => 'Flux WPAPI', 'flx-wpapi' => 'Flux WPAPI', 'openwa' => 'OpenWA', 'gowa' => 'GOWA' );
		$states = array(
			'open'       => __( 'connected', 'flx-chat' ),
			'connecting' => __( 'connecting', 'flx-chat' ),
			'close'      => __( 'not connected', 'flx-chat' ),
			'missing'    => __( 'not on server', 'flx-chat' ),
			'error'      => __( 'unreachable', 'flx-chat' ),
		);
		$map    = array();
		foreach ( self::rows( flxc_flxi_whatsapp_choices() ) as $x ) {
			$type  = FLXC_Val::str( $x['type'] ?? '' );
			$extra = array_filter(
				array(
					$types[ $type ] ?? ( flxc_wacloud_type( $type ) ? 'Cloud API' : '' ),
					FLXC_Val::str( $x['me'] ?? '' ),
					$states[ FLXC_Val::str( $x['state'] ?? '' ) ] ?? '',
				)
			);
			/* translators: %s: connection name */
			$map[ 'flxi:' . FLXC_Val::int( $x['id'] ?? 0 ) ] = sprintf( __( 'Flux Mail connection: %s', 'flx-chat' ), FLXC_Val::str( $x['name'] ?? '' ) ) . ( $extra ? ' (' . implode( ' · ', $extra ) . ')' : '' );
		}
		if ( 'flxi' === $source && $hub && ! isset( $map[ 'flxi:' . $pid ] ) ) {
			/* translators: %d: connection id */
			$map[ 'flxi:' . $pid ] = sprintf( __( 'Flux Mail connection #%d (not found or disabled)', 'flx-chat' ), $pid );
		}
		foreach ( $flxs as $p ) {
			$id = FLXC_Val::int( $p['id'] ?? 0 );
			// With Flux Mail on, only a line that still uses this provider lists it.
			if ( ! $hub || ( 'flxs' === $source && $pid === $id ) ) {
				/* translators: %s: provider name */
				$map[ 'flxs:' . $id ] = sprintf( __( 'Use Flux Certificates provider: %s', 'flx-chat' ), FLXC_Val::str( $p['name'] ?? '' ) );
			}
		}
		// Accounts are managed in Flux Mail; own details stay only for a line that already has them.
		if ( ! $hub || 'own' === $source || ! $map ) {
			$map['own'] = __( 'Enter separate Evolution API details', 'flx-chat' );
		}
		$out = array();
		foreach ( $map as $value => $label ) {
			$out[] = array( 'value' => $value, 'label' => $label );
		}
		return $out;
	}

	/**
	 * What the screen needs to explain itself: installed packages, addresses, choices and built-in texts.
	 *
	 * @return array<string,mixed>
	 */
	public static function context(): array {
		$providers = array();
		foreach ( FLXC_Val::arr( flxc_ai_providers() ) as $id => $p ) {
			$providers[] = array( 'value' => FLXC_Val::str( $id ), 'label' => FLXC_Val::str( FLXC_Val::arr( $p )['label'] ?? '', FLXC_Val::str( $id ) ) );
		}

		$usage = FLXC_Val::arr( get_option( 'flxc_ai_usage', array() ) );
		$error = FLXC_Val::arr( get_option( 'flxc_mirror_error' ) );

		$types = array();
		if ( function_exists( 'flxb_get_types' ) ) {
			foreach ( self::rows( flxb_get_types( array( 'status' => 'open', 'progress' => false ) ) ) as $t ) {
				$types[] = array( 'value' => (string) FLXC_Val::int( $t['id'] ?? 0 ), 'label' => FLXC_Val::str( $t['title'] ?? '' ) );
			}
		}

		$auto   = FLXC_Val::arr( flxc_site_types() );
		$ptypes = array();
		foreach ( get_post_types( array( 'public' => true ), 'objects' ) as $pt ) {
			if ( 'attachment' !== $pt->name ) {
				$ptypes[] = array( 'name' => $pt->name, 'label' => FLXC_Val::str( $pt->labels->name ?? $pt->label ), 'auto' => isset( $auto[ $pt->name ] ) );
			}
		}

		$agents = array();
		foreach ( self::rows( flxc_agents() ) as $a ) {
			$agents[] = FLXC_Val::str( $a['name'] ?? '' );
		}

		$bank   = FLXC_Val::arr( flxc_bot_bank_account() );
		$donate = FLXC_Val::str( flxc_donate_url() );
		$text   = static fn( string $key ): string => FLXC_Val::str( flxc_record_text( $key ) );

		return array(
			'mailOn'             => FLXC_Val::bool( flxc_flxi_on() ),
			'connectionsUrl'     => function_exists( 'flxi_admin_url' ) ? FLXC_Val::str( flxi_admin_url( 'flxi-baglantilar' ) ) : admin_url( 'admin.php?page=flxi-baglantilar' ),
			'certificatesOn'     => FLXC_Val::bool( flxc_flxs_on() ),
			'donateOn'           => FLXC_Val::bool( flxc_flxb_on() ),
			'rolesOn'            => function_exists( 'flxr_phone_identity' ),
			'aiOn'               => FLXC_Val::bool( flxc_ai_hub() ),
			'aiReady'            => FLXC_Val::bool( flxc_ai_ready() ),
			'aiProblem'          => FLXC_Val::str( flxc_ai_types_problem() ),
			'aiProviders'        => $providers,
			'aiUsageMonth'       => FLXC_Val::str( $usage['month'] ?? '' ),
			'aiUsageCalls'       => FLXC_Val::int( $usage['calls'] ?? 0 ),
			'aiUsageTokens'      => FLXC_Val::int( $usage['tokens'] ?? 0 ),
			'aiUsageCost'        => FLXC_Val::float( $usage['cost'] ?? 0 ),
			'imagesOn'           => FLXC_Val::bool( flxc_widgets_on() ),
			'imagesPlugin'       => function_exists( 'flxai_render_widget' ),
			'siteName'           => get_bloginfo( 'name' ),
			'timezone'           => wp_timezone_string(),
			'openNow'            => FLXC_Val::bool( flxc_is_open_hours() ),
			'agents'             => $agents,
			'newSource'          => self::source_choices()[0]['value'],
			'newSources'         => self::source_choices(),
			'donationTypes'      => $types,
			'postTypes'          => $ptypes,
			'thinkingLevels'     => self::thinking_levels(),
			'mirrorError'        => FLXC_Val::str( $error['error'] ?? '' ),
			'pricePreview'       => FLXC_Val::str( flxc_bot_price_text() ),
			'defaults'           => array(
				'msgDonationPending' => $text( 'msg_donation_pending' ),
				'msgDonationDone'    => $text( 'msg_donation_done' ),
				'msgReceipt'         => $text( 'msg_receipt' ),
				'bankText'           => FLXC_Val::str( flxc_bank_text() ),
				'bankHolder'         => FLXC_Val::str( $bank['holder'] ?? '' ),
				'bankIban'           => FLXC_Val::str( $bank['iban'] ?? '' ),
				'donateUrl'          => '' !== $donate ? $donate : home_url( '/bagis/' ),
				'cancelText'         => FLXC_Val::str( flxc_bot_cancel_ask( '{bagis}', '{tutar}' ) ),
				'handoffWords'       => implode( ', ', self::strings( flxc_bot_handoff_words_default() ) ),
				'benefCertText'      => FLXC_Val::str( flxc_benef_cert_default_text() ),
				'refCertText'        => FLXC_Val::str( flxc_ref_cert_default_text() ),
				'verifyFailText'     => FLXC_Val::str( flxc_verify_fail_text() ),
				'verifyMsg'          => FLXC_Val::str( flxc_verify_default_text() ),
			),
		);
	}

	/* ---------- saving ---------- */

	/**
	 * Saves the settings that are given (setting keys); the rest keep their value.
	 *
	 * @param array<string,mixed> $in Values. Besides defs(): connections, labels, bot_think (role => level),
	 *                                bot_person_rules (text), bot_groups (jid => { level, trigger }).
	 */
	public static function save( array $in ): void {
		$upd = array();
		foreach ( self::defs() as $key => $def ) {
			if ( array_key_exists( $key, $in ) ) {
				$upd[ $key ] = self::clean( $def, $in[ $key ] );
			}
		}
		if ( isset( $upd['staff_disappearing'] ) ) {
			$upd['staff_disappearing'] = FLXC_Val::int( $upd['staff_disappearing'] );
		}
		if ( ! empty( $upd['unify_phone'] ) && ! flxc_setting( 'unify_phone' ) ) {
			delete_option( 'flxc_unify_rev' ); // Turned on: merge existing duplicates again.
		}
		if ( isset( $in['connections'] ) && is_array( $in['connections'] ) ) {
			$upd['connections'] = self::clean_lines( $in['connections'] );
		}
		if ( isset( $in['labels'] ) && is_array( $in['labels'] ) ) {
			$upd['labels'] = self::clean_labels( $in['labels'] );
		}
		if ( isset( $in['bot_think'] ) && is_array( $in['bot_think'] ) ) {
			$levels = FLXC_Val::arr( flxc_bot_think_levels() );
			$think  = FLXC_Val::arr( flxc_setting( 'bot_think' ) );
			foreach ( array_keys( FLXC_Val::arr( flxc_bot_roles() ) ) as $role ) {
				if ( isset( $in['bot_think'][ $role ] ) ) {
					$v              = sanitize_key( FLXC_Val::str( $in['bot_think'][ $role ] ) );
					$think[ $role ] = 'off' === $v ? '' : ( isset( $levels[ $v ] ) ? $v : 'low' );
				}
			}
			$upd['bot_think'] = $think;
		}
		if ( array_key_exists( 'bot_person_rules', $in ) ) {
			$upd['bot_person_rules'] = flxc_bot_person_rules_parse( FLXC_Val::str( $in['bot_person_rules'] ) );
		}
		$mirror = FLXC_Val::str( $upd['mirror_group'] ?? flxc_setting( 'mirror_group' ) );
		if ( isset( $in['bot_groups'] ) || isset( $upd['mirror_group'] ) ) {
			// The team group is never an assistant group.
			$upd['bot_groups'] = flxc_bot_groups_parse( $in['bot_groups'] ?? flxc_setting( 'bot_groups' ), $mirror );
		}
		if ( $upd ) {
			flxc_update_settings( $upd );
		}
		self::changed();
	}

	/**
	 * One value, limited and cleaned as its kind asks.
	 *
	 * @param array{0:string,1?:int|float|string|list<string>,2?:int|float|string} $def Row of defs().
	 * @param mixed                                                                 $v   Value.
	 * @return int|float|string|list<int>|list<string>
	 */
	private static function clean( array $def, $v ) {
		$a = $def[1] ?? '';
		$b = $def[2] ?? '';
		switch ( $def[0] ) {
			case 'b':
				return empty( $v ) ? 0 : 1;
			case 'i':
				return min( FLXC_Val::int( $b ), max( FLXC_Val::int( $a ), FLXC_Val::int( $v ) ) );
			case 'f':
				return min( FLXC_Val::float( $b ), max( FLXC_Val::float( $a ), FLXC_Val::float( $v ) ) );
			case 'a':
				return sanitize_textarea_field( FLXC_Val::str( $v ) );
			case 'h':
				return preg_match( '/^\d{1,2}:\d{2}$/', FLXC_Val::str( $v ) ) ? FLXC_Val::str( $v ) : FLXC_Val::str( $a );
			case 'e':
				return in_array( FLXC_Val::str( $v ), (array) $a, true ) ? FLXC_Val::str( $v ) : FLXC_Val::str( $b );
			case 'm': // OpenRouter "latest" aliases start with ~.
				return (string) preg_replace( '/[^a-zA-Z0-9_.:\/@~+-]/', '', trim( FLXC_Val::str( $v ) ) );
			case 'key':
				return sanitize_key( FLXC_Val::str( $v ) );
			case 'hex':
				$hex = sanitize_hex_color( FLXC_Val::str( $v ) );
				return $hex ? $hex : FLXC_Val::str( $a );
			case 'url':
				return esc_url_raw( FLXC_Val::str( $v ) );
			case 'iban':
				return strtoupper( (string) preg_replace( '/[^A-Za-z0-9 ]/', '', FLXC_Val::str( $v ) ) );
			case 'phone':
				return FLXC_Val::str( flxc_normalize_phone( sanitize_text_field( FLXC_Val::str( $v ) ) ) );
			case 'phones':
				return implode( ', ', array_filter( array_map( static fn( string $p ): string => FLXC_Val::str( flxc_normalize_phone( $p ) ), self::words( $v ) ) ) );
			case 'amounts':
				return implode( ', ', array_slice( array_filter( array_map( 'absint', self::words( $v ) ) ), 0, 8 ) );
			case 'currency': // Only "language=CODE" lines stay.
				return implode( "\n", array_filter( array_map( 'trim', self::strings( preg_split( '/[\n,;]+/', sanitize_textarea_field( FLXC_Val::str( $v ) ) ) ) ), static fn( string $l ): bool => 1 === preg_match( '/^([a-z]{2}|\*)\s*[=:]\s*[A-Za-z]{3}$/', $l ) ) );
			case 'ints':
				return array_values( array_filter( array_map( 'absint', self::ints( $v ) ) ) );
			case 'days':
				return array_values( array_filter( self::ints( $v ), static fn( int $d ): bool => $d >= 1 && $d <= 7 ) );
			case 'types':
				return array_values( array_intersect( array_map( 'sanitize_key', self::strings( $v ) ), get_post_types( array( 'public' => true ) ) ) );
			case 'group':
				return preg_match( '/^[0-9-]+@g\.us$/', FLXC_Val::str( $v ) ) ? FLXC_Val::str( $v ) : '';
			default:
				return sanitize_text_field( FLXC_Val::str( $v ) );
		}
	}

	/**
	 * @param mixed $v Text.
	 * @return list<string>
	 */
	private static function words( $v ): array {
		return self::strings( preg_split( '/[\s,;]+/', FLXC_Val::str( $v ) ) );
	}

	/**
	 * The lines to keep; a line that is not in the list is removed. An empty API key keeps the saved one and
	 * "__clear__" removes it.
	 *
	 * @param array<mixed> $rows Lines: id, label, source, base_url, instance, api_key, self_chat.
	 * @return list<array<mixed>>
	 */
	private static function clean_lines( array $rows ): array {
		$old  = FLXC_Val::arr( flxc_connections() );
		$list = array();
		$seen = array();
		foreach ( self::rows( $rows ) as $row ) {
			$id   = sanitize_key( FLXC_Val::str( $row['id'] ?? '' ) );
			$prev = '' !== $id ? FLXC_Val::arr( $old[ $id ] ?? null ) : array();
			if ( isset( $seen[ $id ] ) || ( '' !== $id && ! $prev ) ) {
				continue; // Twice in the list, or removed / merged by someone else meanwhile.
			}
			if ( '' !== $id ) {
				$seen[ $id ] = true;
			}
			$c   = $prev ? $prev : FLXC_Val::arr( flxc_new_connection() );
			$src = FLXC_Val::str( $row['source'] ?? 'own' );
			if ( 0 === strpos( $src, 'flxi:' ) ) {
				$pid = (int) substr( $src, 5 );
				if ( 'flxi' !== $c['source'] || FLXC_Val::int( $c['provider_id'] ) !== $pid ) {
					$c['flxs_id'] = 0; // Another connection: the old Flux Certificates fallback no longer applies.
				}
				$c['source']      = 'flxi';
				$c['provider_id'] = $pid;
			} elseif ( 0 === strpos( $src, 'flxs:' ) ) {
				$c['source']      = 'flxs';
				$c['provider_id'] = (int) substr( $src, 5 );
			} else {
				$c['source']      = 'own';
				$c['provider_id'] = 0;
				$c['base_url']    = esc_url_raw( trim( FLXC_Val::str( $row['base_url'] ?? $c['base_url'] ) ) );
				$c['instance']    = sanitize_text_field( FLXC_Val::str( $row['instance'] ?? $c['instance'] ) );
			}
			$label          = sanitize_text_field( FLXC_Val::str( $row['label'] ?? '' ) );
			$c['label']     = '' !== $label ? $label : 'WhatsApp';
			$c['self_chat'] = empty( $row['self_chat'] ) ? 0 : 1;
			$key            = trim( FLXC_Val::str( $row['api_key'] ?? '' ) );
			if ( '__clear__' === $key ) {
				$c['api_key'] = '';
			} elseif ( '' !== $key ) {
				$c['api_key'] = sanitize_text_field( $key );
			}
			$list[] = $c;
		}
		// Merged accounts are not on the form; their history and labels stay.
		foreach ( self::rows( flxc_setting( 'connections' ) ) as $c ) {
			if ( ! empty( $c['archived'] ) ) {
				$list[] = $c;
			}
		}
		return $list;
	}

	/**
	 * @param array<mixed> $rows Labels.
	 * @return list<array{id:string,name:string,color:string}>
	 */
	private static function clean_labels( array $rows ): array {
		$labels = array();
		$seen   = array();
		foreach ( self::rows( $rows ) as $l ) {
			$name = sanitize_text_field( FLXC_Val::str( $l['name'] ?? '' ) );
			if ( '' === $name ) {
				continue;
			}
			$id = sanitize_key( FLXC_Val::str( $l['id'] ?? '' ) );
			if ( '' === $id ) {
				$id = substr( sanitize_key( remove_accents( $name ) ), 0, 30 );
				$id = '' !== $id ? $id : 'l' . strtolower( wp_generate_password( 5, false, false ) );
			}
			while ( isset( $seen[ $id ] ) ) {
				$id .= '2';
			}
			$seen[ $id ] = true;
			$color       = sanitize_hex_color( FLXC_Val::str( $l['color'] ?? '' ) );
			$labels[]    = array( 'id' => $id, 'name' => $name, 'color' => $color ? $color : '#25d366' );
		}
		return $labels;
	}

	/* ---------- lines ---------- */

	/**
	 * @return array<string,mixed>|WP_Error
	 */
	public static function line( string $id ) {
		$c = flxc_get_connection( sanitize_key( $id ) );
		if ( ! is_array( $c ) ) {
			return new WP_Error( 'flxc_conn', __( 'Connection not found. Save the settings first.', 'flx-chat' ), array( 'status' => 404 ) );
		}
		/** @var array<string,mixed> $c */
		return $c;
	}

	/**
	 * The webhook address with its secret, after making a new one when asked.
	 *
	 * @return string|WP_Error
	 */
	public static function webhook_url_reveal( string $id, bool $renew = false ) {
		$c = self::line( $id );
		if ( is_wp_error( $c ) ) {
			return $c;
		}
		if ( $renew ) {
			$list = self::rows( flxc_setting( 'connections' ) );
			foreach ( $list as $i => $row ) {
				if ( FLXC_Val::str( $row['id'] ?? '' ) === $c['id'] ) {
					$list[ $i ]['secret'] = wp_generate_password( 32, false, false );
				}
			}
			flxc_update_settings( array( 'connections' => $list ) );
			self::changed();
			$c = self::line( $id );
			if ( is_wp_error( $c ) ) {
				return $c;
			}
		}
		return FLXC_Val::str( flxc_webhook_url( $c ) );
	}

	/**
	 * Asks the server for the line's state and stores it.
	 *
	 * @param string $id Line id.
	 * @return array{ok:bool,state:string,error:string}
	 */
	private static function ask_state( string $id ): array {
		$st    = FLXC_Val::arr( flxc_evo_connection_state( $id ) );
		$state = FLXC_Val::str( $st['state'] ?? '' );
		if ( '' !== $state ) {
			flxc_set_connection_state( $id, $state );
			self::changed();
		}
		return array( 'ok' => ! empty( $st['ok'] ), 'state' => $state, 'error' => FLXC_Val::str( $st['error'] ?? '' ) );
	}

	/**
	 * Line state, webhook, provider and stored message count. The webhook address comes with its key hidden.
	 *
	 * @return array{provider:string,label:string,bridge:string,hook_last:array{ago:string,error:string,pending:int}|null,stored:int,ok:bool,state:string,error:string,webhook_ok:bool,webhook_url:string,version:string}|WP_Error
	 */
	public static function line_test( string $id ) {
		$c = self::line( $id );
		if ( is_wp_error( $c ) ) {
			return $c;
		}
		$cid   = FLXC_Val::str( $c['id'] );
		$st    = self::ask_state( $cid );
		$found = FLXC_Val::arr( FLXC_Val::arr( flxc_evo_find_webhook( $cid ) )['json'] ?? null );
		$url   = FLXC_Val::str( $found['url'] ?? ( FLXC_Val::arr( $found['webhook'] ?? null )['url'] ?? '' ) );
		$count = $st['ok'] ? flxc_evo_message_count( $cid ) : null;
		$info  = $st['ok'] ? FLXC_Val::arr( flxc_evo_provider_info( $cid ) ) : array();
		$last  = ! empty( $info['bridge'] ) ? flxc_evo_bridge_hook( $cid ) : null;
		$base  = (string) strtok( FLXC_Val::str( flxc_webhook_url( $c ) ), '?' );
		$hook  = null;
		if ( is_array( $last ) ) {
			$at   = FLXC_Val::int( $last['at'] ?? 0 );
			$hook = array(
				'ago'     => $at ? FLXC_Val::str( flx_time_ago( $at ) ) : '',
				'error'   => FLXC_Val::str( $last['error'] ?? '' ),
				'pending' => FLXC_Val::int( $last['pending'] ?? 0 ),
			);
		}
		return array(
			'provider'    => FLXC_Val::str( $info['provider'] ?? '' ),
			'label'       => FLXC_Val::str( $info['label'] ?? '' ),
			'bridge'      => FLXC_Val::str( $info['bridge'] ?? '' ),
			'hook_last'   => $hook,
			'stored'      => is_wp_error( $count ) || null === $count ? -1 : FLXC_Val::int( $count ),
			'ok'          => $st['ok'],
			'state'       => $st['state'],
			'error'       => $st['error'],
			'webhook_ok'  => '' !== $url && '' !== $base && 0 === strpos( $url, $base ),
			'webhook_url' => '' !== $url ? (string) preg_replace( '/([?&]t=)[^&]+/', '$1•••', $url ) : '',
			'version'     => $st['ok'] ? FLXC_Val::str( flxc_evo_version( $cid, true ) ) : '',
		);
	}

	/**
	 * Light state check when the screen opens.
	 *
	 * @return array{ok:bool,state:string}|WP_Error
	 */
	public static function line_status( string $id ) {
		$c = self::line( $id );
		if ( is_wp_error( $c ) ) {
			return $c;
		}
		$cid = FLXC_Val::str( $c['id'] );
		$st  = self::ask_state( $cid );
		return array( 'ok' => $st['ok'], 'state' => FLXC_Val::str( flxc_connection_effective_state( $cid ) ) );
	}

	/**
	 * Points the server's webhook at this site.
	 *
	 * @return array{ok:bool,error:string}|WP_Error
	 */
	public static function line_webhook( string $id ) {
		$c = self::line( $id );
		if ( is_wp_error( $c ) ) {
			return $c;
		}
		$r = FLXC_Val::arr( flxc_evo_set_webhook( $c['id'] ) );
		self::changed();
		return array( 'ok' => ! empty( $r['ok'] ), 'error' => FLXC_Val::str( $r['error'] ?? '' ) );
	}

	/**
	 * A pairing QR code; a line that is already open says so.
	 *
	 * @return array<mixed>|WP_Error
	 */
	public static function line_qr( string $id ) {
		$c = self::line( $id );
		if ( is_wp_error( $c ) ) {
			return $c;
		}
		$cid = FLXC_Val::str( $c['id'] );
		$st  = FLXC_Val::arr( flxc_evo_connection_state( $cid ) );
		if ( 'open' === FLXC_Val::str( $st['state'] ?? '' ) ) {
			flxc_set_connection_state( $cid, 'open' );
			self::changed();
			return array( 'ok' => true, 'state' => 'open' );
		}
		return FLXC_Val::arr( flxc_evo_connect( $cid ) );
	}

	/**
	 * Brings in the latest chats and their recent messages.
	 *
	 * @return array<mixed>|WP_Error
	 */
	public static function line_import( string $id, int $chats = 30 ) {
		$c = self::line( $id );
		if ( is_wp_error( $c ) ) {
			return $c;
		}
		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 300 ); // phpcs:ignore
		}
		$r = flxc_import_history( FLXC_Val::str( $c['id'] ), min( 200, max( 1, $chats > 0 ? $chats : 30 ) ), 30 );
		if ( is_wp_error( $r ) ) {
			return array( 'ok' => false, 'error' => $r->get_error_message() );
		}
		FLXC_Chat_Service::changed();
		return array( 'ok' => true ) + FLXC_Val::arr( $r );
	}

	/**
	 * Folds a line into another one ('' = general inbox).
	 *
	 * @return array{chats:int,merged:int}|WP_Error
	 */
	public static function line_archive( string $id, string $into ) {
		$r = flxc_archive_connection( $id, $into, get_current_user_id() );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		self::changed();
		$r = FLXC_Val::arr( $r );
		return array( 'chats' => FLXC_Val::int( $r['chats'] ?? 0 ), 'merged' => FLXC_Val::int( $r['merged'] ?? 0 ) );
	}

	/**
	 * Shows a merged account separately again.
	 *
	 * @return true|WP_Error
	 */
	public static function line_unarchive( string $id ) {
		$r = flxc_unarchive_connection( $id );
		if ( is_wp_error( $r ) ) {
			return $r;
		}
		self::changed();
		return true;
	}

	/* ---------- groups, AI, system check ---------- */

	/**
	 * WhatsApp groups of the line, asking the server again when $fresh.
	 *
	 * @return list<array{id:string,name:string}>
	 */
	public static function groups( bool $fresh = false ): array {
		$out = array();
		foreach ( FLXC_Val::arr( flxc_mirror_groups( $fresh ) ) as $jid => $name ) {
			$out[] = array( 'id' => FLXC_Val::str( $jid ), 'name' => FLXC_Val::str( $name ) );
		}
		return $out;
	}

	/**
	 * Model catalog and the providers that are ready.
	 *
	 * @return array{models:list<array<string,mixed>>,providers:list<array{id:string,label:string}>}|WP_Error
	 */
	public static function ai_models( bool $fresh = false ) {
		$m = flxc_ai_models( $fresh );
		if ( is_wp_error( $m ) ) {
			$m->add_data( array( 'status' => 502 ) );
			return $m;
		}
		$providers = array();
		foreach ( FLXC_Val::arr( flxc_ai_provider_list() ) as $id => $label ) {
			$providers[] = array( 'id' => FLXC_Val::str( $id ), 'label' => FLXC_Val::str( $label ) );
		}
		return array( 'models' => self::rows( $m ), 'providers' => $providers );
	}

	/**
	 * Sends one short test message to the configured model.
	 *
	 * @return array{text:string,ms:int}|WP_Error
	 */
	public static function ai_test() {
		$t = microtime( true );
		$r = flxc_ai_chat(
			array(
				array( 'role' => 'system', 'content' => 'Kısa cevap ver.' ),
				array( 'role' => 'user', 'content' => 'Merhaba! Tek cümleyle kendini tanıt.' ),
			),
			array( 'max_tokens' => 60, 'timeout' => 30 )
		);
		if ( is_wp_error( $r ) ) {
			$r->add_data( array( 'status' => 400 ) );
			return $r;
		}
		return array(
			'text' => FLXC_Val::str( flxc_ai_clean_text( FLXC_Val::str( FLXC_Val::arr( $r )['content'] ?? '' ) ) ),
			'ms'   => (int) ( ( microtime( true ) - $t ) * 1000 ),
		);
	}

	/**
	 * Rows of the shared system check table.
	 *
	 * @return list<array<string,string>>
	 */
	public static function system_checks(): array {
		$out = array();
		foreach ( self::rows( flxc_system_checks() ) as $c ) {
			$out[] = array(
				'id'          => FLXC_Val::str( $c['id'] ?? '' ),
				'group'       => FLXC_Val::str( $c['group'] ?? '' ),
				'label'       => FLXC_Val::str( $c['label'] ?? '' ),
				'status'      => FLXC_Val::str( $c['status'] ?? '', 'info' ),
				'message'     => FLXC_Val::str( $c['message'] ?? '' ),
				'actionUrl'   => FLXC_Val::str( $c['action_url'] ?? '' ),
				'actionLabel' => FLXC_Val::str( $c['action_label'] ?? '' ),
			);
		}
		return $out;
	}
}
