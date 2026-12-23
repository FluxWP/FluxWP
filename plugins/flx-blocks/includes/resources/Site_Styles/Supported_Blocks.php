<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Site_Styles;

use FluxWP\Blocks\Site_Styles\Contracts\Prints_Site_Rules;
use FluxWP\Blocks\Site_Styles\Contracts\Scopes_Site_Styles;
use FluxWP\Blocks\Site_Styles\Contracts\Supports_Site_Styles;
use WP_Block_Type_Registry;

/**
 * The blocks that take site-level styles, keyed by block name. Each block's
 * class describes its site styles through `Supports_Site_Styles`.
 *
 */
final class Supported_Blocks {

	/**
	 * Identifiers and per-instance data no site-level value may set, whatever
	 * the block. `flxbkDynamic` holds Flux Block Editor Pro's dynamic-content
	 * bindings, which it adds to blocks outside their `block.json`. `fxbPreset`
	 * and `fxbPalette` are each instance's design-token picks.
	 *
	 */
	private const ALWAYS_EXCLUDED = [ 'uniqueID', 'anchor', 'inQueryBlock', 'noCustomDefaults', 'metadata', 'lock', 'className', 'flxbkDynamic', 'fxbPreset', 'fxbPalette' ];

	/**
	 * Block name => the block's class. A class is loaded when its block is asked for.
	 *
	 *
	 * @var array<string, class-string>
	 */
	private array $classes;

	/**
	 *
	 * @param array<string, class-string> $classes Block name => class with a `get_instance()` that returns a `Supports_Site_Styles`.
	 */
	public function __construct( array $classes ) {
		$this->classes = $classes;
	}

	/**
	 *
	 * @return list<string> The block names.
	 */
	public function names(): array {
		return array_keys( $this->classes );
	}

	/**
	 * The slug of a block, as in its `flxbk_<slug>_render_block_attributes` filter.
	 *
	 *
	 * @param string $block_name Block name, e.g. `flx/singlebtn`.
	 *
	 * @return string e.g. `singlebtn`.
	 */
	public static function slug( string $block_name ): string {
		return substr( $block_name, (int) strpos( $block_name, '/' ) + 1 );
	}

	/**
	 *
	 * @return array<string, Supports_Site_Styles> Block name => block.
	 */
	public function all(): array {
		return array_filter( array_combine( $this->names(), array_map( [ $this, 'get' ], $this->names() ) ) );
	}

	/**
	 *
	 * @param string $block_name Block name, e.g. `flx/singlebtn`.
	 *
	 * @return Supports_Site_Styles|null The block, null when it isn't supported.
	 */
	public function get( string $block_name ): ?Supports_Site_Styles {
		$class = $this->classes[ $block_name ] ?? null;
		$block = null !== $class && is_callable( [ $class, 'get_instance' ] ) ? $class::get_instance() : null;

		return $block instanceof Supports_Site_Styles ? $block : null;
	}

	/**
	 * The attributes a block's site-level values never set: the ones excluded
	 * for every block, the attributes its `block.json` marks as content, and
	 * its scope attribute when it scopes its site styles.
	 *
	 * A block that doesn't print site rules, scoped or not, shows a site value
	 * only through its overlay attributes and the attributes core's style
	 * stores. It excludes every other attribute too.
	 *
	 *
	 * @param Supports_Site_Styles $block The block.
	 *
	 * @return list<string> Attribute names.
	 */
	public static function excluded_attributes( Supports_Site_Styles $block ): array {
		$excluded   = self::ALWAYS_EXCLUDED;
		$block_type = WP_Block_Type_Registry::get_instance()->get_registered( $block->get_name() );
		$attributes = $block_type && is_array( $block_type->attributes ) ? $block_type->attributes : [];

		foreach ( $attributes as $name => $definition ) {
			if ( ! is_array( $definition ) ) {
				continue;
			}

			$role = $definition['role'] ?? $definition['__experimentalRole'] ?? null;

			if ( 'content' === $role && ! in_array( $name, $excluded, true ) ) {
				$excluded[] = $name;
			}
		}

		if ( $block instanceof Scopes_Site_Styles ) {
			$excluded[] = $block->site_styles_scope_attribute();
		}

		if ( $block instanceof Prints_Site_Rules ) {
			return $excluded;
		}

		$rendered = array_merge( $block->site_styles_overlay_attributes(), array_keys( $block->site_styles_attributes_map() ) );

		foreach ( array_keys( $attributes ) as $name ) {
			if ( is_string( $name ) && ! in_array( $name, $rendered, true ) && ! in_array( $name, $excluded, true ) ) {
				$excluded[] = $name;
			}
		}

		return $excluded;
	}

	/**
	 * The defaults a block's registration declares.
	 *
	 *
	 * @param string $block_name Block name, e.g. `flx/singlebtn`.
	 *
	 * @return array<string, mixed> Attribute name => default value.
	 */
	public static function registered_defaults( string $block_name ): array {
		$block_type = WP_Block_Type_Registry::get_instance()->get_registered( $block_name );
		$defaults   = [];

		foreach ( ( $block_type ? $block_type->attributes : null ) ?? [] as $name => $definition ) {
			if ( array_key_exists( 'default', $definition ) ) {
				$defaults[ $name ] = $definition['default'];
			}
		}

		return $defaults;
	}
}
