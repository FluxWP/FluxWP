<?php
/**
 * AI tools for page sections (Flux AI chat and MCP clients), over FLXBK_Section_Service.
 *
 * The chat asks the person before a tool that writes runs. A client outside the site (flx-mcp/v1) never
 * writes by itself: flxbk_section_patch checks the change and answers with the list of changes and a preview
 * link. Who approves it and where is up to the filters `flxbk_section_pending` (store the change, give back
 * its ID) and `flxbk_section_mcp_direct` (true: apply at once).
 *
 * @flx-lazy flxseo_mcp_tools, rest_pre_dispatch
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

add_filter( 'flxseo_mcp_tools', 'flxbk_section_mcp_tools' );

add_filter(
	'rest_pre_dispatch',
	static function ( $result, $server, $request ) {
		if ( $request instanceof WP_REST_Request && str_starts_with( $request->get_route(), '/flx-mcp/v1/' ) ) {
			$GLOBALS['flxbk_external_mcp'] = true;
		}
		return $result;
	},
	5,
	3
);

/**
 * Does the request come from a client outside the site?
 */
function flxbk_section_external(): bool {
	return ! empty( $GLOBALS['flxbk_external_mcp'] );
}

/**
 * Adds the tools.
 *
 * @param mixed $tools Tools.
 * @return array<mixed>
 */
function flxbk_section_mcp_tools( $tools ): array {
	$tools = is_array( $tools ) ? $tools : array();
	$id    = array(
		'type'        => 'integer',
		'description' => 'Page or post ID.',
	);
	$ops   = array(
		'type'        => 'array',
		'description' => 'Operations, in order. add: {op:"add", type, look, tone, data, key?, after|before: key, at: number|"start"|"end"}. update: {op:"update", key, data?, look?, tone?, pad?, hide?, anchor?}; data is merged field by field, null clears a field, "items.2.title" changes one field of the third item (counting from 0). move: {op:"move", key, after|before|at}. remove: {op:"remove", key}. replace_all: {op:"replace_all", sections:[{type, look, tone, data}]} (deletes everything else on the page).',
		'items'       => array( 'type' => 'object' ),
	);

	$tools['flxbk_section_types'] = array(
		'source'      => 'flx-blocks',
		'title'       => __( 'Section types', 'flx-blocks' ),
		'description' => 'Section types a page can be made of: looks, tones and, for one type, the JSON Schema of its data with an example. Call without type for the list, then with type before writing data. Text fields take plain text; there is no HTML. Pictures are media library IDs, links are page IDs or addresses.',
		'readonly'    => true,
		'cap'         => 'edit_pages',
		'schema'      => array(
			'type'       => 'object',
			'properties' => array(
				'type' => array(
					'type'        => 'string',
					'description' => 'One type, with its schema and example.',
				),
			),
		),
		'run'         => static function ( $args ) {
			$slug = is_array( $args ) && isset( $args['type'] ) && is_scalar( $args['type'] ) ? (string) $args['type'] : '';
			$rows = FLXBK_Section_Service::types( $slug );
			if ( '' !== $slug && ! $rows ) {
				throw new RuntimeException( sprintf( 'There is no such type. Types: %s', implode( ', ', FLXBK_Section_Registry::slugs() ) ) );
			}
			$out = array();
			foreach ( $rows as $t ) {
				$row = array(
					'type'        => $t['slug'],
					'title'       => $t['title'],
					'description' => $t['description'],
					'looks'       => array_column( $t['looks'], 'label', 'key' ),
					'tones'       => array_column( $t['tones'], 'key' ),
				);
				if ( '' !== $t['note'] ) {
					$row['note'] = $t['note'];
				}
				if ( '' !== $slug ) {
					$row['data_schema'] = $t['jsonSchema'];
					$row['example']     = $t['example'];
					$row['icons']       = str_contains( (string) wp_json_encode( $t['jsonSchema'] ), '(icon name)' ) ? array_map( 'array_keys', FLXBK_Section_Icons::groups() ) : null;
					$row                = array_filter( $row, static fn( $v ): bool => null !== $v );
				}
				$out[] = $row;
			}
			return array( 'types' => $out );
		},
	);

	$tools['flxbk_section_read'] = array(
		'source'      => 'flx-blocks',
		'title'       => __( 'Read the sections of a page', 'flx-blocks' ),
		'description' => 'A page as a list of sections (key, type, look, tone, data). Blocks that are not sections are listed with their name and a few words. `base` must be sent back when changing the page.',
		'readonly'    => true,
		'cap'         => 'edit_pages',
		'schema'      => array(
			'type'       => 'object',
			'properties' => array( 'post_id' => $id ),
			'required'   => array( 'post_id' ),
		),
		'run'         => static fn( $args ): array => flxbk_section_mcp_answer( FLXBK_Section_Service::read( flxbk_section_arg_id( $args ) ) ),
	);

	$tools['flxbk_section_preview'] = array(
		'source'      => 'flx-blocks',
		'title'       => __( 'Preview a change of sections', 'flx-blocks' ),
		'description' => 'Checks a change, says in words what would be different and gives a link that shows the page with it. Saves nothing. The link works once, for an hour, and only for the signed-in person who asked.',
		'readonly'    => true,
		'cap'         => 'edit_pages',
		'schema'      => array(
			'type'       => 'object',
			'properties' => array(
				'post_id' => $id,
				'ops'     => $ops,
			),
			'required'   => array( 'post_id', 'ops' ),
		),
		'run'         => static fn( $args ): array => flxbk_section_mcp_answer( flxbk_section_mcp_check( flxbk_section_arg_id( $args ), flxbk_section_arg_ops( $args ) ) ),
	);

	$tools['flxbk_section_patch'] = array(
		'source'      => 'flx-blocks',
		'title'       => __( 'Change the sections of a page', 'flx-blocks' ),
		'description' => 'Adds, changes, moves or removes sections. Send only what changes. The old content stays in the revisions of the page. From a client outside the site the change is not applied: the answer has the changes and a preview link, and a person approves it.',
		'readonly'    => false,
		'cap'         => 'edit_pages',
		'schema'      => array(
			'type'       => 'object',
			'properties' => array(
				'post_id' => $id,
				'base'    => array(
					'type'        => 'string',
					'description' => '`base` from flxbk_section_read.',
				),
				'ops'     => $ops,
				'note'    => array(
					'type'        => 'string',
					'description' => 'Why, in one sentence, for the person who approves.',
				),
			),
			'required'   => array( 'post_id', 'base', 'ops' ),
		),
		'run'         => static function ( $args ) {
			$post_id = flxbk_section_arg_id( $args );
			$ops     = flxbk_section_arg_ops( $args );
			$base    = is_array( $args ) && isset( $args['base'] ) && is_scalar( $args['base'] ) ? (string) $args['base'] : '';
			$note    = is_array( $args ) && isset( $args['note'] ) && is_scalar( $args['note'] ) ? sanitize_text_field( (string) $args['note'] ) : '';
			/** Filters whether a client outside the site may change pages without a person's approval. */
			if ( flxbk_section_external() && ! apply_filters( 'flxbk_section_mcp_direct', false, $post_id ) ) {
				if ( '' === $base ) {
					throw new RuntimeException( __( 'Send the `base` value you got when reading the page.', 'flx-blocks' ) );
				}
				$check = flxbk_section_mcp_answer( flxbk_section_mcp_check( $post_id, $ops, $base ) );
				/**
				 * Stores a change that waits for approval. Give back its ID; null: nothing keeps it, the person
				 * looks at the preview and asks for the change in the site's own chat or editor.
				 */
				$pending = apply_filters( 'flxbk_section_pending', null, $post_id, $ops, $base, $note );
				return array(
					'applied'    => false,
					'pending_id' => is_scalar( $pending ) ? $pending : null,
				) + $check + array(
					'message' => __( 'The change is not applied. Show the preview link to the person; it waits for approval.', 'flx-blocks' ),
				);
			}
			$r = flxbk_section_mcp_answer( FLXBK_Section_Service::patch( $post_id, $ops, false, $base ) );
			return array(
				'applied'  => $r['written'],
				'changes'  => array_column( $r['changes'], 'message' ),
				'warnings' => $r['warnings'],
				'base'     => $r['base'],
				'url'      => (string) get_permalink( $post_id ),
			);
		},
	);
	return $tools;
}

