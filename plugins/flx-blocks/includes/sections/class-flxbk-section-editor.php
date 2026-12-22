<?php
/**
 * What the block editor needs for sections: types with their forms, icons and the choices that come from
 * the site (forms, profile details, donation types, kinds of posts).
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section editor data.
 */
final class FLXBK_Section_Editor {

	/** Handle of the script and its styles. */
	const HANDLE = 'flx-sections-editor';

	/**
	 * Hooks. The script is registered on every request (WordPress reads the handle from block.json) but its
	 * files are opened only where a block editor is.
	 */
	public static function init(): void {
		add_action( 'init', array( __CLASS__, 'register' ), 19 );
		add_action( 'enqueue_block_editor_assets', array( __CLASS__, 'icons' ) );
		add_filter( 'block_editor_rest_api_preload_paths', array( __CLASS__, 'preload' ), 10, 2 );
		add_action( 'load-post-new.php', array( 'FLXBK_Section_Pages', 'patterns' ) );
		add_action( 'load-post.php', array( 'FLXBK_Section_Pages', 'patterns' ) );
		add_action( 'load-site-editor.php', array( 'FLXBK_Section_Pages', 'patterns' ) );
	}

	/**
	 * Registers the script and its styles.
	 */
	public static function register(): void {
		if ( ! is_admin() ) {
			return;
		}
		$file = FLXBK_PATH . 'build/sections-editor.asset.php';
		if ( ! is_readable( $file ) ) {
			return;
		}
		$asset = require $file;
		wp_register_script( self::HANDLE, FLXBK_URL . 'build/sections-editor.js', $asset['dependencies'], $asset['version'], true );
		wp_set_script_translations( self::HANDLE, 'flx-blocks' );
		wp_register_style( self::HANDLE, FLXBK_URL . 'build/sections-editor.css', array(), $asset['version'] );
	}

	/**
	 * Icons of the types for the inserter: PHP variations cannot carry a drawing.
	 */
	public static function icons(): void {
		$icons = array();
		foreach ( FLXBK_Section_Registry::slugs() as $slug ) {
			$def = FLXBK_Section_Registry::definition( $slug );
			if ( null !== $def ) {
				$icons[ $slug ] = FLXBK_Section_Icons::body( $def['icon'] );
			}
		}
		wp_add_inline_script( self::HANDLE, 'window.flxSections=' . wp_json_encode( array( 'icons' => $icons ), JSON_HEX_TAG | JSON_HEX_AMP ) . ';', 'before' );
	}

	/**
	 * Filter: a page that has sections gets their data with the page, not with one more request.
	 *
	 * @param mixed $paths   Paths.
	 * @param mixed $context Editor context.
	 * @return array<mixed>
	 */
	public static function preload( $paths, $context = null ): array {
		$paths = is_array( $paths ) ? $paths : array();
		if ( $context instanceof WP_Block_Editor_Context && $context->post instanceof WP_Post && str_contains( $context->post->post_content, 'wp:flx/section' ) ) {
			$paths[] = '/flx-blocks/v1/sections/types';
		}
		return $paths;
	}

	/**
	 * Everything the editor script asks for once.
	 *
	 * @return array<string,mixed>
	 */
	public static function data(): array {
		$labels = FLXBK_Section_Icons::group_labels();
		$icons  = array();
		foreach ( FLXBK_Section_Icons::groups() as $group => $list ) {
			$icons[] = array(
				'label' => $labels[ $group ] ?? $group,
				'icons' => $list,
			);
		}
		$types = array();
		foreach ( get_post_types( array( 'public' => true ), 'objects' ) as $type ) {
			if ( 'attachment' !== $type->name && is_post_type_viewable( $type ) ) {
				$tax     = get_taxonomy( FLXBK_Section_Sources::category_taxonomy( $type->name ) );
				$types[] = array(
					'value'    => $type->name,
					'label'    => $type->labels->name,
					'taxonomy' => $tax && $tax->show_in_rest ? ( $tax->rest_base ? $tax->rest_base : $tax->name ) : '',
				);
			}
		}
		$all = array();
		foreach ( FLXBK_Section_Service::types() as $type ) {
			unset( $type['jsonSchema'], $type['source'] ); // The form is made from the fields.
			$type['example'] = $type['example'] ? $type['example'] : new stdClass();
			$type['fields']  = $type['fields'] ? self::lists( $type['fields'] ) : new stdClass();
			$all[]           = $type;
		}
		return array(
			'types'         => $all,
			'pages'         => FLXBK_Section_Pages::ready(),
			'icons'         => $icons,
			'postTypes'     => $types,
			'forms'         => self::choices( FLXBK_Section_Sources::forms() ),
			'profile'       => self::choices( FLXBK_Section_Sources::profile_fields() ),
			'donationTypes' => self::choices( FLXBK_Section_Sources::donation_type_choices() ),
		);
	}

	/**
	 * Fields with their choices as lists: JavaScript puts the keys "2", "3" of a map before "auto".
	 *
	 * @param array<string,array<string,mixed>> $fields Fields.
	 * @return array<string,array<string,mixed>>
	 */
	private static function lists( array $fields ): array {
		foreach ( $fields as $key => $f ) {
			if ( isset( $f['choices'] ) ) {
				$fields[ $key ]['choices'] = self::choices( $f['choices'] );
			}
			if ( isset( $f['fields'] ) ) {
				$fields[ $key ]['fields'] = self::lists( $f['fields'] );
			}
		}
		return $fields;
	}

	/**
	 * A map as a list, which keeps its order in JSON.
	 *
	 * @param array<int|string,string> $map Value => label.
	 * @return list<array{value:string,label:string}>
	 */
	private static function choices( array $map ): array {
		$out = array();
		foreach ( $map as $value => $label ) {
			$out[] = array(
				'value' => (string) $value,
				'label' => $label,
			);
		}
		return $out;
	}
}
