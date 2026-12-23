/**
 * The section as visitors see it, drawn by the server. While somebody types the picture on the screen
 * stays; a new one comes 300 ms after the last key and replaces it at once. A request that is not needed any
 * more is cancelled, and what was drawn before (undo) comes from memory.
 */
import apiFetch from '@wordpress/api-fetch';
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';

const seen = new Map();
const remember = ( key, value ) => {
	seen.set( key, value );
	if ( seen.size > 120 ) {
		seen.delete( seen.keys().next().value );
	}
};

/** <section class="…">…</section> → its classes and what is in it. */
function open( html ) {
	const m = html.match( /^\s*<section\b([^>]*)>([\s\S]*)<\/section>\s*$/ );
	return m ? { className: ( m[ 1 ].match( /class="([^"]*)"/ ) || [ '', '' ] )[ 1 ], inner: m[ 2 ] } : { className: '', inner: '' };
}

export function usePreview( attributes, postId ) {
	const { type, look, tone, data, pad, hide } = attributes;
	const key = useMemo( () => JSON.stringify( [ postId, type, look, tone, data, pad, hide ] ), [ postId, type, look, tone, data, pad, hide ] );
	const [ view, setView ] = useState( () => seen.get( key ) || null );
	const [ error, setError ] = useState( null );
	const [ busy, setBusy ] = useState( false );
	const [ turn, setTurn ] = useState( 0 );
	const first = useRef( true );

	useEffect( () => {
		const ready = seen.get( key );
		if ( ready ) {
			setView( ready );
			setError( null );
			setBusy( false );
			first.current = false;
			return;
		}
		const stop = new AbortController();
		const timer = setTimeout(
			() => {
				setBusy( true );
				apiFetch( {
					path: '/flx-blocks/v1/sections/render',
					method: 'POST',
					data: { attributes: { type, look, tone, data: data || {}, pad, hide }, postId: Number( postId ) || 0 },
					signal: stop.signal,
				} ).then(
					( r ) => {
						const next = { ...open( r.html ), known: r.known };
						remember( key, next );
						setView( next );
						setError( null );
						setBusy( false );
					},
					( e ) => {
						if ( e?.name !== 'AbortError' && ! stop.signal.aborted ) {
							setError( e );
							setBusy( false );
						}
					}
				);
			},
			first.current ? 0 : 300
		);
		first.current = false;
		return () => {
			clearTimeout( timer );
			stop.abort();
		};
	}, [ key, turn ] );

	return { view, error, busy, retry: () => setTurn( turn + 1 ) };
}
