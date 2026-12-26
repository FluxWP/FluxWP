<?php
/**
 * Ortak sistem kontrolü, ayar şeması ve MCP durum aracı. Dış istek yok; gizli değer yok.
 *
 * @flx-lazy flx_system_checks, flx_system_checks_versions, flx_settings_schema, flxseo_mcp_tools
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

add_filter( 'flx_system_checks', 'flxlg_system_checks' );
add_filter(
	'flx_system_checks_versions',
	static function ( $v ) {
		$v['flx-login'] = FLXLG_VERSION;
		return $v;
	}
);

/**
 * @param mixed $checks Satırlar.
 * @return array<int,array<string,mixed>>
 */
function flxlg_system_checks( $checks ) {
	$checks = is_array( $checks ) ? $checks : array();
	$row    = static function ( string $id, string $label, string $status, string $message ) use ( &$checks ): void {
		$checks[] = array(
			'id'           => 'flxlg.' . $id,
			'source'       => 'Flux Login',
			'group'        => 'Security',
			'label'        => $label,
			'status'       => $status,
			'message'      => $message,
			'action_url'   => flxlg_admin_url(),
			'action_label' => __( 'Ayarlar', 'flx-login' ),
		);
	};
	$any = false;
	foreach ( FLXLG_Providers::ALL as $p ) {
		$i = flxlg_provider( $p );
		if ( ! flxlg_settings( $p . '_on' ) ) {
			continue;
		}
		$any   = true;
		$label = sprintf( /* translators: %s: Google / Apple */ __( '%s ile giriş', 'flx-login' ), $i['label'] );
		$bad   = array_filter(
			FLXLG_Providers::test( $p, false ),
			static function ( $t ) {
				return ! $t['ok'];
			}
		);
		$last  = flxlg_status( $p );
		if ( $bad ) {
			$row( $p, $label, 'error', implode( ' ', array_column( $bad, 'message' ) ) );
		} elseif ( is_array( $last ) && $last['time'] > time() - DAY_IN_SECONDS ) {
			/* translators: 1: date, 2: problem */
			$row( $p, $label, 'warning', sprintf( __( '%1$s: %2$s Ayarlardaki denemeyi çalıştırın.', 'flx-login' ), wp_date( 'd.m.Y H:i', (int) $last['time'] ), FLXLG_Settings_Service::problem_text( $p, (string) $last['code'], (string) $last['why'] ) ) );
		} else {
			$row( $p, $label, 'ok', __( 'Açık.', 'flx-login' ) );
		}
	}
	if ( flxlg_settings( 'google_on' ) && flxlg_sitekit_google() ) {
		$row( 'sitekit', __( 'Google düğmesi', 'flx-login' ), 'info', __( 'Site Kit de Google ile giriş sunuyor. İki düğme çıkmasın diye giriş formlarında Site Kit\'in düğmesi kalır. Flux Login\'i kullanmak için Site Kit\'te "Google ile oturum aç" modülünü kapatın.', 'flx-login' ) );
	}
	if ( FLXLG_Code::on() ) {
		$any = true;
		$row( 'code', __( 'E-posta koduyla giriş', 'flx-login' ), 'ok', __( 'Açık.', 'flx-login' ) );
	}
	if ( ! $any ) {
		$row( 'none', __( 'Giriş yöntemleri', 'flx-login' ), 'info', __( 'Henüz açık bir yöntem yok.', 'flx-login' ) );
	}
	return $checks;
}

add_filter(
	'flx_settings_schema',
	static function ( $s ) {
		$bool                = static function ( string $label, int $default ): array {
			return array(
				'type'    => 'bool',
				'default' => $default,
				'label'   => $label,
			);
		};
		$text                = static function ( string $label ): array {
			return array(
				'type'    => 'string',
				'default' => '',
				'label'   => $label,
			);
		};
		$s['flxlg_settings'] = array(
			'label'  => 'Flux Login',
			'fields' => array(
				'google_on'        => $bool( 'Sign in with Google', 0 ),
				'google_client_id' => $text( 'Google web client ID' ),
				'google_audiences' => $text( 'Google client IDs of apps, one per line' ),
				'apple_on'         => $bool( 'Sign in with Apple', 0 ),
				'apple_client_id'  => $text( 'Apple Services ID' ),
				'apple_audiences'  => $text( 'Apple bundle IDs of apps, one per line' ),
				'apple_team_id'    => $text( 'Apple team ID' ),
				'code_on'          => $bool( 'Sign in with an e-mailed code', 0 ),
				'code_staff'       => $bool( 'Staff may sign in with a code', 0 ),
				'register'         => array(
					'type'    => 'enum',
					'enum'    => array( 'site', 'always', 'never' ),
					'default' => 'site',
					'label'   => 'New accounts: follow the site registration setting, always, never',
				),
				'consent'          => $bool( 'Ask new members to accept the terms', 1 ),
				'on_wp_login'      => $bool( 'Buttons on wp-login.php', 1 ),
				'on_woocommerce'   => $bool( 'Buttons on WooCommerce forms', 1 ),
			),
		);
		return $s;
	}
);

add_filter(
	'flxseo_mcp_tools',
	static function ( $tools ) {
		$tools['flxlg_status'] = array(
			'title'       => 'Sign-in methods status',
			'description' => 'Flux Login: which sign-in methods (Google, Apple, e-mail code) are on, their redirect addresses and problems found. Never returns secrets.',
			'readonly'    => true,
			'cap'         => 'manage_options',
			'schema'      => array(
				'type'       => 'object',
				'properties' => new stdClass(),
			),
			'run'         => static function () {
				$out = array( 'email_code' => FLXLG_Code::on() );
				foreach ( FLXLG_Providers::ALL as $p ) {
					$i         = flxlg_provider( $p );
					$out[ $p ] = array(
						'enabled'      => $i['enabled'],
						'redirect_uri' => $i['redirect_uri'],
						'has_secret'   => $i['has_secret'],
						'checks'       => FLXLG_Providers::test( $p, false ),
					);
				}
				return $out;
			},
		);
		return $tools;
	}
);
