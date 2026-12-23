<?php
/**
 * GraphQL of the Presets screen (Appearance › Presets, FluxWP Panel › Presets and the tab in the theme settings).
 * Loaded by schema.php. Resolvers call FLXK_Presets_Service.
 *
 * The preview is one bounded document (the rows of one preset file), not a growing list: the selection the screen
 * sends back must cover all of it, so it is not paged.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

/** Capability of the preset screens (filterable, flxk_cap). */
function flxk_gql_presets_cap(): bool {
	return current_user_can( FLXK_Val::str( flxk_cap(), 'manage_options' ) );
}

/**
 * Output of a mutation that writes to the site.
 *
 * @return array<string,array<string,mixed>>
 */
function flxk_gql_preset_result(): array {
	return array(
		'message'   => array( 'type' => 'String', 'description' => __( 'Result in one line.', 'flx-setup' ) ),
		'written'   => array( 'type' => 'Int', 'description' => __( 'Values written.', 'flx-setup' ) ),
		'kept'      => array( 'type' => 'Int', 'description' => __( 'Values changed by hand that were kept.', 'flx-setup' ) ),
		'remaining' => array( 'type' => 'Int', 'description' => __( 'Changes that were not selected; the update or patch stays pending.', 'flx-setup' ) ),
		'restored'  => array( 'type' => 'Int', 'description' => __( 'Values put back.', 'flx-setup' ) ),
		'skipped'   => array( 'type' => 'Int', 'description' => __( 'Values left alone because they changed later.', 'flx-setup' ) ),
		'run'       => array(
			'type'        => 'String',
			'description' => __( 'Id to undo this change with; null when there is nothing to undo.', 'flx-setup' ),
			'resolve'     => static function ( $p ): ?string {
				$run = FLXK_Val::str( flxk_gql_src( $p )['run'] ?? '' );
				return '' !== $run ? $run : null;
			},
		),
		'problems'  => array( 'type' => '[String!]', 'description' => __( 'What could not be written.', 'flx-setup' ) ),
		'finished'  => array( 'type' => 'Boolean', 'description' => __( 'All steps are done. When false, go on with flxSetupPresetContinue.', 'flx-setup' ) ),
		'done'      => array( 'type' => 'Int', 'description' => __( 'Steps done.', 'flx-setup' ) ),
		'total'     => array( 'type' => 'Int', 'description' => __( 'All steps of this change; 0 when it was done at once.', 'flx-setup' ) ),
	);
}

/**
 * Choices of the screen that change what a preset does, as the service takes them.
 *
 * @param array<mixed> $args Arguments or input.
 * @return array{pages:array<string,array{mode:string,id:int}>,site:bool,variant:string,base:string}
 */
function flxk_gql_preset_more( array $args ): array {
	$pages = array();
	foreach ( FLXK_Val::rows( $args['pages'] ?? array() ) as $p ) {
		$pages[ FLXK_Val::str( $p['key'] ?? '' ) ] = array(
			'mode' => FLXK_Val::str( $p['mode'] ?? '' ),
			'id'   => FLXK_Val::int( $p['pageId'] ?? 0 ),
		);
	}
	return array(
		'pages'   => $pages,
		'site'    => ! empty( $args['siteData'] ),
		'variant' => flx_gql_str( $args['variant'] ?? '' ),
		'base'    => flx_gql_str( $args['base'] ?? '' ),
	);
}

/**
 * Arguments of those choices, the same for a preview, a link and applying.
 *
 * @return array<string,array<string,mixed>>
 */
function flxk_gql_preset_choices(): array {
	return array(
		'pages'    => array( 'type' => '[FlxSetupPresetPageInput!]', 'description' => __( 'What to do with each page of the preset; pages left out get what fits the site.', 'flx-setup' ) ),
		'siteData' => array( 'type' => 'Boolean', 'description' => __( 'Fill empty organisation details with the ones of this site (its name, logo, menu links) instead of the examples of the preset.', 'flx-setup' ) ),
		'variant'  => array( 'type' => 'String', 'description' => __( 'Start of the preset; empty picks the one that fits.', 'flx-setup' ) ),
	);
}

/* ---------- Enums ---------- */

flx_gql_enum(
	'FlxSetupPresetKind',
	array(
		'description' => __( 'What a preview or an apply is about.', 'flx-setup' ),
		'values'      => array(
			'PRESET' => array( 'value' => 'preset', 'description' => __( 'The whole preset.', 'flx-setup' ) ),
			'UPDATE' => array( 'value' => 'update', 'description' => __( 'One pending update of an applied preset.', 'flx-setup' ) ),
			'PATCH'  => array( 'value' => 'patch', 'description' => __( 'A change AI or an outside client proposed.', 'flx-setup' ) ),
		),
	)
);

flx_gql_enum(
	'FlxSetupPresetMode',
	array(
		'description' => __( 'How a preset treats values the site already has.', 'flx-setup' ),
		'values'      => array(
			'APPLY' => array( 'value' => 'apply', 'description' => __( 'Existing values change to the ones of the preset.', 'flx-setup' ) ),
			'FILL'  => array( 'value' => 'fill', 'description' => __( 'Only empty values are filled in.', 'flx-setup' ) ),
		),
	)
);

