<?php
/**
 * Page sections: the block flx/section, its types and everything that draws them. docs/flx-blocks/SECTIONS.md
 *
 * Classes load when something needs them; a request without a section opens one or two of these files.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

spl_autoload_register(
	static function ( string $class ): void {
		if ( str_starts_with( $class, 'FLXBK_Section_' ) ) {
			$name = 'class-' . strtolower( str_replace( '_', '-', $class ) ) . '.php';
			$file = FLXBK_PATH . ( 'FLXBK_Section_Service' === $class ? 'includes/services/' : 'includes/sections/' ) . $name;
			if ( is_readable( $file ) ) {
				require_once $file;
			}
		}
	}
);

FLXBK_Section_Block::init();

add_action(
	'rest_api_init',
	static function (): void {
		require_once __DIR__ . '/rest.php';
	}
);
require_once __DIR__ . '/mcp.php';
