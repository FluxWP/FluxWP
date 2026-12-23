import { BlockControls, InnerBlocks, InspectorControls, useBlockProps, store as blockEditorStore } from '@wordpress/block-editor';
import { Button, Notice, Placeholder, SelectControl, Spinner, ToolbarButton, ToolbarDropdownMenu, ToolbarGroup } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { Chooser } from './chooser';
import { useSections, useWantedField, wantField } from './data';
import { Fields } from './fields';
import { usePreview } from './preview';
import { mistakes, svg } from './util';

const NONE = {};

/** Every section on a page has its own key; a copy gets a new one. Not a step in the undo history. */
function useKey( clientId, attributes, setAttributes, isPreview ) {
	const { type, key } = attributes;
	const taken = useSelect(
		( select ) => {
			if ( isPreview || ! type ) {
				return '';
			}
			const { getClientIdsWithDescendants, getBlockName, getBlockAttributes } = select( blockEditorStore );
			const before = new Set();
			const all = new Set();
			let passed = false;
			for ( const id of getClientIdsWithDescendants() ) {
				passed = passed || id === clientId;
				if ( id !== clientId && getBlockName( id ) === 'flx/section' ) {
					const k = getBlockAttributes( id ).key;
					all.add( k );
					if ( ! passed ) {
						before.add( k );
					}
				}
			}
			if ( key && ! before.has( key ) ) {
				return '';
			}
			let n = 1;
			let next = type;
			while ( all.has( next ) ) {
				next = `${ type }-${ ++n }`;
			}
			return next;
		},
		[ clientId, type, key, isPreview ]
	);
	const { __unstableMarkNextChangeAsNotPersistent: quiet } = useDispatch( blockEditorStore );
	useEffect( () => {
		if ( taken ) {
			quiet?.();
			setAttributes( { key: taken } );
		}
	}, [ taken ] );
}

function Tones( { type, tone, onChange } ) {
	return (
		<fieldset className="flx-sec-tones">
			<legend>{ __( 'Tone', 'flx-blocks' ) }</legend>
			{ type.tones.map( ( t ) => (
				<button key={ t.key } type="button" aria-pressed={ t.key === tone } onClick={ () => onChange( t.key ) }>
					<span className={ 'flx-sec-swatch flx-tone-' + t.key } aria-hidden="true">
						<i />
					</span>
					{ t.label }
				</button>
			) ) }
		</fieldset>
	);
}

function Form( { type, attributes, setAttributes, clientId } ) {
	const wantedField = useWantedField();
	const wanted = wantedField.clientId === clientId ? wantedField : null;
	const [ tab, setTab ] = useState( 'content' );
	const data = attributes.data || NONE;
	const look = attributes.look || type.looks[ 0 ].key;
	const tone = attributes.tone || type.tones[ 0 ].key;
	const all = Object.entries( type.fields );
	const content = Object.fromEntries( all.filter( ( [ , f ] ) => f.group !== 'look' ) );
	const design = Object.fromEntries( all.filter( ( [ , f ] ) => f.group === 'look' ) );
	const bad = mistakes( content, data, look, type.fields );

	useEffect( () => {
		if ( wanted?.path ) {
			setTab( design[ wanted.path.split( '.' )[ 0 ] ] ? 'look' : 'content' );
		}
	}, [ wanted?.n ] );

	const fields = { data, wanted, look, all: type.fields, onChange: ( next ) => setAttributes( { data: next } ) };
	const tabs = [
		[ 'content', __( 'Content', 'flx-blocks' ) ],
		[ 'look', __( 'Look', 'flx-blocks' ) ],
	];
	return (
		<div className="flx-sec-form">
			<div
				className="flx-sec-tabs"
				role="tablist"
				onKeyDown={ ( e ) => {
					if ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) {
						setTab( tab === 'content' ? 'look' : 'content' );
						e.currentTarget.querySelector( '[aria-selected="false"]' )?.focus();
					}
				} }
			>
				{ tabs.map( ( [ key, label ] ) => (
					<button key={ key } type="button" role="tab" tabIndex={ tab === key ? 0 : -1 } aria-selected={ tab === key } onClick={ () => setTab( key ) }>
						{ label }
						{ key === 'content' && bad > 0 && (
							<b className="flx-sec-bad" title={ __( 'Something is missing or too long', 'flx-blocks' ) }>
								{ bad }
							</b>
						) }
					</button>
				) ) }
			</div>
			{ type.note && tab === 'content' && <p className="flx-sec-help">{ type.note }</p> }
			{ tab === 'content' && <Fields fields={ content } { ...fields } /> }
			{ tab === 'look' && (
				<>
					{ type.looks.length > 1 && (
						<fieldset className="flx-sec-looks">
							<legend>{ __( 'Look', 'flx-blocks' ) }</legend>
							{ type.looks.map( ( l ) => (
								<button key={ l.key } type="button" aria-pressed={ l.key === look } onClick={ () => setAttributes( { look: l.key } ) }>
									{ l.label }
								</button>
							) ) }
						</fieldset>
					) }
					<Tones type={ type } tone={ tone } onChange={ ( v ) => setAttributes( { tone: v } ) } />
					<Fields fields={ design } { ...fields } />
					<SelectControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Space above and below', 'flx-blocks' ) }
						value={ attributes.pad }
						options={ [
							{ value: 'none', label: __( 'None', 'flx-blocks' ) },
							{ value: 's', label: __( 'Small', 'flx-blocks' ) },
							{ value: 'm', label: __( 'Normal', 'flx-blocks' ) },
							{ value: 'l', label: __( 'Large', 'flx-blocks' ) },
						] }
						onChange={ ( v ) => setAttributes( { pad: v } ) }
					/>
					<SelectControl
						__nextHasNoMarginBottom
						__next40pxDefaultSize
						label={ __( 'Shown on', 'flx-blocks' ) }
						value={ attributes.hide }
						options={ [
							{ value: '', label: __( 'All screens', 'flx-blocks' ) },
							{ value: 'mobile', label: __( 'Only large screens', 'flx-blocks' ) },
							{ value: 'desktop', label: __( 'Only phones', 'flx-blocks' ) },
						] }
						onChange={ ( v ) => setAttributes( { hide: v } ) }
					/>
				</>
			) }
		</div>
	);
}

