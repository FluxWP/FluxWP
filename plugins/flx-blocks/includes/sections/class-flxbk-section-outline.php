<?php
/**
 * Heading levels and picture priority across a page.
 *
 * One H1 per page: when neither the template nor another block prints one, the first section with a heading
 * gets it; every other section heading is an H2 and the headings of its items are one level lower. The first
 * section also gets the page's one high priority picture.
 *
 * A page can be drawn more than once in a request (an SEO plugin reads the content, then the theme prints
 * it), so a decision is remembered per section and gives the same answer the second time.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Page outline.
 */
final class FLXBK_Section_Outline {

	/** Blocks that can print the page's H1. */
	const H1_BLOCKS = array( 'core/post-title', 'core/query-title', 'core/site-title', 'core/heading', 'flx/advancedheading' );

	/** @var bool Another block has printed an H1. */
	private static $printed = false;

	/** @var string|null Section that has the H1. */
	private static $owner = null;

	/** @var array<string,int> Section id → place on the page, from 0. */
	private static $places = array();

	/** @var string|null Section with the high priority picture. */
	private static $priority = null;

	/** @var array<string,bool> Content fingerprint → has an H1 of its own. */
	private static $scanned = array();

	/**
	 * Notices an H1 printed by other blocks.
	 */
	public static function init(): void {
		foreach ( self::H1_BLOCKS as $name ) {
			add_filter( 'render_block_' . $name, array( __CLASS__, 'watch' ), 99 );
		}
	}

	/**
	 * Filter: a block's HTML.
	 *
	 * @param mixed $html HTML.
	 * @return mixed
	 */
	public static function watch( $html ) {
		if ( ! self::$printed && is_string( $html ) && false !== stripos( $html, '<h1' ) && self::is_main() ) {
			self::$printed = true;
		}
		return $html;
	}

	/**
	 * Is the page itself being drawn (not a post inside a list, an excerpt or a REST answer)?
	 *
	 * @param array<mixed> $context Block context.
	 */
	public static function is_main( array $context = array() ): bool {
		if ( isset( $context['queryId'] ) || is_admin() || wp_is_serving_rest_request() || is_feed() ) {
			return false;
		}
		if ( ! did_action( 'template_redirect' ) ) {
			return false;
		}
		return ! is_singular() || (int) get_the_ID() === (int) get_queried_object_id();
	}

	/**
	 * Registers a section and gives its place on the page.
	 *
	 * @param string $id Section.
	 */
	public static function place( string $id ): int {
		if ( ! isset( self::$places[ $id ] ) ) {
			self::$places[ $id ] = count( self::$places );
		}
		return self::$places[ $id ];
	}

	/**
	 * Heading level of a section that has a heading.
	 *
	 * @param string $id Section.
	 */
	public static function level( string $id ): int {
		if ( null === self::$owner && ! self::$printed && ! self::page_has_h1() ) {
			self::$owner = $id;
		}
		return $id === self::$owner ? 1 : 2;
	}

	/**
	 * May this section load its main picture first? The first section may; the second only when the first has
	 * no picture.
	 *
	 * @param string $id Section.
	 */
	public static function has_priority( string $id ): bool {
		if ( null === self::$priority && self::place( $id ) < 2 ) {
			self::$priority = $id;
			if ( function_exists( 'wp_high_priority_element_flag' ) ) {
				wp_high_priority_element_flag( false ); // WordPress must not mark a second one.
			}
		}
		return $id === self::$priority;
	}

	/**
	 * Is there an H1 on this page that is not a section's?
	 */
	private static function page_has_h1(): bool {
		$template = isset( $GLOBALS['_wp_current_template_content'] ) && is_string( $GLOBALS['_wp_current_template_content'] ) ? $GLOBALS['_wp_current_template_content'] : '';
		$post     = is_singular() ? get_queried_object() : null;
		$found    = self::prints_h1( $template ) || ( $post instanceof WP_Post && self::prints_h1( $post->post_content ) );
		if ( ! $found && ! wp_is_block_theme() ) {
			// A classic theme's page template prints the title; nothing says so in advance.
			$found = $post instanceof WP_Post && ! is_front_page();
		}
		/** Filters whether the page has an H1 besides its sections. Classic themes whose template prints no title return false. */
		return (bool) apply_filters( 'flx_section_page_has_h1', $found, $post );
	}

	/**
	 * Does block markup have an H1 (static HTML, or a title block set to level 1)?
	 *
	 * @param string $content Block markup.
	 */
	public static function prints_h1( string $content ): bool {
		if ( '' === $content ) {
			return false;
		}
		$id = md5( $content );
		if ( ! isset( self::$scanned[ $id ] ) ) {
			self::$scanned[ $id ] = false !== stripos( $content, '<h1' )
				|| (bool) preg_match( '/<!--\s+wp:(?:post-title|query-title|heading|flx\/advancedheading)\s+\{[^>]*"level":1[,}]/', $content );
		}
		return self::$scanned[ $id ];
	}

	/**
	 * Does the page template of a post print its title? Used where no page is being drawn (SEO checks, chat
	 * bot knowledge).
	 *
	 * @param WP_Post $post Post.
	 */
	public static function title_in_template( WP_Post $post ): bool {
		$full  = 'page-full' === get_page_template_slug( $post );
		$front = 'page' === get_option( 'show_on_front' ) && (int) get_option( 'page_on_front' ) === $post->ID;
		/** Filters whether the template of a post prints its title as H1. */
		return (bool) apply_filters( 'flx_section_title_in_template', ! $full && ! $front, $post );
	}

	/**
	 * Starts over (tests, several pages in one request).
	 */
	public static function reset(): void {
		self::$printed  = false;
		self::$owner    = null;
		self::$places   = array();
		self::$priority = null;
	}
}
