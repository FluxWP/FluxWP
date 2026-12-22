/**
 * Text with bold, italic and links, for the sidebar. Pasted text comes in without its looks; the server
 * cleans the value again.
 */
import { Button, Popover } from '@wordpress/components';
import { __experimentalLinkControl as LinkControl } from '@wordpress/block-editor';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const KEEP = { STRONG: 'strong', B: 'strong', EM: 'em', I: 'em' };
const esc = ( s ) => s.replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' );

/** What the browser made of the text → strong, em, a, br. */
function read( node ) {
	let out = '';
	node.childNodes.forEach( ( n ) => {
		if ( n.nodeType === 3 ) {
			out += esc( n.data.replace( /[\u200b\n]/g, '' ) );
			return;
		}
		if ( n.nodeType !== 1 ) {
			return;
		}
		const inner = read( n );
		if ( n.nodeName === 'BR' ) {
			out += '<br>';
		} else if ( KEEP[ n.nodeName ] ) {
			out += inner && `<${ KEEP[ n.nodeName ] }>${ inner }</${ KEEP[ n.nodeName ] }>`;
		} else if ( n.nodeName === 'A' && n.getAttribute( 'href' ) ) {
			out += `<a href="${ esc( n.getAttribute( 'href' ) ).replace( /"/g, '&quot;' ) }"${ n.target === '_blank' ? ' target="_blank" rel="noopener"' : '' }>${ inner }</a>`;
		} else if ( n.nodeName === 'DIV' || n.nodeName === 'P' ) {
			out += ( out ? '<br>' : '' ) + inner.replace( /<br>$/, '' );
		} else {
			out += inner;
		}
	} );
	return out;
}

export default function RichField( { id, label, value = '', onChange, describedBy, invalid } ) {
	const box = useRef();
	const mine = useRef( null );
	const range = useRef( null );
	const [ link, setLink ] = useState( null );

	useEffect( () => {
		if ( box.current && mine.current !== value ) {
			box.current.innerHTML = value; // Clean: from the page's own data; undo and redo come in here too.
			mine.current = value;
		}
	}, [ value ] );

	const save = () => {
		const html = read( box.current ).replace( /<br>$/, '' );
		mine.current = html;
		onChange( html );
	};
	const run = ( command, arg ) => {
		box.current.focus();
		document.execCommand( command, false, arg );
		save();
	};
	const anchorAt = () => {
		const node = window.getSelection().anchorNode;
		const el = node && ( node.nodeType === 1 ? node : node.parentElement );
		return el && box.current.contains( el ) ? el.closest( 'a' ) : null;
	};
	const openLink = () => {
		const s = window.getSelection();
		const a = anchorAt();
		if ( a ) {
			s.selectAllChildren( a );
		}
		if ( ! s.rangeCount || ! box.current.contains( s.anchorNode ) || s.isCollapsed ) {
			box.current.focus();
			s.selectAllChildren( box.current );
		}
		range.current = s.getRangeAt( 0 ).cloneRange();
		setLink( { url: a?.getAttribute( 'href' ) || '', opensInNewTab: a?.target === '_blank' } );
	};
	const applyLink = ( next ) => {
		const s = window.getSelection();
		box.current.focus();
		s.removeAllRanges();
		s.addRange( range.current );
		document.execCommand( 'unlink' );
		if ( next?.url ) {
			document.execCommand( 'createLink', false, next.url );
			const a = anchorAt() || [ ...box.current.querySelectorAll( 'a' ) ].find( ( x ) => x.getAttribute( 'href' ) === next.url );
			if ( a && next.opensInNewTab ) {
				a.target = '_blank';
			}
		}
		range.current = s.rangeCount ? s.getRangeAt( 0 ).cloneRange() : range.current;
		save();
		setLink( null );
	};
	const keep = ( e ) => e.preventDefault(); // The selection stays in the text.

	return (
		<div className="flx-sec-rich">
			<div className="flx-sec-rich__bar" role="group" aria-label={ __( 'Formatting', 'flx-blocks' ) }>
				<Button size="small" onMouseDown={ keep } onClick={ () => run( 'bold' ) } icon="editor-bold" label={ __( 'Bold', 'flx-blocks' ) } />
				<Button size="small" onMouseDown={ keep } onClick={ () => run( 'italic' ) } icon="editor-italic" label={ __( 'Italic', 'flx-blocks' ) } />
				<Button size="small" onMouseDown={ keep } onClick={ openLink } icon="admin-links" label={ __( 'Link', 'flx-blocks' ) } aria-expanded={ !! link } />
			</div>
			<div
				ref={ box }
				id={ id }
				className="flx-sec-rich__text"
				contentEditable
				suppressContentEditableWarning
				role="textbox"
				aria-multiline="true"
				aria-label={ label }
				aria-describedby={ describedBy }
				aria-invalid={ invalid || undefined }
				onInput={ save }
				onKeyDown={ ( e ) => {
					e.stopPropagation(); // Not the editor's shortcuts for blocks.
					if ( e.key === 'Enter' && ! e.isComposing ) {
						e.preventDefault();
						document.execCommand( 'insertLineBreak' );
					}
				} }
				onPaste={ ( e ) => {
					e.preventDefault();
					e.stopPropagation();
					document.execCommand( 'insertText', false, e.clipboardData.getData( 'text/plain' ) );
				} }
			/>
			{ link && (
				<Popover placement="left-start" onClose={ () => setLink( null ) } focusOnMount="firstElement">
					<div className="flx-sec-link">
						<LinkControl value={ link.url ? link : undefined } onChange={ applyLink } onRemove={ () => applyLink( null ) } forceIsEditingLink />
					</div>
				</Popover>
			) }
		</div>
	);
}
