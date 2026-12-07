<?php
/**
 * Network administration screens for site package export and import.
 *
 * @package flx-backup
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/class-flxy-site-package.php';

final class FLXY_Site_Transfer_Admin {

	private const PAGE = 'flxy-site-import';
	private const ACTION = 'flxy_site_import';
	private const DOWNLOAD = 'flxy_site_recovery';
	private const EXPORT_PAGE = 'flxy-site-export';
	private const EXPORT = 'flxy_site_export';

	public static function init(): void {
		add_action( 'network_admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_post_' . self::ACTION, array( __CLASS__, 'submit' ) );
		add_action( 'admin_post_' . self::DOWNLOAD, array( __CLASS__, 'download' ) );
		add_action( 'admin_post_' . self::EXPORT, array( __CLASS__, 'export' ) );
	}

	public static function menu(): void {
		add_submenu_page(
			'sites.php',
			__( 'Export site with Flux Backup', 'flx-backup' ),
			__( 'Flux Backup export', 'flx-backup' ),
			'manage_sites',
			self::EXPORT_PAGE,
			array( __CLASS__, 'render_export' )
		);
		add_submenu_page(
			'sites.php',
			__( 'Import site with Flux Backup', 'flx-backup' ),
			__( 'Flux Backup import', 'flx-backup' ),
			'manage_sites',
			self::PAGE,
			array( __CLASS__, 'render' )
		);
	}

	private static function authorize(): void {
		if ( ! FLXY_Site_Import::can_import() ) {
			wp_die( esc_html__( 'Only a network administrator can export or import a site package.', 'flx-backup' ), '', array( 'response' => 403 ) );
		}
	}

	private static function result_key(): string {
		return self::ACTION . '_result_' . get_current_user_id();
	}

	private static function subsites(): array {
		return array_filter(
			get_sites( array( 'network_id' => get_current_network_id(), 'number' => 0, 'orderby' => 'domain' ) ),
			array( 'FLXY_Site_Import', 'valid_target' )
		);
	}

	private static function site_field( array $sites, string $field, string $label ): void {
		$id = 'flxy-site-' . $field;
		?>
		<tr>
			<th scope="row"><label for="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?></label></th>
			<td>
				<select required name="<?php echo esc_attr( $field ); ?>" id="<?php echo esc_attr( $id ); ?>">
					<option value=""><?php esc_html_e( 'Select a subsite', 'flx-backup' ); ?></option>
					<?php foreach ( $sites as $site ) : ?>
						<option value="<?php echo esc_attr( (string) $site->blog_id ); ?>"><?php echo esc_html( $site->domain . $site->path ); ?></option>
					<?php endforeach; ?>
				</select>
			</td>
		</tr>
		<?php
	}

	public static function render(): void {
		self::authorize();
		$result = get_site_transient( self::result_key() );
		if ( $result ) {
			delete_site_transient( self::result_key() );
		}
		$sites = self::subsites();
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Import site with Flux Backup', 'flx-backup' ); ?></h1>
			<?php if ( is_array( $result ) ) : ?>
				<div class="notice <?php echo empty( $result['success'] ) ? 'notice-error' : 'notice-success'; ?>">
					<p><?php echo esc_html( $result['message'] ); ?></p>
					<?php if ( ! empty( $result['recovery'] ) ) : ?>
						<p><a href="<?php echo esc_url( self::download_url( $result['recovery'] ) ); ?>"><?php esc_html_e( 'Download the target’s pre-import backup', 'flx-backup' ); ?></a></p>
					<?php endif; ?>
				</div>
			<?php endif; ?>
			<?php if ( ! $sites ) : ?>
				<p><?php esc_html_e( 'Create a subsite in this network before importing a package.', 'flx-backup' ); ?></p>
			<?php else : ?>
				<p><?php esc_html_e( 'Import a current Flux Backup site package. This replaces WordPress content in the selected subsite and adds its media to a new folder.', 'flx-backup' ); ?></p>
				<form method="post" enctype="multipart/form-data" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="<?php echo esc_attr( self::ACTION ); ?>">
					<?php wp_nonce_field( self::ACTION ); ?>
					<table class="form-table">
						<?php self::site_field( $sites, 'target', __( 'Target subsite', 'flx-backup' ) ); ?>
						<tr>
							<th scope="row"><label for="flxy-site-package"><?php esc_html_e( 'Flux Backup site package', 'flx-backup' ); ?></label></th>
							<td>
								<input type="file" required accept=".zip,application/zip" id="flxy-site-package" name="package">
								<p class="description"><?php printf( esc_html__( 'Maximum upload size: %s', 'flx-backup' ), esc_html( size_format( wp_max_upload_size() ) ) ); ?></p>
							</td>
						</tr>
					</table>
					<p><label><input type="checkbox" name="confirm" value="1" required> <?php esc_html_e( 'Replace the selected subsite’s content after creating its recovery backup.', 'flx-backup' ); ?></label></p>
					<?php submit_button( __( 'Import into selected subsite', 'flx-backup' ) ); ?>
				</form>
			<?php endif; ?>
		</div>
		<?php
	}

	public static function render_export(): void {
		self::authorize();
		$sites = self::subsites();
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Export site with Flux Backup', 'flx-backup' ); ?></h1>
			<?php if ( ! $sites ) : ?>
				<p><?php esc_html_e( 'Create a subsite in this network before exporting a package.', 'flx-backup' ); ?></p>
			<?php else : ?>
				<p><?php esc_html_e( 'Download a fresh ZIP of the selected subsite’s database tables and media. Keep this package private because it can contain credentials and customer data.', 'flx-backup' ); ?></p>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="<?php echo esc_attr( self::EXPORT ); ?>">
					<?php wp_nonce_field( self::EXPORT ); ?>
					<table class="form-table">
						<?php self::site_field( $sites, 'source', __( 'Source subsite', 'flx-backup' ) ); ?>
					</table>
					<?php submit_button( __( 'Download site ZIP', 'flx-backup' ) ); ?>
				</form>
			<?php endif; ?>
		</div>
		<?php
	}

	public static function export(): void {
		self::authorize();
		if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
			wp_die( esc_html__( 'Use the network export form to download a site package.', 'flx-backup' ), '', array( 'response' => 405 ) );
		}
		check_admin_referer( self::EXPORT );
		$source  = isset( $_POST['source'] ) && is_string( $_POST['source'] ) && ctype_digit( $_POST['source'] ) ? (int) $_POST['source'] : 0;
		$site    = $source > 0 ? get_site( $source ) : null;
		if ( ! FLXY_Site_Import::valid_target( $site ) ) {
			wp_die( esc_html__( 'Select an available subsite in this network.', 'flx-backup' ), '', array( 'response' => 400, 'back_link' => true ) );
		}

		$work = trailingslashit( sys_get_temp_dir() ) . 'flxy-site-export-' . wp_generate_uuid4();
		if ( ! mkdir( $work, 0700 ) ) {
			wp_die( esc_html__( 'Could not create a private temporary directory.', 'flx-backup' ), '', array( 'response' => 500, 'back_link' => true ) );
		}
		register_shutdown_function( array( 'FLXY_Storage', 'rrmdir' ), $work );
		$file = $work . '/site.zip';

		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 0 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		}
		ob_start();
		switch_to_blog( $source );
		try {
			$name   = sanitize_file_name( 'flux-backup-' . $site->domain . '-' . $source . '-' . gmdate( 'Ymd-His' ) . '.zip' );
			$result = FLXY_Site_Export::create( $file );
		} finally {
			restore_current_blog();
			ob_end_clean();
		}

		if ( is_wp_error( $result ) ) {
			wp_die( esc_html( $result->get_error_message() ), '', array( 'response' => 500, 'back_link' => true ) );
		}
		if ( ! self::send_zip( $file, $name ) ) {
			wp_die( esc_html__( 'The site package could not be downloaded.', 'flx-backup' ), '', array( 'response' => 500, 'back_link' => true ) );
		}
		exit;
	}

	public static function submit(): void {
		self::authorize();
		check_admin_referer( self::ACTION );
		$target = isset( $_POST['target'] ) && is_string( $_POST['target'] ) ? absint( $_POST['target'] ) : 0;
		$upload = $_FILES['package'] ?? array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$file   = is_string( $upload['tmp_name'] ?? null ) ? $upload['tmp_name'] : '';
		if ( '1' !== ( $_POST['confirm'] ?? '' ) || UPLOAD_ERR_OK !== ( $upload['error'] ?? null ) || ! is_uploaded_file( $file ) ) {
			$result = new WP_Error( 'flxy_site_upload', __( 'Select a target and a valid site ZIP, then confirm the import.', 'flx-backup' ) );
		} else {
			$result = FLXY_Site_Import::run( $target, $file );
		}

		if ( is_wp_error( $result ) ) {
			$notice = array( 'message' => $result->get_error_message(), 'recovery' => $result->get_error_data()['recovery'] ?? '' );
		} else {
			$notice = array(
				'success'  => true,
				/* translators: 1: site URL, 2: database rows, 3: media imported, 4: files skipped. */
				'message'  => sprintf( __( 'Imported into %1$s. Database rows: %2$d. Media files: %3$d. Unsupported files skipped: %4$d.', 'flx-backup' ), $result['site'], $result['rows'], $result['media'], $result['skipped'] ),
				'recovery' => $result['recovery'],
			);
		}
		set_site_transient( self::result_key(), $notice, 10 * MINUTE_IN_SECONDS );
		wp_safe_redirect( network_admin_url( 'sites.php?page=' . self::PAGE ) );
		exit;
	}

	private static function download_url( string $id ): string {
		return wp_nonce_url( add_query_arg( array( 'action' => self::DOWNLOAD, 'id' => $id ), admin_url( 'admin-post.php' ) ), self::DOWNLOAD . '_' . $id );
	}

	public static function download(): void {
		self::authorize();
		$id = is_string( $_GET['id'] ?? null ) ? sanitize_key( $_GET['id'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		check_admin_referer( self::DOWNLOAD . '_' . $id );
		if ( ! preg_match( '/\A[a-f0-9]{32}\z/', $id ) ) {
			wp_die( esc_html__( 'Recovery package not found.', 'flx-backup' ), '', array( 'response' => 404 ) );
		}
		$file = FLXY_Site_Import::recovery_file( $id );
		$root = realpath( FLXY_Storage::dir() );
		$real = realpath( $file );
		if ( false === $root || false === $real || ! str_starts_with( wp_normalize_path( $real ), trailingslashit( wp_normalize_path( $root ) ) ) || ! is_file( $file ) || is_link( $file ) || ! is_readable( $file ) ) {
			wp_die( esc_html__( 'Recovery package not found.', 'flx-backup' ), '', array( 'response' => 404 ) );
		}
		if ( ! self::send_zip( $file, 'flux-backup-site-recovery.zip' ) ) {
			wp_die( esc_html__( 'Recovery package not found.', 'flx-backup' ), '', array( 'response' => 404 ) );
		}
		exit;
	}

	private static function send_zip( string $file, string $name ): bool {
		$size = filesize( $file );
		$body = false !== $size && ! headers_sent() ? fopen( $file, 'rb' ) : false;
		if ( ! $body ) {
			return false;
		}
		while ( ob_get_level() && ob_end_clean() ) {
			// Drop buffered output before streaming a binary response.
		}
		nocache_headers();
		header( 'Content-Type: application/zip' );
		header( 'Content-Length: ' . $size );
		header( 'Content-Disposition: attachment; filename="' . $name . '"' );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'X-Accel-Buffering: no' );
		fpassthru( $body ); // phpcs:ignore WordPress.Security.EscapeOutput,WordPress.WP.AlternativeFunctions
		fclose( $body );
		return true;
	}
}
