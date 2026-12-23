<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Site_Styles;

use Flx_Blocks_Advancedbtn_Block;
use Flx_Blocks_Advancedheading_Block;
use Flx_Blocks_Column_Block;
use Flx_Blocks_Countdown_Block;
use Flx_Blocks_Countup_Block;
use Flx_Blocks_Icon_Block;
use Flx_Blocks_Infobox_Block;
use Flx_Blocks_Posts_Block;
use Flx_Blocks_Progress_Bar_Block;
use Flx_Blocks_Rowlayout_Block;
use Flx_Blocks_Show_More_Block;
use Flx_Blocks_Single_Icon_Block;
use Flx_Blocks_Singlebtn_Block;
use Flx_Blocks_Spacer_Block;
use Flx_Blocks_Table_Block;
use Flx_Blocks_Tableofcontents_Block;
use Flx_Blocks_Testimonial_Block;
use Flx_Blocks_Testimonials_Block;
use FluxWP\Blocks\Core\Provider;

/**
 * Site-level block styles in the Flux theme's FSE mode: Global Styles values
 * that every instance of a supported block follows unless it sets its own.
 *
 */
final class Site_Styles_Provider extends Provider {

	/**
	 *
	 * @inheritDoc
	 */
	public function register(): void {
		$this->container->singleton(
			Supported_Blocks::class,
			static function (): Supported_Blocks {
				return new Supported_Blocks(
					[
						'flx/advancedbtn'     => Flx_Blocks_Advancedbtn_Block::class,
						'flx/singlebtn'       => Flx_Blocks_Singlebtn_Block::class,
						'flx/icon'            => Flx_Blocks_Icon_Block::class,
						'flx/single-icon'     => Flx_Blocks_Single_Icon_Block::class,
						'flx/spacer'          => Flx_Blocks_Spacer_Block::class,
						'flx/show-more'       => Flx_Blocks_Show_More_Block::class,
						'flx/column'          => Flx_Blocks_Column_Block::class,
						'flx/rowlayout'       => Flx_Blocks_Rowlayout_Block::class,
						'flx/countup'         => Flx_Blocks_Countup_Block::class,
						'flx/infobox'         => Flx_Blocks_Infobox_Block::class,
						'flx/countdown'       => Flx_Blocks_Countdown_Block::class,
						'flx/table'           => Flx_Blocks_Table_Block::class,
						'flx/posts'           => Flx_Blocks_Posts_Block::class,
						'flx/progress-bar'    => Flx_Blocks_Progress_Bar_Block::class,
						'flx/testimonials'    => Flx_Blocks_Testimonials_Block::class,
						'flx/testimonial'     => Flx_Blocks_Testimonial_Block::class,
						'flx/tableofcontents' => Flx_Blocks_Tableofcontents_Block::class,
						'flx/advancedheading' => Flx_Blocks_Advancedheading_Block::class,
					]
				);
			}
		);
		$this->container->singleton( Store::class, Store::class );
		$this->container->singleton( Overlay::class, Overlay::class );

		// On init, so a plugin that filters the mode or the blocks has loaded.
		add_action(
			'init',
			function (): void {
				/** @var Overlay $overlay */
				$overlay = $this->container->get( Overlay::class );
				foreach ( array_keys( $overlay->hooks() ) as $hook ) {
					add_filter( $hook, $this->container->callback( Overlay::class, 'filter_render_attributes' ) );
				}
			},
			1
		);

		// After Flux's instance rules (priority 180), so site rules win ties with parent block rules.
		$this->container->singleton( Site_Rules::class, Site_Rules::class );
		add_action( 'wp_enqueue_scripts', $this->container->callback( Site_Rules::class, 'enqueue' ), 190 );

		$this->container->singleton( Fse_Stylesheets::class, Fse_Stylesheets::class );
		add_filter( 'style_loader_src', $this->container->callback( Fse_Stylesheets::class, 'filter_src' ) );

		$this->container->singleton( Block_Supports::class, Block_Supports::class );
		add_filter( 'block_type_metadata', $this->container->callback( Block_Supports::class, 'filter_metadata' ) );

		// After Editor_Assets enqueues the early filters script (priority 10).
		$this->container->singleton( Editor_Params::class, Editor_Params::class );
		add_action( 'enqueue_block_editor_assets', $this->container->callback( Editor_Params::class, 'add_script_data' ), 11 );

		$this->container->singleton( User_Data_Filter::class, User_Data_Filter::class );
		add_filter( 'wp_theme_json_data_user', $this->container->callback( User_Data_Filter::class, 'filter' ) );

		// Around core's Global Styles (priority 9) and post (10) KSES filters.
		$this->container->singleton( Kses_Keeper::class, Kses_Keeper::class );
		foreach ( [ 'content_save_pre', 'content_filtered_save_pre' ] as $hook ) {
			add_filter( $hook, $this->container->callback( Kses_Keeper::class, 'capture' ), 8 );
			add_filter( $hook, $this->container->callback( Kses_Keeper::class, 'restore' ), 11 );
		}
	}
}
