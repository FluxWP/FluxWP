<?php
/**
 * Setup wizard in GraphQL: what the wizard offers and the anonymous summary of a run. The steps themselves are the
 * flxSetupWizardStep, flxSetupWizardUpdates and flxSetupWizardLogo mutations in schema.php. Loaded by schema.php.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxSetupWizardOutcome',
	array(
		'description' => __( 'How a wizard run ended.', 'flx-setup' ),
		'values'      => array(
			'DONE' => array( 'value' => 'done', 'description' => __( 'Finished.', 'flx-setup' ) ),
			'SKIP' => array( 'value' => 'skip', 'description' => __( 'Skipped with the skip button.', 'flx-setup' ) ),
			'LEFT' => array( 'value' => 'left', 'description' => __( 'The page was closed before the end.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardPackage',
	array(
		'description' => __( 'A package the wizard offers.', 'flx-setup' ),
		'fields'      => array(
			'slug'        => array( 'type' => 'String!', 'description' => __( 'Package slug.', 'flx-setup' ) ),
			'name'        => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'version'     => array( 'type' => 'String!', 'description' => __( 'Latest version.', 'flx-setup' ) ),
			'desc'        => array( 'type' => 'String!', 'description' => __( 'One sentence about it.', 'flx-setup' ) ),
			'recommended' => array( 'type' => 'Boolean!', 'description' => __( 'Selected from the start.', 'flx-setup' ) ),
			'icon'        => array( 'type' => 'String!', 'description' => __( 'Icon address; empty for a placeholder.', 'flx-setup' ) ),
			'thumb'       => array( 'type' => 'String!', 'description' => __( 'Preview image address; empty for a placeholder.', 'flx-setup' ) ),
			'active'      => array( 'type' => 'Boolean!', 'description' => __( 'Installed and active on this site.', 'flx-setup' ) ),
			'core'        => array( 'type' => 'Boolean!', 'description' => __( 'Belongs to a card of the first choice.', 'flx-setup' ) ),
			'group'       => array( 'type' => 'String!', 'description' => __( 'Key of the group it is listed in.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardCard',
	array(
		'description' => __( 'A card of the first choice; it selects its packages together.', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Key.', 'flx-setup' ) ),
			'slugs' => array( 'type' => '[String!]!', 'description' => __( 'Packages it selects.', 'flx-setup' ) ),
			'name'  => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'desc'  => array( 'type' => 'String!', 'description' => __( 'What it gives.', 'flx-setup' ) ),
			'art'   => array( 'type' => 'String!', 'description' => __( 'Image address; empty to use the preview of its first package.', 'flx-setup' ) ),
			'solo'  => array( 'type' => 'Boolean!', 'description' => __( 'Chosen on its own. Of the other cards only one is on at a time.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardGroup',
	array(
		'description' => __( 'A group of packages; each one is a step.', 'flx-setup' ),
		'fields'      => array(
			'key'  => array( 'type' => 'String!', 'description' => __( 'Key.', 'flx-setup' ) ),
			'name' => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'lead' => array( 'type' => 'String!', 'description' => __( 'One sentence about it.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardPreset',
	array(
		'description' => __( 'A preset the wizard offers.', 'flx-setup' ),
		'fields'      => array(
			'id'         => array( 'type' => 'String!', 'description' => __( 'Preset id; blank for none.', 'flx-setup' ) ),
			'name'       => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'desc'       => array( 'type' => 'String!', 'description' => __( 'What it creates.', 'flx-setup' ) ),
			'package'    => array( 'type' => 'String!', 'description' => __( 'Package that brings it; empty when it is on the site already.', 'flx-setup' ) ),
			'needsTheme' => array( 'type' => 'Boolean!', 'description' => __( 'Comes with the FluxWP theme.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardStyle',
	array(
		'description' => __( 'A colour style of the FluxWP theme.', 'flx-setup' ),
		'fields'      => array(
			'key'         => array( 'type' => 'String!', 'description' => __( 'Key; value of the STYLE step.', 'flx-setup' ) ),
			'name'        => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-setup' ) ),
			'desc'        => array( 'type' => 'String!', 'description' => __( 'Where it fits.', 'flx-setup' ) ),
			'primary'     => array( 'type' => 'String!', 'description' => __( 'Main colour.', 'flx-setup' ) ),
			'primaryDark' => array( 'type' => 'String!', 'description' => __( 'Main colour, darker.', 'flx-setup' ) ),
			'accent'      => array( 'type' => 'String!', 'description' => __( 'Accent colour.', 'flx-setup' ) ),
			'tint'        => array( 'type' => 'String!', 'description' => __( 'Tinted surface.', 'flx-setup' ) ),
			'tintSoft'    => array( 'type' => 'String!', 'description' => __( 'Lighter tinted surface.', 'flx-setup' ) ),
			'line'        => array( 'type' => 'String!', 'description' => __( 'Line colour.', 'flx-setup' ) ),
			'ink'         => array( 'type' => 'String!', 'description' => __( 'Heading colour.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardPage',
	array(
		'description' => __( 'A starter page.', 'flx-setup' ),
		'fields'      => array(
			'key'   => array( 'type' => 'String!', 'description' => __( 'Key; the PAGES step takes a comma separated list.', 'flx-setup' ) ),
			'title' => array( 'type' => 'String!', 'description' => __( 'Page title.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardNext',
	array(
		'description' => __( 'What to do after the setup, for a chosen package.', 'flx-setup' ),
		'fields'      => array(
			'slug'  => array( 'type' => 'String!', 'description' => __( 'Package it belongs to.', 'flx-setup' ) ),
			'title' => array( 'type' => 'String!', 'description' => __( 'Task.', 'flx-setup' ) ),
			'text'  => array( 'type' => 'String!', 'description' => __( 'Why.', 'flx-setup' ) ),
			'where' => array( 'type' => 'String!', 'description' => __( 'Where the setting is.', 'flx-setup' ) ),
			'url'   => array( 'type' => 'String!', 'description' => __( 'Address of the setting.', 'flx-setup' ) ),
			'icon'  => array( 'type' => 'String!', 'description' => __( 'Icon address; empty for a placeholder.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizardLegal',
	array(
		'description' => __( 'Addresses of the legal texts.', 'flx-setup' ),
		'fields'      => array(
			'terms'   => array( 'type' => 'String!', 'description' => __( 'Terms of Use.', 'flx-setup' ) ),
			'privacy' => array( 'type' => 'String!', 'description' => __( 'Privacy Policy.', 'flx-setup' ) ),
			'kvkk'    => array( 'type' => 'String!', 'description' => __( 'KVKK Privacy Notice.', 'flx-setup' ) ),
		),
	)
);

flx_gql_type(
	'FlxSetupWizard',
	array(
		'description' => __( 'Everything the setup wizard shows.', 'flx-setup' ),
		'fields'      => array(
			'siteName'        => array( 'type' => 'String!', 'description' => __( 'Site name.', 'flx-setup' ) ),
			'tagline'         => array( 'type' => 'String!', 'description' => __( 'Tagline.', 'flx-setup' ) ),
			'host'            => array( 'type' => 'String!', 'description' => __( 'Site host name.', 'flx-setup' ) ),
			'termsAccepted'   => array( 'type' => 'Boolean!', 'description' => __( 'The terms were accepted before.', 'flx-setup' ) ),
			'usageData'       => array( 'type' => 'Boolean!', 'description' => __( 'Usage data consent.', 'flx-setup' ) ),
			'legal'           => array( 'type' => 'FlxSetupWizardLegal!', 'description' => __( 'Legal texts.', 'flx-setup' ) ),
			'offline'         => array( 'type' => 'Boolean!', 'description' => __( 'The update server gave no package list.', 'flx-setup' ) ),
			'connectionError' => array( 'type' => 'String!', 'description' => __( 'Why; empty when there is a list.', 'flx-setup' ) ),
			'hasTheme'        => array( 'type' => 'Boolean!', 'description' => __( 'The FluxWP theme can be installed or is there.', 'flx-setup' ) ),
			'themeIcon'       => array( 'type' => 'String!', 'description' => __( 'Icon of the theme.', 'flx-setup' ) ),
			'setupIcon'       => array( 'type' => 'String!', 'description' => __( 'Icon of FluxWP Panel; also the placeholder of a missing icon.', 'flx-setup' ) ),
			'logo'            => array( 'type' => 'String!', 'description' => __( 'FluxWP logo.', 'flx-setup' ) ),
			'canUpload'       => array( 'type' => 'Boolean!', 'description' => __( 'The user can upload a logo.', 'flx-setup' ) ),
			'packages'        => array( 'type' => '[FlxSetupWizardPackage!]!', 'description' => __( 'Packages.', 'flx-setup' ) ),
			'core'            => array( 'type' => '[FlxSetupWizardCard!]!', 'description' => __( 'Cards of the first choice.', 'flx-setup' ) ),
			'groups'          => array( 'type' => '[FlxSetupWizardGroup!]!', 'description' => __( 'Package groups in order.', 'flx-setup' ) ),
			'presets'         => array( 'type' => '[FlxSetupWizardPreset!]!', 'description' => __( 'Presets.', 'flx-setup' ) ),
			'styles'          => array( 'type' => '[FlxSetupWizardStyle!]!', 'description' => __( 'Colour styles.', 'flx-setup' ) ),
			'pages'           => array( 'type' => '[FlxSetupWizardPage!]!', 'description' => __( 'Starter pages.', 'flx-setup' ) ),
			'nextSteps'       => array( 'type' => '[FlxSetupWizardNext!]!', 'description' => __( 'Tasks to suggest at the end.', 'flx-setup' ) ),
			'homeUrl'         => array( 'type' => 'String!', 'description' => __( 'Site address.', 'flx-setup' ) ),
			'dashboardUrl'    => array( 'type' => 'String!', 'description' => __( 'Admin dashboard.', 'flx-setup' ) ),
			'packagesUrl'     => array( 'type' => 'String!', 'description' => __( 'Packages screen.', 'flx-setup' ) ),
		),
	)
);

flx_gql_query(
	'flxSetupWizard',
	array(
		'description' => __( 'What the setup wizard offers on this site. Asks the update server when the package list is old.', 'flx-setup' ),
		'type'        => 'FlxSetupWizard!',
		'cap'         => static fn(): bool => flxk_gql_wizard_cap(),
		'resolve'     => static function (): array {
			flxk_gql_engine();
			return FLXK_Wizard_Service::screen();
		},
	)
);

flx_gql_mutation(
	'flxSetupWizardReport',
	array(
		'description' => __( 'Keeps the anonymous summary of a wizard run for the next usage report; ignored without the usage data consent.', 'flx-setup' ),
		'cap'         => 'manage_options',
		'input'       => array(
			'outcome'        => array( 'type' => 'FlxSetupWizardOutcome!', 'description' => __( 'How it ended.', 'flx-setup' ) ),
			'furthest'       => array( 'type' => 'Int!', 'description' => __( 'Number of the furthest step, from 0.', 'flx-setup' ) ),
			'total'          => array( 'type' => 'Int!', 'description' => __( 'Number of steps.', 'flx-setup' ) ),
			'furthestStep'   => array( 'type' => 'String!', 'description' => __( 'Name of the furthest step.', 'flx-setup' ) ),
			'path'           => array( 'type' => '[String!]', 'description' => __( 'Step names in the order they were seen.', 'flx-setup' ) ),
			'picked'         => array( 'type' => '[String!]', 'description' => __( 'Selected cards and packages.', 'flx-setup' ) ),
			'dropped'        => array( 'type' => '[String!]', 'description' => __( 'Cards and packages selected first and taken out later.', 'flx-setup' ) ),
			'recommendedOff' => array( 'type' => '[String!]', 'description' => __( 'Suggested cards and packages that were taken out.', 'flx-setup' ) ),
			'preset'         => array( 'type' => 'String', 'description' => __( 'Chosen preset.', 'flx-setup' ) ),
			'style'          => array( 'type' => 'String', 'description' => __( 'Chosen colour style.', 'flx-setup' ) ),
			'again'          => array( 'type' => 'Boolean', 'description' => __( 'The same run was reported before (the wizard reports at every step); it is not counted twice.', 'flx-setup' ) ),
			'seconds'        => array( 'type' => 'Int', 'description' => __( 'Length of the run, rounded to ten seconds.', 'flx-setup' ) ),
		),
		'output'      => array(
			'stored' => array( 'type' => 'Boolean', 'description' => __( 'It was kept.', 'flx-setup' ) ),
		),
		'resolve'     => static fn( array $input ): array => array(
			'stored' => FLXK_Wizard_Service::report(
				array(
					'out'     => $input['outcome'] ?? '',
					'max'     => $input['furthest'] ?? 0,
					'total'   => $input['total'] ?? 0,
					'at'      => $input['furthestStep'] ?? '',
					'path'    => $input['path'] ?? array(),
					'picked'  => $input['picked'] ?? array(),
					'dropped' => $input['dropped'] ?? array(),
					'rec_off' => $input['recommendedOff'] ?? array(),
					'preset'  => $input['preset'] ?? '',
					'style'   => $input['style'] ?? '',
					'secs'    => $input['seconds'] ?? 0,
				),
				! empty( $input['again'] )
			),
		),
	)
);
