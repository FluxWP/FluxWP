/** "Page sections" in the page settings: add a section, or start with a ready page. */
import { Button } from '@wordpress/components';
import { PluginDocumentSettingPanel } from '@wordpress/editor';
import { useDispatch, useSelect } from '@wordpress/data';
import { useState } from '@wordpress/element';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { __ } from '@wordpress/i18n';
import { ChooserModal } from './chooser';

export default function Panel() {
	const [ start, setStart ] = useState( '' );
	const { insertBlocks, resetBlocks } = useDispatch( blockEditorStore );
	const { root, count, empty, show } = useSelect( ( select ) => {
		const { getBlocksByName, getBlockOrder, getBlock } = select( blockEditorStore );
		const type = select( 'core/editor' ).getCurrentPostType();
		const content = getBlocksByName?.( 'core/post-content' )?.[ 0 ] || '';
		const order = getBlockOrder( content );
		const only = order.length === 1 ? getBlock( order[ 0 ] ) : null;
		return {
			root: content,
			count: order.length,
			empty: ! order.length || ( only?.name === 'core/paragraph' && ! String( only.attributes.content || '' ).length ),
			show: !! type && ! [ 'wp_template', 'wp_template_part', 'wp_block', 'wp_navigation' ].includes( type ),
		};
	}, [] );
	if ( ! show || ! PluginDocumentSettingPanel ) {
		return null;
	}
	const add = ( blocks ) => {
		if ( empty && ! root ) {
			resetBlocks( blocks );
		} else {
			insertBlocks( blocks, count, root || undefined, true );
		}
	};
	return (
		<PluginDocumentSettingPanel name="flx-sections" title={ __( 'Page sections', 'flx-blocks' ) } className="flx-sec-panel">
			<p>{ __( 'Build the page from ready designed sections; you only fill in words and pictures.', 'flx-blocks' ) }</p>
			<div className="flx-sec-panel__row">
				<Button variant={ empty ? 'secondary' : 'primary' } onClick={ () => setStart( 'sections' ) }>
					{ __( 'Add a section', 'flx-blocks' ) }
				</Button>
				{ empty && (
					<Button variant="primary" onClick={ () => setStart( 'pages' ) }>
						{ __( 'Ready page', 'flx-blocks' ) }
					</Button>
				) }
			</div>
			{ start && <ChooserModal start={ start } onPick={ add } onClose={ () => setStart( '' ) } /> }
		</PluginDocumentSettingPanel>
	);
}
