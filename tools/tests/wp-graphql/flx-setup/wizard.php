<?php
/**
 * Setup wizard part of the FluxWP Panel contract tests: loaded by contract-test.php ($admin, $sub, flxk_t_op()).
 * What the wizard offers, its steps, the summary of a run (only with the usage data consent) and the plan of a
 * package that is installed but not active.
 */

$flxk_t_before = array();
foreach ( array( 'flxk_onboarding', 'flxk_telemetry', 'flxk_telemetry_funnel', 'flxk_terms', 'blogname', 'flxu_catalog_last' ) as $flxk_t_name ) {
	$flxk_t_before[ $flxk_t_name ] = get_option( $flxk_t_name, null );
}
$flxk_t_run = array( 'outcome' => 'LEFT', 'furthest' => 2, 'total' => 6, 'furthestStep' => 'group:growth', 'path' => array( 'intro', 'base', 'group:growth' ), 'picked' => array( 'flx-forms' ), 'dropped' => array(), 'recommendedOff' => array( 'flx-seo' ), 'preset' => 'blank', 'style' => 'mavi', 'seconds' => 12, 'again' => false );

flxt_same( 'UNAUTHENTICATED', flxt_code( flxk_t_op( 'FlxSetupWizard', array() ) ), 'wizard: visitor → UNAUTHENTICATED' );
flxt_same( 'FORBIDDEN', flxt_code( flxk_t_op( 'FlxSetupWizard', array(), $sub ) ), 'wizard: subscriber → FORBIDDEN' );
flxt_same( 'FORBIDDEN', flxt_code( flxk_t_op( 'FlxSetupWizardReport', array( 'input' => $flxk_t_run ), $sub ) ), 'wizard report: subscriber → FORBIDDEN' );

$r = flxk_t_op( 'FlxSetupWizard', array(), $admin );
$w = $r['data']['flxSetupWizard'] ?? array();
flxt_same( null, $r['errors'] ?? null, 'wizard: no errors' );
flxt_same( html_entity_decode( (string) get_option( 'blogname' ), ENT_QUOTES ), $w['siteName'] ?? null, 'wizard: site name' );
flxt_ok( ! in_array( 'flx-setup', array_column( $w['packages'] ?? array(), 'slug' ), true ), 'wizard: FluxWP Panel is not offered' );
flxt_same( array( 'admin', 'store', 'charity' ), array_column( $w['core'] ?? array(), 'key' ), 'wizard: first choices' );
flxt_same( array( 'blog', 'about', 'contact', 'faq' ), array_column( $w['pages'] ?? array(), 'key' ), 'wizard: starter pages' );
flxt_ok( in_array( 'blank', array_column( $w['presets'] ?? array(), 'id' ), true ), 'wizard: the blank preset is offered' );
flxt_ok( str_contains( (string) ( $w['packagesUrl'] ?? '' ), 'page=flx-setup' ), 'wizard: address of Packages' );

// Consent off: nothing is kept. On: kept, and the later reports of the same run do not count as new runs.
flxk_t_op( 'FlxSetupWizardStep', array( 'input' => array( 'kind' => 'CONSENT', 'value' => '0' ) ), $admin );
delete_option( 'flxk_telemetry_funnel' );
$r = flxk_t_op( 'FlxSetupWizardReport', array( 'input' => $flxk_t_run ), $admin );
flxt_same( array( false, false ), array( $r['data']['flxSetupWizardReport']['stored'] ?? null, get_option( 'flxk_telemetry_funnel' ) ), 'wizard report: ignored without the consent' );
$w = flxk_t_op( 'FlxSetupWizard', array(), $admin )['data']['flxSetupWizard'] ?? array();
flxt_same( array( true, false ), array( $w['termsAccepted'] ?? null, $w['usageData'] ?? null ), 'wizard: the consent step is remembered' );
flxk_t_op( 'FlxSetupWizardStep', array( 'input' => array( 'kind' => 'CONSENT', 'value' => '1' ) ), $admin );
$r = flxk_t_op( 'FlxSetupWizardReport', array( 'input' => $flxk_t_run ), $admin );
flxk_t_op( 'FlxSetupWizardReport', array( 'input' => array_merge( $flxk_t_run, array( 'outcome' => 'DONE', 'furthest' => 6, 'again' => true ) ) ), $admin );
$f = (array) get_option( 'flxk_telemetry_funnel' );
flxt_same( array( true, 'done', 6, 1, array( 'flx-seo' ) ), array( $r['data']['flxSetupWizardReport']['stored'] ?? null, $f['out'] ?? null, $f['max'] ?? null, $f['runs'] ?? null, $f['rec_off'] ?? null ), 'wizard report: one run, last state' );

// A chosen package that is installed but not active is activated by the plan.
$flxk_t_rows = array( array( 'slug' => 'flx-sleeping', 'state' => 'current' ) );
$flxk_t_cat  = array( 'flx-sleeping' => array( 'slug' => 'flx-sleeping', 'type' => 'plugin', 'name' => 'Sleeping', 'version' => '1.0' ) );
$flxk_t_dir  = WP_PLUGIN_DIR . '/flx-sleeping';
wp_mkdir_p( $flxk_t_dir );
file_put_contents( $flxk_t_dir . '/flx-sleeping.php', "<?php\n/* Plugin Name: Sleeping\n * Version: 1.0 */\n" );
wp_clean_plugins_cache( false );
$flxk_t_plan = static fn( bool $on ): array => array_map( static fn( $s ) => $s['kind'] . ':' . $s['slug'], FLXU_Installer::steps( FLXU_Installer::plan( array( 'flx-sleeping' ), $flxk_t_cat, $flxk_t_rows, $on ), $flxk_t_cat, $on ) );
flxt_same( array( array( 'activate:flx-sleeping' ), array() ), array( $flxk_t_plan( true ), $flxk_t_plan( false ) ), 'plan: an installed, inactive package is activated when asked' );
unlink( $flxk_t_dir . '/flx-sleeping.php' );
rmdir( $flxk_t_dir );
wp_clean_plugins_cache( false );

$r = flxk_t_op( 'FlxSetupWizardStep', array( 'input' => array( 'kind' => 'SKIP' ) ), $admin );
flxt_same( array( true, 'skipped' ), array( $r['data']['flxSetupWizardStep']['ok'] ?? null, get_option( 'flxk_onboarding' ) ), 'wizard: skip is remembered' );
