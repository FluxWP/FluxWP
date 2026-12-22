<?php
/**
 * Opening.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$facts = '';
foreach ( $s->is( 'compact' ) ? array() : $s->items( 'facts' ) as $fact ) {
	$facts .= '<div><dt>' . $fact->text( 'label' ) . '</dt><dd>' . $fact->text( 'value' ) . '</dd></div>';
}
$facts   = '' === $facts ? '' : '<dl class="flx-hero__facts">' . $facts . '</dl>';
$note    = $s->has( 'note' ) ? '<p class="flx-s__note">' . $s->text( 'note' ) . '</p>' : '';
$buttons = $s->buttons( 'link', 'link2' ) . $note;
$head    = array( 'heading' => 'flx-xl' );

if ( $s->is( 'compact' ) ) {
	echo '<div class="flx-s__in">' . $s->head( $head ) . '<div>' . $buttons . '</div></div>';
	return;
}
if ( $s->is( 'image' ) ) {
	$media = $s->image(
		'image',
		array(
			'sizes' => '100vw',
			'size'  => 'full',
		)
	);
	// Without a picture the words stand on the tone: light text on nothing would be a dark block.
	echo '<div class="flx-hero__stage' . ( '' !== $media ? ' flx-over' : '' ) . '">' . $media . '<div class="flx-s__in">' . $s->head( $head + array( 'after' => $buttons ) ) . $facts . '</div></div>';
	return;
}
if ( $s->is( 'center' ) ) {
	$media = $s->image(
		'image',
		array(
			'sizes' => '(max-width: 1240px) 92vw, 1240px',
			'size'  => 'full',
			'class' => 'flx-hero__wide',
		)
	);
	echo '<div class="flx-s__in">' . $s->head(
		$head + array(
			'class' => 'is-center',
			'after' => $buttons,
		)
	) . $media . $facts . '</div>';
	return;
}
$media = $s->image(
	'image',
	array(
		'sizes' => '(max-width: 959px) 100vw, 50vw',
		'size'  => '1536x1536',
		'class' => 'flx-hero__side',
	)
);
echo '<div class="flx-hero__split' . ( '' === $media ? ' is-alone' : ' is-' . $s->choice( 'side' ) ) . '"><div class="flx-hero__words">' . $s->head( $head + array( 'after' => $buttons ) ) . $facts . '</div>' . $media . '</div>';
