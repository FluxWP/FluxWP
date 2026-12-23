/** A link: a page of the site (kept by its ID, so a new address never breaks it) or an address. */
import apiFetch from '@wordpress/api-fetch';
import { BaseControl, Button, Popover, TextControl, ToggleControl } from '@wordpress/components';
import { __experimentalLinkControl as LinkControl } from '@wordpress/block-editor';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { plain } from './util';

const pages = new Map();
const pageOf = ( id ) => {
	if ( ! pages.has( id ) ) {
		pages.set(
			id,
			apiFetch( { path: `/wp/v2/search?include=${ id }&_fields=id,title,url&per_page=1` } ).then(
				( rows ) => rows[ 0 ] || null,
				() => null
			)
		);
	}
	return pages.get( id );
};

const usePage = ( id ) => {
	const [ page, setPage ] = useState();
	useEffect( () => {
		let on = true;
		setPage( undefined );
		if ( id ) {
			pageOf( id ).then( ( p ) => on && setPage( p ) );
		}
		return () => ( on = false );
	}, [ id ] );
	return page;
};

export default function LinkField( { id, label, help, value = {}, onChange } ) {
	const [ anchor, setAnchor ] = useState( null );
	const page = usePage( value.page );
	const change = ( next ) => {
		const v = { ...value, ...next };
		Object.keys( v ).forEach( ( k ) => ( v[ k ] === undefined || v[ k ] === '' || v[ k ] === false ) && delete v[ k ] );
		onChange( Object.keys( v ).length ? v : undefined );
	};
	const pick = ( next ) => {
		const ofSite = next.id && next.kind !== 'taxonomy' && next.kind !== 'custom' && next.type !== 'URL' && Number( next.id );
		if ( ofSite ) {
			pages.set( ofSite, Promise.resolve( { id: ofSite, title: next.title, url: next.url } ) );
		}
		change( {
			page: ofSite || undefined,
			url: ofSite ? undefined : next.url,
			label: value.label || ( next.title && next.title !== next.url ? plain( next.title ) : value.label ),
		} );
		setAnchor( null );
	};
	let where = value.url || '';
	if ( value.page ) {
		where = page === null ? __( 'This page is not there any more, or is not public.', 'flx-blocks' ) : page?.title || `#${ value.page }`;
	}
	return (
		<BaseControl __nextHasNoMarginBottom help={ help } className="flx-sec-linkfield">
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			<div className="flx-sec-linkfield__row">
				<Button
					id={ id }
					variant="secondary"
					className={ 'flx-sec-linkfield__where' + ( value.page && page === null ? ' is-bad' : '' ) }
					icon="admin-links"
					onClick={ ( e ) => setAnchor( anchor ? null : e.currentTarget ) }
					aria-expanded={ !! anchor }
					aria-label={ label + ': ' + ( where || __( 'choose a page or address', 'flx-blocks' ) ) }
				>
					<span>{ where || __( 'Choose a page or address', 'flx-blocks' ) }</span>
				</Button>
				{ where && <Button icon="no-alt" label={ __( 'Remove the link', 'flx-blocks' ) } onClick={ () => onChange( undefined ) } /> }
			</div>
			{ where && (
				<>
					<TextControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Words of the link', 'flx-blocks' ) }
						value={ value.label || '' }
						maxLength={ 80 }
						onChange={ ( v ) => change( { label: v } ) }
					/>
					<ToggleControl __nextHasNoMarginBottom label={ __( 'Open in a new tab', 'flx-blocks' ) } checked={ !! value.newTab } onChange={ ( v ) => change( { newTab: v } ) } />
				</>
			) }
			{ anchor && (
				<Popover anchor={ anchor } placement="left-start" onClose={ () => setAnchor( null ) } focusOnMount="firstElement">
					<div className="flx-sec-link">
						<LinkControl value={ value.url ? { url: value.url } : undefined } settings={ [] } onChange={ pick } forceIsEditingLink suggestionsQuery={ { type: 'post' } } />
					</div>
				</Popover>
			) }
		</BaseControl>
	);
}
