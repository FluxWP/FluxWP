<?php
/**
 * The pages of the Certificates screen: which ones the viewer can open, and the addresses of
 * the neighbouring packages the screen links to.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

/**
 * Certificates screen shell.
 */
final class FLXS_Shell_Service {

	/** Page slug => [ route of the React screen, GraphQL enum name ]. The order is the tab order. */
	public const PAGES = array(
		'flxs'             => array( 'records', 'RECORDS' ),
		'flxs-yeni'        => array( 'new', 'NEW' ),
		'flxs-kisiler'     => array( 'people', 'PEOPLE' ),
		'flxs-dashboard'   => array( 'dashboard', 'DASHBOARD' ),
		'flxs-etkinlikler' => array( 'events', 'EVENTS' ),
		'flxs-kuyruk'      => array( 'queue', 'QUEUE' ),
		'flxs-toplu'       => array( 'bulk', 'BULK' ),
		'flxs-sablonlar'   => array( 'templates', 'TEMPLATES' ),
		'flxs-kayitlar'    => array( 'logs', 'LOGS' ),
		'flxs-ayarlar'     => array( 'settings', 'SETTINGS' ),
		'flxs-sistem'      => array( 'system', 'SYSTEM' ),
	);

	/** Events are managed in Flux CRM when it is active. */
	public static function crm_events_url(): string {
		return function_exists( 'flxcrm_events_url' ) ? FLXS_Val::str( flxcrm_events_url() ) : '';
	}

	/**
	 * The pages the viewer can open: slug => route.
	 *
	 * @return array<string,string>
	 */
	public static function pages(): array {
		$out = array();
		foreach ( self::PAGES as $slug => $page ) {
			$ok = match ( $page[1] ) {
				'RECORDS', 'NEW', 'PEOPLE', 'QUEUE' => flxs_can_use(),
				'DASHBOARD' => flxs_can_dashboard(),
				'BULK'      => flxs_can_bulk(),
				'EVENTS'    => flxs_can_manage() && ! function_exists( 'flxcrm_events_url' ),
				default     => flxs_can_manage(),
			};
			if ( $ok ) {
				$out[ $slug ] = $page[0];
			}
		}
		return $out;
	}

	/**
	 * What the screen needs on every page.
	 *
	 * @return array{pages:list<string>,eventsUrl:?string,connectionsUrl:?string}
	 */
	public static function shell(): array {
		$pages = array();
		foreach ( array_keys( self::pages() ) as $slug ) {
			$pages[] = $slug;
		}
		$events = flxs_can_manage() ? self::crm_events_url() : '';
		return array(
			'pages'          => $pages,
			'eventsUrl'      => '' !== $events ? $events : null,
			'connectionsUrl' => flxs_iletisim_active() ? admin_url( 'admin.php?page=flxi-baglantilar' ) : null,
		);
	}
}
