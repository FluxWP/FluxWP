<?php
/**
 * Site-scoped export for WordPress Multisite. This is a separate package format.
 *
 * @package flx-backup
 */

defined( 'ABSPATH' ) || exit;

final class FLXY_Site_Export {

	public const FORMAT = 'flx-backup-site';

	/** Get the source scope using the site WP-CLI bootstrapped with --url. */
	public static function scope(): array|WP_Error {
		global $wpdb;
		if ( ! is_multisite() ) {
			return new WP_Error( 'flxy_site_network', __( 'Select a site in a Multisite network.', 'flx-backup' ) );
		}

		$site_id = get_current_blog_id();
		$prefix  = $wpdb->get_blog_prefix( $site_id );
		$main    = $prefix === $wpdb->base_prefix;
		$core    = array_values( $wpdb->tables( 'blog', true, $site_id ) );
		$tables  = array();

		foreach ( FLXY_DB::tables() as $name ) {
			// The main site's prefix also matches global tables and all other sites.
			if ( in_array( $name, $core, true ) || ( ! $main && str_starts_with( $name, $prefix ) ) ) {
				$tables[] = $name;
			}
		}
		if ( array_diff( $core, $tables ) ) {
			return new WP_Error( 'flxy_site_tables', __( 'The selected site is missing required WordPress tables.', 'flx-backup' ) );
		}

		$uploads   = wp_get_upload_dir();
		$expected  = WP_CONTENT_DIR . '/uploads' . ( $main ? '' : '/sites/' . $site_id );
		$directory = $uploads['basedir'];
		if ( ! empty( $uploads['error'] ) || untrailingslashit( wp_normalize_path( $directory ) ) !== wp_normalize_path( $expected ) ) {
			return new WP_Error( 'flxy_site_uploads', __( 'This site uses a custom uploads path. The export supports standard Multisite uploads paths.', 'flx-backup' ) );
		}

		$content = realpath( WP_CONTENT_DIR );
		if ( false === $content || ( is_dir( $directory ) && wp_normalize_path( realpath( $directory ) ?: '' ) !== wp_normalize_path( $content . '/uploads' . ( $main ? '' : '/sites/' . $site_id ) ) ) ) {
			return new WP_Error( 'flxy_site_uploads', __( 'The uploads directory is redirected by a symbolic link.', 'flx-backup' ) );
		}

		return array(
			'site_id'   => $site_id,
			'home'      => home_url( '/' ),
			'site_url'  => site_url( '/' ),
			'uploads'   => $directory,
			'media_url' => $uploads['baseurl'],
			'prefix'    => $prefix,
			'tables'    => $tables,
			'main'      => $main,
		);
	}

	/** Write the export outside WordPress and publish it only after it is complete. */
	public static function create( string $destination ): bool|WP_Error {
		$scope = self::scope();
		if ( is_wp_error( $scope ) ) {
			return $scope;
		}
		if ( ! class_exists( 'ZipArchive' ) || ! function_exists( 'gzopen' ) ) {
			return new WP_Error( 'flxy_site_extensions', __( 'The PHP zip and zlib extensions are required.', 'flx-backup' ) );
		}

		$parent = realpath( dirname( $destination ) );
		$root   = rtrim( wp_normalize_path( realpath( ABSPATH ) ?: ABSPATH ), '/' );
		if ( false === $parent || str_starts_with( wp_normalize_path( $parent ) . '/', $root . '/' ) || file_exists( $destination ) || is_link( $destination ) ) {
			return new WP_Error( 'flxy_site_output', __( 'Choose a new output file outside the WordPress installation.', 'flx-backup' ) );
		}

		$tmp = $parent . '/.flxy-' . wp_generate_password( 24, false, false );
		if ( ! mkdir( $tmp, 0700 ) ) {
			return new WP_Error( 'flxy_site_temporary', __( 'Could not create a private temporary directory.', 'flx-backup' ) );
		}

		$sql  = $tmp . '/database.sql.gz';
		$file = $tmp . '/export.zip';
		$data = $tmp . '/database.rows.jsonl';
		try {
			$stream = fopen( $data, 'xb' );
			if ( ! $stream ) {
				return new WP_Error( 'flxy_site_rows', __( 'Could not create the portable database file.', 'flx-backup' ) );
			}
			$write_rows = static function ( string $table, array $columns, array $rows ) use ( $stream ): bool {
				foreach ( $rows as $row ) {
					$values = array_map( static fn( $value ) => null === $value ? null : base64_encode( (string) $value ), $row );
					$line   = wp_json_encode( array( $table, $columns, $values ) );
					if ( false === $line || strlen( $line ) > FLXY_SITE_MAX_ROW || strlen( $line ) + 1 !== fwrite( $stream, $line . "\n" ) ) {
						return false;
					}
				}
				return true;
			};
			$dump = FLXY_DB::dump_init( $scope['tables'], $scope['prefix'] );
			try {
				do {
					$result = FLXY_DB::dump_step( $dump, $sql, microtime( true ) + 20, $write_rows );
					if ( is_wp_error( $result ) ) {
						return $result;
					}
				} while ( ! $dump['done'] );
			} finally {
				fclose( $stream );
			}

			$manifest                   = array_diff_key( $scope, array( 'uploads' => true ) );
			$manifest['plugin']         = self::FORMAT;
			$manifest['format']         = 2;
			$manifest['created']        = gmdate( 'c' );
			$manifest['users_included'] = false;
			$manifest['rows_sha256']    = hash_file( 'sha256', $data );
			$json                       = wp_json_encode( $manifest );
			$zip = new ZipArchive();
			if ( false === $json || true !== $zip->open( $file, ZipArchive::CREATE | ZipArchive::EXCL ) ) {
				return new WP_Error( 'flxy_site_zip', __( 'Could not create the site package.', 'flx-backup' ) );
			}
			try {
				$ok = $zip->addFromString( 'manifest.json', $json )
					&& $zip->addFile( $sql, 'database.sql.gz' )
					&& $zip->addFile( $data, 'database.rows.jsonl' )
					&& self::add_uploads( $zip, $scope['uploads'], $scope['main'] );
			} finally {
				$closed = $zip->close();
			}
			if ( ! $ok || ! $closed || ! chmod( $file, 0600 ) || ! link( $file, $destination ) ) {
				return new WP_Error( 'flxy_site_zip', __( 'Could not finish the site package or the destination already exists.', 'flx-backup' ) );
			}
			return true;
		} catch ( RuntimeException $e ) {
			return new WP_Error( 'flxy_site_read', __( 'A source file could not be read.', 'flx-backup' ) );
		} finally {
			foreach ( array( $file, $sql, $data ) as $path ) {
				if ( is_file( $path ) ) {
					unlink( $path );
				}
			}
			rmdir( $tmp );
		}
	}

