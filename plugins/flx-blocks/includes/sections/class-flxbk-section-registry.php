<?php
/**
 * Section types: where they come from and what they are.
 *
 * A type is a folder with section.php (fields, looks, example), render.php (HTML), style.css and maybe
 * view.js. Folders are looked through in this order, and the first one that has the type wins:
 *
 *   1. sections/ of the active theme (a child theme overrides everything)
 *   2. the folders plugins and presets add with the `flx_section_dirs` filter: array( folder => source name )
 *   3. sections/ of the parent theme
 *   4. sections/ of this plugin
 *
 * A page view never opens a section.php of this plugin: sections/manifest.php (tools/sections.php) has what
 * drawing needs. A folder without a manifest works too; then only the types used on the page are read.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section type registry.
 *
 * @phpstan-import-type Definition from FLXBK_Section_Schema
 */
final class FLXBK_Section_Registry {

	/** @var list<array{path:string,url:string,source:string,own:bool}>|null */
	private static $dirs = null;

	/** @var array<string,array<string,mixed>|null> Compact types by slug. */
	private static $types = array();

	/** @var array<string,Definition> Full definitions by slug. */
	private static $definitions = array();

	/** @var array<string,array<string,mixed>> Manifests by folder. */
	private static $manifests = array();

	/**
	 * Folders, first one first.
	 *
	 * @return list<array{path:string,url:string,source:string,own:bool}>
	 */
	public static function dirs(): array {
		if ( null !== self::$dirs ) {
			return self::$dirs;
		}
		$dirs       = array();
		$add        = static function ( string $path, string $url, string $source, bool $own = false ) use ( &$dirs ): void {
			$path = untrailingslashit( wp_normalize_path( $path ) );
			if ( '' !== $path && ! isset( $dirs[ $path ] ) && is_dir( $path ) ) {
				$dirs[ $path ] = array(
					'path'   => $path,
					'url'    => untrailingslashit( $url ),
					'source' => $source,
					'own'    => $own,
				);
			}
		};
		$stylesheet = get_stylesheet_directory();
		$template   = get_template_directory();
		$add( $stylesheet . '/sections', get_stylesheet_directory_uri() . '/sections', get_stylesheet() );
		/** Filters the folders that hold section types: array( absolute folder => source name ). */
		foreach ( (array) apply_filters( 'flx_section_dirs', array() ) as $path => $source ) {
			if ( is_string( $path ) && is_string( $source ) ) {
				$add( $path, plugins_url( '', untrailingslashit( $path ) . '/section.php' ), $source );
			}
		}
		$add( $template . '/sections', get_template_directory_uri() . '/sections', get_template() );
		$add( FLXBK_PATH . 'sections', FLXBK_URL . 'sections', 'flx-blocks', true );
		// Before the theme is loaded the list is not complete yet: do not keep it.
		if ( ! did_action( 'after_setup_theme' ) ) {
			return array_values( $dirs );
		}
		self::$dirs = array_values( $dirs );
		return self::$dirs;
	}

	/**
	 * What drawing a type needs, or null when nothing provides it.
	 *
	 * @param string $slug Type.
	 * @return array<string,mixed>|null
	 */
	public static function get( string $slug ): ?array {
		if ( array_key_exists( $slug, self::$types ) ) {
			return self::$types[ $slug ];
		}
		self::$types[ $slug ] = null;
		if ( ! preg_match( '/^[a-z][a-z0-9-]{0,40}$/', $slug ) ) {
			return null;
		}
		foreach ( self::dirs() as $dir ) {
			$row = self::manifest( $dir )[ $slug ] ?? null;
			if ( null === $row && is_readable( $dir['path'] . '/' . $slug . '/section.php' ) ) {
				$def = self::load( $dir['path'] . '/' . $slug . '/section.php', $slug );
				$row = $def ? FLXBK_Section_Schema::compact( $def ) : null;
			}
			if ( is_array( $row ) && is_readable( $dir['path'] . '/' . $slug . '/render.php' ) ) {
				self::$types[ $slug ] = $row + array(
					'slug'   => $slug,
					'dir'    => $dir['path'] . '/' . $slug,
					'url'    => $dir['url'] . '/' . $slug,
					'source' => $dir['source'],
					'own'    => $dir['own'],
				);
				break;
			}
		}
		return self::$types[ $slug ];
	}

