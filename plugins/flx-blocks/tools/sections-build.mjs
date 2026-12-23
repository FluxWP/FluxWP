/**
 * Builds the editor of the page sections and their small front end scripts.
 *
 *     bun plugins/flx-blocks/tools/sections-build.mjs           write
 *     bun plugins/flx-blocks/tools/sections-build.mjs --check   fail when a file is out of date
 *
 * src/sections/ → build/sections-editor.js, .css, .asset.php; src/sections/block.json → build/blocks/page-section/;
 * sections/<type>/view.js and sections/_*.js → build/sections/*.js. WordPress and React are not bundled: an
 * import of @wordpress/x reads wp.x, and the script handles go into the asset file.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join( import.meta.dir, '..' );
const check = process.argv.includes( '--check' );
const out = new Map();
const used = new Set();

const camel = ( s ) => s.replace( /-([a-z])/g, ( m, c ) => c.toUpperCase() );
const wordpress = {
	name: 'wordpress',
	setup( build ) {
		build.onResolve( { filter: /^(@wordpress\/|react(\/|$))/ }, ( { path } ) => ( { path, namespace: 'wp' } ) );
		build.onLoad( { filter: /.*/, namespace: 'wp' }, ( { path } ) => {
			const name = path.replace( '@wordpress/', '' );
			if ( path === 'react/jsx-runtime' ) {
				used.add( 'react-jsx-runtime' );
				return { contents: 'module.exports = window.ReactJSXRuntime;', loader: 'js' };
			}
			if ( path.startsWith( 'react' ) ) {
				throw new Error( `import ${ path }: use @wordpress/element` );
			}
			used.add( 'wp-' + name );
			// apiFetch is a function; the rest are objects with named exports.
			return { contents: name === 'api-fetch' ? 'module.exports = { default: window.wp.apiFetch, __esModule: true };' : `module.exports = window.wp.${ camel( name ) };`, loader: 'js' };
		} );
	},
};

async function build( options ) {
	const r = await Bun.build( { minify: true, target: 'browser', define: { 'process.env.NODE_ENV': '"production"' }, ...options } );
	if ( ! r.success ) {
		throw new AggregateError( r.logs, 'build failed' );
	}
	return r.outputs;
}

for ( const file of await build( { entrypoints: [ join( root, 'src/sections/index.js' ) ], format: 'iife', plugins: [ wordpress ] } ) ) {
	const css = file.path.endsWith( '.css' );
	out.set( `build/sections-editor.${ css ? 'css' : 'js' }`, ( await file.text() ).trim() + '\n' );
}
const hash = createHash( 'md5' ).update( [ ...out.values() ].join( '' ) ).digest( 'hex' ).slice( 0, 20 );
out.set( 'build/sections-editor.asset.php', `<?php return array(\n\t'dependencies' => array(\n${ [ ...used ].sort().map( ( h ) => `\t\t'${ h }',\n` ).join( '' ) }\t),\n\t'version' => '${ hash }'\n);\n` );
out.set( 'build/blocks/page-section/block.json', readFileSync( join( root, 'src/sections/block.json' ), 'utf8' ) );

const sections = join( root, 'sections' );
const scripts = [ ...readdirSync( sections ).filter( ( f ) => /^_.*\.js$/.test( f ) ).map( ( f ) => [ f.replace( '.js', '' ), f ] ), ...readdirSync( sections ).filter( ( d ) => existsSync( join( sections, d, 'view.js' ) ) ).map( ( d ) => [ d, d + '/view.js' ] ) ];
for ( const [ name, file ] of scripts ) {
	const [ js ] = await build( { entrypoints: [ join( sections, file ) ], format: 'esm' } );
	out.set( `build/sections/${ name }.js`, ( await js.text() ).trim() + '\n' );
}

let old = 0;
for ( const [ name, text ] of out ) {
	const path = join( root, name );
	if ( existsSync( path ) && readFileSync( path, 'utf8' ) === text ) {
		continue;
	}
	old++;
	if ( check ) {
		console.error( 'out of date: ' + name );
	} else {
		mkdirSync( dirname( path ), { recursive: true } );
		writeFileSync( path, text );
	}
}
if ( check && old ) {
	console.error( 'Run: bun plugins/flx-blocks/tools/sections-build.mjs' );
	process.exit( 1 );
}
const limits = { 'build/sections-editor.js': 60 * 1024 };
let big = false;
for ( const [ name, text ] of out ) {
	const max = limits[ name ] ?? ( name.startsWith( 'build/sections/' ) ? 3 * 1024 : Infinity );
	if ( name.endsWith( '.js' ) ) {
		console.log( `${ Buffer.byteLength( text ) > max ? 'TOO BIG ' : '        ' }${ name.padEnd( 34 ) }${ Buffer.byteLength( text ) }` );
		big ||= Buffer.byteLength( text ) > max;
	}
}
process.exit( big ? 1 : 0 );
