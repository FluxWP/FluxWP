<?php
/**
 * Draws a section: clean attributes → the type's render.php inside a <section>.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section renderer.
 */
final class FLXBK_Section_Renderer {

	/**
	 * Render callback of flx/section.
	 *
	 * @param mixed $attrs Attributes.
	 * @param mixed $inner HTML of the inner blocks.
	 * @param mixed $block Block.
	 */
	public static function block( $attrs, $inner = '', $block = null ): string {
		$attrs = is_array( $attrs ) ? $attrs : array();
		$clean = FLXBK_Section_Sanitizer::attrs( $attrs );
		if ( null === $clean ) {
			return '';
		}
		// A summary or a feed gets the words, not the design.
		if ( is_feed() || doing_filter( 'get_the_excerpt' ) ) {
			return FLXBK_Section_Text::html( $clean ) . ( is_string( $inner ) ? $inner : '' );
		}
		$context = $block instanceof WP_Block ? $block->context : array();
		$post_id = isset( $context['postId'] ) && is_numeric( $context['postId'] ) ? (int) $context['postId'] : (int) get_the_ID();
		$id      = '';
		if ( FLXBK_Section_Outline::is_main( $context ) ) {
			$id   = $post_id . ':' . $clean['key'] . ':' . md5( serialize( array( $clean['type'], $clean['data'] ) ) ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.serialize_serialize
			$post = get_queried_object();
			if ( $post instanceof WP_Post ) {
				FLXBK_Section_Sources::prime( $post->post_content );
			}
			FLXBK_Section_Outline::place( $id );
		}
		return self::html(
			$clean,
			is_string( $inner ) ? $inner : '',
			array(
				'id'      => $id,
				'post_id' => $post_id,
			)
		);
	}

	/**
	 * HTML of a section.
	 *
	 * @param array<string,mixed>                                          $clean Clean attributes (FLXBK_Section_Sanitizer::attrs()).
	 * @param string                                                       $inner HTML of the inner blocks.
	 * @param array{id?:string,post_id?:int,preview?:bool,level?:int,assets?:bool} $args  id: identity in the page outline;
	 *        preview: mark the fields for the editor; level: heading level outside a page; assets: load styles.
	 */
	public static function html( array $clean, string $inner = '', array $args = array() ): string {
		$type = FLXBK_Section_Registry::get( $clean['type'] );
		if ( null === $type ) {
			return '';
		}
		static $uids = array();
		$context              = new FLXBK_Section_Context();
		$context->type        = $clean['type'];
		$context->look        = $clean['look'];
		$context->tone        = $clean['tone'];
		$context->key         = $clean['key'];
		$context->id          = $args['id'] ?? '';
		$context->post_id     = $args['post_id'] ?? 0;
		$context->preview     = ! empty( $args['preview'] );
		$context->fixed_level = $args['level'] ?? 2;
		$context->inner       = $inner;
		$uid                  = '' !== $clean['key'] ? $clean['key'] : $clean['type'];
		// The same key twice on a page (a copied section) must not give the same id twice.
		$seen           = '' !== $context->id ? $context->id : wp_unique_id( 'x' );
		$uids[ $uid ]   = $uids[ $uid ] ?? array();
		$place          = array_search( $seen, $uids[ $uid ], true );
		if ( false === $place ) {
			$place            = count( $uids[ $uid ] );
			$uids[ $uid ][]   = $seen;
		}
		$context->uid = $uid . ( $place ? '-' . ( $place + 1 ) : '' );

		$view = new FLXBK_Section_View( $type['fields'], $clean['data'], $context );
		$body = self::template( $type['dir'] . '/render.php', $view );
		if ( '' === trim( $body ) ) {
			return ''; // Nothing to say (an empty live list, a missing plugin): no empty band on the page.
		}
		if ( $args['assets'] ?? true ) {
			FLXBK_Section_Assets::need( $type, $clean['tone'] );
		}
		$class = array( 'flx-s', 'flx-s-' . $clean['type'], 'flx-look-' . $clean['look'], 'flx-tone-' . $clean['tone'] );
		if ( 'm' !== $clean['pad'] ) {
			$class[] = 'flx-pad-' . $clean['pad'];
		}
		if ( '' !== $clean['hide'] ) {
			$class[] = 'flx-hide-' . $clean['hide'];
		}
		if ( in_array( $clean['look'], $type['fill'], true ) ) {
			$class[] = 'flx-fill';
		}
		$class[] = 'align' . $clean['align'];
		if ( '' !== $clean['className'] ) {
			$class[] = $clean['className'];
		}
		/** Filters the classes of a section. */
		$class = (array) apply_filters( 'flx_section_classes', $class, $clean );
		$html  = '<section class="' . esc_attr( implode( ' ', array_filter( $class, 'is_string' ) ) ) . '"'
			. ( '' !== $clean['anchor'] ? ' id="' . esc_attr( $clean['anchor'] ) . '"' : '' )
			. ( $context->labelled ? ' aria-labelledby="' . esc_attr( 'flx-h-' . $context->uid ) . '"' : '' )
			. '>' . ( $type['wrap'] ? '<div class="flx-s__in">' . $body . '</div>' : $body ) . '</section>';
		if ( $context->preview ) {
			$html = FLXBK_Section_Preview::fields( $html );
		}
		/** Filters the HTML of a section. */
		return (string) apply_filters( 'flx_section_html', $html, $clean );
	}

	/**
	 * Runs a template. An error in one section (a theme's own) must not take the page down.
	 *
	 * @param string             $file File.
	 * @param FLXBK_Section_View $s    View.
	 */
	private static function template( string $file, FLXBK_Section_View $s ): string {
		$level = ob_get_level();
		ob_start();
		try {
			( static function ( string $flx_file, FLXBK_Section_View $s ): void {
				require $flx_file;
			} )( $file, $s );
			return (string) ob_get_clean();
		} catch ( Throwable $e ) {
			while ( ob_get_level() > $level ) {
				ob_end_clean();
			}
			if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
				error_log( 'flx/section ' . basename( dirname( $file ) ) . ': ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine() ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log
			}
			return '';
		}
	}
}