/**
 * A service answer; an error becomes an exception, which is how the tools tell the client what is wrong.
 *
 * @template T of array
 * @param T|WP_Error $r Answer.
 * @return T
 * @throws RuntimeException With every problem and the field it is in.
 */
function flxbk_section_mcp_answer( $r ): array {
	if ( ! $r instanceof WP_Error ) {
		return $r;
	}
	$lines = array();
	foreach ( $r->get_error_codes() as $code ) {
		$data    = $r->get_error_data( $code );
		$lines[] = ( is_array( $data ) && isset( $data['field'] ) ? $data['field'] . ': ' : '' ) . $r->get_error_message( $code );
	}
	throw new RuntimeException( implode( "\n", $lines ) );
}

/**
 * Checks a change and makes a preview link.
 *
 * @param int          $post_id Page.
 * @param array<mixed> $ops     Operations.
 * @param string       $base    Fingerprint of the page.
 * @return array<string,mixed>|WP_Error
 */
function flxbk_section_mcp_check( int $post_id, array $ops, string $base = '' ) {
	$r = FLXBK_Section_Service::patch( $post_id, $ops, true, $base );
	if ( $r instanceof WP_Error ) {
		return $r;
	}
	$url = FLXBK_Section_Service::preview_url( $post_id, $ops );
	return $url instanceof WP_Error ? $url : array(
		'changes'     => array_column( $r['changes'], 'message' ),
		'warnings'    => $r['warnings'],
		'base'        => $r['base'],
		'preview_url' => $url,
	);
}

/**
 * Page ID of a tool call.
 *
 * @param mixed $args Arguments.
 */
function flxbk_section_arg_id( $args ): int {
	return is_array( $args ) && isset( $args['post_id'] ) && is_numeric( $args['post_id'] ) ? (int) $args['post_id'] : 0;
}

/**
 * Operations of a tool call.
 *
 * @param mixed $args Arguments.
 * @return array<mixed>
 */
function flxbk_section_arg_ops( $args ): array {
	return is_array( $args ) && isset( $args['ops'] ) && is_array( $args['ops'] ) ? $args['ops'] : array();
}
