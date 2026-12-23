<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Design_Tokens\Projection\Palette;

use FluxWP\Blocks\Design_Tokens\Projection\Css_Projectors;
use FluxWP\Blocks\Design_Tokens\Projection\Provider as Projection_Provider;
use FluxWP\Blocks\Core\Provider as Provider_Contract;

/**
 * Registers the per-block palette switch-layer projector: binds the builder and projector as singletons,
 * then wires the projector's enqueue methods to the same hooks the other CSS projectors use, so the palette
 * layer ships alongside the token vars on the front end and in the editor.
 *
 */
final class Provider extends Provider_Contract {

	/**
	 * @inheritDoc
	 *
	 */
	public function register(): void {
		$this->container->singleton( Css_Builder::class );
		$this->container->singleton( Projector::class );

		// Contribute this projector's editor CSS to the combined projected-CSS endpoint.
		$this->container->after(
			Css_Projectors::class,
			function ( Css_Projectors $projectors ): void {
				/** @var Projector $projector */
				$projector = $this->container->get( Projector::class );
				$projectors->add( $projector );
			}
		);

		// Front end: append after the token vars (100) and presets (110), so a subtree's palette override
		// follows the base token vars in source order and wins by cascade.
		add_action( 'wp_enqueue_scripts', $this->container->callback( Projector::class, 'enqueue_front_end' ), 115 );

		// Editor: append after the Css_Var (5) and preset (10) editor enqueues on the same handle.
		add_action( 'admin_init', Projection_Provider::in_editor( $this->container->callback( Projector::class, 'enqueue_editor' ) ), 15 );
	}
}
