<?php
/**
 * Certificate templates and their editor (Templates page), and the ready-made e-cards.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificateTemplateStatus',
	array(
		'description' => __( 'State of a template.', 'flx-certificates' ),
		'values'      => array(
			'ACTIVE'   => array( 'value' => 'active', 'description' => __( 'Can be chosen for new certificates.', 'flx-certificates' ) ),
			'INACTIVE' => array( 'value' => 'inactive', 'description' => __( 'Kept, but not offered.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_enum(
	'FlxCertificateBackgroundType',
	array(
		'description' => __( 'What a certificate is printed on.', 'flx-certificates' ),
		'values'      => array(
			'PDF'   => array( 'value' => 'pdf', 'description' => __( 'A PDF file.', 'flx-certificates' ) ),
			'IMAGE' => array( 'value' => 'image', 'description' => __( 'A picture.', 'flx-certificates' ) ),
			'NONE'  => array( 'value' => 'none', 'description' => __( 'A plain colour.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_enum(
	'FlxCertificateFieldType',
	array(
		'description' => __( 'Kind of a template field.', 'flx-certificates' ),
		'values'      => array(
			'TEXT'        => array( 'value' => 'text', 'description' => __( 'One line of text.', 'flx-certificates' ) ),
			'TEXTAREA'    => array( 'value' => 'textarea', 'description' => __( 'Text of several lines.', 'flx-certificates' ) ),
			'DATE'        => array( 'value' => 'date', 'description' => __( 'A date.', 'flx-certificates' ) ),
			'NUMBER'      => array( 'value' => 'number', 'description' => __( 'A number.', 'flx-certificates' ) ),
			'SELECT'      => array( 'value' => 'select', 'description' => __( 'One of several choices.', 'flx-certificates' ) ),
			'STATIC'      => array( 'value' => 'static', 'description' => __( 'Fixed text with placeholders; not in the form.', 'flx-certificates' ) ),
			'NUMBER_AUTO' => array( 'value' => 'number_auto', 'description' => __( 'The certificate number.', 'flx-certificates' ) ),
			'QR'          => array( 'value' => 'qr', 'description' => __( 'QR code of the certificate link.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_enum(
	'FlxCertificateFieldAlign',
	array(
		'description' => __( 'Alignment of a field.', 'flx-certificates' ),
		'values'      => array(
			'LEFT'   => array( 'value' => 'left', 'description' => __( 'Left.', 'flx-certificates' ) ),
			'CENTER' => array( 'value' => 'center', 'description' => __( 'Centre.', 'flx-certificates' ) ),
			'RIGHT'  => array( 'value' => 'right', 'description' => __( 'Right.', 'flx-certificates' ) ),
		),
	)
);

/** A field of a template; the input has the same fields (coordinates are points from the top left corner). */
$flxs_field_fields = array(
	'id'          => array( 'type' => 'String!', 'description' => __( 'Identifier inside the template.', 'flx-certificates' ) ),
	'key'         => array( 'type' => 'String!', 'description' => __( 'Placeholder key: {key} in texts.', 'flx-certificates' ) ),
	'label'       => array( 'type' => 'String!', 'description' => __( 'Label in the form.', 'flx-certificates' ) ),
	'type'        => array( 'type' => 'FlxCertificateFieldType!', 'description' => __( 'Kind.', 'flx-certificates' ) ),
	'default'     => array( 'type' => 'String!', 'description' => __( 'Default value, or the fixed text.', 'flx-certificates' ) ),
	'placeholder' => array( 'type' => 'String!', 'description' => __( 'Hint in the form.', 'flx-certificates' ) ),
	'options'     => array( 'type' => 'String!', 'description' => __( 'Choices, one per line.', 'flx-certificates' ) ),
	'required'    => array( 'type' => 'Boolean!', 'description' => __( 'Must be filled in.', 'flx-certificates' ) ),
	'draw'        => array( 'type' => 'Boolean!', 'description' => __( 'Printed on the certificate. Otherwise only in the form and in texts.', 'flx-certificates' ) ),
	'x'           => array( 'type' => 'Float!', 'description' => __( 'Left edge.', 'flx-certificates' ) ),
	'y'           => array( 'type' => 'Float!', 'description' => __( 'Top edge.', 'flx-certificates' ) ),
	'w'           => array( 'type' => 'Float!', 'description' => __( 'Width; the side of a QR code.', 'flx-certificates' ) ),
	'size'        => array( 'type' => 'Float!', 'description' => __( 'Font size.', 'flx-certificates' ) ),
	'font'        => array( 'type' => 'String!', 'description' => __( 'Font identifier.', 'flx-certificates' ) ),
	'color'       => array( 'type' => 'String!', 'description' => __( 'Colour, #rrggbb.', 'flx-certificates' ) ),
	'align'       => array( 'type' => 'FlxCertificateFieldAlign!', 'description' => __( 'Alignment.', 'flx-certificates' ) ),
	'lines'       => array( 'type' => 'Int!', 'description' => __( 'Most lines.', 'flx-certificates' ) ),
	'lineHeight'  => array( 'type' => 'Float!', 'description' => __( 'Line height as a multiple of the font size.', 'flx-certificates' ) ),
	'fit'         => array( 'type' => 'Boolean!', 'description' => __( 'Smaller letters when the text does not fit.', 'flx-certificates' ) ),
	'upper'       => array( 'type' => 'Boolean!', 'description' => __( 'Capital letters.', 'flx-certificates' ) ),
	'letter'      => array( 'type' => 'Float!', 'description' => __( 'Letter spacing.', 'flx-certificates' ) ),
	'page'        => array( 'type' => 'Int!', 'description' => __( 'Page of the PDF; 0 is the first.', 'flx-certificates' ) ),
);

