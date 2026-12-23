<?php
/**
 * Flux Certificates 2.5.0: Flux Setup preset content type `flxs_template`.
 *
 * Allows presets (such as Flux Qurban or organisation presets) to install PDF/certificate templates
 * idempotently by `key`, without overwriting hand-edited templates.
 *
 * @flx-lazy flx_preset_importers, flx_preset_export_content
 * @package FLX_Sertifika
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/templates.php';

/** Key => template id map for preset-managed templates. */
function flxs_preset_map() {
	$m = get_option( 'flxs_preset_ids', array() );
	return is_array( $m ) ? $m : array();
}

/** Find a template id by preset key (or fallback exact name). */
function flxs_preset_find_template__lazy( $key, $name = '' ) {
	$key = sanitize_key( (string) $key );
	$map = flxs_preset_map();
	if ( '' !== $key && ! empty( $map[ $key ] ) ) {
		$t = flxs_get_template( (int) $map[ $key ] );
		if ( $t ) {
			return (int) $t['id'];
		}
	}
	$name = trim( (string) $name );
	if ( '' !== $name ) {
		foreach ( flxs_list_templates( false ) as $t ) {
			if ( (string) $t['name'] === $name ) {
				return (int) $t['id'];
			}
		}
	}
	return 0;
}

/** Canonical template shape for Flux Setup diff comparison (`data()` and `read()`). */
function flxs_preset_template_data( array $item ) {
	$name   = sanitize_text_field( (string) ( $item['name'] ?? $item['key'] ?? '' ) );
	$status = 'inactive' === ( $item['status'] ?? '' ) ? 'inactive' : 'active';
	$cfg    = flxs_normalize_template_config( is_array( $item['config'] ?? null ) ? $item['config'] : array() );
	unset( $cfg['background']['url'] );
	return array(
		'name'   => $name,
		'status' => $status,
		'config' => $cfg,
	);
}

/** Read an existing template in the same canonical shape. */
function flxs_preset_template_read( $id ) {
	$t = flxs_get_template( (int) $id );
	if ( ! $t ) {
		return array();
	}
	return flxs_preset_template_data(
		array(
			'name'   => $t['name'],
			'status' => $t['status'],
			'config' => $t['config'],
		)
	);
}

/** Save a preset template and remember its key => id mapping. */
function flxs_preset_template_save( array $item, $id ) {
	$d   = flxs_preset_template_data( $item );
	$key = sanitize_key( (string) ( $item['key'] ?? '' ) );
	if ( '' === $d['name'] ) {
		return new WP_Error( 'flxs_template', __( 'Template name is required.', 'flx-certificates' ) );
	}
	$saved_id = flxs_save_template( (int) $id, $d['name'], $d['config'], $d['status'] );
	if ( $saved_id && '' !== $key ) {
		$map         = flxs_preset_map();
		$map[ $key ] = (int) $saved_id;
		update_option( 'flxs_preset_ids', $map, false );
	}
	if ( $saved_id && ! empty( $d['config']['background']['file'] ) ) {
		flxs_install_bundled_thumb( (int) $saved_id, (string) $d['config']['background']['file'] );
	}
	return (int) $saved_id;
}

add_filter(
	'flx_preset_importers',
	static function ( $t ) {
		$t['flxs_template'] = array(
			'label'   => __( 'PDF / Certificate template', 'flx-certificates' ),
			'find'    => static function ( array $item ) {
				return flxs_preset_find_template( (string) ( $item['key'] ?? '' ), (string) ( $item['name'] ?? '' ) );
			},
			'data'    => 'flxs_preset_template_data',
			'read'    => 'flxs_preset_template_read',
			'save'    => 'flxs_preset_template_save',
			'disable' => static function ( $id ) {
				$row = flxs_get_template( (int) $id );
				if ( $row ) {
					flxs_save_template( (int) $id, $row['name'], $row['config'], 'inactive' );
				}
			},
			'url'     => static function ( $id ) {
				return admin_url( 'admin.php?page=flxs-sablonlar&edit=' . (int) $id );
			},
		);
		return $t;
	}
);

add_filter(
	'flx_preset_export_content',
	static function ( $content, $preset = null ) {
		$content = is_array( $content ) ? $content : array();
		$rev     = array_flip( flxs_preset_map() );
		foreach ( flxs_list_templates( false ) as $row ) {
			$id  = (int) $row['id'];
			$key = isset( $rev[ $id ] ) ? (string) $rev[ $id ] : sanitize_key( remove_accents( (string) $row['name'] ) );
			if ( '' === $key ) {
				continue;
			}
			$content[] = array( 'type' => 'flxs_template', 'key' => $key ) + flxs_preset_template_read( $id );
		}
		return $content;
	},
	10,
	2
);
