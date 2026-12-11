<?php
/**
 * Read and validate portable site packages without executing their SQL.
 *
 * @package flx-backup
 */

defined( 'ABSPATH' ) || exit;

final class FLXY_Site_Package {

	private const ROWS = 'database.rows.jsonl';
	private const MAX_ENTRIES = 100000;
	private const MEDIA_TYPES = 'jpg|jpeg|png|gif|webp|avif|bmp|ico|tif|tiff|pdf|txt|csv|mp3|m4a|ogg|wav|mp4|m4v|webm|mov|woff|woff2|ttf';

	private ZipArchive $zip;
	public array $manifest;
	public array $media = array();
	public int $skipped = 0;
	public int $media_bytes = 0;

	public function __construct( string $file ) {
		if ( ! class_exists( 'ZipArchive' ) ) {
			throw new RuntimeException( __( 'The PHP zip extension is required.', 'flx-backup' ) );
		}
		$this->zip = new ZipArchive();
		if ( true !== $this->zip->open( $file, ZipArchive::RDONLY ) ) {
			throw new RuntimeException( __( 'The site package could not be opened.', 'flx-backup' ) );
		}
		try {
			$this->validate();
		} catch ( Throwable $error ) {
			$this->zip->close();
			throw $error;
		}
	}

	public function close(): void {
		$this->zip->close();
	}

	private function validate(): void {
		$invalid = __( 'The site package is invalid or contains an unsupported entry.', 'flx-backup' );
		$entry   = $this->zip->statName( 'manifest.json' );
		if ( ! $entry || $entry['size'] > MB_IN_BYTES || $this->zip->numFiles > self::MAX_ENTRIES ) {
			throw new RuntimeException( $invalid );
		}
		$manifest = json_decode( (string) $this->zip->getFromIndex( $entry['index'] ), true );
		if ( ! is_array( $manifest ) || FLXY_Site_Export::FORMAT !== ( $manifest['plugin'] ?? null ) ) {
			throw new RuntimeException( $invalid );
		}
		if ( 2 !== ( $manifest['format'] ?? null ) || ! $this->zip->statName( self::ROWS ) ) {
			throw new RuntimeException( __( 'Export this site again using the current Flux Backup. This package has no portable rows.', 'flx-backup' ) );
		}
		foreach ( array( 'home', 'site_url', 'media_url' ) as $key ) {
			$url = is_string( $manifest[ $key ] ?? null ) ? wp_parse_url( $manifest[ $key ] ) : false;
			if ( ! $url || ! in_array( $url['scheme'] ?? '', array( 'http', 'https' ), true ) || empty( $url['host'] ) || isset( $url['user'] ) || isset( $url['pass'] ) ) {
				throw new RuntimeException( $invalid );
			}
		}
		$checksum = $manifest['rows_sha256'] ?? null;
		if ( ! self::identifier( $manifest['prefix'] ?? null ) || ! is_array( $manifest['tables'] ?? null ) || ! is_string( $checksum ) || ! preg_match( '/\A[a-f0-9]{64}\z/', $checksum ) ) {
			throw new RuntimeException( $invalid );
		}
		foreach ( $manifest['tables'] as $table ) {
			if ( ! self::identifier( $table ) || ! str_starts_with( $table, $manifest['prefix'] ) ) {
				throw new RuntimeException( $invalid );
			}
		}
		$this->manifest = $manifest;

		$seen = array();
		for ( $index = 0; $index < $this->zip->numFiles; ++$index ) {
			$name = $this->zip->getNameIndex( $index );
			if ( false === $name || isset( $seen[ strtolower( $name ) ] ) ) {
				throw new RuntimeException( $invalid );
			}
			$seen[ strtolower( $name ) ] = true;
			if ( in_array( $name, array( 'manifest.json', 'database.sql.gz', self::ROWS ), true ) ) {
				continue;
			}
			$relative = substr( $name, strlen( 'uploads/' ) );
			if ( ! str_starts_with( $name, 'uploads/' ) || ! self::media_path( $relative ) ) {
				throw new RuntimeException( $invalid );
			}
			$filename = basename( $relative );
			if ( ! preg_match( '/\.(?:' . self::MEDIA_TYPES . ')\z/i', $filename )
				|| preg_match( '/(?:\A|\.)(?:php[0-9]*|phtml|phar|pht|cgi|fcgi|pl|py|shtml|html?|js|jsp|aspx?|sh|exe|dll)(?:\.|\z)/i', $filename ) ) {
				++$this->skipped;
				continue;
			}
			$stat = $this->zip->statIndex( $index );
			if ( ! $stat || $stat['size'] < 0 || $stat['size'] > PHP_INT_MAX - $this->media_bytes ) {
				throw new RuntimeException( $invalid );
			}
			$this->media_bytes += $stat['size'];
			$this->media[ $relative ] = $name;
		}
	}

