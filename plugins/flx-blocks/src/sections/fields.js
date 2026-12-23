/** The form of a section, made from its schema. One control per kind of field; no code per section. */
import {
	BaseControl,
	CheckboxControl,
	ColorPalette,
	FormTokenField,
	RangeControl,
	SelectControl,
	TextControl,
	TextareaControl,
	ToggleControl,
	__experimentalToggleGroupControl as ToggleGroup,
	__experimentalToggleGroupControlOption as ToggleOption,
} from '@wordpress/components';
import { useSettings } from '@wordpress/block-editor';
import { useSelect } from '@wordpress/data';
import { useEffect, useId, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { useSections } from './data';
import IconField from './icon-field';
import LinkField from './link-field';
import ListField from './list-field';
import { ImageField, VideoField } from './media-fields';
import RichField from './rich-field';
import { counter, mistake, put, visible } from './util';

function ChoiceField( { id, field, value, onChange } ) {
	const options = field.choices;
	const now = value ?? field.default ?? '';
	if ( ToggleGroup && ToggleOption && options.length > 1 && options.length < 5 && options.length * Math.max( ...options.map( ( o ) => o.label.length ) ) <= 30 ) {
		return (
			<ToggleGroup __nextHasNoMarginBottom __next40pxDefaultSize isBlock label={ field.label } help={ field.help || undefined } value={ now } onChange={ onChange }>
				{ options.map( ( o ) => (
					<ToggleOption key={ o.value } { ...o } />
				) ) }
			</ToggleGroup>
		);
	}
	return (
		<SelectControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			id={ id }
			label={ field.label }
			help={ field.help || undefined }
			value={ now }
			options={ [ ...( field.default || field.required ? [] : [ { value: '', label: '—' } ] ), ...options ] }
			onChange={ onChange }
		/>
	);
}

/** A choice whose values come from the site. */
function SiteChoice( { id, field, value, options, empty, onChange, number } ) {
	const known = options.some( ( o ) => o.value === String( value ?? '' ) );
	return (
		<SelectControl
			__nextHasNoMarginBottom
			__next40pxDefaultSize
			id={ id }
			label={ field.label }
			help={ options.length ? field.help || undefined : empty }
			disabled={ ! options.length && ! value }
			value={ String( value ?? '' ) }
			options={ [ { value: '', label: __( 'Choose…', 'flx-blocks' ) }, ...options, ...( value && ! known ? [ { value: String( value ), label: `#${ value }` } ] : [] ) ] }
			onChange={ ( v ) => onChange( v ? ( number ? Number( v ) : v ) : undefined ) }
		/>
	);
}

function ColorField( { field, value, onChange } ) {
	const [ colors ] = useSettings( 'color.palette' );
	const palette = colors || [];
	return (
		<BaseControl __nextHasNoMarginBottom help={ field.help || undefined }>
			<BaseControl.VisualLabel>{ field.label }</BaseControl.VisualLabel>
			<ColorPalette colors={ palette } disableCustomColors value={ palette.find( ( c ) => c.slug === value )?.color } onChange={ ( c ) => onChange( palette.find( ( p ) => p.color === c )?.slug ) } />
		</BaseControl>
	);
}

function QueryField( { field, value = {}, onChange, types } ) {
	const type = value.type || field.default?.type || 'post';
	const tax = types.find( ( t ) => t.value === type )?.taxonomy || '';
	const terms = useSelect( ( select ) => ( tax ? select( 'core' ).getEntityRecords( 'taxonomy', { categories: 'category', tags: 'post_tag' }[ tax ] || tax, { per_page: 100, _fields: 'id,name' } ) : null ) || [], [ tax ] );
	const set = ( next ) => {
		const v = { ...field.default, ...value, ...next };
		Object.keys( v ).forEach( ( k ) => v[ k ] === undefined && delete v[ k ] );
		onChange( v );
	};
	const chosen = ( value.category || [] ).map( ( id ) => terms.find( ( t ) => t.id === id )?.name || `#${ id }` );
	return (
		<fieldset className="flx-sec-group">
			<legend>{ field.label }</legend>
			<SelectControl __nextHasNoMarginBottom __next40pxDefaultSize label={ __( 'What to list', 'flx-blocks' ) } value={ type } options={ types.map( ( t ) => ( { value: t.value, label: t.label } ) ) } onChange={ ( v ) => set( { type: v, category: undefined } ) } />
			<RangeControl __nextHasNoMarginBottom __next40pxDefaultSize label={ __( 'How many', 'flx-blocks' ) } min={ 1 } max={ 24 } value={ value.count || field.default?.count || 3 } onChange={ ( v ) => set( { count: v } ) } />
			<SelectControl
				__nextHasNoMarginBottom
				__next40pxDefaultSize
				label={ __( 'Order', 'flx-blocks' ) }
				value={ value.order || 'newest' }
				options={ [
					{ value: 'newest', label: __( 'Newest first', 'flx-blocks' ) },
					{ value: 'oldest', label: __( 'Oldest first', 'flx-blocks' ) },
					{ value: 'title', label: __( 'By title', 'flx-blocks' ) },
					{ value: 'manual', label: __( 'By page order', 'flx-blocks' ) },
				] }
				onChange={ ( v ) => set( { order: v } ) }
			/>
			{ tax && terms.length > 0 && (
				<FormTokenField
					__nextHasNoMarginBottom
					__next40pxDefaultSize
					__experimentalShowHowTo={ false }
					__experimentalExpandOnFocus
					label={ __( 'Only these categories', 'flx-blocks' ) }
					value={ chosen }
					suggestions={ terms.map( ( t ) => t.name ) }
					onChange={ ( names ) => {
						const ids = names.map( ( n ) => terms.find( ( t ) => t.name === n )?.id || Number( String( n ).replace( '#', '' ) ) ).filter( Boolean );
						set( { category: ids.length ? ids : undefined } );
					} }
				/>
			) }
		</fieldset>
	);
}

function ProfileField( { field, value, onChange, options } ) {
	const chosen = value ?? field.default ?? [];
	const list = field.choices?.length ? field.choices : options;
	return (
		<fieldset className="flx-sec-group">
			<legend>{ field.label }</legend>
			{ field.help && <p className="flx-sec-help">{ field.help }</p> }
			{ list.map( ( o ) => (
				<CheckboxControl
					__nextHasNoMarginBottom
					key={ o.value }
					label={ o.label }
					checked={ chosen.includes( o.value ) }
					onChange={ ( on ) => onChange( list.map( ( x ) => x.value ).filter( ( v ) => ( v === o.value ? on : chosen.includes( v ) ) ) ) }
				/>
			) ) }
		</fieldset>
	);
}

function Field( { name, field, value, onChange, path, wanted, look, all } ) {
	const id = useId();
	const box = useRef();
	const { data } = useSections();
	const at = path + name;
	const hit = wanted?.path === at;

	useEffect( () => {
		if ( hit && box.current ) {
			box.current.scrollIntoView( { block: 'center' } );
			const input = box.current.querySelector( 'input, textarea, [contenteditable], select, button' );
			input?.focus( { preventScroll: true } );
		}
	}, [ hit && wanted.n ] );

	const error = mistake( field, value );
	const count = [ 'text', 'textarea', 'rich' ].includes( field.type ) ? counter( field, value ) : '';
	const label = field.label + ( field.required ? ' *' : '' );
	const text = {
		__nextHasNoMarginBottom: true,
		id,
		label,
		help: field.help || undefined,
		value: value ?? field.default ?? '',
		onChange,
		required: field.required,
		'aria-invalid': error ? true : undefined,
		'aria-describedby': error || count ? id + '-note' : undefined,
	};
	const props = { id, field: { ...field, label }, label, help: field.help || undefined, value, onChange };
	let control = null;
	switch ( field.type ) {
		case 'text':
			control = field.control === 'donation-type' ? <SiteChoice { ...props } options={ data.donationTypes } empty={ __( 'Flux Donate has no donation types yet.', 'flx-blocks' ) } /> : <TextControl __next40pxDefaultSize { ...text } />;
			break;
		case 'textarea':
			control = <TextareaControl rows={ 4 } { ...text } />;
			break;
		case 'rich':
			control = (
				<BaseControl __nextHasNoMarginBottom help={ field.help || undefined }>
					<BaseControl.VisualLabel>{ label }</BaseControl.VisualLabel>
					<RichField id={ id } label={ label } value={ value ?? '' } onChange={ onChange } describedBy={ text[ 'aria-describedby' ] } invalid={ !! error } />
				</BaseControl>
			);
			break;
		case 'number':
			control = <TextControl __next40pxDefaultSize { ...text } type="number" min={ field.min } max={ field.max } step="any" onChange={ ( v ) => onChange( v === '' ? undefined : Number( v ) ) } />;
			break;
		case 'toggle':
			control = <ToggleControl __nextHasNoMarginBottom label={ label } help={ field.help || undefined } checked={ value ?? field.default ?? false } onChange={ ( v ) => onChange( v === !! field.default ? undefined : v ) } />;
			break;
		case 'choice':
			control = <ChoiceField { ...props } />;
			break;
		case 'color':
			control = <ColorField { ...props } />;
			break;
		case 'icon':
			control = <IconField { ...props } />;
			break;
		case 'image':
			control = <ImageField { ...props } />;
			break;
		case 'video':
			control = <VideoField { ...props } />;
			break;
		case 'link':
			control = <LinkField { ...props } />;
			break;
		case 'query':
			control = <QueryField { ...props } types={ data.postTypes } />;
			break;
		case 'form':
			control = <SiteChoice { ...props } number options={ data.forms } empty={ __( 'There are no forms yet. Make one in Flux Forms.', 'flx-blocks' ) } />;
			break;
		case 'profile':
			control = <ProfileField { ...props } options={ data.profile } />;
			break;
		case 'list':
			control = <ListField field={ field } value={ value } onChange={ onChange } path={ at } wanted={ wanted } look={ look } all={ all } />;
	}
	return (
		<div ref={ box } className={ 'flx-sec-field' + ( error ? ' has-error' : '' ) }>
			{ control }
			{ ( error || count ) && (
				<p id={ id + '-note' } className="flx-sec-note">
					<span>{ error }</span>
					<span>{ count }</span>
				</p>
			) }
		</div>
	);
}

/**
 * Fields of a section or of one item.
 *
 * @param {Object}   p
 * @param {Object}   p.fields   Schema.
 * @param {Object}   p.data     Values.
 * @param {Function} p.onChange Gets the new values.
 * @param {string}   p.path     "" or "items.2.".
 * @param {Object}   p.wanted   Field to open.
 * @param {string}   p.look     Look of the section.
 * @param {Object}   p.all      Fields `when` may name.
 */
export function Fields( { fields, data, onChange, path = '', wanted, look, all = fields } ) {
	return Object.entries( fields )
		.filter( ( [ , f ] ) => visible( f, data, look, all ) )
		.map( ( [ name, f ] ) => (
			<Field key={ name } name={ name } field={ f } value={ data[ name ] } onChange={ ( v ) => onChange( put( data, name, v, f ) ) } path={ path } wanted={ wanted } look={ look } all={ all } />
		) );
}