const choice = ( list, now, icon, label, onPick ) => (
	<ToolbarDropdownMenu icon={ icon } label={ label } controls={ list.map( ( o ) => ( { title: o.label, isActive: o.key === now, role: 'menuitemradio', onClick: () => onPick( o.key ) } ) ) } />
);

function Known( { type, sections, attributes, setAttributes, clientId, isSelected, context, isPreview } ) {
	const { view, error, busy, retry } = usePreview( attributes, context.postId );
	const { duplicateBlocks, removeBlock, selectBlock } = useDispatch( blockEditorStore );
	const { enableComplementaryArea } = useDispatch( 'core/interface' ) || {};
	const ref = useRef();
	const look = attributes.look || type.looks[ 0 ].key;
	const tone = attributes.tone || type.tones[ 0 ].key;

	// Links and buttons in the preview are for looking at: no stops for the keyboard.
	useEffect( () => {
		ref.current?.querySelectorAll( '[data-flx-html] :is(a,button,input,select,textarea,summary,video,iframe)' ).forEach( ( el ) => ( el.tabIndex = -1 ) );
	}, [ view ] );

	const onClick = ( e ) => {
		const html = e.target.closest?.( '[data-flx-html]' );
		if ( ! html || isPreview ) {
			return;
		}
		if ( e.target.closest( 'a,button,input,select,textarea,summary,label' ) ) {
			e.preventDefault();
		}
		const field = e.target.closest( '[data-flx-f]' )?.getAttribute( 'data-flx-f' );
		selectBlock( clientId );
		if ( field && window.innerWidth >= 782 ) {
			enableComplementaryArea?.( 'core', 'edit-post/block' );
			wantField( clientId, field );
		}
	};
	const blockProps = useBlockProps( {
		ref,
		className: ( view?.className || `flx-s flx-tone-${ tone } alignfull` ) + ( busy ? ' is-busy' : '' ),
		onClickCapture: onClick,
	} );

	const [ before, after ] = ( view?.inner || '' ).split( '<!--flx-inner-->' );
	const empty = view && ! view.inner.trim();
	let body = null;
	if ( error && ! view ) {
		body = (
			<Placeholder icon={ svg( sections.iconMap[ type.icon ] || '' ) } label={ type.title } instructions={ __( 'The preview could not be drawn. Your text is safe.', 'flx-blocks' ) }>
				<Button variant="secondary" onClick={ retry }>
					{ __( 'Try again', 'flx-blocks' ) }
				</Button>
			</Placeholder>
		);
	} else if ( ! view ) {
		body = (
			<div className="flx-sec-wait">
				<Spinner />
			</div>
		);
	} else if ( type.inner ) {
		// The head comes from the server, the blocks inside are edited in place.
		const head = before.replace( /^<div class="flx-s__in">/, '' ).replace( /<div class="flx-free">$/, '' );
		body = (
			<div className="flx-s__in">
				{ head && <div data-flx-html style={ { display: 'contents' } } dangerouslySetInnerHTML={ { __html: head } } /> }
				<div className="flx-free">
					<InnerBlocks renderAppender={ isSelected ? InnerBlocks.ButtonBlockAppender : undefined } template={ isPreview ? undefined : [ [ 'core/paragraph', {} ] ] } />
				</div>
				{ after === undefined && null }
			</div>
		);
	} else if ( empty ) {
		body = (
			<Placeholder icon={ svg( sections.iconMap[ type.icon ] || '' ) } label={ type.title } instructions={ type.note || __( 'Nothing to show yet: fill in the fields on the right. Visitors see nothing here.', 'flx-blocks' ) } />
		);
	} else {
		body = <div data-flx-html style={ { display: 'contents' } } dangerouslySetInnerHTML={ { __html: view.inner } } />;
	}

	return (
		<>
			{ ! isPreview && (
				<>
					<BlockControls group="block">
						<ToolbarGroup>
							{ type.looks.length > 1 && choice( type.looks, look, 'layout', __( 'Look', 'flx-blocks' ), ( v ) => setAttributes( { look: v } ) ) }
							{ choice( type.tones, tone, 'art', __( 'Tone', 'flx-blocks' ), ( v ) => setAttributes( { tone: v } ) ) }
							<ToolbarButton icon="admin-page" label={ __( 'Duplicate section', 'flx-blocks' ) } onClick={ () => duplicateBlocks( [ clientId ] ) } />
							<ToolbarButton icon="trash" label={ __( 'Delete section', 'flx-blocks' ) } onClick={ () => removeBlock( clientId ) } />
						</ToolbarGroup>
					</BlockControls>
					<InspectorControls>
						<Form type={ type } attributes={ attributes } setAttributes={ setAttributes } clientId={ clientId } />
					</InspectorControls>
				</>
			) }
			<section { ...blockProps }>
				{ body }
				{ error && view && (
					<Notice status="warning" isDismissible={ false } actions={ [ { label: __( 'Try again', 'flx-blocks' ), onClick: retry } ] }>
						{ __( 'The preview is not up to date. Your text is safe.', 'flx-blocks' ) }
					</Notice>
				) }
			</section>
		</>
	);
}

