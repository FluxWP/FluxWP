import { RawHTML } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/** An icon of the section set, from its SVG content. */
export const svg = ( body, size = 24 ) => (
	<svg
		viewBox="0 0 24 24"
		width={ size }
		height={ size }
		fill="none"
		stroke="currentColor"
		strokeWidth="1.8"
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true"
		focusable="false"
		className="flx-sec-ic"
		dangerouslySetInnerHTML={ { __html: body } }
	/>
);

/** The words of a rich text. The parsed document is never shown: nothing in it runs or loads. */
export const plain = ( html ) =>
	new window.DOMParser().parseFromString( String( html ?? '' ).replace( /<br\s*\/?>/gi, ' ' ), 'text/html' ).body.textContent.trim();

/** Is the field shown? `when` names another field (or "look") and the values it must have. */
export function visible( field, data, look, all ) {
	return Object.entries( field.when || {} ).every( ( [ on, wants ] ) => {
		const value = on === 'look' && ! all[ on ] ? look : data[ on ] ?? all[ on ]?.default ?? '';
		return ( Array.isArray( wants ) ? wants : [ wants ] ).some( ( w ) => w === value || String( w ) === String( value ) );
	} );
}

export const isEmpty = ( v ) =>
	v === undefined || v === null || v === '' || ( Array.isArray( v ) && ! v.length ) || ( typeof v === 'object' && ! Array.isArray( v ) && ! Object.keys( v ).length );

/** Without the key when the value is empty, so the page keeps only what was filled in. */
export function put( data, key, value, field ) {
	const next = { ...data };
	if ( isEmpty( value ) && ! ( value === '' && field?.default ) ) {
		delete next[ key ];
	} else {
		next[ key ] = value;
	}
	return next;
}

/** What is wrong with a value, in words; '' when nothing. */
export function mistake( field, value ) {
	if ( field.required && isEmpty( value ) ) {
		return __( 'This field is required.', 'flx-blocks' );
	}
	const length = [ 'text', 'textarea', 'rich' ].includes( field.type ) ? [ ...plain( value ) ].length : 0;
	if ( length > field.max ) {
		/* translators: %d: number of characters. */
		return sprintf( __( '%d characters too long: the end will be cut off.', 'flx-blocks' ), length - field.max );
	}
	return '';
}

/** Mistakes in a whole section, for the badge on the tab. */
export function mistakes( fields, data, look, all = fields ) {
	let n = 0;
	for ( const [ key, field ] of Object.entries( fields ) ) {
		if ( ! visible( field, data, look, all ) ) {
			continue;
		}
		n += mistake( field, data[ key ] ) ? 1 : 0;
		if ( field.type === 'list' ) {
			( data[ key ] || [] ).forEach( ( row ) => ( n += mistakes( field.fields, row, look, { ...all, ...field.fields } ) ) );
		}
	}
	return n;
}

/** Words that name an item of a list. */
export function nameOf( fields, row ) {
	for ( const [ key, f ] of Object.entries( fields ) ) {
		if ( ( f.type === 'text' || f.type === 'textarea' || f.type === 'rich' ) && plain( row?.[ key ] ) && key !== 'label' ) {
			return plain( row[ key ] ).slice( 0, 60 );
		}
	}
	return row?.link?.label || row?.label || '';
}

/** Counter that stays silent until the end is near. */
export const counter = ( field, value ) => {
	const length = [ ...plain( value ) ].length;
	return length > field.max * 0.8 ? `${ length } / ${ field.max }` : '';
};

export const Html = RawHTML;