flx_gql_enum(
	'FlxSetupPresetStatus',
	array(
		'description' => __( 'What applying does to one value.', 'flx-setup' ),
		'values'      => array(
			'ADD'    => array( 'value' => 'add', 'description' => __( 'New: the site has nothing there.', 'flx-setup' ) ),
			'CHANGE' => array( 'value' => 'change', 'description' => __( 'The value changes.', 'flx-setup' ) ),
			'MANUAL' => array( 'value' => 'manual', 'description' => __( 'Changed by hand after the preset wrote it; kept unless forced.', 'flx-setup' ) ),
			'KEEP'   => array( 'value' => 'keep', 'description' => __( 'Has a value and only empty ones are filled in; kept unless forced.', 'flx-setup' ) ),
			'SAME'   => array( 'value' => 'same', 'description' => __( 'Already the same.', 'flx-setup' ) ),
		),
	)
);

flx_gql_enum(
	'FlxSetupPresetPageMode',
	array(
		'description' => __( 'What happens to a page of a preset.', 'flx-setup' ),
		'values'      => array(
			'NEW'     => array( 'value' => 'new', 'description' => __( 'A new page is made.', 'flx-setup' ) ),
			'APPEND'  => array( 'value' => 'append', 'description' => __( 'Its sections go below what a page of the site already has.', 'flx-setup' ) ),
			'REPLACE' => array( 'value' => 'replace', 'description' => __( 'Its sections take the place of the content of a page of the site; the old content stays in its revisions.', 'flx-setup' ) ),
			'SKIP'    => array( 'value' => 'skip', 'description' => __( 'The page of the site stays as it is.', 'flx-setup' ) ),
			'UPDATE'  => array( 'value' => 'update', 'description' => __( 'The page the preset made before is brought up to date; what was changed by hand stays.', 'flx-setup' ) ),
		),
	)
);

flx_gql_enum(
	'FlxSetupPresetValueKind',
	array(
		'description' => __( 'How to show a value.', 'flx-setup' ),
		'values'      => array(
			'EMPTY'  => array( 'value' => 'empty', 'description' => __( 'No value.', 'flx-setup' ) ),
			'TEXT'   => array( 'value' => 'text', 'description' => __( 'Text, may have several lines.', 'flx-setup' ) ),
			'BOOL'   => array( 'value' => 'bool', 'description' => __( 'On or off; the text says which.', 'flx-setup' ) ),
			'COLOR'  => array( 'value' => 'color', 'description' => __( 'One colour; the text is its code.', 'flx-setup' ) ),
			'COLORS' => array( 'value' => 'colors', 'description' => __( 'A palette.', 'flx-setup' ) ),
			'IMAGE'  => array( 'value' => 'image', 'description' => __( 'A picture; the text is its file name.', 'flx-setup' ) ),
			'CODE'   => array( 'value' => 'code', 'description' => __( 'A structured value as JSON.', 'flx-setup' ) ),
		),
	)
);

flx_gql_enum(
	'FlxSetupProfileFieldKind',
	array(
		'description' => __( 'Form field of an organisation detail.', 'flx-setup' ),
		'values'      => array(
			'TEXT'     => array( 'value' => 'text', 'description' => __( 'One line of text.', 'flx-setup' ) ),
			'TEXTAREA' => array( 'value' => 'textarea', 'description' => __( 'Several lines of text.', 'flx-setup' ) ),
			'IMAGE'    => array( 'value' => 'image', 'description' => __( 'Media library image (value: attachment id).', 'flx-setup' ) ),
			'COLORS'   => array( 'value' => 'colors', 'description' => __( 'Named colours (items).', 'flx-setup' ) ),
			'LINKS'    => array( 'value' => 'links', 'description' => __( 'Named addresses (items).', 'flx-setup' ) ),
		),
	)
);

/* ---------- Types ---------- */