	/**
	 * Names of every type there is.
	 *
	 * @return list<string>
	 */
	public static function slugs(): array {
		$out = array();
		foreach ( self::dirs() as $dir ) {
			foreach ( glob( $dir['path'] . '/*/section.php' ) ?: array() as $file ) {
				$slug = basename( dirname( $file ) );
				if ( ! isset( $out[ $slug ] ) && null !== self::get( $slug ) ) {
					$out[ $slug ] = true;
				}
			}
		}
		$slugs = array_keys( $out );
		$order = array_flip( self::ORDER );
		usort( $slugs, static fn( $a, $b ): int => array( $order[ $a ] ?? 99, $a ) <=> array( $order[ $b ] ?? 99, $b ) );
		return array_map( 'strval', $slugs );
	}

	/** The order types are listed in; others follow by name. */
	const ORDER = array( 'hero', 'hero-slider', 'page-head', 'text', 'cards', 'split', 'list', 'steps', 'facts', 'stats', 'people', 'quotes', 'logos', 'gallery', 'video', 'table', 'pricing', 'posts', 'events', 'products', 'faq', 'donate', 'bank', 'contact', 'form', 'newsletter', 'social', 'cta', 'notice', 'free' );

	/**
	 * Full definition with words, for the editor, the service and MCP.
	 *
	 * @param string $slug Type.
	 * @return Definition|null
	 */
	public static function definition( string $slug ): ?array {
		$locale = determine_locale();
		if ( isset( self::$definitions[ $locale . $slug ] ) ) {
			return self::$definitions[ $locale . $slug ];
		}
		$type = self::get( $slug );
		$def  = $type ? self::load( $type['dir'] . '/section.php', $slug ) : null;
		if ( ! $def ) {
			return null;
		}
		$def['source'] = $type['source'];
		/** Filters a section type for the editor and the API. Do not remove or rename fields: pages hold their data. */
		self::$definitions[ $locale . $slug ] = (array) apply_filters( 'flx_section_definition', $def, $slug );
		return self::$definitions[ $locale . $slug ];
	}

	/**
	 * Groups in the block inserter.
	 *
	 * @return array<string,string>
	 */
	public static function categories(): array {
		return array(
			'intro'   => __( 'FluxWP sections: page opening', 'flx-blocks' ),
			'content' => __( 'FluxWP sections: content', 'flx-blocks' ),
			'trust'   => __( 'FluxWP sections: people and trust', 'flx-blocks' ),
			'action'  => __( 'FluxWP sections: donate and contact', 'flx-blocks' ),
		);
	}

	/**
	 * Forgets everything (tests, a theme switch in the same request).
	 */
	public static function reset(): void {
		self::$dirs        = null;
		self::$types       = array();
		self::$definitions = array();
		self::$manifests   = array();
	}

	/**
	 * Reads one section.php.
	 *
	 * @param string $file File.
	 * @param string $slug Type.
	 * @return Definition|null
	 */
	public static function load( string $file, string $slug ): ?array {
		$def = is_readable( $file ) ? ( static fn( string $flx_file ) => require $flx_file )( $file ) : null;
		return is_array( $def ) ? FLXBK_Section_Schema::definition( $slug, $def ) : null;
	}

	/**
	 * Types listed in a folder's manifest.php. While developing (WP_DEBUG) an old manifest is not used.
	 *
	 * @param array{path:string,url:string,source:string,own:bool} $dir Folder.
	 * @return array<string,mixed>
	 */
	private static function manifest( array $dir ): array {
		if ( ! isset( self::$manifests[ $dir['path'] ] ) ) {
			$file = $dir['path'] . '/manifest.php';
			$data = is_readable( $file ) ? require $file : null;
			$rows = is_array( $data ) && isset( $data['types'] ) && is_array( $data['types'] ) ? $data['types'] : array();
			if ( $rows && defined( 'WP_DEBUG' ) && WP_DEBUG && ( $data['hash'] ?? '' ) !== self::hash( $dir['path'] ) ) {
				$rows = array();
			}
			self::$manifests[ $dir['path'] ] = $rows;
		}
		return self::$manifests[ $dir['path'] ];
	}

	/**
	 * Fingerprint of the definitions in a folder.
	 *
	 * @param string $path Folder.
	 */
	public static function hash( string $path ): string {
		$sum = '';
		foreach ( glob( $path . '/*/section.php' ) ?: array() as $file ) {
			$sum .= basename( dirname( $file ) ) . md5_file( $file );
		}
		return md5( $sum );
	}
}
