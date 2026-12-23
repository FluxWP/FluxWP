<?php
/**
 * The dynamic blocks: registers each one and loads its class only when the block is rendered.
 *
 * @package FLX_Blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Every block with its own class: name without `flx/` => class, folder in build/blocks/. The order is the registration order.
 *
 * @return array<string, array{0: class-string, 1: string}>
 */
function flxbk_blocks(): array {
	$blocks = array(
		'rowlayout'                => array( 'Flx_Blocks_Rowlayout_Block', 'rowlayout' ),
		'column'                   => array( 'Flx_Blocks_Column_Block', 'column' ),
		'accordion'                => array( 'Flx_Blocks_Accordion_Block', 'accordion' ),
		'advancedgallery'          => array( 'Flx_Blocks_Advancedgallery_Block', 'advancedgallery' ),
		'advancedbtn'              => array( 'Flx_Blocks_Advancedbtn_Block', 'advancedbtn' ),
		'singlebtn'                => array( 'Flx_Blocks_Singlebtn_Block', 'singlebtn' ),
		'advancedheading'          => array( 'Flx_Blocks_Advancedheading_Block', 'advancedheading' ),
		'countdown'                => array( 'Flx_Blocks_Countdown_Block', 'countdown' ),
		'countup'                  => array( 'Flx_Blocks_Countup_Block', 'countup' ),
		'form'                     => array( 'Flx_Blocks_Form_Block', 'form' ),
		'googlemaps'               => array( 'Flx_Blocks_Googlemaps_Block', 'googlemaps' ),
		'icon'                     => array( 'Flx_Blocks_Icon_Block', 'icon' ),
		'single-icon'              => array( 'Flx_Blocks_Single_Icon_Block', 'single-icon' ),
		'iconlist'                 => array( 'Flx_Blocks_Iconlist_Block', 'iconlist' ),
		'listitem'                 => array( 'Flx_Blocks_Listitem_Block', 'listitem' ),
		'infobox'                  => array( 'Flx_Blocks_Infobox_Block', 'infobox' ),
		'image'                    => array( 'Flx_Blocks_Image_Block', 'image' ),
		'lottie'                   => array( 'Flx_Blocks_Lottie_Block', 'lottie' ),
		'identity'                 => array( 'Flx_Blocks_Identity_Block', 'identity' ),
		'posts'                    => array( 'Flx_Blocks_Posts_Block', 'posts' ),
		'progress-bar'             => array( 'Flx_Blocks_Progress_Bar_Block', 'progress-bar' ),
		'search'                   => array( 'Flx_Blocks_Search_Block', 'search' ),
		'show-more'                => array( 'Flx_Blocks_Show_More_Block', 'show-more' ),
		'spacer'                   => array( 'Flx_Blocks_Spacer_Block', 'spacer' ),
		'table'                    => array( 'Flx_Blocks_Table_Block', 'table' ),
		'table-data'               => array( 'Flx_Blocks_Table_Data_Block', 'table/children/data' ),
		'table-row'                => array( 'Flx_Blocks_Table_Row_Block', 'table/children/row' ),
		'tableofcontents'          => array( 'Flx_Blocks_Tableofcontents_Block', 'tableofcontents' ),
		'tabs'                     => array( 'Flx_Blocks_Tabs_Block', 'tabs' ),
		'testimonials'             => array( 'Flx_Blocks_Testimonials_Block', 'testimonials' ),
		'testimonial'              => array( 'Flx_Blocks_Testimonial_Block', 'testimonial' ),
		'navigation'               => array( 'Flx_Blocks_Navigation_Block', 'navigation' ),
		'navigation-link'          => array( 'Flx_Blocks_Navigation_Link_Block', 'navigation-link' ),
		'header'                   => array( 'Flx_Blocks_Header_Block', 'header' ),
		'videopopup'               => array( 'Flx_Blocks_Videopopup_Block', 'videopopup' ),
		'vector'                   => array( 'Flx_Blocks_Vector_Block', 'vector' ),
		'advanced-form'            => array( 'Flx_Blocks_Advanced_Form_Block', 'advanced-form' ),
		'advanced-form-text'       => array( 'Flx_Blocks_Text_Input_Block', 'advanced-form/fields/text' ),
		'advanced-form-textarea'   => array( 'Flx_Blocks_Textarea_Input_Block', 'advanced-form/fields/textarea' ),
		'advanced-form-email'      => array( 'Flx_Blocks_Email_Input_Block', 'advanced-form/fields/email' ),
		'advanced-form-number'     => array( 'Flx_Blocks_Number_Input_Block', 'advanced-form/fields/number' ),
		'advanced-form-hidden'     => array( 'Flx_Blocks_Hidden_Input_Block', 'advanced-form/fields/hidden' ),
		'advanced-form-date'       => array( 'Flx_Blocks_Date_Input_Block', 'advanced-form/fields/date' ),
		'advanced-form-time'       => array( 'Flx_Blocks_Time_Input_Block', 'advanced-form/fields/time' ),
		'advanced-form-telephone'  => array( 'Flx_Blocks_Telephone_Input_Block', 'advanced-form/fields/telephone' ),
		'advanced-form-file'       => array( 'Flx_Blocks_File_Block', 'advanced-form/fields/file' ),
		'advanced-form-radio'      => array( 'Flx_Blocks_Radio_Block', 'advanced-form/fields/radio' ),
		'advanced-form-select'     => array( 'Flx_Blocks_Select_Block', 'advanced-form/fields/select' ),
		'advanced-form-checkbox'   => array( 'Flx_Blocks_Checkbox_Block', 'advanced-form/fields/checkbox' ),
		'advanced-form-captcha'    => array( 'Flx_Blocks_Captcha_Block', 'advanced-form/fields/captcha' ),
		'advanced-form-accept'     => array( 'Flx_Blocks_Accept_Block', 'advanced-form/fields/accept' ),
		'advanced-form-submit'     => array( 'Flx_Blocks_Submit_Block', 'advanced-form/fields/submit' ),
		'header-container-desktop' => array( 'Flx_Blocks_Header_Container_Desktop_Block', 'header/children/container-desktop' ),
		'header-container-tablet'  => array( 'Flx_Blocks_Header_Container_Tablet_Block', 'header/children/container-tablet' ),
		'header-section'           => array( 'Flx_Blocks_Header_Section_Block', 'header/children/section' ),
		'header-row'               => array( 'Flx_Blocks_Header_Row_Block', 'header/children/row' ),
		'header-column'            => array( 'Flx_Blocks_Header_Column_Block', 'header/children/column' ),
		'off-canvas'               => array( 'Flx_Blocks_Off_Canvas_Block', 'header/children/off-canvas' ),
		'off-canvas-trigger'       => array( 'Flx_Blocks_Off_Canvas_Trigger_Block', 'header/children/off-canvas-trigger' ),
	);
	// The video popup block came here from an older separate plugin; that plugin registers it itself.
	if ( defined( 'KBP_VERSION' ) && version_compare( KBP_VERSION, '2.6.0', '<=' ) ) {
		unset( $blocks['videopopup'] );
	}
	return $blocks;
}

