/** An icon of the set, with a search. */
import { BaseControl, Button, Popover, SearchControl } from '@wordpress/components';
import { useMemo, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { useSections } from './data';
import { svg } from './util';

export default function IconField( { id, label, help, value, onChange } ) {
	const { data } = useSections();
	const [ anchor, setAnchor ] = useState( null );
	const [ find, setFind ] = useState( '' );
	const groups = useMemo( () => {
		const q = find.trim().toLowerCase();
		return ( data?.icons || [] )
			.map( ( g ) => ( { ...g, names: Object.keys( g.icons ).filter( ( n ) => ! q || n.includes( q ) || g.label.toLowerCase().includes( q ) ) } ) )
			.filter( ( g ) => g.names.length );
	}, [ data, find ] );
	const body = data?.iconMap[ value ];
	return (
		<BaseControl __nextHasNoMarginBottom help={ help }>
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			<div className="flx-sec-linkfield__row">
				<Button id={ id } variant="secondary" onClick={ ( e ) => setAnchor( anchor ? null : e.currentTarget ) } aria-expanded={ !! anchor } aria-label={ label + ': ' + ( value || __( 'none', 'flx-blocks' ) ) }>
					{ body && svg( body, 22 ) }
					<span>{ value || __( 'Choose an icon', 'flx-blocks' ) }</span>
				</Button>
				{ value && <Button icon="no-alt" label={ __( 'Remove the icon', 'flx-blocks' ) } onClick={ () => onChange( undefined ) } /> }
			</div>
			{ anchor && (
				<Popover anchor={ anchor } placement="left-start" onClose={ () => setAnchor( null ) } focusOnMount="firstElement">
					<div className="flx-sec-icons">
						<SearchControl __nextHasNoMarginBottom label={ __( 'Find an icon', 'flx-blocks' ) } placeholder={ __( 'Find an icon', 'flx-blocks' ) } value={ find } onChange={ setFind } />
						{ ! groups.length && <p>{ __( 'No icon with this name.', 'flx-blocks' ) }</p> }
						{ groups.map( ( g ) => (
							<div key={ g.label } role="group" aria-label={ g.label }>
								<h3>{ g.label }</h3>
								<div className="flx-sec-icons__grid">
									{ g.names.map( ( name ) => (
										<Button
											key={ name }
											label={ name }
											isPressed={ name === value }
											onClick={ () => {
												onChange( name );
												setAnchor( null );
											} }
										>
											{ svg( g.icons[ name ], 24 ) }
										</Button>
									) ) }
								</div>
							</div>
						) ) }
					</div>
				</Popover>
			) }
		</BaseControl>
	);
}
