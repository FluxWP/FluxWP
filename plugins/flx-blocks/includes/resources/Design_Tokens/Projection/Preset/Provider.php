<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Design_Tokens\Projection\Preset;

use FluxWP\Blocks\Design_Tokens\Projection\Css_Projectors;
use FluxWP\Blocks\Design_Tokens\Projection\Provider as Projection_Provider;
use FluxWP\Blocks\Core\Provider as Provider_Contract;

/**
 * Registers the selectable-preset projector: binds the builder and projector as singletons, then wires
 * the projector's enqueue methods to the same hooks the CSS-variable projector uses, so the preset
 * overrides ship alongside the token vars on the front end and in the editor.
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

		// Front end: append after the token vars (KB enqueues the handle at 90; the Css_Var projector at 100),
		// so a preset override always follows the base token vars in source order and wins by cascade.
		add_action( 'wp_enqueue_scripts', $this->container->callback( Projector::class, 'enqueue_front_end' ), 110 );

		// Editor: append at admin_init priority 10, after the editor-styles handle is registered and after the
		// Css_Var projector (priority 5), so the preset CSS follows the token vars on the same handle.
		add_action( 'admin_init', Projection_Provider::in_editor( $this->container->callback( Projector::class, 'enqueue_editor' ) ), 10 );
	}
}
