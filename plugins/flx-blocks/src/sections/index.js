/**
 * Editor of the page sections (flx/section). Its own bundle: tools/sections-build.mjs.
 */
import { InnerBlocks } from '@wordpress/block-editor';
import { registerBlockType } from '@wordpress/blocks';
import { addFilter } from '@wordpress/hooks';
import { registerPlugin } from '@wordpress/plugins';
import Edit from './edit';
import Panel from './panel';
import { svg } from './util';
import './editor.css';

const icons = window.flxSections?.icons || {};

// The types come from PHP as variations; an icon cannot travel that way.
addFilter( 'blocks.registerBlockType', 'flx/section-icons', ( settings, name ) =>
	name === 'flx/section' && settings.variations
		? {
				...settings,
				variations: settings.variations.map( ( v ) => ( {
					...v,
					icon: icons[ v.name ] ? svg( icons[ v.name ] ) : v.icon,
					isActive: ( a, b ) => a.type === b.type,
				} ) ),
		  }
		: settings
);

registerBlockType( 'flx/section', {
	icon: 'layout',
	edit: Edit,
	save: () => <InnerBlocks.Content />,
	__experimentalLabel: ( { type, data }, { context } ) => ( context === 'list-view' || context === 'accessibility' ) && ( data?.heading || undefined ),
} );

registerPlugin( 'flx-sections', { render: Panel, icon: 'layout' } );
