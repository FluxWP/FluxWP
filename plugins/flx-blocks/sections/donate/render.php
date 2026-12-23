<?php
/**
 * Donation.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$slugs = array();
foreach ( $s->items( 'types' ) as $item ) {
	$slugs[] = (string) $item->value( 'type' );
}
$points = '';
foreach ( $s->is( 'cards' ) ? array() : $s->items( 'points' ) as $point ) {
	$points .= '<li>' . ( $point->has( 'icon' ) ? $point->icon() : $s->svg( 'check' ) ) . '<span>' . $point->text( 'text' ) . '</span></li>';
}
$points = '' === $points ? '' : '<ul class="flx-give__points">' . $points . '</ul>';

if ( $s->is( 'form' ) ) {
	$form = $s->donation_form( $slugs );
	if ( str_contains( $form, 'class="flxwb' ) ) { // The donation options of the shop are a card of their own and need the whole width.
		echo $s->head() . $points . '<div class="flx-give__shop ' . trim( str_replace( 'flx-box', '', $s->paper() ) ) . '">' . $form . '</div>';
	} elseif ( '' !== $form ) {
		echo '<div class="flx-duo flx-give__two">' . '<div>' . $s->head() . $points . '</div><div class="flx-give__form ' . $s->paper() . '">' . $form . '</div></div>';
	}
	return;
}
$types = $s->donations( $slugs, $s->is( 'cards' ) && $s->on( 'progress' ) );
$page  = $s->href( 'page' );
if ( ! $types ) {
	return;
}
if ( $s->is( 'quick' ) ) {
	$options = '';
	$action  = '';
	foreach ( $types as $type ) {
		$url      = $s->donate_url( (string) $type['slug'], $page );
		$action   = '' === $action ? (string) strtok( $url, '?' ) : $action;
		$options .= '<option value="' . esc_attr( (string) $type['slug'] ) . '">' . esc_html( (string) $type['title'] ) . '</option>';
	}
	if ( '' === $action ) {
		return;
	}
	$id = $s->uid( 'type' );
	echo '<div class="flx-duo flx-give__two"><div>' . $s->head() . $points . '</div><form class="flx-give__quick flx-box" method="get" action="' . esc_url( $action ) . '"><label for="' . esc_attr( $id ) . '">' . esc_html__( 'I give for', 'flx-blocks' ) . '</label><select id="' . esc_attr( $id ) . '" name="sekme">' . $options . '</select>'
		. '<button type="submit" class="flx-btn wp-element-button">' . esc_html__( 'Continue', 'flx-blocks' ) . $s->svg( 'arrow-right' ) . '</button><p class="flx-s__note">' . esc_html__( 'You choose the amount on the next page.', 'flx-blocks' ) . '</p></form></div>';
	return;
}
echo $s->head() . '<ul class="' . esc_attr( $s->grid( count( $types ), 3 ) ) . '">';
foreach ( $types as $type ) {
	$url   = $s->donate_url( (string) $type['slug'], $page );
	$title = esc_html( (string) $type['title'] );
	$tag   = 'h' . $s->sublevel();
	$from  = null;
	foreach ( (array) $type['options'] as $option ) {
		if ( is_array( $option ) && ! empty( $option['active'] ) && isset( $option['price'] ) && ( null === $from || $option['price'] < $from ) ) {
			$from = (float) $option['price'];
		}
	}
	$bar      = '';
	$progress = $type['progress'];
	if ( is_array( $progress ) && ( $progress['goal'] ?? 0 ) > 0 ) {
		$share = max( 0, min( 100, (int) round( (float) $progress['percent'] ) ) );
		/* translators: 1: amount raised, 2: goal. */
		$words = sprintf( __( '%1$s of %2$s', 'flx-blocks' ), $s->money( (float) $progress['raised'], (string) $type['currency'] ), $s->money( (float) $progress['goal'], (string) $type['currency'] ) );
		$bar   = '<div class="flx-give__bar" aria-hidden="true"><i style="width:' . $share . '%"></i></div><p class="flx-give__sum">' . esc_html( $words ) . '</p>';
	}
	$image = (int) $type['image_id'] > 0 ? wp_get_attachment_image(
		(int) $type['image_id'],
		'medium_large',
		false,
		array(
			'class'   => 'flx-media__img',
			'sizes'   => '(max-width: 599px) 90vw, (max-width: 1240px) 30vw, 400px',
			'loading' => 'lazy',
		)
	) : '';
	echo '<li class="flx-give__card flx-box">' . ( '' !== $image ? '<div class="flx-media" style="aspect-ratio:3/2">' . $image . '</div>' : '' ) . '<div class="flx-give__body"><' . $tag . ' class="flx-give__title">'
		. ( '' !== $url ? '<a class="flx-cover" href="' . esc_url( $url ) . '">' . $title . '</a>' : $title ) . '</' . $tag . '>'
		. ( '' !== (string) $type['description'] ? '<p class="flx-give__text">' . esc_html( wp_trim_words( (string) $type['description'], 26 ) ) . '</p>' : '' ) . $bar
		/* translators: %s: amount. */
		. '<p class="flx-give__foot">' . ( null !== $from ? '<span>' . esc_html( sprintf( __( 'from %s', 'flx-blocks' ), $s->money( $from, (string) $type['currency'] ) ) ) . '</span>' : '' ) . ( '' !== $url ? '<span class="flx-more" aria-hidden="true">' . esc_html__( 'Donate', 'flx-blocks' ) . $s->svg( 'arrow-right' ) . '</span>' : '' ) . '</p></div></li>';
}
echo '</ul>';
