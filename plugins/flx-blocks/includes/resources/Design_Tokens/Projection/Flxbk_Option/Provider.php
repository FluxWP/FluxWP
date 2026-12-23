<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Design_Tokens\Projection\Flxbk_Option;

use FluxWP\Blocks\Design_Tokens\Signals;
use FluxWP\Blocks\Core\Provider as Provider_Contract;

/**
 * Registers the Flux option projection: binds the builder, projector and palette filter as
 * singletons, wires the reconcile to a once-per-request boot pass and to the token-changed action,
 * hooks the theme's palette reads, and clears the palette memo on every input it is built from.
 *
 */
final class Provider extends Provider_Contract {

	/**
	 * @inheritDoc
	 *
	 */
	public function register(): void {
		$this->container->singleton( Palette_Builder::class );
		$this->container->singleton( Projector::class );
		$this->container->singleton( Palette_Filter::class );

		// Boot pass: once per page of the site and of wp-admin, so the option reflects the current store
		// whichever way the store, the theme or the plugin changed. Not on admin-ajax.php: such a call
		// comes from a page that has done it, and it would load the whole token system.
		$reconcile = $this->container->callback( Projector::class, 'reconcile' );
		add_action( 'wp_enqueue_scripts', $reconcile, 0 );
		add_action(
			'admin_init',
			static function () use ( $reconcile ): void {
				if ( ! wp_doing_ajax() ) {
					$reconcile();
				}
			},
			0
		);

		// Immediate re-sync on a token write, so the new values land within the same request.
		add_action(
			Signals::TOKENS_CHANGED,
			$this->container->callback( Projector::class, 'on_tokens_changed' ),
			10
		);

		// The Flux theme's palette is projected at read time, never written: every palette_option()
		// read passes through this filter. Registered unconditionally — the theme applies the filter
		// only when it is active, so on other themes the callback never runs.
		add_filter( 'flxbk_palette_option', $this->container->callback( Palette_Filter::class, 'filter' ), 10, 2 );

		// Ahead of the projector's own listener, so a palette read later in the write request cannot be
		// answered from a memo built before the write.
		add_action(
			Signals::TOKENS_CHANGED,
			$this->container->callback( Palette_Filter::class, 'on_tokens_changed' ),
			5
		);

		// The memo is built from the active library's resolved tokens, so moving the pointer invalidates it
		// for the same reason a write does. Every input has to clear it or a read after the switch answers
		// with the previous library's colors.
		add_action(
			Signals::LIBRARY_CHANGED,
			$this->container->callback( Palette_Filter::class, 'on_tokens_changed' ),
			5
		);

		// The memo is also built from the theme's Style Guide: the resolver reads the baseline decorated
		// with it, so a Customizer save changes the colors with no token write and no library switch.
		// Same hooks the Style Guide overlay flushes on. Priority 20 because the overlay flushes at 10 on
		// the option hooks and at 0 on the preview init, and this has to run after it: a palette read
		// between the two would rebuild the memo from the overlay's stale values and nothing would clear
		// it again in this request.
		$clear = $this->container->callback( Palette_Filter::class, 'on_tokens_changed' );

		foreach ( [ 'add_option_', 'update_option_', 'delete_option_' ] as $prefix ) {
			add_action( $prefix . Signals::PALETTE_OPTION, $clear, 20 );
		}

		add_action( 'customize_preview_init', $clear, 20 );
	}
}
