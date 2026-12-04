<?php
/**
 * Plugin Name:       Flux Roles
 * Description:       Test fixture: the old separate plugin (1.11.0) as it sat on sites before Flux Admin 1.20.0.
 * Version:           1.11.0
 */

defined( 'ABSPATH' ) || exit;
if ( defined( 'FLXR_VERSION' ) ) {
	return; // Flux Admin's module is loaded: same guard as the real plugin.
}

// Top-level like the real 1.11.0 main file: PHP declares it before the guard above runs.
function flxr_maybe_upgrade() {
}
