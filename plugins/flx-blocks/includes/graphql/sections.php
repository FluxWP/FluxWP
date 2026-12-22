<?php
/**
 * Page sections in GraphQL: the types, a page as sections, and changes to it. Loaded by schema.php; the
 * resolvers call FLXBK_Section_Service.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$flxbk_editor = static fn(): bool => current_user_can( 'edit_posts' );

/**
 * A map as a JSON object ({} when empty, not []).
 *
 * @param mixed $source Parent.
 * @param string $key   Field.
 */
function flxbk_gql_map( $source, string $key ): object {
	$v = is_array( $source ) ? ( $source[ $key ] ?? array() ) : array();
	return (object) ( is_array( $v ) ? $v : array() );
}

flx_gql_type(
	'FlxSectionChoice',
	array(
		'description' => __( 'A look or a tone a section can have.', 'flx-blocks' ),
		'fields'      => array(
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Value to send.', 'flx-blocks' ),
			),
			'label' => array(
				'type'        => 'String!',
				'description' => __( 'Name for people.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_type(
	'FlxSectionType',
	array(
		'description' => __( 'A kind of section a page can be made of.', 'flx-blocks' ),
		'fields'      => array(
			'slug' => array(
				'type'        => 'ID!',
				'description' => __( 'Name of the type ("cards").', 'flx-blocks' ),
			),
			'title' => array(
				'type'        => 'String!',
				'description' => __( 'Name for people.', 'flx-blocks' ),
			),
			'description' => array(
				'type'        => 'String!',
				'description' => __( 'What it is for.', 'flx-blocks' ),
			),
			'icon' => array(
				'type'        => 'String!',
				'description' => __( 'Icon name.', 'flx-blocks' ),
			),
			'category' => array(
				'type'        => 'String!',
				'description' => __( 'Group: intro, content, trust or action.', 'flx-blocks' ),
			),
			'source' => array(
				'type'        => 'String!',
				'description' => __( 'Where it comes from: flx-blocks, a theme or a preset.', 'flx-blocks' ),
			),
			'keywords' => array(
				'type'        => '[String!]!',
				'description' => __( 'Words it is found by.', 'flx-blocks' ),
			),
			'looks' => array(
				'type'        => '[FlxSectionChoice!]!',
				'description' => __( 'Looks; the first one is the default.', 'flx-blocks' ),
			),
			'tones' => array(
				'type'        => '[FlxSectionChoice!]!',
				'description' => __( 'Colour tones; the first one is the default.', 'flx-blocks' ),
			),
			'fields' => array(
				'type'        => 'FlxJSON!',
				'description' => __( 'Fields as the editor form shows them: type, label, help, limits, default, visibility.', 'flx-blocks' ),
				'resolve'     => static fn( $t ): object => flxbk_gql_map( $t, 'fields' ),
			),
			'jsonSchema' => array(
				'type'        => 'FlxJSON!',
				'description' => __( 'JSON Schema of `data`.', 'flx-blocks' ),
				'resolve'     => static fn( $t ): object => flxbk_gql_map( $t, 'jsonSchema' ),
			),
			'example' => array(
				'type'        => 'FlxJSON!',
				'description' => __( 'Sample `data`.', 'flx-blocks' ),
				'resolve'     => static fn( $t ): object => flxbk_gql_map( $t, 'example' ),
			),
			'inner' => array(
				'type'        => 'Boolean!',
				'description' => __( 'Other blocks can be put inside it.', 'flx-blocks' ),
			),
			'note' => array(
				'type'        => 'String!',
				'description' => __( 'What it needs to show something; empty when nothing.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_enum(
	'FlxPageItemKind',
	array(
		'description' => __( 'What a part of a page is.', 'flx-blocks' ),
		'values'      => array(
			'SECTION' => array(
				'value'       => 'section',
				'description' => __( 'A section with data.', 'flx-blocks' ),
			),
			'BLOCK'   => array(
				'value'       => 'block',
				'description' => __( 'Another block; only its name and a few words are given.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_type(
	'FlxPageItem',
	array(
		'description' => __( 'A part of a page, in order.', 'flx-blocks' ),
		'fields'      => array(
			'kind' => array(
				'type'        => 'FlxPageItemKind!',
				'description' => __( 'Section or another block.', 'flx-blocks' ),
			),
			'index' => array(
				'type'        => 'Int!',
				'description' => __( 'Place on the page, from 0.', 'flx-blocks' ),
			),
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Name of the section on this page; empty for another block.', 'flx-blocks' ),
			),
			'name' => array(
				'type'        => 'String!',
				'description' => __( 'Block name.', 'flx-blocks' ),
			),
			'type' => array(
				'type'        => 'String!',
				'description' => __( 'Section type.', 'flx-blocks' ),
			),
			'title' => array(
				'type'        => 'String!',
				'description' => __( 'What people call it: its heading, else its type.', 'flx-blocks' ),
			),
			'known' => array(
				'type'        => 'Boolean!',
				'description' => __( 'False when the plugin or theme that has this type is off.', 'flx-blocks' ),
			),
			'look' => array(
				'type'        => 'String!',
				'description' => __( 'Look.', 'flx-blocks' ),
			),
			'tone' => array(
				'type'        => 'String!',
				'description' => __( 'Tone.', 'flx-blocks' ),
			),
			'pad' => array(
				'type'        => 'String!',
				'description' => __( 'Space above and below: none, s, m or l.', 'flx-blocks' ),
			),
			'hide' => array(
				'type'        => 'String!',
				'description' => __( 'Hidden on mobile or desktop; empty: shown everywhere.', 'flx-blocks' ),
			),
			'anchor' => array(
				'type'        => 'String!',
				'description' => __( 'Anchor for links to it.', 'flx-blocks' ),
			),
			'data' => array(
				'type'        => 'FlxJSON!',
				'description' => __( 'Its data; the type says which fields there are.', 'flx-blocks' ),
				'resolve'     => static fn( $i ): object => flxbk_gql_map( $i, 'data' ),
			),
			'summary' => array(
				'type'        => 'String!',
				'description' => __( 'Its words in one line.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_type(
	'FlxPageSections',
	array(
		'description' => __( 'A page as a list of sections.', 'flx-blocks' ),
		'fields'      => array(
			'postId' => array(
				'type'        => 'Int!',
				'description' => __( 'Page ID.', 'flx-blocks' ),
			),
			'title' => array(
				'type'        => 'String!',
				'description' => __( 'Page title.', 'flx-blocks' ),
			),
			'status' => array(
				'type'        => 'String!',
				'description' => __( 'Post status.', 'flx-blocks' ),
			),
			'postType' => array(
				'type'        => 'String!',
				'description' => __( 'Post type.', 'flx-blocks' ),
			),
			'url' => array(
				'type'        => 'String!',
				'description' => __( 'Address.', 'flx-blocks' ),
			),
			'base' => array(
				'type'        => 'String!',
				'description' => __( 'Fingerprint of the content; send it back when changing the page.', 'flx-blocks' ),
			),
			'items' => array(
				'type'        => '[FlxPageItem!]!',
				'description' => __( 'Sections and other blocks in order.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_enum(
	'FlxSectionChangeKind',
	array(
		'description' => __( 'What happened to a section.', 'flx-blocks' ),
		'values'      => array(
			'ADD'    => array(
				'value'       => 'add',
				'description' => __( 'Added.', 'flx-blocks' ),
			),
			'UPDATE' => array(
				'value'       => 'update',
				'description' => __( 'Changed.', 'flx-blocks' ),
			),
			'MOVE'   => array(
				'value'       => 'move',
				'description' => __( 'Moved.', 'flx-blocks' ),
			),
			'REMOVE' => array(
				'value'       => 'remove',
				'description' => __( 'Removed.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_type(
	'FlxSectionChange',
	array(
		'description' => __( 'One difference a change makes, in words.', 'flx-blocks' ),
		'fields'      => array(
			'kind' => array(
				'type'        => 'FlxSectionChangeKind!',
				'description' => __( 'What happened.', 'flx-blocks' ),
			),
			'key' => array(
				'type'        => 'String!',
				'description' => __( 'Section; empty for other blocks.', 'flx-blocks' ),
			),
			'path' => array(
				'type'        => 'String!',
				'description' => __( 'Field ("items.2.title"); empty for the whole section.', 'flx-blocks' ),
			),
			'message' => array(
				'type'        => 'String!',
				'description' => __( 'In words.', 'flx-blocks' ),
			),
			'before' => array(
				'type'        => 'String!',
				'description' => __( 'Old value, short.', 'flx-blocks' ),
			),
			'after' => array(
				'type'        => 'String!',
				'description' => __( 'New value, short.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_enum(
	'FlxSectionOpKind',
	array(
		'description' => __( 'Operation on a page.', 'flx-blocks' ),
		'values'      => array(
			'ADD'         => array(
				'value'       => 'add',
				'description' => __( 'Add a section: type, look, tone, data and a place.', 'flx-blocks' ),
			),
			'UPDATE'      => array(
				'value'       => 'update',
				'description' => __( 'Change a section: key and what changes.', 'flx-blocks' ),
			),
			'MOVE'        => array(
				'value'       => 'move',
				'description' => __( 'Move a section: key and a place.', 'flx-blocks' ),
			),
			'REMOVE'      => array(
				'value'       => 'remove',
				'description' => __( 'Remove a section: key.', 'flx-blocks' ),
			),
			'REPLACE_ALL' => array(
				'value'       => 'replace_all',
				'description' => __( 'Replace the whole content: sections.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_input(
	'FlxSectionInput',
	array(
		'description' => __( 'A section of a new page.', 'flx-blocks' ),
		'fields'      => array(
			'type' => array(
				'type'        => 'String!',
				'description' => __( 'Section type.', 'flx-blocks' ),
			),
			'key' => array(
				'type'        => 'String',
				'description' => __( 'Name of the section on this page.', 'flx-blocks' ),
			),
			'look' => array(
				'type'        => 'String',
				'description' => __( 'Look; left out: the first one.', 'flx-blocks' ),
			),
			'tone' => array(
				'type'        => 'String',
				'description' => __( 'Tone; left out: the first one.', 'flx-blocks' ),
			),
			'pad' => array(
				'type'        => 'String',
				'description' => __( 'Space above and below: none, s, m or l.', 'flx-blocks' ),
			),
			'hide' => array(
				'type'        => 'String',
				'description' => __( 'mobile, desktop or empty.', 'flx-blocks' ),
			),
			'anchor' => array(
				'type'        => 'String',
				'description' => __( 'Anchor for links to it.', 'flx-blocks' ),
			),
			'data' => array(
				'type'        => 'FlxJSON',
				'description' => __( 'Its data, as the JSON Schema of the type says.', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_input(
	'FlxSectionOpInput',
	array(
		'description' => __( 'A change to a page. Which fields count depends on `op`.', 'flx-blocks' ),
		'fields'      => array(
			'op' => array(
				'type'        => 'FlxSectionOpKind!',
				'description' => __( 'What to do.', 'flx-blocks' ),
			),
			'key' => array(
				'type'        => 'String',
				'description' => __( 'Section to change; for ADD: the name of the new one.', 'flx-blocks' ),
			),
			'type' => array(
				'type'        => 'String',
				'description' => __( 'Section type (ADD).', 'flx-blocks' ),
			),
			'look' => array(
				'type'        => 'String',
				'description' => __( 'Look; left out: the first one.', 'flx-blocks' ),
			),
			'tone' => array(
				'type'        => 'String',
				'description' => __( 'Tone; left out: the first one.', 'flx-blocks' ),
			),
			'pad' => array(
				'type'        => 'String',
				'description' => __( 'Space above and below: none, s, m or l.', 'flx-blocks' ),
			),
			'hide' => array(
				'type'        => 'String',
				'description' => __( 'mobile, desktop or empty.', 'flx-blocks' ),
			),
			'anchor' => array(
				'type'        => 'String',
				'description' => __( 'Anchor for links to it.', 'flx-blocks' ),
			),
			'data' => array(
				'type'        => 'FlxJSON',
				'description' => __( 'ADD: all data. UPDATE: only the fields that change; null clears one, "items.2.title" changes one field of an item.', 'flx-blocks' ),
			),
			'after' => array(
				'type'        => 'String',
				'description' => __( 'Place: after this section.', 'flx-blocks' ),
			),
			'before' => array(
				'type'        => 'String',
				'description' => __( 'Place: before this section.', 'flx-blocks' ),
			),
			'at' => array(
				'type'        => 'Int',
				'description' => __( 'Place: number from 0.', 'flx-blocks' ),
			),
			'sections' => array(
				'type'        => '[FlxSectionInput!]',
				'description' => __( 'The new content (REPLACE_ALL).', 'flx-blocks' ),
			),
		),
	)
);

flx_gql_query(
	'flxSectionTypes',
	array(
		// The kinds of sections are a short, fixed list: no pages.
		'type'        => '[FlxSectionType!]!',
		'description' => __( 'Kinds of sections a page can be made of.', 'flx-blocks' ),
		'cap'         => $flxbk_editor,
		'args'        => array(
			'slug' => array(
				'type'        => 'String',
				'description' => __( 'Only this type.', 'flx-blocks' ),
			),
		),
		'resolve'     => static fn( $root, array $args ): array => FLXBK_Section_Service::types( flxbk_gql_arg( $args, 'slug' ) ),
	)
);

flx_gql_query(
	'flxPageSections',
	array(
		'type'        => 'FlxPageSections!',
		'description' => __( 'A page as sections. The user must be able to edit it.', 'flx-blocks' ),
		'cap'         => $flxbk_editor,
		'args'        => array(
			'postId' => array(
				'type'        => 'Int!',
				'description' => __( 'Page or post ID.', 'flx-blocks' ),
			),
		),
		'resolve'     => static fn( $root, array $args ): array => flxbk_gql_ok( FLXBK_Section_Service::read( (int) flxbk_gql_arg( $args, 'postId' ) ) ),
	)
);

flx_gql_mutation(
	'flxPageSectionsPatch',
	array(
		'description' => __( 'Changes the sections of a page, or (dry) only says what would change. The old content stays in the revisions.', 'flx-blocks' ),
		'cap'         => $flxbk_editor,
		'input'       => array(
			'postId'  => array(
				'type'        => 'Int!',
				'description' => __( 'Page or post ID.', 'flx-blocks' ),
			),
			'base'    => array(
				'type'        => 'String',
				'description' => __( '`base` of the page that was read; needed to write. A different one gives CONFLICT.', 'flx-blocks' ),
			),
			'dry'     => array(
				'type'        => 'Boolean',
				'description' => __( 'Only check and say what would change (default: true).', 'flx-blocks' ),
			),
			'preview' => array(
				'type'        => 'Boolean',
				'description' => __( 'With dry: also make a link that shows the page with the change (once, for an hour, for this user).', 'flx-blocks' ),
			),
			'ops'     => array(
				'type'        => '[FlxSectionOpInput!]!',
				'description' => __( 'Operations, in order.', 'flx-blocks' ),
			),
		),
		'output'      => array(
			'written'    => array(
				'type'        => 'Boolean!',
				'description' => __( 'The page was saved.', 'flx-blocks' ),
				'resolve'     => static fn( $p ): bool => is_array( $p ) && ! empty( $p['written'] ),
			),
			'base'       => array(
				'type'        => 'String',
				'description' => __( 'Fingerprint of the page now.', 'flx-blocks' ),
			),
			'changes'    => array(
				'type'        => '[FlxSectionChange!]!',
				'description' => __( 'What changes, in words.', 'flx-blocks' ),
				'resolve'     => static fn( $p ): array => is_array( $p ) && isset( $p['changes'] ) && is_array( $p['changes'] ) ? $p['changes'] : array(),
			),
			'warnings'   => array(
				'type'        => '[String!]!',
				'description' => __( 'What to know before saving, e.g. that somebody has the page open.', 'flx-blocks' ),
				'resolve'     => static fn( $p ): array => is_array( $p ) && isset( $p['warnings'] ) && is_array( $p['warnings'] ) ? $p['warnings'] : array(),
			),
			'items'      => array(
				'type'        => '[FlxPageItem!]!',
				'description' => __( 'The page after the change.', 'flx-blocks' ),
				'resolve'     => static fn( $p ): array => is_array( $p ) && isset( $p['items'] ) && is_array( $p['items'] ) ? $p['items'] : array(),
			),
			'previewUrl' => array(
				'type'        => 'String',
				'description' => __( 'Preview link, when asked for.', 'flx-blocks' ),
			),
		),
		'resolve'     => static function ( array $input ): array {
			$post_id = (int) flxbk_gql_arg( $input, 'postId' );
			$dry     = ! isset( $input['dry'] ) || (bool) $input['dry'];
			$ops     = isset( $input['ops'] ) && is_array( $input['ops'] ) ? $input['ops'] : array();
			$r       = FLXBK_Section_Service::patch( $post_id, $ops, $dry, flxbk_gql_arg( $input, 'base' ) );
			$errors  = flxbk_gql_user_error( $r );
			if ( null !== $errors || $r instanceof WP_Error ) {
				return $errors ?? array();
			}
			if ( $dry && ! empty( $input['preview'] ) ) {
				$r['previewUrl'] = flxbk_gql_ok( FLXBK_Section_Service::preview_url( $post_id, $ops ) );
			}
			return $r;
		},
	)
);
