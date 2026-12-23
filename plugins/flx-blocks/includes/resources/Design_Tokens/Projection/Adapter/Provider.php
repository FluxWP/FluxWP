<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Design_Tokens\Projection\Adapter;

use FluxWP\Blocks\Design_Tokens\Projection\Adapter\Contracts\Adapter_Interface;
use FluxWP\Blocks\Design_Tokens\Registry\Token_Registry;
use FluxWP\Blocks\Core\Provider as Provider_Contract;

/**
 * Registers the per-block adapter projector and wires it into KB's render path.
 *
 * KB emits `flxbk_block_default_attributes` while assembling a block's attributes (passing the
 * block name), the same seam the block-preset projector uses. Running the adapter there — after the
 * preset overlay (priority 20 vs 10) — lets it rewrite the values a block's attributes cannot express
 * as a clean token/variable reference. The projector looks the adapter up by block at render time, so a
 * block with no adapter is a no-op.
 *
 */
final class Provider extends Provider_Contract {

	/**
	 * The adapter classes registered against the Token Registry, resolved from the container so an adapter
	 * can take the Registry or Resolver as a dependency. A Flux Block Editor block whose attributes cannot be
	 * expressed as a clean token/variable reference lists its adapter here.
	 *
	 *
	 * @var class-string<Adapter_Interface>[]
	 */
	private const ADAPTERS = [
		Icon_Size_Adapter::class,
	];

	/**
	 * @inheritDoc
	 *
	 */
	public function register(): void {
		$this->container->singleton( Projector::class );

		// Register the adapters when the registry is first asked for — after the token declarations and the
		// baseline guard, so an adapter that depends on declared tokens sees a populated registry. The
		// filter below then looks each adapter up by block.
		$this->container->after(
			Token_Registry::class,
			function (): void {
				if ( did_action( 'init' ) ) {
					$this->register_adapters();
				} else {
					add_action( 'init', [ $this, 'register_adapters' ], 0 );
				}
			}
		);

		add_filter(
			'flxbk_block_default_attributes',
			$this->container->callback( Projector::class, 'apply' ),
			20,
			2
		);
	}

	/**
	 * Register the declared adapters against the Token Registry.
	 *
	 *
	 * @return void
	 */
	public function register_adapters(): void {
		/** @var Token_Registry $registry */
		$registry = $this->container->get( Token_Registry::class );

		foreach ( self::ADAPTERS as $adapter ) {
			/** @var Adapter_Interface $instance */
			$instance = $this->container->get( $adapter );
			$registry->register_adapter( $instance );
		}
	}
}
