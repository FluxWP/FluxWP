<?php
/**
 * Two forms of Flux Forms with every common field, and the pages gates.mjs opens. Test site only.
 *
 *   wp eval-file tools/tests/forms/pages.php --path=$SITE
 */

global $wpdb;
$option = static fn( string $parent, int $n, string $value, int $step = 1 ): array => array( 'id_' => "{$parent}o{$n}", 'dataId' => "{$parent}o{$n}-id", 'type' => 'option', 'parent' => $parent, 'value' => $value, 'id_op' => "{$parent}o{$n}", 'step' => $step, 'amount' => 50 + $n );
$field  = static fn( string $id, string $type, string $name, int $step, int $n, array $more = array() ): array => $more + array( 'id_' => $id, 'dataId' => $id . '-id', 'type' => $type, 'name' => $name, 'message' => 'Help: ' . $name, 'required' => 0, 'step' => $step, 'amount' => $n, 'placeholder' => 'Example ' . $name );
$head   = static fn( string $name, int $steps ): array => array( 'type' => 'form', 'steps' => (string) $steps, 'formName' => $name, 'email' => '', 'trackingCode' => '1', 'button_single_text' => 'Send', 'button_Next_text' => 'Next', 'button_Previous_text' => 'Back', 'show_icon' => 0, 'show_pro_bar' => 0, 'thank_you' => 'msg', 'thank_you_message' => array( 'icon' => 'bi-hand-thumbs-up', 'thankYou' => 'We will write back.', 'done' => 'Done', 'trackingCode' => 'Code', 'error' => 'Error', 'pleaseFillInRequiredFields' => 'Fill in the required fields' ) );
$step   = static fn( int $n, string $name, int $amount ): array => array( 'id_' => (string) $n, 'dataId' => (string) $n, 'type' => 'step', 'name' => $name, 'message' => 'About: ' . $name, 'step' => (string) $n, 'amount' => (string) $amount );
$forms  = array(
	'Gate: one step'  => array(
		$head( 'Gate: one step', 1 ), $step( 1, 'Write to us', 1 ),
		$field( 'gname0001', 'text', 'Name', 1, 2, array( 'required' => 1 ) ),
		$field( 'gmail0001', 'email', 'E-mail', 1, 3, array( 'required' => 1 ) ),
		$field( 'gtext0001', 'textarea', 'Message', 1, 4 ),
		$field( 'gphone001', 'mobile', 'Mobile', 1, 5 ),
		$field( 'glist0001', 'file', 'Letter', 1, 6, array( 'file' => 'customize', 'value' => 'customize', 'file_ctype' => 'pdf, docx', 'max_fsize' => 8 ) ),
	),
	'Gate: two steps' => array(
		$head( 'Gate: two steps', 2 ), $step( 1, 'About you', 1 ),
		$field( 'tname0001', 'text', 'Name', 1, 2, array( 'required' => 1 ) ),
		$field( 'tmail0001', 'email', 'E-mail', 1, 3, array( 'required' => 1 ) ),
		$field( 'tphone001', 'mobile', 'Mobile', 1, 4 ),
		$field( 'tradio001', 'radio', 'Choice', 1, 5, array( 'required' => 1 ) ), $option( 'tradio001', 1, 'First' ), $option( 'tradio001', 2, 'Second' ),
		$field( 'tcheck001', 'checkbox', 'Topics', 1, 6 ), $option( 'tcheck001', 1, 'Trees' ), $option( 'tcheck001', 2, 'School' ),
		$field( 'tcity0001', 'select', 'City', 1, 7 ), $option( 'tcity0001', 1, 'Oslo' ), $option( 'tcity0001', 2, 'Rome' ),
		$field( 'thead0001', 'heading', 'Part', 1, 8, array( 'value' => 'Part' ) ),
		$step( 2, 'Your message', 9 ),
		$field( 'ttext0001', 'textarea', 'Message', 2, 10, array( 'required' => 1 ) ),
		$field( 'tdate0001', 'date', 'Date', 2, 11 ),
		$field( 'tstar0001', 'rating', 'Rating', 2, 12 ),
		$field( 'tyesno001', 'yesNo', 'Do you agree?', 2, 13, array( 'button_1_text' => 'Yes', 'button_2_text' => 'No' ) ),
		$field( 'tswitch01', 'switch', 'News', 2, 14, array( 'on' => 'On', 'off' => 'Off' ) ),
		$field( 'tfile0001', 'dadfile', 'File', 2, 15, array( 'file' => 'allformat', 'value' => 'allformat', 'icon' => 'bi-cloud-arrow-up-fill' ) ),
		$field( 'tmulti001', 'multiselect', 'Fruit', 2, 16, array( 'maxSelect' => 2, 'minSelect' => 0 ) ), $option( 'tmulti001', 1, 'Apple', 2 ), $option( 'tmulti001', 2, 'Pear', 2 ),
	),
);
$ids = array();
foreach ( $forms as $name => $rows ) {
	$have = (int) $wpdb->get_var( $wpdb->prepare( "SELECT form_id FROM {$wpdb->prefix}emsfb_form WHERE form_name=%s", $name ) );
	$r    = FLXF_Blocks::save( $have, $name, $rows, '', true );
	if ( is_wp_error( $r ) ) {
		WP_CLI::error( $r->get_error_message() );
	}
	$ids[] = (int) $r['id'];
}
list( $one, $two ) = $ids;
$pages = array(
	'one'       => "[EMS_Form_Builder id=$one]",
	'steps'     => "[EMS_Form_Builder id=$two]",
	'one-twice' => "<h2>First</h2>[EMS_Form_Builder id=$one heading=3]<h2>Second</h2>[EMS_Form_Builder id=$one heading=3]",
	'twice'     => "<h2>First</h2>[EMS_Form_Builder id=$two heading=3]<h2>Second</h2>[EMS_Form_Builder id=$two heading=3]",
	'both'      => "<h2>First</h2>[EMS_Form_Builder id=$one heading=3]<h2>Second</h2>[EMS_Form_Builder id=$two heading=3]",
	'heading'   => "[EMS_Form_Builder id=$two heading=2]",
);
foreach ( $pages as $slug => $content ) {
	$page = get_page_by_path( 'forms-' . $slug );
	$data = array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Forms: ' . $slug, 'post_name' => 'forms-' . $slug, 'post_content' => '<!-- wp:shortcode -->' . $content . '<!-- /wp:shortcode -->' );
	$page ? wp_update_post( $data + array( 'ID' => $page->ID ) ) : wp_insert_post( $data );
}
echo "Forms $one and $two, " . count( $pages ) . " pages\n";
