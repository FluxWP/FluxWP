<?php
/**
 * Field schema of the sections: one description per field, from which the editor form, the validation, the
 * JSON Schema (MCP, GraphQL) and the presets come. Field types: docs/flx-blocks/SECTIONS.md.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Field schema.
 *
 * @phpstan-type Definition array{slug:string,title:string,description:string,icon:string,category:string,keywords:list<string>,looks:array<string,array<string,mixed>>,tones:list<string>,fields:array<string,array<string,mixed>>,example:array<string,mixed>,inner:bool,wrap:bool,scripts:list<string>,fill:list<string>,requires:string,source?:string}
 */
final class FLXBK_Section_Schema {

	/** Tones every section can take. */
	const TONES = array( 'base', 'soft', 'primary', 'dark', 'accent' );

	/** Vertical space of a section. */
	const PADS = array( 'none', 's', 'm', 'l' );

	/** Where a section is hidden. */
	const HIDES = array( '', 'mobile', 'desktop' );

	/** Field types. */
	const TYPES = array( 'text', 'textarea', 'rich', 'number', 'toggle', 'choice', 'color', 'icon', 'image', 'video', 'link', 'list', 'query', 'form', 'profile' );

	/** Types that hold words of the site's language. */
	const TEXT_TYPES = array( 'text', 'textarea', 'rich' );

	/** Most items a list takes, whatever its definition says. */
	const MAX_ITEMS = 60;

	/** Largest attribute JSON of one section, in bytes. */
	const MAX_JSON = 262144;

	/** Characters allowed when a field gives no `max`. */
	const MAX_TEXT = array(
		'text'     => 160,
		'textarea' => 600,
		'rich'     => 1200,
	);

	/**
	 * A section definition with every key filled in.
	 *
	 * @param string              $slug Type.
	 * @param array<string,mixed> $def  What section.php returned.
	 * @return Definition
	 */
	public static function definition( string $slug, array $def ): array {
		$looks = array();
		foreach ( (array) ( $def['looks'] ?? array() ) as $key => $look ) {
			$row = array( 'label' => is_scalar( $look ) ? (string) $look : (string) $key );
			foreach ( is_array( $look ) ? $look : array() as $name => $value ) {
				$row[ (string) $name ] = $value;
			}
			$looks[ (string) $key ] = $row;
		}
		if ( ! $looks ) {
			$looks = array( 'plain' => array( 'label' => __( 'Plain', 'flx-blocks' ) ) );
		}
		$tones  = array_values( array_intersect( self::TONES, (array) ( $def['tones'] ?? self::TONES ) ) );
		$fields = (array) ( $def['fields'] ?? array() );
		if ( ! empty( $def['head'] ) ) {
			$fields = array_merge( self::head_fields( is_array( $def['head'] ) ? $def['head'] : array() ), $fields );
		}
		$example = array();
		foreach ( (array) ( $def['example'] ?? array() ) as $key => $value ) {
			$example[ (string) $key ] = $value;
		}
		return array(
			'slug'        => $slug,
			'title'       => (string) ( $def['title'] ?? $slug ),
			'description' => (string) ( $def['description'] ?? '' ),
			'icon'        => (string) ( $def['icon'] ?? 'layers' ),
			'category'    => (string) ( $def['category'] ?? 'content' ),
			'keywords'    => array_values( array_map( 'strval', (array) ( $def['keywords'] ?? array() ) ) ),
			'looks'       => $looks,
			'tones'       => $tones ? $tones : self::TONES,
			'fields'      => self::fields( $fields ),
			'example'     => $example,
			'inner'       => ! empty( $def['inner'] ),
			'wrap'        => ! isset( $def['wrap'] ) || (bool) $def['wrap'],
			'scripts'     => array_values( array_map( 'strval', (array) ( $def['scripts'] ?? array() ) ) ),
			'fill'        => true === ( $def['fill'] ?? false ) ? array_map( 'strval', array_keys( $looks ) ) : array_values( array_map( 'strval', (array) ( $def['fill'] ?? array() ) ) ),
			'requires'    => (string) ( $def['requires'] ?? '' ),
		);
	}