flx_gql_type(
	'FlxCertificateTemplateField',
	array(
		'description' => __( 'A field of a template.', 'flx-certificates' ),
		'fields'      => $flxs_field_fields,
	)
);
flx_gql_input(
	'FlxCertificateTemplateFieldInput',
	array(
		'description' => __( 'A field of a template.', 'flx-certificates' ),
		'fields'      => $flxs_field_fields,
	)
);

flx_gql_type(
	'FlxCertificateTemplateBackground',
	array(
		'description' => __( 'What a certificate is printed on.', 'flx-certificates' ),
		'fields'      => array(
			'type'     => array( 'type' => 'FlxCertificateBackgroundType!', 'description' => __( 'Kind.', 'flx-certificates' ) ),
			'fileName' => array( 'type' => 'String!', 'description' => __( 'Name of the file, or empty.', 'flx-certificates' ) ),
			'url'      => array( 'type' => 'String!', 'description' => __( 'Address of the file, or empty.', 'flx-certificates' ) ),
			'color'    => array( 'type' => 'String!', 'description' => __( 'Colour without a file, #rrggbb.', 'flx-certificates' ) ),
		),
	)
);
flx_gql_input(
	'FlxCertificateTemplateBackgroundInput',
	array(
		'description' => __( 'What a certificate is printed on.', 'flx-certificates' ),
		'fields'      => array(
			'type'    => array( 'type' => 'FlxCertificateBackgroundType!', 'description' => __( 'Kind.', 'flx-certificates' ) ),
			'mediaId' => array( 'type' => 'Int', 'description' => __( 'New file from the media library. The stored file stays when left out.', 'flx-certificates' ) ),
			'color'   => array( 'type' => 'String!', 'description' => __( 'Colour without a file, #rrggbb.', 'flx-certificates' ) ),
		),
	)
);

$flxs_donor_fields = array(
	'selectable' => array( 'type' => 'Boolean!', 'description' => __( 'Donors can choose it on the donation page.', 'flx-certificates' ) ),
	'group'      => array( 'type' => 'String!', 'description' => __( 'Heading it stands under.', 'flx-certificates' ) ),
	'order'      => array( 'type' => 'Int!', 'description' => __( 'Order on that page.', 'flx-certificates' ) ),
);
$flxs_share_fields = array(
	'title'       => array( 'type' => 'String!', 'description' => __( 'Title of a shared link.', 'flx-certificates' ) ),
	'description' => array( 'type' => 'String!', 'description' => __( 'Text under it.', 'flx-certificates' ) ),
);
$flxs_text_fields  = array(
	'sms'          => array( 'type' => 'String!', 'description' => __( 'SMS text.', 'flx-certificates' ) ),
	'whatsapp'     => array( 'type' => 'String!', 'description' => __( 'WhatsApp text.', 'flx-certificates' ) ),
	'emailSubject' => array( 'type' => 'String!', 'description' => __( 'E-mail subject.', 'flx-certificates' ) ),
	'emailBody'    => array( 'type' => 'String!', 'description' => __( 'E-mail text.', 'flx-certificates' ) ),
);
foreach (
	array(
		'Donor'    => array( __( 'The template on the donation page.', 'flx-certificates' ), $flxs_donor_fields ),
		'Share'    => array( __( 'Preview of a shared certificate link.', 'flx-certificates' ), $flxs_share_fields ),
		'Messages' => array( __( 'Message texts. An empty one is replaced by the text in the settings.', 'flx-certificates' ), $flxs_text_fields ),
	) as $flxs_part_name => $flxs_part
) {
	flx_gql_type( 'FlxCertificateTemplate' . $flxs_part_name, array( 'description' => $flxs_part[0], 'fields' => $flxs_part[1] ) );
	flx_gql_input( 'FlxCertificateTemplate' . $flxs_part_name . 'Input', array( 'description' => $flxs_part[0], 'fields' => $flxs_part[1] ) );
}

