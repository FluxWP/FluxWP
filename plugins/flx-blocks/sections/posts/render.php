<?php
/**
 * Live list of posts.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$list = $s->posts();
if ( ! $list ) {
	return;
}
$tag   = 'h' . $s->sublevel();
$cards = array();
$any   = (bool) array_filter( $list, 'has_post_thumbnail' );
foreach ( $list as $i => $item ) {
	$big    = $s->is( 'featured' ) && 0 === $i;
	$row    = $s->is( 'list' ) || ( $s->is( 'featured' ) && ! $big );
	$title  = get_the_title( $item );
	$image  = $row && $s->is( 'list' ) ? '' : get_the_post_thumbnail(
		$item,
		$big ? 'large' : 'medium_large',
		array(
			'class'   => 'flx-media__img',
			'sizes'   => $big ? '(max-width: 959px) 92vw, 700px' : ( $row ? '140px' : '(max-width: 599px) 92vw, (max-width: 1240px) 30vw, 400px' ),
			'loading' => 'lazy',
			'alt'     => '',
		)
	);
	if ( '' === $image && $any && ! $row ) {
		$image = '<span class="flx-feed__none">' . $s->svg( 'newspaper' ) . '</span>'; // The cards beside it have pictures.
	}
	$meta   = $s->on( 'date' ) ? '<time datetime="' . esc_attr( (string) get_the_date( 'c', $item ) ) . '">' . esc_html( (string) get_the_date( '', $item ) ) . '</time>' : '';
	$term   = $s->on( 'category' ) ? $s->category( $item ) : '';
	$meta  .= '' !== $term ? '<span>' . esc_html( $term ) . '</span>' : '';
	$words  = $s->on( 'excerpt' ) && ( $big || ! $s->is( 'featured' ) ) ? wp_trim_words( wp_strip_all_tags( get_the_excerpt( $item ) ), $big ? 36 : 22 ) : '';
	$cards[] = '<li class="flx-feed__item' . ( $big ? ' is-big' : ( $row ? ' is-row' : ' flx-box' ) ) . '">' . ( '' !== $image ? '<div class="flx-media">' . $image . '</div>' : '' )
		. '<div class="flx-feed__body">' . ( '' !== $meta ? '<p class="flx-feed__meta">' . $meta . '</p>' : '' )
		. '<' . $tag . ' class="flx-feed__title"><a class="flx-cover" href="' . esc_url( (string) get_permalink( $item ) ) . '">' . ( '' !== $title ? wp_kses( $title, array( 'em' => array(), 'i' => array() ) ) : esc_html__( 'Untitled', 'flx-blocks' ) ) . '</a></' . $tag . '>'
		. ( '' !== $words ? '<p class="flx-feed__text">' . esc_html( $words ) . '</p>' : '' ) . '</div></li>';
}
$more = $s->link( 'link', 'flx-more', array( 'icon' => 'arrow-right' ) );
$head = $s->head();
echo ( '' !== $more && '' !== $head ? '<div class="flx-feed__top">' . $head . $more . '</div>' : $head )
	. '<ul class="flx-feed' . ( $s->is( 'grid' ) ? ' ' . esc_attr( $s->grid( count( $cards ), 3 ) ) : '' ) . ( $s->is( 'featured' ) && count( $cards ) > 1 ? ' has-side' : '' ) . '">' . implode( '', $cards ) . '</ul>'
	. ( '' === $head && '' !== $more ? '<div class="flx-btns">' . $more . '</div>' : '' );
