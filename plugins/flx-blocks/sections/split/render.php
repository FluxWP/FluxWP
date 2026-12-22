<?php
/**
 * Text and picture.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$box    = $s->is( 'boxed' );
$points = '';
foreach ( $s->items( 'points' ) as $point ) {
	$points .= '<li>' . $s->svg( 'check' ) . '<span>' . $point->text( 'text' ) . '</span></li>';
}
$media = $s->is( 'video' ) ? $s->video() : '';
if ( '' === $media ) {
	$media = $s->image(
		'image',
		array(
			'sizes' => '(max-width: 959px) 92vw, (max-width: 1240px) 48vw, 600px',
			'ratio' => $s->is( 'video' ) ? '16/9' : '',
			'class' => $box ? '' : 'flx-split__pic',
		)
	);
}
$caption = $s->has( 'caption' ) && '' !== $media ? '<figcaption>' . $s->text( 'caption' ) . '</figcaption>' : '';
$body    = $s->prose( 'body' );
echo '<div class="flx-split' . ( $box ? ' flx-box' : '' ) . ( '' === $media ? '' : ' has-media is-' . $s->choice( 'side' ) ) . '"><div class="flx-split__words">' . $s->head()
	. ( '' !== $body ? '<div class="flx-prose">' . $body . '</div>' : '' )
	. ( '' !== $points ? '<ul class="flx-split__points">' . $points . '</ul>' : '' )
	. $s->buttons( 'link', 'link2' ) . '</div>'
	. ( '' !== $media ? '<figure class="flx-split__media">' . $media . $caption . '</figure>' : '' ) . '</div>';
