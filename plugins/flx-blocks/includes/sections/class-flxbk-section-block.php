<?php
/**
 * The block flx/section: registration, one variation per type, cleaning when a post is saved, and the
 * hooks that let the rest of WordPress read a section's words.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section block.
 *
 * @phpstan-import-type Definition from FLXBK_Section_Schema
 */
final class FLXBK_Section_Block {

	const NAME = 'flx/section';

	/** Folder of block.json. */
	const FOLDER = 'build/blocks/page-section';

	/**
	 * Hooks.
	 */
	public static function init(): void {
		add_action( 'init', array( __CLASS__, 'register' ), 20 );
		add_filter( 'block_categories_all', array( __CLASS__, 'categories' ), 11 );
		add_filter( 'content_save_pre', array( __CLASS__, 'clean_slashed' ), 9 );
		add_filter( 'excerpt_allowed_blocks', array( __CLASS__, 'in_excerpts' ) );
		add_filter( 'flx_readable_content', array( 'FLXBK_Section_Text', 'readable' ), 10, 2 );
		add_filter( 'flxseo_faq_items', array( 'FLXBK_Section_Text', 'questions' ), 10, 2 );
		add_filter( 'flx_content_strings', array( 'FLXBK_Section_Strings', 'read' ), 10, 2 );
		add_filter( 'flx_content_set_strings', array( 'FLXBK_Section_Strings', 'write' ), 10, 2 );
		FLXBK_Section_Outline::init();
		FLXBK_Section_Assets::init();
		if ( is_admin() ) {
			FLXBK_Section_Editor::init();
		}
		add_filter( 'rest_pre_dispatch', array( __CLASS__, 'patterns_for_rest' ), 10, 3 );
		if ( isset( $_GET['flx_section_preview'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			FLXBK_Section_Preview::init();
		}
	}

	/**
	 * Registers the block.
	 */
	public static function register(): void {
		register_block_type(
			FLXBK_PATH . self::FOLDER,
			array(
				'render_callback'    => array( 'FLXBK_Section_Renderer', 'block' ),
				// Only the editor asks for these: a page view opens no section.php.
				'variation_callback' => array( __CLASS__, 'variations' ),
			)
		);
	}

	/**
	 * Filter: the editor may ask for the patterns over REST.
	 *
	 * @param mixed $result  Result.
	 * @param mixed $server  Server.
	 * @param mixed $request Request.
	 * @return mixed
	 */
	public static function patterns_for_rest( $result, $server = null, $request = null ) {
		if ( $request instanceof WP_REST_Request && '/wp/v2/block-patterns/patterns' === $request->get_route() && current_user_can( 'edit_posts' ) ) {
			FLXBK_Section_Pages::patterns();
		}
		return $result;
	}

	/**
	 * One variation per type: its own name, words, group and preview in the inserter.
	 *
	 * @return list<array<string,mixed>>
	 */
	public static function variations(): array {
		$out = array();
		foreach ( FLXBK_Section_Registry::slugs() as $slug ) {
			$def = FLXBK_Section_Registry::definition( $slug );
			if ( null === $def ) {
				continue;
			}
			$out[] = array(
				'name'        => $slug,
				'title'       => $def['title'],
				'description' => $def['description'],
				'category'    => 'flx-sections-' . $def['category'],
				'keywords'    => $def['keywords'],
				'attributes'  => array( 'type' => $slug ),
				'example'     => array( 'attributes' => self::example( $def ) ),
				'scope'       => array( 'inserter' ),
				'isActive'    => array( 'type' ),
			);
		}
		return $out;
	}

	/**
	 * Attributes of a type's sample.
	 *
	 * @param Definition $def Definition.
	 * @return array<string,mixed>
	 */
	public static function example( array $def ): array {
		return array(
			'type'  => $def['slug'],
			'look'  => (string) array_key_first( $def['looks'] ),
			'tone'  => $def['tones'][0],
			'align' => 'full',
			'data'  => $def['example'] ? $def['example'] : new stdClass(),
		);
	}

	/**
	 * Filter: groups in the inserter.
	 *
	 * @param mixed $categories Groups.
	 * @return array<mixed>
	 */
	public static function categories( $categories ): array {
		$own = array();
		foreach ( FLXBK_Section_Registry::categories() as $slug => $title ) {
			$own[] = array(
				'slug'  => 'flx-sections-' . $slug,
				'title' => $title,
			);
		}
		return array_merge( $own, is_array( $categories ) ? $categories : array() );
	}

	/**
	 * Filter: a summary may read sections.
	 *
	 * @param mixed $blocks Block names.
	 * @return array<mixed>
	 */
	public static function in_excerpts( $blocks ): array {
		$blocks   = is_array( $blocks ) ? $blocks : array();
		$blocks[] = self::NAME;
		return $blocks;
	}

	/**
	 * Filter content_save_pre (slashed): puts the cleaned data in every section. Nothing else in the content
	 * changes, and a section whose type is not there now is left as it is.
	 *
	 * @param mixed $content Slashed block markup.
	 * @return mixed
	 */
	public static function clean_slashed( $content ) {
		if ( ! is_string( $content ) || ! str_contains( $content, 'wp:flx/section' ) ) {
			return $content;
		}
		$plain = wp_unslash( $content );
		$clean = self::clean( $plain );
		return $clean === $plain ? $content : wp_slash( $clean );
	}

	/**
	 * Cleans the sections in block markup.
	 *
	 * @param string $content Block markup.
	 */
	public static function clean( string $content ): string {
		return self::replace(
			$content,
			static function ( array $attrs, string $comment, bool $void ): string {
				$clean = FLXBK_Section_Sanitizer::attrs( $attrs );
				if ( null === $clean ) {
					return $comment;
				}
				$new = array();
				foreach ( $attrs as $name => $value ) {
					if ( 'lock' === $name || 'metadata' === $name ) {
						$new[ $name ] = $value; // The editor's own: block name, locking.
					} elseif ( array_key_exists( $name, $clean ) && ( '' !== $clean[ $name ] || '' === $value ) ) {
						$new[ $name ] = $clean[ $name ];
					}
				}
				return self::trim_empty( $new ) === self::trim_empty( $attrs ) ? $comment : self::comment( $new, $void );
			}
		);
	}

	/**
	 * Comment that opens a section.
	 *
	 * @param array<string,mixed> $attrs Attributes.
	 * @param bool                $void  Without inner blocks.
	 */
	public static function comment( array $attrs, bool $void = true ): string {
		if ( isset( $attrs['data'] ) && array() === $attrs['data'] ) {
			$attrs['data'] = new stdClass();
		}
		return '<!-- wp:' . self::NAME . ' ' . serialize_block_attributes( $attrs ) . ( $void ? ' /' : ' ' ) . '-->';
	}

	/**
	 * Replaces the opening comment of every section.
	 *
	 * @param string   $content Block markup.
	 * @param callable $change  ( array $attrs, string $comment, bool $void ): string.
	 */
	public static function replace( string $content, callable $change ): string {
		$out = preg_replace_callback(
			'/<!--\s+wp:flx\/section\s+(?:(\{.*?\})\s+)?(\/)?-->/s',
			static function ( array $m ) use ( $change ): string {
				$attrs = isset( $m[1] ) && '' !== $m[1] ? json_decode( $m[1], true ) : array();
				return is_array( $attrs ) ? (string) $change( $attrs, $m[0], ! empty( $m[2] ) ) : $m[0];
			},
			$content
		);
		return is_string( $out ) ? $out : $content;
	}

	/**
	 * Without empty values, for comparing.
	 *
	 * @param array<mixed> $value Value.
	 * @return array<mixed>
	 */
	private static function trim_empty( array $value ): array {
		foreach ( $value as $key => $v ) {
			$v = is_array( $v ) ? self::trim_empty( $v ) : $v;
			if ( is_string( $key ) && ( null === $v || '' === $v || array() === $v ) ) {
				unset( $value[ $key ] );
			} else {
				$value[ $key ] = $v;
			}
		}
		ksort( $value );
		return $value;
	}
}
