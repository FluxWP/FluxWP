/** A list of items: open one at a time, drag or move with buttons, copy, delete. */
import { Button, DropdownMenu, MenuGroup, MenuItem } from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';
import { speak } from '@wordpress/a11y';
import { __, sprintf } from '@wordpress/i18n';
import { Fields } from './fields';
import { mistakes, nameOf } from './util';

const move = ( rows, from, to ) => {
	const next = [ ...rows ];
	next.splice( to, 0, next.splice( from, 1 )[ 0 ] );
	return next;
};

export default function ListField( { field, value, onChange, path, wanted, look, all } ) {
	const rows = Array.isArray( value ) ? value : [];
	const [ open, setOpen ] = useState( -1 );
	const [ drag, setDrag ] = useState( null );
	const box = useRef();
	const full = rows.length >= field.max;

	// A click in the preview on "items.2.title" opens the third item.
	useEffect( () => {
		if ( wanted?.path?.startsWith( path + '.' ) ) {
			const n = parseInt( wanted.path.slice( path.length + 1 ), 10 );
			if ( n < rows.length ) {
				setOpen( n );
			}
		}
	}, [ wanted?.n ] );

	const change = ( i, row ) => onChange( rows.map( ( r, n ) => ( n === i ? row : r ) ) );
	const go = ( from, to ) => {
		if ( to < 0 || to >= rows.length || to === from ) {
			return;
		}
		onChange( move( rows, from, to ) );
		setOpen( open === from ? to : -1 );
		/* translators: 1: "Card", 2: number. */
		speak( sprintf( __( '%1$s moved to place %2$d.', 'flx-blocks' ), field.item, to + 1 ) );
	};
	const add = () => {
		onChange( [ ...rows, {} ] );
		setOpen( rows.length );
		// The new item's first field, once it is there.
		setTimeout( () => box.current?.querySelector( '.is-open input, .is-open textarea, .is-open [contenteditable], .is-open .flx-sec-item__body button' )?.focus(), 60 );
	};
	const remove = ( i ) => {
		onChange( rows.filter( ( r, n ) => n !== i ) );
		setOpen( -1 );
		/* translators: %s: "Card". */
		speak( sprintf( __( '%s deleted.', 'flx-blocks' ), field.item ) );
		setTimeout( () => box.current?.querySelectorAll( '.flx-sec-item__name' )[ Math.max( 0, i - 1 ) ]?.focus(), 60 );
	};

	return (
		<fieldset className="flx-sec-list" ref={ box }>
			<legend>
				{ field.label } <small>{ rows.length }</small>
			</legend>
			{ field.help && <p className="flx-sec-help">{ field.help }</p> }
			<ol>
				{ rows.map( ( row, i ) => {
					const name = nameOf( field.fields, row ) || `${ field.item } ${ i + 1 }`;
					const bad = mistakes( field.fields, row, look, { ...all, ...field.fields } );
					return (
						<li
							key={ i }
							className={ 'flx-sec-item' + ( open === i ? ' is-open' : '' ) + ( drag?.over === i && drag.from !== i ? ( drag.from < i ? ' is-after' : ' is-before' ) : '' ) + ( drag?.from === i ? ' is-dragged' : '' ) }
							onDragOver={ ( e ) => {
								if ( drag ) {
									e.preventDefault();
									if ( drag.over !== i ) {
										setDrag( { ...drag, over: i } );
									}
								}
							} }
							onDrop={ ( e ) => {
								if ( drag ) {
									e.preventDefault();
									e.stopPropagation();
									go( drag.from, i );
									setDrag( null );
								}
							} }
						>
							<div className="flx-sec-item__head">
								<span
									className="flx-sec-item__grip"
									draggable
									aria-hidden="true"
									onDragStart={ ( e ) => {
										e.stopPropagation();
										e.dataTransfer.effectAllowed = 'move';
										e.dataTransfer.setData( 'text/plain', '' );
										e.dataTransfer.setDragImage( e.currentTarget.parentElement, 12, 18 );
										setDrag( { from: i, over: i } );
									} }
									onDragEnd={ () => setDrag( null ) }
								>
									⠿
								</span>
								<Button className="flx-sec-item__name" aria-expanded={ open === i } onClick={ () => setOpen( open === i ? -1 : i ) }>
									<span>{ name }</span>
									{ bad > 0 && (
										<b className="flx-sec-bad" title={ __( 'Something is missing or too long', 'flx-blocks' ) }>
											!
										</b>
									) }
								</Button>
								<DropdownMenu
									icon="ellipsis"
									/* translators: %s: name of an item. */
									label={ sprintf( __( 'Actions for %s', 'flx-blocks' ), name ) }
									toggleProps={ { size: 'small' } }
								>
									{ ( { onClose } ) => {
										const act = ( fn ) => () => {
											fn();
											onClose();
										};
										return (
											<>
												<MenuGroup>
													<MenuItem icon="arrow-up-alt2" disabled={ i === 0 } onClick={ act( () => go( i, i - 1 ) ) }>
														{ __( 'Move up', 'flx-blocks' ) }
													</MenuItem>
													<MenuItem icon="arrow-down-alt2" disabled={ i === rows.length - 1 } onClick={ act( () => go( i, i + 1 ) ) }>
														{ __( 'Move down', 'flx-blocks' ) }
													</MenuItem>
													<MenuItem icon="admin-page" disabled={ full } onClick={ act( () => onChange( [ ...rows.slice( 0, i + 1 ), JSON.parse( JSON.stringify( row ) ), ...rows.slice( i + 1 ) ] ) ) }>
														{ __( 'Duplicate', 'flx-blocks' ) }
													</MenuItem>
												</MenuGroup>
												<MenuGroup>
													<MenuItem icon="trash" isDestructive disabled={ rows.length <= field.min } onClick={ act( () => remove( i ) ) }>
														{ __( 'Delete', 'flx-blocks' ) }
													</MenuItem>
												</MenuGroup>
											</>
										);
									} }
								</DropdownMenu>
							</div>
							{ open === i && (
								<div className="flx-sec-item__body">
									<Fields fields={ field.fields } data={ row } onChange={ ( next ) => change( i, next ) } path={ `${ path }.${ i }.` } wanted={ wanted } look={ look } all={ { ...all, ...field.fields } } />
								</div>
							) }
						</li>
					);
				} ) }
			</ol>
			<Button variant="secondary" onClick={ add } disabled={ full } accessibleWhenDisabled className="flx-sec-list__add">
				{ full
					? /* translators: %d: number. */
					  sprintf( __( 'At most %d', 'flx-blocks' ), field.max )
					: /* translators: %s: "Card". */
					  sprintf( __( 'Add: %s', 'flx-blocks' ), field.item ) }
			</Button>
		</fieldset>
	);
}
