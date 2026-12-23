<?php
/**
 * Setup wizard on a site without a working Flux GraphQL: installs and activates it, then opens the same address
 * again, where the React wizard starts. The only part of the wizard that is not React, and all it does is this.
 *
 * It uses the package step the updater has for every install (admin-ajax flxu_plan / flxu_step), one short request
 * per step. A site that cannot reach the update server gets the reason, "Try again" and the way to Packages.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/graphql.php';

final class FLXK_Wizard_Prepare {

	/**
	 * Why installing would not help; '' when it can.
	 */
	private static function blocked(): string {
		if ( ! file_exists( FLXK_DIR . 'assets/flux/flux-modules.js' ) ) {
			return __( 'The screen files of FluxWP Panel are missing. Update or reinstall it.', 'flx-setup' );
		}
		$state = flxk_graphql_state();
		if ( 'conflict' === $state['state'] ) {
			$why = function_exists( 'flx_admin_screen_unavailable_reason' ) ? flx_admin_screen_unavailable_reason() : '';
			/* translators: %s: package name. */
			return '' !== $why ? $why : sprintf( __( '%s cannot load its data because the Flux GraphQL server is not running. Open the Flux GraphQL settings to fix it.', 'flx-setup' ), __( 'Setup wizard', 'flx-setup' ) );
		}
		return '';
	}

	public static function render(): void {
		$blocked              = self::blocked();
		$state                = flxk_graphql_state();
		list( $url, $label ) = 'conflict' === $state['state'] ? flxk_graphql_action( $state ) : array( '', '' );
		$data                 = array(
			'ajax'    => admin_url( 'admin-ajax.php' ),
			'nonce'   => wp_create_nonce( FLXU_Ajax::NONCE ),
			'blocked' => $blocked,
			// Installed but not active: one step, and no package list is needed for it.
			'ready'   => 'inactive' === $state['state'] ? __( 'Flux GraphQL', 'flx-setup' ) : '',
			't'       => array(
				'check'    => __( 'Checking the package list…', 'flx-setup' ),
				/* translators: %s: package name */
				'install'  => __( 'Installing %s…', 'flx-setup' ),
				/* translators: %s: package name */
				'activate' => __( 'Activating %s…', 'flx-setup' ),
				'open'     => __( 'Opening the wizard…', 'flx-setup' ),
				'net'      => __( 'Could not reach the server. Check your connection and try again.', 'flx-setup' ),
				'none'     => __( 'The update server has no package list for this site yet.', 'flx-setup' ),
				'again'    => __( 'Flux GraphQL was installed but does not run yet. Open Packages to see its state.', 'flx-setup' ),
			),
		);
		?>
		<style>
			#flxk-prep{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;overflow:auto;padding:24px;box-sizing:border-box;background:#f6f7f9;color:#1d2327}
			#flxk-prep>div{width:min(440px,100%);text-align:center}
			#flxk-prep .logo{height:28px;margin:0 auto 28px;display:block}
			#flxk-prep h1{margin:0 0 8px;padding:0;font-size:24px;font-weight:600;line-height:1.3;color:inherit}
			#flxk-prep p{margin:0 0 20px;font-size:14px;line-height:1.55;color:#50575e}
			#flxk-prep .track{height:4px;margin:0 0 14px;border-radius:4px;overflow:hidden;background:#dcdfe4}
			#flxk-prep .track i{display:block;width:35%;height:100%;border-radius:4px;background:#2c7a64;animation:flxk-prep 1.3s ease-in-out infinite}
			#flxk-prep .why{padding:12px 14px;border:1px solid #d9a5a5;border-radius:10px;background:#fff;color:#8a2424;text-align:start;overflow-wrap:anywhere}
			#flxk-prep .acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
			#flxk-prep [hidden]{display:none}
			html.flxa-dark #flxk-prep{background:#121417;color:#eceff3}
			html.flxa-dark #flxk-prep p{color:#a4acb8}
			html.flxa-dark #flxk-prep .track{background:#2a2f37}
			html.flxa-dark #flxk-prep .logo{filter:invert(1) hue-rotate(180deg)}
			html.flxa-dark #flxk-prep .why{background:#1d1516;border-color:#6b3436;color:#f0b3b3}
			@keyframes flxk-prep{from{transform:translateX(-110%)}to{transform:translateX(300%)}}
			@media (prefers-reduced-motion:reduce){#flxk-prep .track i{width:100%;animation:none;opacity:.6}}
		</style>
		<div id="flxk-prep"><div>
			<img class="logo" src="<?php echo esc_url( FLXK_URL . 'assets/onboarding/logo.svg' ); ?>" alt="FluxWP">
			<h1 data-h><?php esc_html_e( 'Getting ready', 'flx-setup' ); ?></h1>
			<div data-run>
				<p><?php esc_html_e( 'The setup wizard needs Flux GraphQL. It is installed once, in a few seconds.', 'flx-setup' ); ?></p>
				<div class="track"><i></i></div>
				<p data-now role="status"></p>
			</div>
			<div data-fail hidden>
				<p class="why" role="alert" data-why></p>
				<div class="acts">
					<?php if ( '' !== $url ) : ?>
						<a class="button button-primary button-hero" href="<?php echo esc_url( $url ); ?>"><?php echo esc_html( $label ); ?></a>
					<?php endif; ?>
					<button type="button" class="button button-hero<?php echo '' === $url ? ' button-primary' : ''; ?>" data-retry><?php esc_html_e( 'Try again', 'flx-setup' ); ?></button>
					<a class="button button-hero" href="<?php echo esc_url( FLXU_Admin::url() ); ?>"><?php esc_html_e( 'Packages', 'flx-setup' ); ?></a>
				</div>
			</div>
			<noscript><p><?php esc_html_e( 'The setup wizard needs JavaScript.', 'flx-setup' ); ?> <a href="<?php echo esc_url( FLXU_Admin::url() ); ?>"><?php esc_html_e( 'Go to the Packages screen.', 'flx-setup' ); ?></a></p></noscript>
		</div></div>
		<script>
		( function ( D ) {
			var box = document.getElementById( 'flxk-prep' ), T = D.t, KEY = 'flxkPrepared';
			function el( name ) { return box.querySelector( '[data-' + name + ']' ); }
			function now( text ) { el( 'now' ).textContent = text; }
			// One automatic try per tab: a site where Flux GraphQL is there but does not run must not reload forever.
			function tried( set ) {
				try { if ( set !== undefined ) { set ? sessionStorage.setItem( KEY, '1' ) : sessionStorage.removeItem( KEY ); } return sessionStorage.getItem( KEY ) === '1'; } catch ( e ) { return false; }
			}
			function post( action, data ) {
				var body = new URLSearchParams( { action: action, nonce: D.nonce } );
				Object.keys( data || {} ).forEach( function ( k ) { body.append( k, data[ k ] ); } );
				return fetch( D.ajax, { method: 'POST', credentials: 'same-origin', body: body } ).then( function ( r ) {
					return r.json();
				} ).catch( function () { throw new Error( T.net ); } ).then( function ( j ) {
					if ( ! j || ! j.success ) { throw new Error( ( j && j.data && j.data.message ) || T.net ); }
					return j.data;
				} );
			}
			function plan() { return D.ready ? Promise.resolve( [ { kind: 'activate', slug: 'flx-graphql', name: D.ready } ] ) : post( 'flxu_plan', { 'slugs[]': 'flx-graphql', activate: 1 } ).then( function ( r ) { return r.steps || []; } ); }
			function fail( text ) {
				tried( false );
				el( 'run' ).hidden = true;
				el( 'why' ).textContent = text;
				el( 'fail' ).hidden = false;
			}
			function run() {
				el( 'fail' ).hidden = true;
				el( 'run' ).hidden = false;
				now( T.check );
				plan().then( function ( steps ) {
					if ( steps.length ) { return steps; }
					// Nothing to do: the list is empty or old. Ask the server once, then say what it answered.
					return post( 'flxu_check' ).then( function ( c ) {
						if ( ! c.ok ) { throw new Error( [ c.summary, c.error ].filter( Boolean ).join( ' ' ) ); }
						return plan();
					} );
				} ).then( function ( steps ) {
					if ( ! steps.length ) { throw new Error( tried() ? T.again : T.none ); }
					return steps.reduce( function ( before, s ) {
						return before.then( function () {
							now( ( s.kind === 'activate' ? T.activate : T.install ).replace( '%s', s.name ) );
							return post( 'flxu_step', { kind: s.kind, slug: s.slug } ).then( function ( r ) {
								if ( r.ok ) { return; }
								var bad = ( r.lines || [] ).filter( function ( l ) { return ! l.ok; } ).map( function ( l ) { return l.text; } );
								throw new Error( bad.join( ' ' ) || T.net );
							} );
						} );
					}, Promise.resolve() );
				} ).then( function () {
					now( T.open );
					tried( true );
					location.reload();
				} ).catch( function ( e ) { fail( e.message ); } );
			}
			el( 'retry' ).addEventListener( 'click', function () { location.reload(); } );
			if ( D.blocked ) { fail( D.blocked ); } else if ( tried() ) { fail( T.again ); } else { run(); }
		}( <?php echo wp_json_encode( $data ); ?> ) );
		</script>
		<?php
	}
}
