<?php
/**
 * System check page: the plugin's own checks and the repair of missing certificate files.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/render.php';
require_once dirname( __DIR__ ) . '/system-checks.php';

/**
 * System checks.
 *
 * @phpstan-type FlxsCheck array{id:string,group:string,label:string,status:string,message:string,actionUrl:?string,actionLabel:?string}
 */
final class FLXS_System_Service {

	/** Certificates one repair call renders; the screen calls again while some are left. */
	public const RENDER_STEP = 10;

	/**
	 * @return list<FlxsCheck>
	 */
	public static function checks(): array {
		$out = array();
		foreach ( flxs_system_checks() as $row ) {
			$status = FLXS_Val::str( $row['status'] ?? '' );
			$id     = FLXS_Val::str( $row['id'] ?? '' );
			$url    = FLXS_Val::str( $row['action_url'] ?? '' );
			// The repair of missing files is a mutation here; the signed address is for the site-wide check screen.
			$own   = 'flxs_render' === $id || '' === $url || str_contains( $url, 'page=flxs-sistem' );
			$out[] = array(
				'id'          => $id,
				'group'       => FLXS_Val::str( $row['group'] ?? '' ),
				'label'       => FLXS_Val::str( $row['label'] ?? '' ),
				'status'      => in_array( $status, array( 'ok', 'warning', 'error', 'info' ), true ) ? $status : 'info',
				'message'     => FLXS_Val::str( $row['message'] ?? '' ),
				'actionUrl'   => $own ? null : $url,
				'actionLabel' => $own ? null : FLXS_Val::str( $row['action_label'] ?? '' ),
			);
		}
		return $out;
	}

	/** Certificates without a PDF or an image that the server can make now. */
	public static function missing_files(): int {
		return flxs_render_available() ? FLXS_Val::int( flxs_certificates_missing_files() ) : 0;
	}

	/**
	 * Makes the files of a few certificates, or hands them to the background worker.
	 *
	 * @return array{created:int,failed:int,queued:int,left:int}|WP_Error
	 */
	public static function render_missing(): array|WP_Error {
		if ( ! flxs_render_available() ) {
			return FLXS_Records::error( 'flxs_render', __( 'PHP GD (FreeType) extension is missing: PDFs and images are only made in the browser, when the certificate page is first opened.', 'flx-certificates' ), 'CONFLICT' );
		}
		$done = flxs_render_missing( self::RENDER_STEP );
		return array(
			'created' => $done[0],
			'failed'  => $done[1],
			'queued'  => $done[2],
			'left'    => self::missing_files(),
		);
	}
}
