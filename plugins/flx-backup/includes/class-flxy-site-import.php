<?php
/**
 * Restore a site's WordPress content and media to a selected Multisite subsite.
 *
 * @package flx-backup
 */

defined( 'ABSPATH' ) || exit;

final class FLXY_Site_Import {

	private const LOOKUPS = array( 'wc_product_meta_lookup', 'wc_product_attributes_lookup', 'wc_category_lookup' );
	private const ORDER_TYPES = array( 'shop_order', 'shop_order_refund', 'shop_order_placehold', 'shop_coupon' );
	private const OPTIONS = array( 'blogname', 'blogdescription', 'show_on_front', 'page_on_front', 'page_for_posts', 'posts_per_page', 'default_category', 'sidebars_widgets', 'woocommerce_shop_page_id', 'woocommerce_cart_page_id', 'woocommerce_checkout_page_id', 'woocommerce_myaccount_page_id' );

	/** Restrict selection to live subsites of the network currently being administered. */
	public static function valid_target( $site ): bool {
		return $site instanceof WP_Site
			&& (int) $site->network_id === get_current_network_id()
			&& (int) $site->blog_id !== get_main_site_id()
			&& ! $site->archived && ! $site->deleted && ! $site->spam;
	}

	public static function can_import(): bool {
		return is_multisite() && is_super_admin() && current_user_can( 'manage_sites' );
	}

	/** @return array{site:string, recovery:string, rows:int, media:int, skipped:int}|WP_Error */
	public static function run( int $target, string $file ) {
		if ( $target < 1 || ! self::can_import() || ! self::valid_target( get_site( $target ) ) ) {
			return new WP_Error( 'flxy_site_target', __( 'Select an available subsite in this network.', 'flx-backup' ) );
		}
		switch_to_blog( $target );
		try {
			$package = new FLXY_Site_Package( $file );
			try {
				return self::apply( $package );
			} finally {
				$package->close();
			}
		} catch ( RuntimeException $error ) {
			return new WP_Error( 'flxy_site_import', $error->getMessage() );
		} finally {
			restore_current_blog();
		}
	}

	private static function apply( FLXY_Site_Package $package ): array|WP_Error {
		global $wpdb;
		$target = FLXY_Site_Export::scope();
		if ( is_wp_error( $target ) ) {
			throw new RuntimeException( $target->get_error_message() );
		}
		if ( $target['main'] || FLXY_DB::is_sqlite() ) {
			throw new RuntimeException( __( 'Import requires a subsite with transactional MySQL or MariaDB tables.', 'flx-backup' ) );
		}
		$database = $wpdb->get_var( 'SELECT DATABASE()' );
		if ( ! is_string( $database ) || '' === $database ) {
			throw new RuntimeException( __( 'The target database could not be identified.', 'flx-backup' ) );
		}
		$lock = 'flxy-site-' . substr( hash( 'sha256', $database . ':' . $target['prefix'] ), 0, 48 );
		if ( '1' !== (string) $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 0)', $lock ) ) ) {
			throw new RuntimeException( __( 'Another import is active for this subsite.', 'flx-backup' ) );
		}

