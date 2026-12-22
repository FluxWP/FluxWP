<?php
/**
 * Setup wizard: what it offers, the steps it runs (site name, tagline, logo, pages, theme, colour, preset,
 * consent, finish / skip), the "updates waiting before we start" check, the logo upload and the anonymous summary
 * of a run. GraphQL calls this. Permission checks stay with the caller (FLXK_Onboarding::cap()).
 *
 * Errors are WP_Error with `graphql_code` INVALID_INPUT and the input `field`.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type WizardPackage array{slug:string,name:string,version:string,desc:string,recommended:bool,icon:string,thumb:string,active:bool,core:bool,group:string}
 * @phpstan-type WizardCard array{key:string,slugs:list<string>,name:string,desc:string,art:string,solo:bool}
 * @phpstan-type WizardGroup array{key:string,name:string,lead:string}
 * @phpstan-type WizardPreset array{id:string,name:string,desc:string,package:string,needsTheme:bool}
 * @phpstan-type WizardStyle array{key:string,name:string,desc:string,primary:string,primaryDark:string,accent:string,tint:string,tintSoft:string,line:string,ink:string}
 * @phpstan-type WizardNext array{slug:string,title:string,text:string,where:string,url:string,icon:string}
 */
final class FLXK_Wizard_Service {

	/** Steps the wizard can run. */
	public const STEP_KINDS = array( 'name', 'tagline', 'logo', 'pages', 'theme', 'style', 'preset', 'consent', 'done', 'skip' );

	/** Upload context of the logo (see flx_gql_upload_contexts). */
	public const LOGO_CONTEXT = 'flx-setup/logo';

