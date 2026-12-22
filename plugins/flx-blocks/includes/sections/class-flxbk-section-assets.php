<?php
/**
 * Styles and scripts of the sections. Only what the page uses is loaded.
 *
 * Every type registers its own small stylesheet and is enqueued when it is drawn. A block theme draws the
 * page before it prints <head>, so the styles are there in time; for a classic theme the content is looked
 * through first. Just before printing, the first styles in page order (up to 12 KB) are written into <head>,
 * so the top of the page needs no extra request; what is left stays a file.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section assets.
 */
final class FLXBK_Section_Assets {

	/** Bytes of CSS written into <head>. */
	const INLINE_LIMIT = 12288;

	/** @var int Bytes written so far. */
	private static $written = 0;

	/** Handle of the shared styles. */
	const BASE = 'flx-sections';

	/**
	 * Hooks.
	 */
	public static function init(): void {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'scan' ), 20 );
		add_action( 'wp_head', array( __CLASS__, 'inline' ), 7 ); // WordPress prints styles at 8.
		add_action( 'wp_footer', array( __CLASS__, 'inline' ), 5 );
		add_action( 'enqueue_block_assets', array( __CLASS__, 'editor_styles' ) );
	}

	/**
	 * Styles and script of a type in a tone.
	 *
	 * @param array<string,mixed> $type Compact type.
	 * @param string              $tone Tone.
	 * @param bool                $js   Load its scripts too (not in the editor).
	 */
	public static function need( array $type, string $tone, bool $js = true ): void {
		self::base();
		$handle = 'flx-section-' . $type['slug'];
		if ( ! wp_style_is( $handle, 'registered' ) ) {
			$file = self::built( $type, 'style.css' );
			if ( null !== $file ) {
				wp_register_style( $handle, $file['url'], array( self::BASE ), $file['ver'] );
				wp_styles()->add_data( $handle, 'flx-path', $file['path'] );
			}
		}
		if ( wp_style_is( $handle, 'registered' ) ) {
			wp_enqueue_style( $handle );
		}
		self::tone( $tone );
		if ( ! $js ) {
			return;
		}
		$file = self::built( $type, 'view.js' );
		if ( null !== $file ) {
			wp_enqueue_script_module( 'flx-section-' . $type['slug'], $file['url'], array(), $file['ver'] );
		}
		foreach ( $type['scripts'] as $name ) {
			self::script( $name );
		}
	}

	/**
	 * Colours of a tone.
	 *
	 * @param string $tone Tone.
	 */
	public static function tone( string $tone ): void {
		$handle = 'flx-tone-' . $tone;
		if ( ! wp_style_is( $handle, 'registered' ) ) {
			wp_register_style( $handle, false, array( self::BASE ), FLXBK_VERSION );
			wp_add_inline_style( $handle, FLXBK_Section_Tones::css( $tone ) );
		}
		wp_enqueue_style( $handle );
	}

	/**
	 * A script several types share (sections/_copy.js, _video.js).
	 *
	 * @param string $name Name.
	 */
	public static function script( string $name ): void {
		$name = sanitize_key( $name );
		foreach ( array( 'build/sections/_' . $name . '.js', 'sections/_' . $name . '.js' ) as $file ) {
			if ( is_readable( FLXBK_PATH . $file ) ) {
				wp_enqueue_script_module( 'flx-sections-' . $name, FLXBK_URL . $file, array(), self::version( FLXBK_PATH . $file, true ) );
				return;
			}
		}
	}

	/**
	 * Shared styles.
	 */
	private static function base(): void {
		if ( ! wp_style_is( self::BASE, 'registered' ) ) {
			$file = is_readable( FLXBK_PATH . 'build/sections/_base.css' ) ? 'build/sections/_base.css' : 'sections/_base.css';
			wp_register_style( self::BASE, FLXBK_URL . $file, array(), self::version( FLXBK_PATH . $file, true ) );
			wp_styles()->add_data( self::BASE, 'flx-path', FLXBK_PATH . $file );
		}
		wp_enqueue_style( self::BASE );
	}

	/**
	 * Classic themes print <head> before the content: find the sections of the page now. Also reads the
	 * pictures and linked pages of the content at once.
	 */
	public static function scan(): void {
		if ( ! is_singular() ) {
			return;
		}
		$post = get_queried_object();
		if ( ! $post instanceof WP_Post || wp_is_block_theme() || ! str_contains( $post->post_content, '<!-- wp:' ) ) {
			return;
		}
		foreach ( self::used( $post->post_content ) as $row ) {
			$type = FLXBK_Section_Registry::get( $row[0] );
			if ( null !== $type ) {
				self::need( $type, in_array( $row[1], $type['tones'], true ) ? $row[1] : $type['tones'][0] );
			}
		}
	}

	/**
	 * Sections in block markup, reusable blocks and patterns included: ( type, tone ) in page order.
	 *
	 * @param string $content Block markup.
	 * @param int    $depth   How deep in reusable blocks.
	 * @return list<array{0:string,1:string}>
	 */
	public static function used( string $content, int $depth = 0 ): array {
		$out = array();
		if ( ! preg_match_all( '/<!--\s+wp:(flx\/section|block|pattern)\s+(\{.*?\})\s+\/?-->/s', $content, $m, PREG_SET_ORDER ) ) {
			return $out;
		}
		foreach ( $m as $row ) {
			$attrs = json_decode( $row[2], true );
			if ( ! is_array( $attrs ) ) {
				continue;
			}
			if ( 'flx/section' === $row[1] ) {
				$out[] = array( FLXBK_Section_Sanitizer::word( $attrs['type'] ?? '' ), FLXBK_Section_Sanitizer::word( $attrs['tone'] ?? '' ) );
			} elseif ( $depth < 3 ) {
				if ( 'block' === $row[1] ) {
					$inner = isset( $attrs['ref'] ) && is_numeric( $attrs['ref'] ) ? get_post( (int) $attrs['ref'] ) : null;
					$inner = $inner instanceof WP_Post ? $inner->post_content : '';
				} else {
					$inner = isset( $attrs['slug'] ) && is_string( $attrs['slug'] ) ? WP_Block_Patterns_Registry::get_instance()->get_registered( $attrs['slug'] ) : null;
					$inner = is_array( $inner ) ? (string) ( $inner['content'] ?? '' ) : '';
				}
				array_push( $out, ...self::used( $inner, $depth + 1 ) );
			}
		}
		return $out;
	}

	/**
	 * Writes the first styles into the page instead of linking them.
	 */
	public static function inline(): void {
		$styles = wp_styles();
		/** Filters how many bytes of section CSS go into the page itself (0: always files). */
		$limit = (int) apply_filters( 'flx_section_inline_limit', self::INLINE_LIMIT );
		foreach ( $styles->queue as $handle ) {
			$path = $styles->get_data( $handle, 'flx-path' );
			if ( ! is_string( $path ) || in_array( $handle, $styles->done, true ) || ! $styles->registered[ $handle ]->src ) {
				continue;
			}
			$size = (int) filesize( $path );
			if ( self::$written + $size > $limit ) {
				break; // Page order is kept: nothing after this one goes in either.
			}
			self::$written += $size;
			$css              = self::minify( (string) file_get_contents( $path ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			// First, so that inline CSS a site adds to the handle stays after it.
			$after = $styles->get_data( $handle, 'after' );
			$styles->registered[ $handle ]->src = false;
			$styles->add_data( $handle, 'after', array_merge( array( $css ), is_array( $after ) ? $after : array() ) );
		}
	}

	/**
	 * Editor: the styles of every type and tone, in the canvas.
	 */
	public static function editor_styles(): void {
		if ( ! is_admin() ) {
			return;
		}
		foreach ( FLXBK_Section_Registry::slugs() as $slug ) {
			$type = FLXBK_Section_Registry::get( $slug );
			if ( null !== $type ) {
				foreach ( FLXBK_Section_Schema::TONES as $tone ) {
					self::need( $type, $tone, false );
				}
			}
		}
	}

	/**
	 * A file of a type: the small one tools/sections-build.mjs made, else the source.
	 *
	 * @param array<string,mixed> $type Compact type.
	 * @param string              $name style.css or view.js.
	 * @return array{path:string,url:string,ver:string}|null
	 */
	private static function built( array $type, string $name ): ?array {
		$path = $type['dir'] . '/' . $name;
		if ( $type['own'] ) {
			$file = 'build/sections/' . $type['slug'] . ( 'view.js' === $name ? '.js' : '.css' );
			$new  = defined( 'WP_DEBUG' ) && WP_DEBUG && is_readable( $path ) && is_readable( FLXBK_PATH . $file ) && filemtime( $path ) > filemtime( FLXBK_PATH . $file );
			if ( ! $new && is_readable( FLXBK_PATH . $file ) ) {
				return array(
					'path' => FLXBK_PATH . $file,
					'url'  => FLXBK_URL . $file,
					'ver'  => self::version( FLXBK_PATH . $file, true ),
				);
			}
		}
		return is_readable( $path ) ? array(
			'path' => $path,
			'url'  => $type['url'] . '/' . $name,
			'ver'  => self::version( $path, $type['own'] ),
		) : null;
	}

	/**
	 * Version of a file for browser caches.
	 *
	 * @param string $path File.
	 * @param bool   $own  Ships with this plugin.
	 */
	private static function version( string $path, bool $own ): string {
		return $own && ! ( defined( 'WP_DEBUG' ) && WP_DEBUG ) ? FLXBK_VERSION : (string) filemtime( $path );
	}

	/**
	 * Smaller CSS for a stylesheet that was not built (a theme's own section). Strings are left alone.
	 *
	 * @param string $css CSS.
	 */
	public static function minify( string $css ): string {
		$css = (string) preg_replace( '#/\*.*?\*/#s', '', $css );
		if ( ! str_contains( $css, "\n" ) ) {
			return str_replace( '</', '<\/', trim( $css ) );
		}
		$css = (string) preg_replace( '/\s+/', ' ', $css );
		$css = (string) preg_replace( '/\s*([{};,])\s*/', '$1', $css );
		$css = (string) preg_replace( '/:\s+/', ':', $css );
		return str_replace( array( ';}', '</' ), array( '}', '<\/' ), trim( $css ) );
	}
}