export default function Edit( props ) {
	const { attributes, setAttributes, clientId, context } = props;
	const { data, error } = useSections();
	const isPreview = useSelect( ( select ) => {
		const s = select( blockEditorStore ).getSettings();
		return !! ( s.isPreviewMode || s.__unstableIsPreviewMode );
	}, [] );
	const { replaceBlocks } = useDispatch( blockEditorStore );
	useKey( clientId, attributes, setAttributes, isPreview );
	const type = data?.byName[ attributes.type ];

	if ( type ) {
		return <Known { ...props } type={ type } sections={ data } context={ context } isPreview={ isPreview } />;
	}
	return <Other { ...{ attributes, clientId, data, error, replaceBlocks } } />;
}

/** No type yet, a type nobody provides, or the list is still on its way. */
function Other( { attributes, clientId, data, error, replaceBlocks } ) {
	const blockProps = useBlockProps( { className: 'flx-sec-other' } );
	let body;
	if ( ! attributes.type ) {
		body = (
			<Placeholder icon="layout" label={ __( 'Page section', 'flx-blocks' ) } instructions={ __( 'Pick what this part of the page should be, or start with a ready page.', 'flx-blocks' ) }>
				<Chooser onPick={ ( blocks ) => replaceBlocks( clientId, blocks ) } />
			</Placeholder>
		);
	} else if ( data ) {
		body = (
			<Placeholder
				icon="warning"
				/* translators: %s: name of a section type. */
				label={ sprintf( __( 'Section “%s” is not available', 'flx-blocks' ), attributes.type ) }
				instructions={ __( 'The theme or plugin that draws it is off. What was written is kept and comes back with it; visitors see nothing here.', 'flx-blocks' ) }
			/>
		);
	} else {
		body = error ? (
			<Notice status="error" isDismissible={ false }>
				{ __( 'The sections could not be loaded. Your text is safe; reload the page to try again.', 'flx-blocks' ) }
			</Notice>
		) : (
			<div className="flx-sec-wait">
				<Spinner />
			</div>
		);
	}
	return <div { ...blockProps }>{ body }</div>;
}