	/**
	 * The shared head of a section: small label, heading, introduction and their alignment.
	 *
	 * @param array<string,mixed> $over Changes per field; `false` leaves the field out.
	 * @return array<string,mixed>
	 */
	public static function head_fields( array $over = array() ): array {
		$fields = array(
			'eyebrow' => array(
				'type'  => 'text',
				'label' => __( 'Small label', 'flx-blocks' ),
				'help'  => __( 'A few words above the heading.', 'flx-blocks' ),
				'max'   => 60,
				'group' => 'head',
			),
			'heading' => array(
				'type'  => 'text',
				'label' => __( 'Heading', 'flx-blocks' ),
				'max'   => 120,
				'group' => 'head',
			),
			'intro'   => array(
				'type'  => 'rich',
				'label' => __( 'Introduction', 'flx-blocks' ),
				'max'   => 400,
				'group' => 'head',
			),
			'align'   => array(
				'type'    => 'choice',
				'label'   => __( 'Heading alignment', 'flx-blocks' ),
				'choices' => array(
					'start'  => __( 'Start', 'flx-blocks' ),
					'center' => __( 'Center', 'flx-blocks' ),
				),
				'default' => 'start',
				'group'   => 'look',
			),
		);
		foreach ( $over as $key => $change ) {
			if ( false === $change ) {
				unset( $fields[ $key ] );
			} elseif ( is_array( $change ) && isset( $fields[ $key ] ) ) {
				$fields[ $key ] = array_merge( $fields[ $key ], $change );
			}
		}
		return $fields;
	}

	/**
	 * Fields with every key filled in. A field with an unknown type is left out.
	 *
	 * @param array<mixed> $fields Fields as written in section.php.
	 * @return array<string,array<string,mixed>>
	 */
	public static function fields( array $fields ): array {
		$out = array();
		foreach ( $fields as $key => $f ) {
			$type = is_array( $f ) ? (string) ( $f['type'] ?? '' ) : '';
			if ( ! is_array( $f ) || ! in_array( $type, self::TYPES, true ) || ! preg_match( '/^[a-z][a-zA-Z0-9_]{0,40}$/', (string) $key ) ) {
				_doing_it_wrong( 'section.php', esc_html( sprintf( 'Field "%s" has no valid name or type.', (string) $key ) ), '0.6.0' );
				continue;
			}
			$f['type']      = $type;
			$f['label']     = (string) ( $f['label'] ?? $key );
			$f['help']      = (string) ( $f['help'] ?? '' );
			$f['group']     = (string) ( $f['group'] ?? 'content' );
			$f['required']  = ! empty( $f['required'] );
			$f['translate'] = isset( $f['translate'] ) ? (bool) $f['translate'] : in_array( $type, self::TEXT_TYPES, true );
			if ( isset( self::MAX_TEXT[ $type ] ) ) {
				$f['max'] = max( 1, (int) ( $f['max'] ?? self::MAX_TEXT[ $type ] ) );
			} elseif ( 'list' === $type ) {
				$f['fields'] = self::fields( (array) ( $f['fields'] ?? array() ) );
				$f['min']    = max( 0, (int) ( $f['min'] ?? 0 ) );
				$f['max']    = min( self::MAX_ITEMS, max( 1, (int) ( $f['max'] ?? 24 ) ) );
				$f['item']   = (string) ( $f['item'] ?? __( 'Item', 'flx-blocks' ) );
			} elseif ( 'choice' === $type || 'profile' === $type ) {
				$f['choices'] = array_map( 'strval', (array) ( $f['choices'] ?? array() ) );
			}
			$out[ (string) $key ] = $f;
		}
		return $out;
	}

	/**
	 * What a page view needs of a definition: no words, nothing for the editor. This goes in the manifest.
	 *
	 * @param Definition $def Filled in definition.
	 * @return array<string,mixed>
	 */
	public static function compact( array $def ): array {
		return array(
			'looks'   => array_map( 'strval', array_keys( $def['looks'] ) ),
			'tones'   => $def['tones'],
			'fields'  => self::compact_fields( $def['fields'] ),
			'inner'   => $def['inner'],
			'wrap'    => $def['wrap'],
			'scripts' => $def['scripts'],
			'fill'    => array_values( array_intersect( $def['fill'], array_map( 'strval', array_keys( $def['looks'] ) ) ) ),
		);
	}

	/**
	 * Fields without labels and help.
	 *
	 * @param array<string,array<string,mixed>> $fields Fields.
	 * @return array<string,array<string,mixed>>
	 */
	private static function compact_fields( array $fields ): array {
		$out = array();
		foreach ( $fields as $key => $f ) {
			$row = array( 'type' => $f['type'] );
			foreach ( array( 'max', 'min', 'default', 'required' ) as $k ) {
				if ( isset( $f[ $k ] ) && false !== $f[ $k ] ) {
					$row[ $k ] = $f[ $k ];
				}
			}
			if ( isset( $f['choices'] ) ) {
				$row['choices'] = array_fill_keys( array_map( 'strval', array_keys( $f['choices'] ) ), 1 );
			}
			if ( isset( $f['fields'] ) ) {
				$row['fields'] = self::compact_fields( $f['fields'] );
			}
			if ( $f['translate'] ) {
				$row['translate'] = true;
			}
			$out[ $key ] = $row;
		}
		return $out;
	}