	/**
	 * Everything the wizard shows.
	 *
	 * @return array{siteName:string,tagline:string,host:string,termsAccepted:bool,usageData:bool,legal:array{terms:string,privacy:string,kvkk:string},offline:bool,connectionError:string,hasTheme:bool,themeIcon:string,setupIcon:string,logo:string,canUpload:bool,packages:list<WizardPackage>,core:list<WizardCard>,groups:list<WizardGroup>,presets:list<WizardPreset>,styles:list<WizardStyle>,pages:list<array{key:string,title:string}>,nextSteps:list<WizardNext>,homeUrl:string,dashboardUrl:string,packagesUrl:string}
	 */
	public static function screen(): array {
		@set_time_limit( 120 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged -- may ask the update server.
		$d     = FLXK_Onboarding::data();
		$legal = FLXK_Val::arr( $d['legal'] ?? null );
		$text  = static fn( array $r, string $k ): string => FLXK_Val::str( $r[ $k ] ?? '' );
		$out   = array(
			'packages' => array(),
			'core'     => array(),
			'groups'   => array(),
			'presets'  => array(),
			'styles'   => array(),
			'pages'    => array(),
			'next'     => array(),
		);
		foreach ( FLXK_Val::rows( $d['packages'] ?? null ) as $r ) {
			$out['packages'][] = array(
				'slug'        => $text( $r, 'slug' ),
				'name'        => $text( $r, 'name' ),
				'version'     => $text( $r, 'version' ),
				'desc'        => $text( $r, 'desc' ),
				'recommended' => FLXK_Val::bool( $r['rec'] ?? false ),
				'icon'        => $text( $r, 'icon' ),
				'thumb'       => $text( $r, 'thumb' ),
				'active'      => FLXK_Val::bool( $r['active'] ?? false ),
				'core'        => FLXK_Val::bool( $r['core'] ?? false ),
				'group'       => $text( $r, 'group' ),
			);
		}
		foreach ( FLXK_Val::rows( $d['core'] ?? null ) as $r ) {
			$out['core'][] = array(
				'key'   => $text( $r, 'key' ),
				'slugs' => FLXK_Val::strings( $r['slugs'] ?? array() ),
				'name'  => $text( $r, 'name' ),
				'desc'  => $text( $r, 'desc' ),
				'art'   => $text( $r, 'art' ),
				'solo'  => ! empty( $r['solo'] ),
			);
		}
		foreach ( FLXK_Val::rows( $d['groups'] ?? null ) as $r ) {
			$out['groups'][] = array(
				'key'  => $text( $r, 'key' ),
				'name' => $text( $r, 'name' ),
				'lead' => $text( $r, 'lead' ),
			);
		}
		foreach ( FLXK_Val::rows( $d['presets'] ?? null ) as $r ) {
			$out['presets'][] = array(
				'id'         => $text( $r, 'id' ),
				'name'       => $text( $r, 'name' ),
				'desc'       => $text( $r, 'desc' ),
				'package'    => $text( $r, 'package' ),
				'needsTheme' => ! empty( $r['theme'] ),
			);
		}
		foreach ( FLXK_Val::rows( $d['styles'] ?? null ) as $r ) {
			$out['styles'][] = array(
				'key'         => $text( $r, 'key' ),
				'name'        => $text( $r, 'name' ),
				'desc'        => $text( $r, 'desc' ),
				'primary'     => $text( $r, 'p' ),
				'primaryDark' => $text( $r, 'pd' ),
				'accent'      => $text( $r, 'l' ),
				'tint'        => $text( $r, 'm' ),
				'tintSoft'    => $text( $r, 'ms' ),
				'line'        => $text( $r, 'sl' ),
				'ink'         => $text( $r, 'ink' ),
			);
		}
		foreach ( FLXK_Val::rows( $d['pages'] ?? null ) as $r ) {
			$out['pages'][] = array(
				'key'   => $text( $r, 'key' ),
				'title' => $text( $r, 'title' ),
			);
		}
		foreach ( FLXK_Val::rows( $d['next'] ?? null ) as $r ) {
			$out['next'][] = array(
				'slug'  => $text( $r, 'slug' ),
				'title' => $text( $r, 'title' ),
				'text'  => $text( $r, 'text' ),
				'where' => $text( $r, 'where' ),
				'url'   => $text( $r, 'url' ),
				'icon'  => $text( $r, 'icon' ),
			);
		}
		return array(
			'siteName'        => get_bloginfo( 'name' ),
			'tagline'         => get_bloginfo( 'description' ),
			'host'            => FLXK_Val::str( wp_parse_url( home_url(), PHP_URL_HOST ) ),
			'termsAccepted'   => FLXK_Val::bool( $d['terms'] ?? false ),
			'usageData'       => FLXK_Val::bool( $d['usage'] ?? false ),
			'legal'           => array(
				'terms'   => $text( $legal, 'terms' ),
				'privacy' => $text( $legal, 'privacy' ),
				'kvkk'    => $text( $legal, 'kvkk' ),
			),
			'offline'         => FLXK_Val::bool( $d['offline'] ?? false ),
			'connectionError' => $text( $d, 'error' ),
			'hasTheme'        => FLXK_Val::bool( $d['theme'] ?? false ),
			'themeIcon'       => $text( $d, 'theme_icon' ),
			'setupIcon'       => FLXK_URL . 'assets/icon.svg',
			'logo'            => FLXK_URL . 'assets/onboarding/logo.svg',
			'canUpload'       => current_user_can( 'upload_files' ),
			'packages'        => $out['packages'],
			'core'            => $out['core'],
			'groups'          => $out['groups'],
			'presets'         => $out['presets'],
			'styles'          => $out['styles'],
			'pages'           => $out['pages'],
			'nextSteps'       => $out['next'],
			'homeUrl'         => home_url( '/' ),
			'dashboardUrl'    => admin_url(),
			'packagesUrl'     => FLXU_Admin::url(),
		);
	}

	/**
	 * Keeps the anonymous summary of a wizard run (which steps were seen, what was picked) for the next usage
	 * report. Nothing is kept without the usage data consent.
	 *
	 * @param array<string,mixed> $summary See FLXK_Telemetry::clean_funnel().
	 * @param bool                $again   The same run was reported before.
	 */
	public static function report( array $summary, bool $again = false ): bool {
		return class_exists( 'FLXK_Telemetry' ) && FLXK_Telemetry::save_funnel( $summary, $again );
	}

	/**
	 * Runs one wizard step.
	 *
	 * @param string $kind  One of STEP_KINDS.
	 * @param string $value Value of the step (name, attachment id, page keys, style key, preset id, 1/0 …).
	 * @return array{ok:bool,lines:list<array{ok:bool,text:string}>,pages:int|null}|WP_Error
	 */
	public static function step( string $kind, string $value ) {
		if ( ! in_array( $kind, self::STEP_KINDS, true ) ) {
			return new WP_Error( 'flxk_step', __( 'Unknown action.', 'flx-setup' ), array( 'graphql_code' => 'INVALID_INPUT', 'field' => 'kind' ) );
		}
		@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		ob_start(); // A preset or a theme switch may print; it must not break the response.
		$res = FLXK_Onboarding::run( $kind, $value );
		ob_end_clean();
		$lines = array();
		foreach ( FLXK_Val::rows( $res['lines'] ?? array() ) as $l ) {
			$lines[] = array(
				'ok'   => FLXK_Val::bool( $l['ok'] ?? false ),
				'text' => FLXK_Val::str( $l['text'] ?? '' ),
			);
		}
		return array(
			'ok'    => ! empty( $res['ok'] ),
			'lines' => $lines,
			'pages' => isset( $res['pages'] ) ? FLXK_Val::int( $res['pages'] ) : null,
		);
	}

	/**
	 * Before the wizard starts: asks the server and lists the installed packages that have an update.
	 * FluxWP Panel itself comes first with self = true (the wizard reopens after it updates).
	 *
	 * @return array{ok:bool,error:string,items:list<array{slug:string,name:string,from:string,to:string,icon:string,self:bool}>}
	 */
	public static function updates(): array {
		@set_time_limit( 120 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		FLXU_Updater::instance()->check_now();
		$status = FLXU_Updater::status();
		$items  = array();
		if ( ! empty( $status['ok'] ) ) {
			foreach ( FLXU_Admin::rows( FLXU_Updater::instance()->catalog() ) as $r ) {
				$r    = FLXK_Val::arr( $r );
				$slug = FLXK_Val::str( $r['slug'] ?? '' );
				if ( 'update' !== FLXK_Val::str( $r['state'] ?? '' ) || ! current_user_can( 'theme' === FLXK_Val::str( $r['type'] ?? '' ) ? 'update_themes' : 'update_plugins' ) ) {
					continue;
				}
				$icon    = FLXU_Updater::icons( $slug );
				$items[] = array(
					'slug' => $slug,
					'name' => FLXK_Val::str( $r['name'] ?? '' ),
					'from' => FLXK_Val::str( $r['installed'] ?? '' ),
					'to'   => FLXK_Val::str( $r['latest'] ?? '' ),
					'icon' => FLXK_Val::str( $icon['svg'] ?? '' ),
					'self' => 'flx-setup' === $slug,
				);
			}
			usort(
				$items,
				static fn( array $a, array $b ): int => array( ! $a['self'], $a['name'] ) <=> array( ! $b['self'], $b['name'] )
			);
		}
		return array(
			'ok'    => ! empty( $status['ok'] ),
			'error' => FLXK_Val::str( $status['error'] ?? '' ),
			'items' => $items,
		);
	}

	/**
	 * Adds an uploaded image to the media library for the logo (the wizard then sets it with the "logo" step).
	 *
	 * @param string $path Temporary file (an upload the caller took with flx_gql_upload_take()).
	 * @param string $name File name.
	 * @param string $mime Detected type.
	 * @return array{id:int,url:string}|WP_Error
	 */
	public static function logo_from_file( string $path, string $name, string $mime ) {
		if ( ! in_array( $mime, array( 'image/png', 'image/jpeg', 'image/webp', 'image/gif' ), true ) ) {
			return new WP_Error( 'flxk_logo', __( 'Upload a PNG, JPG, WebP or GIF.', 'flx-setup' ), array( 'graphql_code' => 'INVALID_INPUT', 'field' => 'uploadId' ) );
		}
		if ( ! current_user_can( 'upload_files' ) ) {
			return new WP_Error( 'flxk_logo', __( 'You are not allowed to do this.', 'flx-setup' ), array( 'graphql_code' => 'FORBIDDEN' ) );
		}
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		$id = media_handle_sideload(
			array(
				'name'     => sanitize_file_name( $name ),
				'tmp_name' => $path,
			),
			0
		);
		if ( is_wp_error( $id ) ) {
			$id->add_data( array( 'graphql_code' => 'INVALID_INPUT', 'field' => 'uploadId' ) );
			return $id;
		}
		return array(
			'id'  => $id,
			'url' => FLXK_Val::str( wp_get_attachment_image_url( $id, 'medium' ) ),
		);
	}
}
