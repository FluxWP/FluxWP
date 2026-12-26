<?php
/**
 * Plugin Name:       Flux Login
 * Description:       Google, Apple ve e-posta koduyla giriş: WordPress giriş ekranında, WooCommerce hesabında ve istediğiniz sayfada. Hesap bağlama, uygulamalar için güvenli kimlik doğrulama ve sade bir ayar ekranı.
 * Version:           3.0.0
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Requires Plugins:  flx-graphql
 * Author:            FluxWP
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       flx-login
 * Domain Path:       /languages
 * Update URI:        https://updater.fluxwp.com/flx-login
 * Flux Category:     system
 * Flux Order:        35
 * Flux Recommended:  no
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/languages/locale-loader.php';
require_once __DIR__ . '/includes/flx-brand/loader.php'; // FluxWP signature (tools/brand).

if ( defined( 'FLXLG_VERSION' ) ) {
	return;
}

define( 'FLXLG_VERSION', '3.0.0' );
define( 'FLXLG_DB', 1 );
define( 'FLXLG_FILE', __FILE__ );
define( 'FLXLG_DIR', plugin_dir_path( __FILE__ ) );
define( 'FLXLG_URL', plugin_dir_url( __FILE__ ) );

require_once __DIR__ . '/includes/flx-autoload.php'; // Classes and lazy files load when they are first used (tools/lazy).
require_once FLXLG_DIR . 'includes/helpers.php';
require_once FLXLG_DIR . 'includes/api.php';
require_once FLXLG_DIR . 'includes/boot.php';

register_activation_hook( __FILE__, array( 'FLXLG_Identities', 'install' ) );