		try {
			$restore = FLXY_Runner::load_restore();
			if ( $restore && ! in_array( $restore['phase'] ?? '', array( 'done', 'failed' ), true ) ) {
				throw new RuntimeException( __( 'A backup restore is running. Retry when it is finished.', 'flx-backup' ) );
			}
			$tables = self::tables( $target['tables'] );
			self::check_tables( $tables );
			self::check_target_orders( $target );
			$source         = $package->manifest;
			$source_mapping = array();
			foreach ( $tables as $short => $table ) {
				$name = $source['prefix'] . $short;
				if ( in_array( $name, $source['tables'], true ) ) {
					$source_mapping[ $name ] = $short;
				} elseif ( ! in_array( $short, self::LOOKUPS, true ) ) {
					throw new RuntimeException( __( 'The package is missing a required WordPress content table.', 'flx-backup' ) );
				}
			}
			$excluded = self::excluded_content( $package, $source_mapping );
			$recovery = self::create_recovery();
			try {
				return self::replace_content( $target, $package, $tables, $source_mapping, $excluded, $recovery );
			} catch ( RuntimeException $error ) {
				return new WP_Error( 'flxy_site_import', $error->getMessage(), array( 'recovery' => $recovery ) );
			}
		} finally {
			$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) );
		}
	}

	private static function tables( array $available ): array {
		global $wpdb;
		$tables = array();
		foreach ( array_merge( $wpdb->tables( 'blog', false ), self::LOOKUPS ) as $short ) {
			$table = $wpdb->prefix . $short;
			if ( in_array( $table, $available, true ) ) {
				$tables[ $short ] = $table;
			}
		}
		return $tables;
	}

	private static function check_tables( array $tables ): void {
		global $wpdb;
		foreach ( $tables as $table ) {
			$info = $wpdb->get_row( $wpdb->prepare( 'SHOW TABLE STATUS WHERE Name = %s', $table ) );
			$triggers = $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE EVENT_OBJECT_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE = %s', $table ) );
			$keys = $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE WHERE (TABLE_SCHEMA = DATABASE() AND TABLE_NAME = %s AND REFERENCED_TABLE_NAME IS NOT NULL) OR (REFERENCED_TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME = %s)', $table, $table ) );
			if ( 'InnoDB' !== ( $info->Engine ?? '' ) || '0' !== (string) $triggers || '0' !== (string) $keys ) {
				throw new RuntimeException( __( 'A target table does not support isolated transactional import.', 'flx-backup' ) );
			}
		}
	}

	private static function check_target_orders( array $target ): void {
		global $wpdb;
		$posts = FLXY_DB::ident( $wpdb->posts );
		$types = implode( ', ', array_fill( 0, count( self::ORDER_TYPES ), '%s' ) );
		$rows  = $wpdb->get_var( $wpdb->prepare( "SELECT ID FROM $posts WHERE post_type IN ($types) LIMIT 1", self::ORDER_TYPES ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		$orders = $wpdb->prefix . 'wc_orders';
		if ( null === $rows && ! $wpdb->last_error && in_array( $orders, $target['tables'], true ) ) {
			$rows = $wpdb->get_var( 'SELECT id FROM ' . FLXY_DB::ident( $orders ) . ' LIMIT 1' ); // phpcs:ignore WordPress.DB.PreparedSQL
		}
		if ( null !== $rows || $wpdb->last_error ) {
			throw new RuntimeException( __( 'The target contains orders or coupons. Import into a separate subsite to preserve existing store records.', 'flx-backup' ) );
		}
	}

	/** Identify sales posts and their comments before importing the catalog. */
	private static function excluded_content( FLXY_Site_Package $package, array $mapping ): array {
		$excluded = array( 'posts' => array(), 'comments' => array() );
		$comments = array();
		foreach ( $package->rows( array_intersect( $mapping, array( 'posts', 'comments' ) ) ) as $table => $row ) {
			if ( 'posts' === $table && in_array( $row['post_type'] ?? '', self::ORDER_TYPES, true ) ) {
				$excluded['posts'][ (int) $row['ID'] ] = true;
			}
			if ( 'comments' === $table ) {
				if ( in_array( $row['comment_type'] ?? '', array( 'review', 'order_note' ), true ) ) {
					$excluded['comments'][ (int) $row['comment_ID'] ] = true;
				} else {
					$comments[ (int) $row['comment_ID'] ] = (int) $row['comment_post_ID'];
				}
			}
		}
		foreach ( $comments as $comment => $post ) {
			if ( isset( $excluded['posts'][ $post ] ) ) {
				$excluded['comments'][ $comment ] = true;
			}
		}
		return $excluded;
	}

	/** Retain the previous target contents in the private backup area. */
	private static function create_recovery(): string {
		if ( ! FLXY_Storage::ensure() ) {
			throw new RuntimeException( __( 'The recovery backup directory is unavailable.', 'flx-backup' ) );
		}
		$id          = bin2hex( random_bytes( 16 ) );
		$dir         = dirname( self::recovery_file( $id ) );
		$temp        = rtrim( sys_get_temp_dir(), '/\\' ) . '/flxy-recovery-' . $id . '.zip';
		$destination = self::recovery_file( $id );
		if ( is_link( $dir ) || ! wp_mkdir_p( $dir ) ) {
			throw new RuntimeException( __( 'The recovery backup directory is unavailable.', 'flx-backup' ) );
		}
		$result = FLXY_Site_Export::create( $temp );
		if ( is_wp_error( $result ) ) {
			throw new RuntimeException( $result->get_error_message() );
		}
		if ( ! rename( $temp, $destination ) ) {
			unlink( $temp );
			throw new RuntimeException( __( 'Could not save the recovery backup.', 'flx-backup' ) );
		}
		return $id;
	}

	public static function recovery_file( string $id ): string {
		return FLXY_Storage::dir() . '/site-recovery/' . $id . '.zip';
	}

	private static function uploads_directory( string $base, string $name ): string {
		$path = WP_CONTENT_DIR;
		foreach ( array( 'uploads', 'sites', (string) get_current_blog_id() ) as $part ) {
			$path .= '/' . $part;
			if ( is_link( $path ) ) {
				throw new RuntimeException( __( 'The target uploads directory contains a symbolic link.', 'flx-backup' ) );
			}
		}
		$directory = trailingslashit( $base ) . $name;
		if ( ! wp_mkdir_p( $base ) || ! mkdir( $directory, 0755 ) ) {
			throw new RuntimeException( __( 'Could not create the target media directory.', 'flx-backup' ) );
		}
		return $directory;
	}

	private static function replace_content( array $target, FLXY_Site_Package $package, array $tables, array $mapping, array $excluded, string $recovery ): array {
		global $wpdb;
		$name      = 'flx-import-' . bin2hex( random_bytes( 8 ) );
		$committed = false;
		$started   = false;
		$committing = false;
		$connection = $wpdb->dbh;
		if ( ! $connection instanceof mysqli ) {
			throw new RuntimeException( __( 'The target does not have a supported MySQL connection.', 'flx-backup' ) );
		}
		$directory = self::uploads_directory( $target['uploads'], $name );
		$old_cache = self::content_cache_keys();
		$theme     = get_stylesheet();
		$editor    = get_current_user_id();
		$rewrites  = self::rewrites( $package->manifest, $target, $name );
		$count     = 0;
		try {
			$space = disk_free_space( $directory );
			if ( false !== $space && $package->media_bytes > $space ) {
				throw new RuntimeException( __( 'There is not enough disk space for the imported media.', 'flx-backup' ) );
			}
			$package->extract_media( $directory );
			$started = $connection->begin_transaction();
			if ( ! $started ) {
				throw new RuntimeException( __( 'Could not start the site database transaction.', 'flx-backup' ) );
			}
			foreach ( $tables as $short => $table ) {
				if ( 'options' !== $short && false === $connection->query( 'DELETE FROM ' . FLXY_DB::ident( $table ) ) ) {
					throw new RuntimeException( __( 'Could not replace the selected subsite’s content.', 'flx-backup' ) );
				}
			}
			foreach ( $package->rows( $mapping ) as $table => $row ) {
				$row = self::prepare_row( $table, $row, $excluded, $rewrites, $name, $theme, $editor, $package->media );
				if ( null === $row ) {
					continue;
				}
				self::insert( $connection, $tables[ $table ], $row, 'options' === $table );
				++$count;
			}
			$committing = true;
			if ( ! $connection->commit() ) {
				throw new RuntimeException( __( 'The database did not confirm the import commit.', 'flx-backup' ) );
			}
			$committed = true;
		} catch ( mysqli_sql_exception $error ) {
			throw new RuntimeException( $committing ? __( 'The database did not confirm the import commit.', 'flx-backup' ) : __( 'A database row could not be imported.', 'flx-backup' ), 0, $error );
		} finally {
			if ( ! $committed ) {
				if ( $started ) {
					try {
						$connection->rollback();
					} catch ( mysqli_sql_exception $error ) {
						// A closed connection has no transaction to roll back.
					}
				}
				if ( ! $committing ) {
					FLXY_Storage::rrmdir( $directory );
				}
			}
		}

		self::invalidate( $old_cache, self::content_cache_keys() );
		return array( 'site' => $target['home'], 'recovery' => $recovery, 'rows' => $count, 'media' => count( $package->media ), 'skipped' => $package->skipped );
	}

	private static function insert( mysqli $connection, string $table, array $row, bool $replace ): void {
		$columns = implode( ', ', array_map( array( 'FLXY_DB', 'ident' ), array_keys( $row ) ) );
		$params  = implode( ', ', array_fill( 0, count( $row ), '?' ) );
		$action  = $replace ? 'REPLACE' : 'INSERT';
		$query   = $connection->prepare( $action . ' INTO ' . FLXY_DB::ident( $table ) . " ($columns) VALUES ($params)" );
		if ( ! $query ) {
			throw new RuntimeException( __( 'A database row could not be prepared for import.', 'flx-backup' ) );
		}
		try {
			if ( ! $query->execute( array_values( $row ) ) ) {
				throw new RuntimeException( __( 'A database row could not be imported.', 'flx-backup' ) );
			}
		} finally {
			$query->close();
		}
	}

	private static function rewrites( array $source, array $target, string $name ): array {
		$urls = array();
		foreach ( array( 'home', 'site_url', 'media_url' ) as $key ) {
			$destination = untrailingslashit( $target[ $key ] ) . ( 'media_url' === $key ? '/' . $name : '' );
			$url = untrailingslashit( $source[ $key ] );
			// Including the slash prevents changing domains that only share a prefix.
			$urls[ $url . '/' ] = $destination . '/';
			$urls[ str_replace( '/', '\\/', $url . '/' ) ] = str_replace( '/', '\\/', $destination . '/' );
		}
		return $urls;
	}

	private static function prepare_row( string $table, array $row, array $excluded, array $rewrites, string $name, string $theme, int $editor, array $media ): ?array {
		$post_keys    = array( 'posts' => 'ID', 'postmeta' => 'post_id', 'comments' => 'comment_post_ID', 'term_relationships' => 'object_id' );
		$comment_keys = array( 'comments' => 'comment_ID', 'commentmeta' => 'comment_id' );
		if ( isset( $post_keys[ $table ], $excluded['posts'][ (int) ( $row[ $post_keys[ $table ] ] ?? 0 ) ] )
			|| isset( $comment_keys[ $table ], $excluded['comments'][ (int) ( $row[ $comment_keys[ $table ] ] ?? 0 ) ] ) ) {
			return null;
		}
		if ( 'options' === $table ) {
			$key = $row['option_name'] ?? '';
			if ( ! in_array( $key, self::OPTIONS, true ) && 'theme_mods_' . $theme !== $key ) {
				return null;
			}
			$row = array( 'option_name' => $key, 'option_value' => $row['option_value'] ?? '', 'autoload' => 'off' );
		}
		if ( 'posts' === $table ) {
			$row['post_author'] = $editor;
		}
		if ( 'comments' === $table ) {
			$row['user_id'] = 0;
		}
		$meta_key = 'postmeta' === $table ? ( $row['meta_key'] ?? '' ) : '';
		if ( in_array( $meta_key, array( '_edit_lock', '_edit_last', '_customer_user', '_wp_attachment_backup_sizes' ), true ) ) {
			return null;
		}
		if ( '_wp_attached_file' === $meta_key ) {
			$file = $row['meta_value'] ?? '';
			if ( ! isset( $media[ $file ] ) ) {
				return null;
			}
			$row['meta_value'] = $name . '/' . $file;
			return $row;
		}
		if ( '_wp_attachment_metadata' === $meta_key ) {
			$metadata = self::attachment_metadata( (string) ( $row['meta_value'] ?? '' ), $rewrites, $name, $media );
			if ( null === $metadata ) {
				return null;
			}
			$row['meta_value'] = $metadata;
			return $row;
		}
		foreach ( $row as $column => $value ) {
			if ( ! is_string( $value ) || in_array( $column, array( 'meta_key', 'option_name' ), true ) ) {
				continue;
			}
			$row[ $column ] = self::rewrite_value( $value, $rewrites );
		}
		return $row;
	}

	private static function attachment_metadata( string $value, array $rewrites, string $name, array $media ): ?string {
		$data = self::serialized_data( $value, $rewrites, 0 );
		$file = is_array( $data ) && is_string( $data['file'] ?? null ) ? $data['file'] : '';
		if ( ! isset( $media[ $file ] ) ) {
			return null;
		}
		$folder = str_contains( $file, '/' ) ? trailingslashit( dirname( $file ) ) : '';
		$data['file'] = $name . '/' . $file;
		if ( isset( $data['original_image'] ) && ! self::attachment_size_exists( $data['original_image'], $folder, $media ) ) {
			unset( $data['original_image'] );
		}
		$data['sizes'] = is_array( $data['sizes'] ?? null ) ? $data['sizes'] : array();
		foreach ( $data['sizes'] as $size => $entry ) {
			if ( ! is_array( $entry ) || ! self::attachment_size_exists( $entry['file'] ?? null, $folder, $media ) ) {
				unset( $data['sizes'][ $size ] );
			}
		}
		return serialize( $data ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions
	}

	private static function attachment_size_exists( $file, string $folder, array $media ): bool {
		return is_string( $file ) && basename( $file ) === $file && isset( $media[ $folder . $file ] );
	}

	private static function rewrite_value( string $value, array $rewrites, int $depth = 0 ): string {
		if ( ! is_serialized( $value ) ) {
			return strtr( $value, $rewrites );
		}
		return serialize( self::serialized_data( $value, $rewrites, $depth ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions
	}

	private static function serialized_data( string $value, array $rewrites, int $depth ) {
		if ( $depth > 32 || preg_match( '/(?:\A|[;{}])(?:O|C|E|R|r):[0-9]+:/', $value ) ) {
			throw new RuntimeException( __( 'The package contains unsupported serialized content.', 'flx-backup' ) );
		}
		$data = @unserialize( $value, array( 'allowed_classes' => false, 'max_depth' => 32 ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions,WordPress.PHP.NoSilencedErrors
		if ( false === $data && 'b:0;' !== $value ) {
			throw new RuntimeException( __( 'The package contains invalid serialized content.', 'flx-backup' ) );
		}
		return self::rewrite_data( $data, $rewrites, $depth + 1 );
	}

	private static function rewrite_data( $value, array $rewrites, int $depth ) {
		if ( $depth > 32 || is_object( $value ) ) {
			throw new RuntimeException( __( 'The package contains unsupported serialized content.', 'flx-backup' ) );
		}
		if ( is_array( $value ) ) {
			foreach ( $value as $key => $item ) {
				$value[ $key ] = self::rewrite_data( $item, $rewrites, $depth + 1 );
			}
		} elseif ( is_string( $value ) ) {
			$value = self::rewrite_value( $value, $rewrites, $depth + 1 );
		}
		return $value;
	}

	private static function content_cache_keys(): array {
		global $wpdb;
		return array(
			'posts' => $wpdb->get_col( 'SELECT ID FROM ' . FLXY_DB::ident( $wpdb->posts ) ),
			'terms' => $wpdb->get_col( 'SELECT term_id FROM ' . FLXY_DB::ident( $wpdb->terms ) ),
			'comment' => $wpdb->get_col( 'SELECT comment_ID FROM ' . FLXY_DB::ident( $wpdb->comments ) ),
		);
	}

	private static function invalidate( array $old, array $new ): void {
		foreach ( array( 'posts' => 'post_meta', 'terms' => 'term_meta', 'comment' => 'comment_meta' ) as $group => $meta ) {
			$ids = array_unique( array_merge( $old[ $group ], $new[ $group ] ) );
			wp_cache_delete_multiple( $ids, $group );
			wp_cache_delete_multiple( $ids, $meta );
			wp_cache_set_last_changed( $group );
			if ( 'posts' === $group ) {
				foreach ( get_taxonomies() as $taxonomy ) {
					wp_cache_delete_multiple( $ids, $taxonomy . '_relationships' );
				}
			}
		}
		wp_cache_delete( 'alloptions', 'options' );
		wp_cache_delete( 'notoptions', 'options' );
		foreach ( array_merge( self::OPTIONS, array( 'theme_mods_' . get_stylesheet() ) ) as $option ) {
			wp_cache_delete( $option, 'options' );
		}
	}
}