/** Registers the blocks. */
function flxbk_register_blocks(): void {
	foreach ( flxbk_blocks() as $name => list( $class, $folder ) ) {
		$args = array(
			'render_callback' => static fn( $attributes, $content, $block ) => $class::get_instance()->render_css( $attributes, $content, $block ),
		);
		if ( $folder === $name ) { // An inner block shares its parent's script and style.
			$args['editor_script'] = 'flx-blocks-' . $name;
			$args['editor_style']  = 'flx-blocks-' . $name;
		}
		register_block_type( FLXBK_PATH . 'build/blocks/' . $folder . '/block.json', $args );
	}
}
add_action( 'init', 'flxbk_register_blocks', 20 );

/**
 * Blocks whose CSS is built in the page head: block name => class.
 *
 * @param array<string, string> $classes Classes so far.
 * @return array<string, string>
 */
function flxbk_blocks_with_post_css( $classes ) {
	foreach ( flxbk_blocks() as $name => list( $class, $folder ) ) {
		if ( ! str_starts_with( $folder, 'table/' ) ) { // A table prints the CSS of its rows and cells with them.
			$classes[ 'flx/' . $name ] ??= $class;
		}
	}
	return $classes;
}
add_filter( 'flxbk_blocks_to_generate_post_css', 'flxbk_blocks_with_post_css' );

// Somebody without unfiltered_html may not save a Lottie block that loads a file from another site.
add_filter(
	'wp_insert_post_data',
	static function ( $data ) {
		$content = is_array( $data ) ? ( $data['post_content'] ?? '' ) : '';
		return is_string( $content ) && str_contains( $content, 'wp:flx/lottie' ) ? Flx_Blocks_Lottie_Block::get_instance()->strip_external_urls_on_save( $data ) : $data;
	}
);

// Rank Math's list of table of contents plugins.
add_filter(
	'rank_math/researches/toc_plugins',
	static function ( $plugins ) {
		$plugins['flx-blocks/flx-blocks.php'] = 'Flux Block Editor';
		return $plugins;
	}
);
