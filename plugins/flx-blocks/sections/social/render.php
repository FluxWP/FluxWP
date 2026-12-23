<?php
/**
 * Social accounts.
 *
 * @var FLXBK_Section_View $s
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

$list = '';
foreach ( FLXBK_Section_Sources::social() as $name => $url ) {
	$service = 'twitter' === $name ? 'x' : $name;
	$icon    = function_exists( 'block_core_social_link_get_icon' ) ? block_core_social_link_get_icon( $service ) : '';
	$label   = function_exists( 'block_core_social_link_get_name' ) ? (string) block_core_social_link_get_name( $service ) : '';
	$label   = '' !== $label ? $label : ucfirst( $service );
	$path    = trim( (string) wp_parse_url( $url, PHP_URL_PATH ), '/' );
	$account = false === strpos( $path, '/' ) && '' !== $path && ! str_ends_with( $path, '.php' ) ? '@' . ltrim( rawurldecode( $path ), '@' ) : '';
	$text    = $s->is( 'cards' ) ? '<span><b>' . esc_html( $label ) . '</b>' . ( '' === $account ? '' : '<bdi dir="ltr">' . esc_html( $account ) . '</bdi>' ) . '</span>' : '';
	$list   .= '<li><a href="' . esc_url( $url, array( 'https', 'http' ) ) . '" target="_blank" rel="noopener me"' . ( '' === $text ? ' aria-label="' . esc_attr( $label ) . '"' : ' class="flx-box"' ) . '>' . ( '' === (string) $icon ? $s->svg( 'link' ) : $icon ) . $text . '</a></li>';
}
if ( '' !== $list ) {
	echo $s->head() . '<ul class="flx-soc">' . $list . '</ul>';
}
