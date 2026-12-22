/** Picture and video from the media library. */
import { BaseControl, Button, FocalPointPicker, TextControl, ToggleControl } from '@wordpress/components';
import { MediaUpload, MediaUploadCheck } from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

const useMedia = ( id ) =>
	useSelect( ( select ) => ( id ? select( 'core' ).getMedia?.( id, { context: 'view' } ) ?? select( 'core' ).getEntityRecord( 'postType', 'attachment', id, { context: 'view' } ) : null ), [ id ] );

const Pick = ( { id, type, value, onSelect, children, variant = 'secondary' } ) => (
	<MediaUploadCheck fallback={ <p>{ __( 'You are not allowed to use the media library.', 'flx-blocks' ) }</p> }>
		<MediaUpload
			allowedTypes={ [ type ] }
			value={ value }
			onSelect={ onSelect }
			render={ ( { open } ) => (
				<Button id={ id } variant={ variant } onClick={ open }>
					{ children }
				</Button>
			) }
		/>
	</MediaUploadCheck>
);

export function ImageField( { id, label, help, value, onChange } ) {
	const media = useMedia( value?.id );
	const [ crop, setCrop ] = useState( false );
	const url = media?.media_details?.sizes?.medium?.source_url || media?.source_url;
	const alt = value?.alt ?? media?.alt_text ?? '';
	const decoration = value?.alt === '';
	const set = ( next ) => {
		const v = { ...value, ...next };
		Object.keys( v ).forEach( ( k ) => v[ k ] === undefined && delete v[ k ] );
		onChange( v );
	};
	return (
		<BaseControl __nextHasNoMarginBottom help={ help } className="flx-sec-media">
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			{ ! value?.id && (
				<Pick id={ id } type="image" onSelect={ ( m ) => onChange( { id: m.id } ) }>
					{ __( 'Choose a picture', 'flx-blocks' ) }
				</Pick>
			) }
			{ !! value?.id && (
				<>
					{ crop && url ? (
						<FocalPointPicker
							__nextHasNoMarginBottom
							label={ __( 'Point that stays visible', 'flx-blocks' ) }
							url={ url }
							value={ value.focal || { x: 0.5, y: 0.5 } }
							onChange={ ( focal ) => set( { focal: { x: +focal.x.toFixed( 2 ), y: +focal.y.toFixed( 2 ) } } ) }
						/>
					) : (
						url && <img className="flx-sec-media__img" src={ url } alt="" />
					) }
					<div className="flx-sec-media__row">
						<Pick id={ id } type="image" value={ value.id } onSelect={ ( m ) => onChange( { id: m.id } ) }>
							{ __( 'Replace', 'flx-blocks' ) }
						</Pick>
						<Button variant="tertiary" aria-pressed={ crop } onClick={ () => setCrop( ! crop ) }>
							{ __( 'Crop point', 'flx-blocks' ) }
						</Button>
						<Button variant="tertiary" isDestructive onClick={ () => onChange( undefined ) }>
							{ __( 'Remove', 'flx-blocks' ) }
						</Button>
					</div>
					{ ! decoration && (
						<TextControl
							__nextHasNoMarginBottom
							__next40pxDefaultSize
							label={ __( 'What the picture shows', 'flx-blocks' ) }
							help={ __( 'For people who cannot see it, and for search engines.', 'flx-blocks' ) }
							value={ alt }
							maxLength={ 300 }
							onChange={ ( v ) => set( { alt: v || undefined } ) }
						/>
					) }
					<ToggleControl
						__nextHasNoMarginBottom
						label={ __( 'Only decoration', 'flx-blocks' ) }
						checked={ decoration }
						onChange={ ( v ) => set( { alt: v ? '' : undefined } ) }
					/>
				</>
			) }
		</BaseControl>
	);
}

const PLAYER = /^https?:\/\/((www\.|m\.)?youtube(-nocookie)?\.com\/(watch\?.*v=|embed\/|shorts\/|live\/)|youtu\.be\/|(www\.|player\.)?vimeo\.com\/(video\/)?\d)/;

export function VideoField( { id, label, help, value, onChange } ) {
	const media = useMedia( value?.id );
	const [ text, setText ] = useState( value?.url || '' );
	const bad = text && ! PLAYER.test( text );
	return (
		<BaseControl __nextHasNoMarginBottom help={ help } className="flx-sec-media">
			<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
			{ ! value?.id && (
				<TextControl
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					id={ id }
					type="url"
					label={ __( 'YouTube or Vimeo address', 'flx-blocks' ) }
					help={ bad ? __( 'Only YouTube and Vimeo addresses work here.', 'flx-blocks' ) : undefined }
					className={ bad ? 'is-bad' : '' }
					value={ text }
					onChange={ ( v ) => {
						setText( v );
						if ( ! v || PLAYER.test( v ) ) {
							onChange( v ? { url: v } : undefined );
						}
					} }
				/>
			) }
			<div className="flx-sec-media__row">
				<Pick type="video" value={ value?.id } onSelect={ ( m ) => onChange( { id: m.id } ) }>
					{ value?.id ? __( 'Replace', 'flx-blocks' ) : __( 'Or choose a file', 'flx-blocks' ) }
				</Pick>
				{ !! value?.id && (
					<Button variant="tertiary" isDestructive onClick={ () => onChange( undefined ) }>
						{ __( 'Remove', 'flx-blocks' ) }
					</Button>
				) }
			</div>
			{ !! value?.id && <p className="flx-sec-media__name">{ media?.title?.rendered || media?.slug || `#${ value.id }` }</p> }
		</BaseControl>
	);
}
