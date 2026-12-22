/**
 * What the editor needs to know about sections: types with their fields, icons, choices of the site.
 * Asked for once, when the first section (or the list of sections) is on the screen.
 */
import apiFetch from '@wordpress/api-fetch';
import { useSyncExternalStore } from '@wordpress/element';

let state = { data: null, error: null };
let asked = false;
const listeners = new Set();
const set = ( next ) => {
	state = next;
	listeners.forEach( ( l ) => l() );
};

function load() {
	if ( asked ) {
		return;
	}
	asked = true;
	apiFetch( { path: '/flx-blocks/v1/sections/types' } ).then(
		( data ) => {
			const byName = {};
			data.types.forEach( ( t ) => ( byName[ t.slug ] = t ) );
			const icons = {};
			data.icons.forEach( ( g ) => Object.assign( icons, g.icons ) );
			set( { data: { ...data, byName, iconMap: icons }, error: null } );
		},
		( error ) => {
			asked = false;
			set( { data: null, error } );
		}
	);
}

const subscribe = ( l ) => {
	listeners.add( l );
	load();
	return () => listeners.delete( l );
};

/** { data, error }: data is null until it has arrived. */
export const useSections = () => useSyncExternalStore( subscribe, () => state );

export const retry = load;

/* Which field a click in the preview asks for: one request at a time, for one block. */
let wanted = { clientId: '', path: '', n: 0 };
const wantedListeners = new Set();
export function wantField( clientId, path ) {
	wanted = { clientId, path, n: wanted.n + 1 };
	wantedListeners.forEach( ( l ) => l() );
}
export const useWantedField = () =>
	useSyncExternalStore(
		( l ) => {
			wantedListeners.add( l );
			return () => wantedListeners.delete( l );
		},
		() => wanted
	);
