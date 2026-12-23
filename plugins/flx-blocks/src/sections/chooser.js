/** List to pick from: sections, or a ready page (a row of sections). */
import { Button, Modal, Notice, SearchControl, Spinner } from '@wordpress/components';
import { createBlock, parse } from '@wordpress/blocks';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { retry, useSections } from './data';
import { svg } from './util';

/** A new section with the sample of its type, so there is something to see and to write over. */
export const sectionBlock = ( type, sample = true ) => createBlock( 'flx/section', { type: type.slug, look: type.looks[ 0 ].key, tone: type.tones[ 0 ].key, align: 'full', ...( sample ? { data: JSON.parse( JSON.stringify( type.example ) ) } : {} ) } );

export function Chooser( { onPick, start = 'sections' } ) {
	const { data, error } = useSections();
	const [ tab, setTab ] = useState( start );
	const [ find, setFind ] = useState( '' );
	if ( error ) {
		return (
			<Notice status="error" isDismissible={ false } actions={ [ { label: __( 'Try again', 'flx-blocks' ), onClick: retry } ] }>
				{ __( 'The sections could not be loaded.', 'flx-blocks' ) }
			</Notice>
		);
	}
	if ( ! data ) {
		return <Spinner />;
	}
	const q = find.trim().toLocaleLowerCase();
	const hit = ( t ) => ! q || [ t.title, t.description, ...( t.keywords || [] ) ].join( ' ' ).toLocaleLowerCase().includes( q );
	const groups = [ 'intro', 'content', 'trust', 'action' ].map( ( g ) => data.types.filter( ( t ) => t.category === g && hit( t ) ) ).filter( ( g ) => g.length );
	return (
		<div className="flx-sec-chooser">
			<div className="flx-sec-tabs" role="tablist">
				{ [
					[ 'sections', __( 'Sections', 'flx-blocks' ) ],
					[ 'pages', __( 'Ready pages', 'flx-blocks' ) ],
				].map( ( [ key, label ] ) => (
					<button key={ key } type="button" role="tab" aria-selected={ tab === key } onClick={ () => setTab( key ) }>
						{ label }
					</button>
				) ) }
			</div>
			{ tab === 'sections' && (
				<>
					<SearchControl __nextHasNoMarginBottom label={ __( 'Find a section', 'flx-blocks' ) } placeholder={ __( 'Find a section', 'flx-blocks' ) } value={ find } onChange={ setFind } />
					{ ! groups.length && <p>{ __( 'No section with these words.', 'flx-blocks' ) }</p> }
					{ groups.map( ( types ) => (
						<div key={ types[ 0 ].category } className="flx-sec-chooser__grid">
							{ types.map( ( t ) => (
								<Button key={ t.slug } className="flx-sec-chooser__item" onClick={ () => onPick( [ sectionBlock( t ) ] ) }>
									{ svg( data.iconMap[ t.icon ] || '', 26 ) }
									<span>
										<strong>{ t.title }</strong>
										<small>{ t.description }</small>
									</span>
								</Button>
							) ) }
						</div>
					) ) }
				</>
			) }
			{ tab === 'pages' && (
				<div className="flx-sec-chooser__grid">
					{ data.pages.map( ( p ) => (
						<Button key={ p.slug } className="flx-sec-chooser__item" onClick={ () => onPick( parse( p.content ) ) }>
							{ svg( data.iconMap[ p.icon ] || '', 26 ) }
							<span>
								<strong>{ p.title }</strong>
								<small>{ p.parts.join( ' · ' ) }</small>
							</span>
						</Button>
					) ) }
				</div>
			) }
		</div>
	);
}

export const ChooserModal = ( { onPick, onClose, start } ) => (
	<Modal title={ start === 'pages' ? __( 'Start with a ready page', 'flx-blocks' ) : __( 'Add a section', 'flx-blocks' ) } onRequestClose={ onClose } size="large">
		<Chooser
			start={ start }
			onPick={ ( blocks ) => {
				onPick( blocks );
				onClose();
			} }
		/>
	</Modal>
);