flx_gql_type(
	'FlxSetupPresetUpdate',
	array(
		'description' => __( 'A pending update of an applied preset.', 'flx-setup' ),
		'fields'      => array(
			'id'          => array( 'type' => 'String!', 'description' => __( 'Update id.', 'flx-setup' ) ),
			'title'       => array( 'type' => 'String!', 'description' => __( 'Title.', 'flx-setup' ) ),
			'description' => array( 'type' => 'String!', 'description' => __( 'What it brings.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetVariant',
	array(
		'description' => __( 'A start of a preset: the same look with the pages of one sector.', 'flx-setup' ),
		'fields'      => array(
			'id'             => array( 'type' => 'String!', 'description' => __( 'Id of the start.', 'flx-setup' ) ),
			'name'           => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'description'    => array( 'type' => 'String!', 'description' => __( 'What it sets up.', 'flx-setup' ) ),
			'missingPlugins' => array( 'type' => '[String!]!', 'description' => __( 'Plugins to install or activate first; empty when the user may not install plugins.', 'flx-setup' ) ),
			'blocked'        => array( 'type' => 'Boolean!', 'description' => __( 'It needs plugins this user may not install.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPreset',
	array(
		'description' => __( 'A preset on this site.', 'flx-setup' ),
		'fields'      => array(
			'id'             => array( 'type' => 'String!', 'description' => __( 'Preset id.', 'flx-setup' ) ),
			'name'           => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'description'    => array( 'type' => 'String!', 'description' => __( 'What it sets up.', 'flx-setup' ) ),
			'version'        => array( 'type' => 'String!', 'description' => __( 'Version of the preset file.', 'flx-setup' ) ),
			'error'          => array( 'type' => 'String!', 'description' => __( 'Why the file cannot be used; empty when it can.', 'flx-setup' ) ),
			'applied'        => array( 'type' => 'Boolean!', 'description' => __( 'It was applied to this site.', 'flx-setup' ) ),
			'appliedAt'      => array( 'type' => 'String!', 'description' => __( 'Date it was applied, in the user\'s language.', 'flx-setup' ) ),
			'queued'         => array( 'type' => 'Boolean!', 'description' => __( 'Its plugin was activated and it waits to be previewed.', 'flx-setup' ) ),
			'missing'        => array( 'type' => '[String!]!', 'description' => __( 'Requirements this site does not meet, as text.', 'flx-setup' ) ),
			'missingPlugins' => array( 'type' => '[String!]!', 'description' => __( 'Plugins to install or activate first; empty when the user may not install plugins.', 'flx-setup' ) ),
			'updates'        => array( 'type' => '[FlxSetupPresetUpdate!]!', 'description' => __( 'Pending updates, oldest first.', 'flx-setup' ) ),
			'variants'       => array( 'type' => '[FlxSetupPresetVariant!]!', 'description' => __( 'Starts to choose from; empty when the preset has only one.', 'flx-setup' ) ),
			'variant'        => array( 'type' => 'String!', 'description' => __( 'Start that was applied, or else the one that fits this site; empty without starts.', 'flx-setup' ) ),
			'newContent'     => array( 'type' => 'Boolean!', 'description' => __( 'The preset file is newer than what was applied.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetPatch',
	array(
		'description' => __( 'A proposed change that waits for approval.', 'flx-setup' ),
		'fields'      => array(
			'id'     => array( 'type' => 'String!', 'description' => __( 'Patch id.', 'flx-setup' ) ),
			'title'  => array( 'type' => 'String!', 'description' => __( 'Its note.', 'flx-setup' ) ),
			'source' => array( 'type' => 'String!', 'description' => __( 'Who proposed it: AI, MCP or PANEL.', 'flx-setup' ) ),
			'user'   => array( 'type' => 'String!', 'description' => __( 'User it was proposed for; empty when unknown.', 'flx-setup' ) ),
			'client' => array( 'type' => 'String!', 'description' => __( 'Name of the access key an outside client used; empty when there is none.', 'flx-setup' ) ),
			'page'   => array( 'type' => 'String!', 'description' => __( 'Page whose sections change; empty for other changes.', 'flx-setup' ) ),
			'at'     => array( 'type' => 'String!', 'description' => __( 'When, in the user\'s language.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetUnfinished',
	array(
		'description' => __( 'A change that was interrupted. Go on with it or undo it before anything else is applied.', 'flx-setup' ),
		'fields'      => array(
			'run'   => array( 'type' => 'String!', 'description' => __( 'Id of the change.', 'flx-setup' ) ),
			'title' => array( 'type' => 'String!', 'description' => __( 'Preset, update or patch.', 'flx-setup' ) ),
			'done'  => array( 'type' => 'Int!', 'description' => __( 'Steps done.', 'flx-setup' ) ),
			'total' => array( 'type' => 'Int!', 'description' => __( 'All steps.', 'flx-setup' ) ),
			'at'    => array( 'type' => 'String!', 'description' => __( 'When it last wrote something, in the user\'s language.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetOverview',
	array(
		'description' => __( 'Presets of this site and the changes that wait for approval.', 'flx-setup' ),
		'fields'      => array(
			'presets'    => array( 'type' => '[FlxSetupPreset!]!', 'description' => __( 'Presets the theme and plugins bring, and imported ones.', 'flx-setup' ) ),
			'patches'    => array( 'type' => '[FlxSetupPresetPatch!]!', 'description' => __( 'Waiting changes, newest first.', 'flx-setup' ) ),
			'unfinished' => array( 'type' => 'FlxSetupPresetUnfinished', 'description' => __( 'Change that was interrupted; null when there is none.', 'flx-setup' ) ),
			'siteFilled' => array( 'type' => 'Boolean!', 'description' => __( 'The site already has its own content; start with filling only what is empty.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetColor',
	array(
		'description' => __( 'A named colour.', 'flx-setup' ),
		'fields'      => array(
			'name'  => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'value' => array( 'type' => 'String!', 'description' => __( 'CSS colour.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetValue',
	array(
		'description' => __( 'A value as the preview shows it. Secrets are never shown.', 'flx-setup' ),
		'fields'      => array(
			'kind'      => array( 'type' => 'FlxSetupPresetValueKind!', 'description' => __( 'How to show it.', 'flx-setup' ) ),
			'text'      => array( 'type' => 'String!', 'description' => __( 'Text.', 'flx-setup' ) ),
			'truncated' => array( 'type' => 'Boolean!', 'description' => __( 'The text was cut because it is very long.', 'flx-setup' ) ),
			'colors'    => array( 'type' => '[FlxSetupPresetColor!]!', 'description' => __( 'Colours of a palette.', 'flx-setup' ) ),
			'image'     => array( 'type' => 'String!', 'description' => __( 'Picture address; empty when there is none.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetRow',
	array(
		'description' => __( 'One change of a preview.', 'flx-setup' ),
		'fields'      => array(
			'target'     => array( 'type' => 'String!', 'description' => __( 'Technical key; send it back to apply the change.', 'flx-setup' ) ),
			'parent'     => array( 'type' => 'String', 'description' => __( 'Key of the item this is a part of (a section of a page); null for a whole item.', 'flx-setup' ) ),
			'what'       => array( 'type' => 'String!', 'description' => __( 'Name in plain words.', 'flx-setup' ) ),
			'detail'     => array( 'type' => 'String!', 'description' => __( 'Second line: type, address or what the setting does.', 'flx-setup' ) ),
			'status'     => array( 'type' => 'FlxSetupPresetStatus!', 'description' => __( 'What applying does.', 'flx-setup' ) ),
			'old'        => array( 'type' => 'FlxSetupPresetValue!', 'description' => __( 'Value now.', 'flx-setup' ) ),
			'new'        => array( 'type' => 'FlxSetupPresetValue!', 'description' => __( 'Value after applying.', 'flx-setup' ) ),
			'note'       => array( 'type' => 'String!', 'description' => __( 'Another preset writes the same value; empty when none does.', 'flx-setup' ) ),
			'canPreview' => array( 'type' => 'Boolean!', 'description' => __( 'flxSetupPresetPreviewLink shows it on the real site.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetGroup',
	array(
		'description' => __( 'Changes that belong together (pages, colours, settings of one plugin…).', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Group key.', 'flx-setup' ) ),
			'label' => array( 'type' => 'String!', 'description' => __( 'Heading.', 'flx-setup' ) ),
			'rows'  => array( 'type' => '[FlxSetupPresetRow!]!', 'description' => __( 'Changes.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetCounts',
	array(
		'description' => __( 'Number of changes by status.', 'flx-setup' ),
		'fields'      => array(
			'add'    => array( 'type' => 'Int!', 'description' => __( 'New.', 'flx-setup' ) ),
			'change' => array( 'type' => 'Int!', 'description' => __( 'Will change.', 'flx-setup' ) ),
			'manual' => array( 'type' => 'Int!', 'description' => __( 'Changed by hand.', 'flx-setup' ) ),
			'keep'   => array( 'type' => 'Int!', 'description' => __( 'Kept.', 'flx-setup' ) ),
			'same'   => array( 'type' => 'Int!', 'description' => __( 'Already the same.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetPage',
	array(
		'description' => __( 'A page of a preset and where it goes on this site.', 'flx-setup' ),
		'fields'      => array(
			'key'     => array( 'type' => 'String!', 'description' => __( 'Key of the page in the preset.', 'flx-setup' ) ),
			'title'   => array( 'type' => 'String!', 'description' => __( 'Its title.', 'flx-setup' ) ),
			'purpose' => array( 'type' => 'String!', 'description' => __( 'What it is for (home, contact, donation page…), in the user\'s language; empty when it has no special use.', 'flx-setup' ) ),
			'mode'    => array( 'type' => 'FlxSetupPresetPageMode!', 'description' => __( 'What happens to it.', 'flx-setup' ) ),
			'pageId'  => array( 'type' => 'Int!', 'description' => __( 'Page of the site it goes to or that has the same use; 0 when there is none.', 'flx-setup' ) ),
			'page'    => array( 'type' => 'String!', 'description' => __( 'Title of that page.', 'flx-setup' ) ),
			'reason'  => array( 'type' => 'String!', 'description' => __( 'How that page was found, in the user\'s language.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetSitePage',
	array(
		'description' => __( 'A page of this site a page of the preset can go to.', 'flx-setup' ),
		'fields'      => array(
			'id'     => array( 'type' => 'Int!', 'description' => __( 'Page ID.', 'flx-setup' ) ),
			'title'  => array( 'type' => 'String!', 'description' => __( 'Title.', 'flx-setup' ) ),
			'path'   => array( 'type' => 'String!', 'description' => __( 'Address on the site.', 'flx-setup' ) ),
			'status' => array( 'type' => 'String!', 'description' => __( 'Status in WordPress (publish, draft…).', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetDetail',
	array(
		'description' => __( 'A detail of the organisation found on this site while the profile is empty there.', 'flx-setup' ),
		'fields'      => array(
			'label'  => array( 'type' => 'String!', 'description' => __( 'Field.', 'flx-setup' ) ),
			'value'  => array( 'type' => 'String!', 'description' => __( 'What was found.', 'flx-setup' ) ),
			'source' => array( 'type' => 'String!', 'description' => __( 'Where, in the user\'s language.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetPreview',
	array(
		'description' => __( 'What applying would do.', 'flx-setup' ),
		'fields'      => array(
			'title'     => array( 'type' => 'String!', 'description' => __( 'Preset, update or patch.', 'flx-setup' ) ),
			'mode'      => array( 'type' => 'FlxSetupPresetMode!', 'description' => __( 'Mode the plan was made with.', 'flx-setup' ) ),
			'counts'    => array( 'type' => 'FlxSetupPresetCounts!', 'description' => __( 'Number of changes by status.', 'flx-setup' ) ),
			'warnings'  => array( 'type' => '[String!]!', 'description' => __( 'What the site cannot take.', 'flx-setup' ) ),
			'groups'    => array( 'type' => '[FlxSetupPresetGroup!]!', 'description' => __( 'Changes, grouped.', 'flx-setup' ) ),
			'pages'     => array( 'type' => '[FlxSetupPresetPage!]!', 'description' => __( 'Pages of the preset that are made of sections, with where each goes; empty for updates and patches.', 'flx-setup' ) ),
			'sitePages' => array( 'type' => '[FlxSetupPresetSitePage!]!', 'description' => __( 'Pages of the site to choose from (at most 100).', 'flx-setup' ) ),
			'details'   => array( 'type' => '[FlxSetupPresetDetail!]!', 'description' => __( 'What siteData would use.', 'flx-setup' ) ),
			'base'      => array( 'type' => 'String!', 'description' => __( 'State of the page a waiting change of sections was compared with; send it back when applying.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupProfileItem',
	array(
		'description' => __( 'A named colour or address of the organisation.', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Name (primary, instagram…).', 'flx-setup' ) ),
			'value' => array( 'type' => 'String!', 'description' => __( 'Colour or address.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupProfileField',
	array(
		'description' => __( 'A field of the organisation profile.', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Field key.', 'flx-setup' ) ),
			'label' => array( 'type' => 'String!', 'description' => __( 'Label.', 'flx-setup' ) ),
			'kind'  => array( 'type' => 'FlxSetupProfileFieldKind!', 'description' => __( 'Form field to show.', 'flx-setup' ) ),
			'value' => array( 'type' => 'String!', 'description' => __( 'Value of a text or image field.', 'flx-setup' ) ),
			'items' => array( 'type' => '[FlxSetupProfileItem!]!', 'description' => __( 'Entries of a colour or address field.', 'flx-setup' ) ),
			'image' => array( 'type' => 'String!', 'description' => __( 'Address of the chosen image.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetCount',
	array(
		'description' => __( 'A status and how often it occurred.', 'flx-setup' ),
		'fields'      => array(
			'status' => array( 'type' => 'String!', 'description' => __( 'Status key.', 'flx-setup' ) ),
			'label'  => array( 'type' => 'String!', 'description' => __( 'Status in the user\'s language.', 'flx-setup' ) ),
			'count'  => array( 'type' => 'Int!', 'description' => __( 'Number of values.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetEvent',
	array(
		'description' => __( 'A record of the preset history.', 'flx-setup' ),
		'fields'      => array(
			'at'      => array( 'type' => 'String!', 'description' => __( 'When, in the user\'s language.', 'flx-setup' ) ),
			'kind'    => array( 'type' => 'String!', 'description' => __( 'base, migration, sync, patch, revert, remove, skip or profile.', 'flx-setup' ) ),
			'action'  => array( 'type' => 'String!', 'description' => __( 'What happened, in the user\'s language.', 'flx-setup' ) ),
			'title'   => array( 'type' => 'String!', 'description' => __( 'Details.', 'flx-setup' ) ),
			'preset'  => array( 'type' => 'String!', 'description' => __( 'Name of the preset.', 'flx-setup' ) ),
			'source'  => array( 'type' => 'String!', 'description' => __( 'PANEL, AI, MCP or CLI.', 'flx-setup' ) ),
			'user'    => array( 'type' => 'String!', 'description' => __( 'Who did it; empty when unknown.', 'flx-setup' ) ),
			'counts'  => array( 'type' => '[FlxSetupPresetCount!]!', 'description' => __( 'Values by status.', 'flx-setup' ) ),
			'run'     => array( 'type' => 'String!', 'description' => __( 'Id of the change; empty when it has none.', 'flx-setup' ) ),
			'canUndo' => array( 'type' => 'Boolean!', 'description' => __( 'It can still be undone.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetHistory',
	array(
		'description' => __( 'A page of the preset history, newest first.', 'flx-setup' ),
		'fields'      => array(
			'rows'  => array( 'type' => '[FlxSetupPresetEvent!]!', 'description' => __( 'Records (20 per page).', 'flx-setup' ) ),
			'total' => array( 'type' => 'Int!', 'description' => __( 'All records.', 'flx-setup' ) ),
			'page'  => array( 'type' => 'Int!', 'description' => __( 'This page.', 'flx-setup' ) ),
			'pages' => array( 'type' => 'Int!', 'description' => __( 'Number of pages.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetSection',
	array(
		'description' => __( 'A part an export can hold.', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Section key.', 'flx-setup' ) ),
			'label' => array( 'type' => 'String!', 'description' => __( 'Label.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupPresetTools',
	array(
		'description' => __( 'Export options and the setting for outside clients.', 'flx-setup' ),
		'fields'      => array(
			'sections'  => array( 'type' => '[FlxSetupPresetSection!]!', 'description' => __( 'Parts to choose from.', 'flx-setup' ) ),
			'exportUrl' => array( 'type' => 'String!', 'description' => __( 'Signed download address of this user; add sections[] and pages=1.', 'flx-setup' ) ),
			'mcpDirect' => array( 'type' => 'Boolean!', 'description' => __( 'Outside MCP clients may apply changes without approval.', 'flx-setup' ) ),
		),
	)
);

flx_gql_input(
	'FlxSetupProfileItemInput',
	array(
		'description' => __( 'A named colour or address.', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Name (primary, instagram…).', 'flx-setup' ) ),
			'value' => array( 'type' => 'String!', 'description' => __( 'Colour (#RRGGBB) or address; empty removes it.', 'flx-setup' ) ),
		),
	)
);

flx_gql_input(
	'FlxSetupProfileFieldInput',
	array(
		'description' => __( 'New value of a profile field.', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Field key.', 'flx-setup' ) ),
			'value' => array( 'type' => 'String', 'description' => __( 'Value of a text or image field.', 'flx-setup' ) ),
			'items' => array( 'type' => '[FlxSetupProfileItemInput!]', 'description' => __( 'All entries of a colour or address field.', 'flx-setup' ) ),
		),
	)
);

flx_gql_input(
	'FlxSetupPresetPageInput',
	array(
		'description' => __( 'What to do with a page of a preset.', 'flx-setup' ),
		'fields'      => array(
			'key'    => array( 'type' => 'String!', 'description' => __( 'Key of the page in the preset.', 'flx-setup' ) ),
			'mode'   => array( 'type' => 'FlxSetupPresetPageMode!', 'description' => __( 'What happens to it.', 'flx-setup' ) ),
			'pageId' => array( 'type' => 'Int', 'description' => __( 'Page of the site it goes to; needed for APPEND and REPLACE when none was found.', 'flx-setup' ) ),
		),
	)
);

/* ---------- Queries ---------- */

flx_gql_query(
	'flxSetupPresets',
	array(
		'description' => __( 'Presets of this site and the changes that wait for approval.', 'flx-setup' ),
		'type'        => 'FlxSetupPresetOverview!',
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'resolve'     => static fn(): array => FLXK_Presets_Service::overview(),
	)
);

flx_gql_query(
	'flxSetupPresetPreview',
	array(
		'description' => __( 'What applying a preset, an update or a patch would do. Writes nothing.', 'flx-setup' ),
		'type'        => 'FlxSetupPresetPreview!',
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'args'        => array(
			'kind'   => array( 'type' => 'FlxSetupPresetKind!', 'description' => __( 'What to preview.', 'flx-setup' ) ),
			'id'     => array( 'type' => 'String!', 'description' => __( 'Preset id, or the patch id for a patch.', 'flx-setup' ) ),
			'update' => array( 'type' => 'String', 'description' => __( 'Update id when previewing an update.', 'flx-setup' ) ),
			'mode'   => array( 'type' => 'FlxSetupPresetMode', 'description' => __( 'Mode for a preset (default: APPLY).', 'flx-setup' ) ),
			'same'   => array( 'type' => 'Boolean', 'description' => __( 'Also list the values that are already the same.', 'flx-setup' ) ),
		) + flxk_gql_preset_choices(),
		'resolve'     => static fn( $root, array $args ): array => flxk_gql_ok(
			FLXK_Presets_Service::preview(
				flx_gql_str( $args['kind'] ?? '' ),
				flx_gql_str( $args['id'] ?? '' ),
				flx_gql_str( $args['update'] ?? '' ),
				flx_gql_str( $args['mode'] ?? 'apply' ),
				! empty( $args['same'] ),
				flxk_gql_preset_more( $args )
			)
		),
	)
);

flx_gql_query(
	'flxSetupProfile',
	array(
		'description' => __( 'The organisation profile that presets and plugins read.', 'flx-setup' ),
		'type'        => '[FlxSetupProfileField!]!',
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'resolve'     => static fn(): array => FLXK_Presets_Service::profile(),
	)
);

flx_gql_query(
	'flxSetupPresetHistory',
	array(
		'description' => __( 'What presets, updates and patches changed.', 'flx-setup' ),
		'type'        => 'FlxSetupPresetHistory!',
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'args'        => array(
			'page' => array( 'type' => 'Int', 'description' => __( 'Page, from 1 (20 records per page).', 'flx-setup' ) ),
		),
		'resolve'     => static fn( $root, array $args ): array => FLXK_Presets_Service::history( max( 1, flx_gql_int( $args['page'] ?? 1, 1 ) ) ),
	)
);

flx_gql_query(
	'flxSetupPresetTools',
	array(
		'description' => __( 'Export options and the setting for outside clients.', 'flx-setup' ),
		'type'        => 'FlxSetupPresetTools!',
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'resolve'     => static fn(): array => FLXK_Presets_Service::tools(),
	)
);

/* ---------- Mutations ---------- */

flx_gql_mutation(
	'flxSetupPresetApply',
	array(
		'description' => __( 'Applies the selected changes of a preset, an update or a patch. The result carries the id to undo it with.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'kind'     => array( 'type' => 'FlxSetupPresetKind!', 'description' => __( 'What to apply.', 'flx-setup' ) ),
			'id'       => array( 'type' => 'String!', 'description' => __( 'Preset id, or the patch id for a patch.', 'flx-setup' ) ),
			'update'   => array( 'type' => 'String', 'description' => __( 'Update id when applying an update.', 'flx-setup' ) ),
			'mode'     => array( 'type' => 'FlxSetupPresetMode', 'description' => __( 'Mode for a preset (default: APPLY).', 'flx-setup' ) ),
			'selected' => array( 'type' => '[String!]!', 'description' => __( 'Keys of the changes to write.', 'flx-setup' ) ),
			'force'    => array( 'type' => '[String!]', 'description' => __( 'Keys of kept values to overwrite as well.', 'flx-setup' ) ),
			'base'     => array( 'type' => 'String', 'description' => __( 'State from the preview of a waiting change of sections; the change is refused when the page is different by now.', 'flx-setup' ) ),
		) + flxk_gql_preset_choices(),
		'output'      => flxk_gql_preset_result(),
		'resolve'     => static fn( array $input ) => FLXK_Presets_Service::apply(
			flx_gql_str( $input['kind'] ?? '' ),
			flx_gql_str( $input['id'] ?? '' ),
			flx_gql_str( $input['update'] ?? '' ),
			flx_gql_str( $input['mode'] ?? 'apply' ),
			flxk_gql_strings( $input['selected'] ?? array() ),
			flxk_gql_strings( $input['force'] ?? array() ),
			flxk_gql_preset_more( $input )
		),
	)
);

flx_gql_mutation(
	'flxSetupPresetContinue',
	array(
		'description' => __( 'Goes on with a change that needs several requests or that was interrupted. Repeat until finished is true.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'run' => array( 'type' => 'String!', 'description' => __( 'Id of the change.', 'flx-setup' ) ),
		),
		'output'      => flxk_gql_preset_result(),
		'resolve'     => static fn( array $input ) => FLXK_Presets_Service::proceed( flx_gql_str( $input['run'] ?? '' ) ),
	)
);

flx_gql_mutation(
	'flxSetupPresetPreviewLink',
	array(
		'description' => __( 'Makes a link that shows a page the way applying would leave it. It works once, for an hour, and only for this user. The site does not change.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'kind'     => array( 'type' => 'FlxSetupPresetKind!', 'description' => __( 'What to preview.', 'flx-setup' ) ),
			'id'       => array( 'type' => 'String!', 'description' => __( 'Preset id, or the patch id for a patch.', 'flx-setup' ) ),
			'update'   => array( 'type' => 'String', 'description' => __( 'Update id when previewing an update.', 'flx-setup' ) ),
			'mode'     => array( 'type' => 'FlxSetupPresetMode', 'description' => __( 'Mode for a preset (default: APPLY).', 'flx-setup' ) ),
			'target'   => array( 'type' => 'String!', 'description' => __( 'Key of the page (a row with canPreview).', 'flx-setup' ) ),
			'selected' => array( 'type' => '[String!]!', 'description' => __( 'Keys of the changes to show.', 'flx-setup' ) ),
			'force'    => array( 'type' => '[String!]', 'description' => __( 'Keys of kept values to show overwritten.', 'flx-setup' ) ),
			'frame'    => array( 'type' => 'Boolean', 'description' => __( 'For a small picture inside the admin: without the admin bar and the line that says it is a preview.', 'flx-setup' ) ),
		) + flxk_gql_preset_choices(),
		'output'      => array(
			'after'  => array( 'type' => 'String', 'description' => __( 'Address of the page after applying.', 'flx-setup' ) ),
			'before' => array( 'type' => 'String', 'description' => __( 'Address of the page now; empty when it does not exist yet.', 'flx-setup' ) ),
		),
		'resolve'     => static fn( array $input ) => FLXK_Presets_Service::preview_link(
			flx_gql_str( $input['kind'] ?? '' ),
			flx_gql_str( $input['id'] ?? '' ),
			flx_gql_str( $input['update'] ?? '' ),
			flx_gql_str( $input['mode'] ?? 'apply' ),
			flxk_gql_preset_more( $input ),
			flxk_gql_strings( $input['selected'] ?? array() ),
			flxk_gql_strings( $input['force'] ?? array() ),
			flx_gql_str( $input['target'] ?? '' ),
			! empty( $input['frame'] )
		),
	)
);

flx_gql_mutation(
	'flxSetupPresetRemove',
	array(
		'description' => __( 'Takes a preset back: values it wrote return to what they were, values changed by hand stay, pages it made go to the trash.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'id' => array( 'type' => 'String!', 'description' => __( 'Preset id.', 'flx-setup' ) ),
		),
		'output'      => flxk_gql_preset_result(),
		'resolve'     => static fn( array $input ) => FLXK_Presets_Service::remove( flx_gql_str( $input['id'] ?? '' ) ),
	)
);

flx_gql_mutation(
	'flxSetupPresetRevert',
	array(
		'description' => __( 'Undoes one applied change. Values that changed later are left alone.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'run' => array( 'type' => 'String!', 'description' => __( 'Id of the change.', 'flx-setup' ) ),
		),
		'output'      => flxk_gql_preset_result(),
		'resolve'     => static fn( array $input ) => FLXK_Presets_Service::revert( flx_gql_str( $input['run'] ?? '' ) ),
	)
);

flx_gql_mutation(
	'flxSetupPresetUpdateSkip',
	array(
		'description' => __( 'Skips a pending update of a preset; it is not offered again.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'id'     => array( 'type' => 'String!', 'description' => __( 'Preset id.', 'flx-setup' ) ),
			'update' => array( 'type' => 'String!', 'description' => __( 'Update id.', 'flx-setup' ) ),
		),
		'output'      => array(
			'ok' => array( 'type' => 'Boolean', 'description' => __( 'It is skipped.', 'flx-setup' ) ),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXK_Presets_Service::skip( flx_gql_str( $input['id'] ?? '' ), flx_gql_str( $input['update'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'ok' => true );
		},
	)
);

flx_gql_mutation(
	'flxSetupPresetRequirements',
	array(
		'description' => __( 'Installs and activates the plugins a preset needs that are still missing.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap() && current_user_can( 'install_plugins' ) && current_user_can( 'activate_plugins' ),
		'input'       => array(
			'id'      => array( 'type' => 'String!', 'description' => __( 'Preset id.', 'flx-setup' ) ),
			'variant' => array( 'type' => 'String', 'description' => __( 'Start of the preset; empty picks the one that fits.', 'flx-setup' ) ),
		),
		'output'      => array(
			'lines' => array( 'type' => '[FlxSetupLine!]', 'description' => __( 'What happened.', 'flx-setup' ) ),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXK_Presets_Service::requirements( flx_gql_str( $input['id'] ?? '' ), flx_gql_str( $input['variant'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'lines' => $r );
		},
	)
);

flx_gql_mutation(
	'flxSetupPresetPatchReject',
	array(
		'description' => __( 'Rejects a proposed change.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'id' => array( 'type' => 'String!', 'description' => __( 'Patch id.', 'flx-setup' ) ),
		),
		'output'      => array(
			'ok' => array( 'type' => 'Boolean', 'description' => __( 'It is rejected.', 'flx-setup' ) ),
		),
		'resolve'     => static function ( array $input ) {
			$r = FLXK_Presets_Service::patch_reject( flx_gql_str( $input['id'] ?? '' ) );
			return $r instanceof WP_Error ? $r : array( 'ok' => true );
		},
	)
);

flx_gql_mutation(
	'flxSetupPresetImport',
	array(
		'description' => __( 'Adds a preset from its JSON to the list. Nothing is applied.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'json' => array( 'type' => 'String!', 'description' => __( 'Content of preset.json.', 'flx-setup' ) ),
		),
		'output'      => array(
			'id'      => array( 'type' => 'String', 'description' => __( 'Id of the preset.', 'flx-setup' ) ),
			'message' => array( 'type' => 'String', 'description' => __( 'Result in one line.', 'flx-setup' ) ),
		),
		'resolve'     => static fn( array $input ) => FLXK_Presets_Service::import( flx_gql_str( $input['json'] ?? '' ) ),
	)
);

flx_gql_mutation(
	'flxSetupProfileSave',
	array(
		'description' => __( 'Saves fields of the organisation profile. Fields left out stay as they are.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'fields' => array( 'type' => '[FlxSetupProfileFieldInput!]!', 'description' => __( 'Fields to change.', 'flx-setup' ) ),
		),
		'output'      => array(
			'fields' => array(
				'type'        => '[FlxSetupProfileField!]',
				'description' => __( 'The profile after the change.', 'flx-setup' ),
				'resolve'     => static fn(): array => FLXK_Presets_Service::profile(),
			),
		),
		'resolve'     => static function ( array $input ) {
			$fields = array();
			foreach ( FLXK_Val::rows( $input['fields'] ?? array() ) as $f ) {
				$items = null;
				if ( isset( $f['items'] ) ) {
					$items = array();
					foreach ( FLXK_Val::rows( $f['items'] ) as $i ) {
						$items[] = array(
							'key'   => FLXK_Val::str( $i['key'] ?? '' ),
							'value' => FLXK_Val::str( $i['value'] ?? '' ),
						);
					}
				}
				$fields[] = array(
					'key'   => FLXK_Val::str( $f['key'] ?? '' ),
					'value' => isset( $f['value'] ) ? FLXK_Val::str( $f['value'] ) : null,
					'items' => $items,
				);
			}
			$r = FLXK_Presets_Service::save_profile( $fields );
			return $r instanceof WP_Error ? $r : array();
		},
	)
);

flx_gql_mutation(
	'flxSetupPresetSettingsSave',
	array(
		'description' => __( 'Lets outside MCP clients apply changes at once, or makes them wait for approval.', 'flx-setup' ),
		'cap'         => static fn(): bool => flxk_gql_presets_cap(),
		'input'       => array(
			'mcpDirect' => array( 'type' => 'Boolean!', 'description' => __( 'Apply without approval.', 'flx-setup' ) ),
		),
		'output'      => array(
			'mcpDirect' => array( 'type' => 'Boolean', 'description' => __( 'The setting now.', 'flx-setup' ) ),
		),
		'resolve'     => static function ( array $input ): array {
			FLXK_Presets_Service::save_settings( ! empty( $input['mcpDirect'] ) );
			return array( 'mcpDirect' => FLXK_Presets_Service::tools()['mcpDirect'] );
		},
	)
);