	private static function identifier( $value ): bool {
		return is_string( $value ) && 1 === preg_match( '/\A[a-zA-Z0-9_]{1,64}\z/', $value );
	}

	private static function media_path( string $path ): bool {
		if ( strlen( $path ) > 400 || ! FLXY_Upload::safe_rel( $path ) || preg_match( '/[\x00-\x1f\x7f]/', $path ) ) {
			return false;
		}
		foreach ( explode( '/', $path ) as $part ) {
			if ( '' === $part || '.' === $part[0] || strlen( $part ) > 255 ) {
				return false;
			}
		}
		return true;
	}

	/** Iterate selected tables in exporter order. Validate the entire row stream before accepting it. */
	public function rows( array $tables ): Generator {
		$stream = $this->zip->getStream( self::ROWS );
		if ( ! $stream ) {
			throw new RuntimeException( __( 'The package database could not be read.', 'flx-backup' ) );
		}
		$hash    = hash_init( 'sha256' );
		$invalid = __( 'A portable database row is invalid.', 'flx-backup' );
		try {
			while ( false !== ( $line = fgets( $stream, FLXY_SITE_MAX_ROW + 2 ) ) ) {
				if ( ! str_ends_with( $line, "\n" ) ) {
					throw new RuntimeException( $invalid );
				}
				hash_update( $hash, $line );
				$record = json_decode( $line, true, 12 );
				if ( ! is_array( $record ) || ! array_is_list( $record ) || 3 !== count( $record ) || ! self::identifier( $record[0] ) || ! in_array( $record[0], $this->manifest['tables'], true ) ) {
					throw new RuntimeException( $invalid );
				}
				if ( ! isset( $tables[ $record[0] ] ) ) {
					continue;
				}
				list( $table, $columns, $values ) = $record;
				if ( ! is_array( $columns ) || ! is_array( $values ) || ! array_is_list( $columns ) || ! array_is_list( $values ) || count( $columns ) !== count( $values ) || ! $columns ) {
					throw new RuntimeException( $invalid );
				}
				$row = array();
				foreach ( $columns as $index => $column ) {
					if ( ! self::identifier( $column ) || array_key_exists( $column, $row ) ) {
						throw new RuntimeException( $invalid );
					}
					$value = $values[ $index ];
					if ( null !== $value && ( ! is_string( $value ) || false === ( $value = base64_decode( $value, true ) ) ) ) {
						throw new RuntimeException( $invalid );
					}
					$row[ $column ] = $value;
				}
				yield $tables[ $table ] => $row;
			}
			if ( ! hash_equals( $this->manifest['rows_sha256'], hash_final( $hash ) ) ) {
				throw new RuntimeException( __( 'The portable database did not pass its integrity check.', 'flx-backup' ) );
			}
		} finally {
			fclose( $stream );
		}
	}

	/** Copy entries into a new directory without restoring any permissions or symlinks. */
	public function extract_media( string $directory ): void {
		foreach ( $this->media as $relative => $name ) {
			$destination = $directory . '/' . $relative;
			$entry       = $this->zip->statName( $name );
			if ( ! wp_mkdir_p( dirname( $destination ) ) || ! $entry ) {
				throw new RuntimeException( __( 'The media directory could not be created.', 'flx-backup' ) );
			}
			$input  = $this->zip->getStream( $name );
			$output = $input ? fopen( $destination, 'xb' ) : false;
			$copied = $output ? stream_copy_to_stream( $input, $output, $entry['size'] + 1 ) : false;
			if ( $input ) {
				fclose( $input );
			}
			if ( $output ) {
				fclose( $output );
			}
			if ( $entry['size'] !== $copied ) {
				throw new RuntimeException( __( 'A media file could not be copied.', 'flx-backup' ) );
			}
		}
	}
}