	/**
	 * JSON Schema of a type's `data`, for MCP and GraphQL clients.
	 *
	 * @param array<string,array<string,mixed>> $fields Fields with labels.
	 * @return array<string,mixed>
	 */
	public static function json_schema( array $fields ): array {
		$props    = array();
		$required = array();
		foreach ( $fields as $key => $f ) {
			$props[ $key ] = self::json_field( $f );
			if ( $f['required'] ) {
				$required[] = $key;
			}
		}
		$out = array(
			'type'                 => 'object',
			'properties'           => $props ? $props : new stdClass(),
			'additionalProperties' => false,
		);
		if ( $required ) {
			$out['required'] = $required;
		}
		return $out;
	}

	/**
	 * JSON Schema of one field.
	 *
	 * @param array<string,mixed> $f Field.
	 * @return array<string,mixed>
	 */
	private static function json_field( array $f ): array {
		$out = array( 'description' => trim( $f['label'] . ( '' !== $f['help'] ? '. ' . $f['help'] : '' ) ) );
		switch ( $f['type'] ) {
			case 'number':
				$out['type'] = 'number';
				if ( isset( $f['min'] ) ) {
					$out['minimum'] = $f['min'];
				}
				if ( isset( $f['max'] ) ) {
					$out['maximum'] = $f['max'];
				}
				break;
			case 'toggle':
				$out['type'] = 'boolean';
				break;
			case 'choice':
				$out['type'] = 'string';
				$out['enum'] = array_map( 'strval', array_keys( $f['choices'] ) );
				break;
			case 'color':
				$out['type']         = 'string';
				$out['description'] .= ' (palette colour name)';
				break;
			case 'icon':
				$out['type']         = 'string';
				$out['description'] .= ' (icon name)';
				break;
			case 'image':
				$out['type']                 = 'object';
				$out['properties']           = array(
					'id'    => array(
						'type'        => 'integer',
						'description' => 'Media library ID.',
					),
					'alt'   => array(
						'type'        => 'string',
						'description' => 'What the image shows; "" when it is decoration. Left out: the media library\'s text.',
					),
					'focal' => array(
						'type'        => 'object',
						'description' => 'Point that stays visible when cropped, 0 to 1.',
						'properties'  => array(
							'x' => array( 'type' => 'number' ),
							'y' => array( 'type' => 'number' ),
						),
					),
				);
				$out['required']             = array( 'id' );
				$out['additionalProperties'] = false;
				break;
			case 'video':
				$out['type']                 = 'object';
				$out['properties']           = array(
					'id'  => array(
						'type'        => 'integer',
						'description' => 'Media library ID of a video.',
					),
					'url' => array(
						'type'        => 'string',
						'description' => 'YouTube or Vimeo address.',
					),
				);
				$out['additionalProperties'] = false;
				break;
			case 'link':
				$out['type']                 = 'object';
				$out['properties']           = array(
					'page'   => array(
						'type'        => 'integer',
						'description' => 'ID of a page or post of this site (preferred over url).',
					),
					'url'    => array(
						'type'        => 'string',
						'description' => 'https, mailto or tel address, /path or #anchor.',
					),
					'label'  => array( 'type' => 'string' ),
					'newTab' => array( 'type' => 'boolean' ),
				);
				$out['additionalProperties'] = false;
				break;
			case 'list':
				$out['type']     = 'array';
				$out['minItems'] = $f['min'];
				$out['maxItems'] = $f['max'];
				$out['items']    = self::json_schema( $f['fields'] );
				break;
			case 'query':
				$out['type']                 = 'object';
				$out['properties']           = array(
					'type'     => array(
						'type'        => 'string',
						'description' => 'Post type.',
					),
					'count'    => array(
						'type'    => 'integer',
						'minimum' => 1,
						'maximum' => FLXBK_Section_Sanitizer::MAX_QUERY,
					),
					'category' => array(
						'type'        => 'array',
						'items'       => array( 'type' => 'integer' ),
						'description' => 'Category IDs.',
					),
					'order'    => array(
						'type' => 'string',
						'enum' => array_keys( FLXBK_Section_Sanitizer::ORDERS ),
					),
				);
				$out['additionalProperties'] = false;
				break;
			case 'form':
				$out['type']         = 'integer';
				$out['description'] .= ' (Flux Forms ID)';
				break;
			case 'profile':
				$out['type']  = 'array';
				$out['items'] = array( 'type' => 'string' );
				if ( $f['choices'] ) {
					$out['items']['enum'] = array_map( 'strval', array_keys( $f['choices'] ) );
				}
				break;
			default:
				$out['type']      = 'string';
				$out['maxLength'] = $f['max'];
				if ( 'rich' === $f['type'] ) {
					$out['description'] .= ' (only strong, em, a and br)';
				}
		}
		if ( isset( $f['default'] ) ) {
			$out['default'] = $f['default'];
		}
		return $out;
	}
}