flx_gql_type(
	'FlxCertificateTemplate',
	array(
		'description' => __( 'A certificate template: a background and the fields printed on it.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId'   => array( 'type' => 'Int!', 'description' => __( 'Template number.', 'flx-certificates' ), 'resolve' => static fn( $t ): int => flx_gql_int( flx_gql_arr( $t )['id'] ?? 0 ) ),
			'name'         => array( 'type' => 'String!', 'description' => __( 'Name in the dashboard.', 'flx-certificates' ) ),
			'status'       => array( 'type' => 'FlxCertificateTemplateStatus!', 'description' => __( 'State.', 'flx-certificates' ) ),
			'title'        => array( 'type' => 'String!', 'description' => __( 'Title of the certificates.', 'flx-certificates' ) ),
			'dateFormat'   => array( 'type' => 'String!', 'description' => __( 'Date format, as in PHP.', 'flx-certificates' ) ),
			'pageWidth'    => array( 'type' => 'Float!', 'description' => __( 'Page width in points.', 'flx-certificates' ) ),
			'pageHeight'   => array( 'type' => 'Float!', 'description' => __( 'Page height in points.', 'flx-certificates' ) ),
			'background'   => array( 'type' => 'FlxCertificateTemplateBackground!', 'description' => __( 'Background.', 'flx-certificates' ) ),
			'fields'       => array( 'type' => '[FlxCertificateTemplateField!]!', 'description' => __( 'Fields, in the order of the form.', 'flx-certificates' ) ),
			'fieldCount'   => array( 'type' => 'Int!', 'description' => __( 'Number of fields.', 'flx-certificates' ) ),
			'donor'        => array( 'type' => 'FlxCertificateTemplateDonor!', 'description' => __( 'On the donation page.', 'flx-certificates' ) ),
			'share'        => array( 'type' => 'FlxCertificateTemplateShare!', 'description' => __( 'Link preview.', 'flx-certificates' ) ),
			'messages'     => array( 'type' => 'FlxCertificateTemplateMessages!', 'description' => __( 'Its own message texts.', 'flx-certificates' ) ),
			'thumbUrl'     => array( 'type' => 'String!', 'description' => __( 'Small picture. Empty until the template is saved in the editor.', 'flx-certificates' ) ),
			'certificates' => array( 'type' => 'Int!', 'description' => __( 'Certificates made with it.', 'flx-certificates' ) ),
			'exportUrl'    => array( 'type' => 'String!', 'description' => __( 'Signed address of the JSON download.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_connection( 'FlxCertificateTemplate', __( 'A page of the templates.', 'flx-certificates' ) );

flx_gql_type(
	'FlxCertificateFontChoice',
	array(
		'description' => __( 'A font fields can be printed with.', 'flx-certificates' ),
		'fields'      => array(
			'id'   => array( 'type' => 'String!', 'description' => __( 'Font identifier.', 'flx-certificates' ) ),
			'name' => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateTemplateMeta',
	array(
		'description' => __( 'What the template editor needs besides the template.', 'flx-certificates' ),
		'fields'      => array(
			'fonts'           => array( 'type' => '[FlxCertificateFontChoice!]!', 'description' => __( 'Fonts of the package and the uploaded ones.', 'flx-certificates' ) ),
			'messages'        => array( 'type' => 'FlxCertificateTemplateMessages!', 'description' => __( 'Message texts of the settings.', 'flx-certificates' ) ),
			'rendererScripts' => array( 'type' => '[String!]!', 'description' => __( 'Browser PDF renderer scripts, in order.', 'flx-certificates' ) ),
			'rendererConfig'  => array( 'type' => 'String!', 'description' => __( 'FLXS_RENDER config as JSON.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateEcards',
	array(
		'description' => __( 'The ready-made e-cards a preset package brings.', 'flx-certificates' ),
		'fields'      => array(
			'total'  => array( 'type' => 'Int!', 'description' => __( 'Designs.', 'flx-certificates' ) ),
			'added'  => array( 'type' => 'Int!', 'description' => __( 'Designs that are templates already.', 'flx-certificates' ) ),
			'zipUrl' => array( 'type' => 'String!', 'description' => __( 'Signed address of the pictures as a zip file.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_query(
	'flxCertificateTemplates',
	array(
		'type'        => 'FlxCertificateTemplateConnection!',
		'description' => __( 'Templates in their own order.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => flx_gql_connection_args(),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			flx_gql_cache_tag( FLXS_Records::TAG_TEMPLATES );
			return flx_gql_paginate( flx_gql_arr( $args ), static fn( int $offset, int $limit ): array => FLXS_Template_Service::page( $offset, $limit ) );
		},
	)
);

flx_gql_query(
	'flxCertificateTemplate',
	array(
		'type'        => 'FlxCertificateTemplate',
		'description' => __( 'One template; null when there is none.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => array( 'id' => array( 'type' => 'Int!', 'description' => __( 'Template number.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( $s, array $args ): ?array {
			unset( $s );
			flx_gql_cache_tag( FLXS_Records::TAG_TEMPLATES );
			return FLXS_Template_Service::get( flx_gql_int( $args['id'] ?? 0 ) );
		},
	)
);

flx_gql_query(
	'flxCertificateTemplateMeta',
	array(
		'type'        => 'FlxCertificateTemplateMeta!',
		'description' => __( 'Fonts, default texts and the PDF renderer of the template editor.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'resolve'     => static fn(): array => FLXS_Template_Service::meta(),
	)
);

flx_gql_query(
	'flxCertificateEcards',
	array(
		'type'        => 'FlxCertificateEcards',
		'description' => __( 'The ready-made e-cards; null when no preset package brings them.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'resolve'     => static fn(): ?array => FLXS_Template_Service::ecards(),
	)
);

$flxs_tpl_id  = array( 'id' => array( 'type' => 'Int!', 'description' => __( 'Template number.', 'flx-certificates' ) ) );
$flxs_tpl_out = array( 'template' => array( 'type' => 'FlxCertificateTemplate', 'description' => __( 'The template as it is stored now.', 'flx-certificates' ) ) );
$flxs_tpl_res = static fn( int|bool|WP_Error $done, int $id = 0 ): array|WP_Error => $done instanceof WP_Error ? $done : array( 'template' => FLXS_Template_Service::get( is_int( $done ) ? $done : $id ) );

flx_gql_mutation(
	'flxCertificateTemplateSave',
	array(
		'description' => __( 'Creates or changes a template. The small picture is sent afterwards with flxCertificateTemplateThumb.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(
			'id'         => array( 'type' => 'Int', 'description' => __( 'Template to change; a new one when left out.', 'flx-certificates' ) ),
			'name'       => array( 'type' => 'String!', 'description' => __( 'Name in the dashboard.', 'flx-certificates' ) ),
			'status'     => array( 'type' => 'FlxCertificateTemplateStatus!', 'description' => __( 'State.', 'flx-certificates' ) ),
			'title'      => array( 'type' => 'String!', 'description' => __( 'Title of the certificates.', 'flx-certificates' ) ),
			'dateFormat' => array( 'type' => 'String!', 'description' => __( 'Date format, as in PHP.', 'flx-certificates' ) ),
			'pageWidth'  => array( 'type' => 'Float!', 'description' => __( 'Page width in points.', 'flx-certificates' ) ),
			'pageHeight' => array( 'type' => 'Float!', 'description' => __( 'Page height in points.', 'flx-certificates' ) ),
			'background' => array( 'type' => 'FlxCertificateTemplateBackgroundInput!', 'description' => __( 'Background.', 'flx-certificates' ) ),
			'fields'     => array( 'type' => '[FlxCertificateTemplateFieldInput!]!', 'description' => __( 'All fields, in the order of the form.', 'flx-certificates' ) ),
			'donor'      => array( 'type' => 'FlxCertificateTemplateDonorInput!', 'description' => __( 'On the donation page.', 'flx-certificates' ) ),
			'share'      => array( 'type' => 'FlxCertificateTemplateShareInput!', 'description' => __( 'Link preview.', 'flx-certificates' ) ),
			'messages'   => array( 'type' => 'FlxCertificateTemplateMessagesInput!', 'description' => __( 'Its own message texts.', 'flx-certificates' ) ),
		),
		'output'      => $flxs_tpl_out,
		'resolve'     => static fn( array $in ): array|WP_Error => $flxs_tpl_res( FLXS_Template_Service::save( FLXS_Val::row( $in ) ) ),
	)
);

flx_gql_mutation(
	'flxCertificateTemplateDuplicate',
	array(
		'description' => __( 'Makes an inactive copy.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => $flxs_tpl_id,
		'output'      => $flxs_tpl_out,
		'resolve'     => static fn( array $in ): array|WP_Error => $flxs_tpl_res( FLXS_Template_Service::duplicate( flx_gql_int( $in['id'] ?? 0 ) ) ),
	)
);

flx_gql_mutation(
	'flxCertificateTemplateSetStatus',
	array(
		'description' => __( 'Makes a template active or inactive.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => $flxs_tpl_id + array( 'status' => array( 'type' => 'FlxCertificateTemplateStatus!', 'description' => __( 'New state.', 'flx-certificates' ) ) ),
		'output'      => $flxs_tpl_out,
		'resolve'     => static function ( array $in ) use ( $flxs_tpl_res ): array|WP_Error {
			$id = flx_gql_int( $in['id'] ?? 0 );
			return $flxs_tpl_res( FLXS_Template_Service::set_status( $id, flx_gql_str( $in['status'] ?? '' ) ), $id );
		},
	)
);

flx_gql_mutation(
	'flxCertificateTemplateDelete',
	array(
		'description' => __( 'Deletes a template no certificate was made with (CONFLICT otherwise).', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => $flxs_tpl_id,
		'output'      => array( 'deletedId' => array( 'type' => 'Int', 'description' => __( 'Number of the deleted template.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( array $in ): array|WP_Error {
			$id   = flx_gql_int( $in['id'] ?? 0 );
			$done = FLXS_Template_Service::delete( $id );
			return $done instanceof WP_Error ? $done : array( 'deletedId' => $id );
		},
	)
);

flx_gql_mutation(
	'flxCertificateTemplateImport',
	array(
		'description' => __( 'Adds an exported template as an inactive one, with its background (upload context flx-certificates/template).', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array( 'uploadId' => array( 'type' => 'String!', 'description' => __( 'Uploaded JSON file.', 'flx-certificates' ) ) ),
		'output'      => $flxs_tpl_out,
		'resolve'     => static fn( array $in ): array|WP_Error => $flxs_tpl_res( FLXS_Template_Service::import( flx_gql_str( $in['uploadId'] ?? '' ) ) ),
	)
);

flx_gql_mutation(
	'flxCertificateTemplateThumb',
	array(
		'description' => __( 'Sets the small picture the browser drew (upload context flx-certificates/thumb, JPEG).', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => $flxs_tpl_id + array( 'uploadId' => array( 'type' => 'String!', 'description' => __( 'Uploaded JPEG.', 'flx-certificates' ) ) ),
		'output'      => $flxs_tpl_out,
		'resolve'     => static function ( array $in ) use ( $flxs_tpl_res ): array|WP_Error {
			$id = flx_gql_int( $in['id'] ?? 0 );
			return $flxs_tpl_res( FLXS_Template_Service::thumb( $id, flx_gql_str( $in['uploadId'] ?? '' ) ), $id );
		},
	)
);

flx_gql_mutation(
	'flxCertificateEcardsImport',
	array(
		'description' => __( 'Adds the missing ready-made e-cards as inactive templates.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(),
		'output'      => array(
			'added'  => array( 'type' => 'Int', 'description' => __( 'Templates that were added or repaired.', 'flx-certificates' ) ),
			'ecards' => array( 'type' => 'FlxCertificateEcards', 'description' => __( 'State afterwards.', 'flx-certificates' ) ),
		),
		'resolve'     => static function (): array|WP_Error {
			$added = FLXS_Template_Service::import_ecards();
			return $added instanceof WP_Error ? $added : array( 'added' => $added, 'ecards' => FLXS_Template_Service::ecards() );
		},
	)
);