	/** Read a site's package metadata and show the proposed database target without importing it. */
	public static function inspect( string $source ): array|WP_Error {
		$target = self::scope();
		if ( is_wp_error( $target ) ) {
			return $target;
		}
		$invalid = new WP_Error( 'flxy_site_format', __( 'This is not a supported Flux Backup site package.', 'flx-backup' ) );
		if ( ! class_exists( 'ZipArchive' ) || ! is_file( $source ) ) {
			return $invalid;
		}
		$zip = new ZipArchive();
		if ( true !== $zip->open( $source, ZipArchive::RDONLY ) ) {
			return $invalid;
		}
		try {
			$entry = $zip->statName( 'manifest.json' );
			if ( ! $entry || $entry['size'] > MB_IN_BYTES || ! $zip->statName( 'database.sql.gz' ) ) {
				return $invalid;
			}
			$metadata = json_decode( (string) $zip->getFromIndex( $entry['index'] ), true );
			if ( ! is_array( $metadata ) || self::FORMAT !== ( $metadata['plugin'] ?? '' ) || ! in_array( $metadata['format'] ?? null, array( 1, 2 ), true ) ) {
				return $invalid;
			}
			$prefix = $metadata['prefix'] ?? null;
			$tables = $metadata['tables'] ?? null;
			$home   = $metadata['home'] ?? null;
			if ( ! is_string( $prefix ) || ! preg_match( '/\A[a-zA-Z0-9_]+\z/', $prefix ) || ! is_array( $tables ) || ! $tables || ! is_string( $home ) ) {
				return $invalid;
			}
			$mapping = array();
			foreach ( $tables as $table ) {
				if ( ! is_string( $table ) || ! preg_match( '/\A[a-zA-Z0-9_]+\z/', $table ) || ! str_starts_with( $table, $prefix ) || $table === $prefix ) {
					return $invalid;
				}
				$name             = $target['prefix'] . substr( $table, strlen( $prefix ) );
				$mapping[ $table ] = in_array( $name, $target['tables'], true ) ? $name : null;
			}
			return array( 'source' => $home, 'target' => $target['home'], 'table_candidates' => $mapping );
		} finally {
			$zip->close();
		}
	}

	private static function add_uploads( ZipArchive $zip, string $directory, bool $main ): bool {
		if ( ! is_dir( $directory ) ) {
			return true;
		}
		$tree = new RecursiveDirectoryIterator( $directory, FilesystemIterator::SKIP_DOTS );
		$tree = new RecursiveCallbackFilterIterator(
			$tree,
			static function ( SplFileInfo $entry ) use ( $main, $directory ): bool {
				$name = $entry->getFilename();
				return ! $entry->isLink() && '.' !== $name[0] && ! ( $main && 'sites' === $name && $directory === $entry->getPath() );
			}
		);
		foreach ( new RecursiveIteratorIterator( $tree ) as $entry ) {
			if ( $entry->isFile() && ! $zip->addFile( $entry->getPathname(), 'uploads/' . substr( $entry->getPathname(), strlen( $directory ) + 1 ) ) ) {
				return false;
			}
		}
		return true;
	}
}
