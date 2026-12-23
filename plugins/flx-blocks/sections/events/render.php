<?php
/**
 * Events. The card is one link; the place and the button stand above it.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$events = $s->events( $s->choice( 'when' ), (int) $s->number( 'count' ) );
if ( ! $events ) {
	return;
}
$tag   = 'h' . $s->sublevel();
$any   = (bool) array_filter( array_column( $events, 'image_id' ) );
$cards = '';
$rows  = '';
foreach ( $events as $i => $e ) {
	$big   = $s->is( 'featured' ) && 0 === $i;
	$row   = $s->is( 'featured' ) && ! $big;
	$image = ! $row && $e['image_id'] > 0 ? wp_get_attachment_image(
		$e['image_id'],
		$big ? 'large' : 'medium_large',
		false,
		array(
			'class'   => 'flx-media__img',
			'sizes'   => $big ? '(max-width: 781px) 92vw, 520px' : '(max-width: 599px) 92vw, (max-width: 1240px) 30vw, 400px',
			'loading' => 'lazy',
			'alt'     => '', // The name stands beside it.
		)
	) : '';
	if ( '' === $image && $any && $s->is( 'cards' ) ) {
		$image = '<span class="flx-event__none">' . $s->svg( 'calendar' ) . '</span>'; // The cards beside it have pictures.
	}
	$state = $e['past'] ? '<span class="flx-event__past">' . esc_html__( 'Past event', 'flx-blocks' ) . '</span>' : ( '' !== $e['away'] ? '<span>' . esc_html( $e['away'] ) . '</span>' : '' );
	$name  = '' !== $e['url'] ? '<a class="flx-cover" href="' . esc_url( $e['url'] ) . '">' . esc_html( $e['name'] ) . '</a>' : esc_html( $e['name'] );
	$date  = '' !== $e['date'] ? '<li>' . $s->svg( 'calendar' ) . '<time datetime="' . esc_attr( $e['date'] . ( '' !== $e['time'] ? 'T' . $e['time'] : '' ) ) . '">' . esc_html( $e['date_words'] . ( '' !== $e['time'] ? ', ' . $e['time'] : '' ) ) . '</time></li>' : '';
	$place = '' !== $e['place'] ? ( '' !== $e['place_url'] ? '<a href="' . esc_url( $e['place_url'] ) . '" target="_blank" rel="noopener">' . esc_html( $e['place'] ) . '<span class="screen-reader-text"> ' . esc_html__( '(opens in a new tab)', 'flx-blocks' ) . '</span></a>' : '<span>' . esc_html( $e['place'] ) . '</span>' )
		: ( $e['past'] ? '' : '<span>' . esc_html__( 'The place will be announced', 'flx-blocks' ) . '</span>' );
	$meta  = $date . ( '' !== $place ? '<li>' . $s->svg( 'map-pin' ) . $place . '</li>' : '' );
	$goal  = '';
	if ( ! $row && $s->on( 'goal' ) && ( $e['goal'] > 0 || $e['done'] > 0 ) ) {
		$done = '<b>' . esc_html( number_format_i18n( $e['done'] ) ) . '</b> ' . esc_html( $e['unit'] );
		/* translators: %s: number, such as 2,000. */
		$goal = ( $e['goal'] > 0 ? '<div class="flx-event__bar" aria-hidden="true"><i style="width:' . min( 100, (int) round( 100 * $e['done'] / $e['goal'] ) ) . '%"></i></div>' : '' ) . '<p class="flx-event__sum"><span>' . $done . '</span>' . ( $e['goal'] > 0 ? '<span>' . esc_html( sprintf( __( 'Goal: %s', 'flx-blocks' ), number_format_i18n( $e['goal'] ) ) ) . '</span>' : '' ) . '</p>';
	}
	$do   = ( $row || $e['past'] ? '' : $s->link( 'action', 'flx-btn', array( 'describe' => $e['name'] ) ) )
		. ( $row || '' === $e['url'] ? '' : '<span class="flx-more" aria-hidden="true">' . esc_html__( 'Details', 'flx-blocks' ) . $s->svg( 'arrow-right' ) . '</span>' );
	$html = ( '' !== $image ? '<div class="flx-media">' . $image . '</div>' : '' ) . '<div class="flx-event__body"><div class="flx-event__top">'
		. ( '' !== $e['date'] ? '<p class="flx-event__day" aria-hidden="true"><b>' . esc_html( $e['day'] ) . '</b>' . esc_html( $e['month'] ) . '</p>' : '' )
		. '<div>' . ( '' !== $state ? '<p class="flx-event__state">' . $state . '</p>' : '' ) . '<' . $tag . ' class="flx-event__name">' . $name . '</' . $tag . '></div></div>'
		. ( '' !== $meta ? '<ul class="flx-event__meta">' . $meta . '</ul>' : '' )
		. ( ! $row && $s->on( 'summary' ) && '' !== $e['summary'] ? '<p class="flx-event__text">' . esc_html( wp_trim_words( $e['summary'], $big ? 36 : 24 ) ) . '</p>' : '' )
		. $goal . ( '' !== $do ? '<div class="flx-event__do">' . $do . '</div>' : '' ) . '</div>';
	if ( $row ) {
		$rows .= '<li class="flx-event is-row">' . $html . '</li>';
	} else {
		$cards .= '<li class="flx-event flx-box' . ( $big ? ' is-big' : '' ) . '">' . $html . '</li>';
	}
}
$more = $s->link( 'link', 'flx-more', array( 'icon' => 'arrow-right' ) );
echo $s->head() . '<ul class="flx-events' . ( $s->is( 'cards' ) ? ' ' . esc_attr( $s->grid( count( $events ), 3 ) ) : '' ) . '">' . $cards . $rows . '</ul>'
	. ( '' !== $more ? '<div>' . $more . '</div>' : '' );
