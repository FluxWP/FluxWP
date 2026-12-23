<?php
/**
 * What people without unfiltered_html can do with sections: a contributor and an author write hostile data over
 * the posts API, over the sections API and with wp_update_post(); a stranger reads nothing. What is stored and
 * what is drawn must be harmless in every case.
 *
 *     wp eval-file tools/tests/sections/access-test.php --path=<test site>
 */

defined( 'ABSPATH' ) || exit;

$fails = 0;
$count = 0;
$ok    = static function ( bool $good, string $name, $more = null ) use ( &$fails, &$count ): void {
	++$count;
	if ( ! $good ) {
		++$fails;
		echo "FAIL  $name" . ( null === $more ? '' : "\n      " . mb_substr( is_string( $more ) ? $more : (string) wp_json_encode( $more, JSON_UNESCAPED_UNICODE ), 0, 1200 ) ) . "\n";
	}
};
$users = array();
foreach ( array( 'contributor', 'author', 'subscriber' ) as $role ) {
	$id             = username_exists( 'sections_' . $role );
	$users[ $role ] = (int) ( $id ? $id : wp_insert_user( array( 'user_login' => 'sections_' . $role, 'user_pass' => wp_generate_password(), 'role' => $role ) ) );
}
$users['administrator'] = (int) get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0];
$call                   = static function ( string $method, string $route, array $body = array() ): WP_REST_Response {
	$r = new WP_REST_Request( $method, $route );
	if ( 'GET' === $method ) {
		$r->set_query_params( $body );
	} else {
		$r->set_header( 'content-type', 'application/json' );
		$r->set_body( (string) wp_json_encode( $body ) );
	}
	return rest_do_request( $r );
};

$x    = '"><img src=x onerror=alert(1)><script>alert(1)</script>';
$evil = array(
	'heading' => $x,
	'intro'   => '<a href="javascript:alert(1)" onclick="alert(1)">x</a><iframe src="https://example.org"></iframe>' . $x,
	'items'   => array(
		array(
			'title' => $x,
			'icon'  => '../../x',
			'link'  => array( 'url' => 'javascript:alert(1)', 'label' => $x ),
			'image' => array( 'id' => '1 OR 1=1', 'alt' => $x ),
			'style' => 'position:fixed',
		),
	),
	'secret'  => 'not a field',
);
$mark = '<!-- wp:flx/section ' . serialize_block_attributes(
	array(
		'type'      => 'cards',
		'look'      => $x,
		'tone'      => 'base"onload="alert(1)',
		'key'       => $x,
		'anchor'    => $x,
		'className' => 'a" onmouseover="alert(1)',
		'data'      => $evil,
	)
) . ' /-->';
$bad = static function ( string $html ): string {
	// Real tags and attributes only: escaped words are fine.
	$p = new WP_HTML_Tag_Processor( $html );
	while ( $p->next_tag() ) {
		if ( in_array( $p->get_tag(), array( 'SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'STYLE' ), true ) ) {
			return $p->get_tag();
		}
		foreach ( (array) $p->get_attribute_names_with_prefix( '' ) as $name ) {
			$value = $p->get_attribute( $name );
			if ( str_starts_with( $name, 'on' ) || ( is_string( $value ) && preg_match( '/^\s*(javascript|vbscript|data):/i', $value ) ) || ( 'style' === $name && preg_match( '/fixed|url\(/', (string) $value ) ) ) {
				return $p->get_tag() . ' ' . $name . '=' . ( is_string( $value ) ? $value : '' );
			}
		}
	}
	return '';
};
$check = static function ( int $id, string $name ) use ( $ok, $bad ): void {
	$content = (string) get_post_field( 'post_content', $id, 'raw' );
	$attrs   = array();
	foreach ( parse_blocks( $content ) as $b ) {
		if ( 'flx/section' === $b['blockName'] ) {
			$attrs = $b['attrs'];
		}
	}
	$json = (string) wp_json_encode( $attrs, JSON_UNESCAPED_SLASHES );
	$ok( isset( $attrs['data'] ) && ! preg_match( '/<script|<img|<iframe|javascript:|onerror=|onclick=|secret|position/i', $json ), "$name: stored data is clean", $json );
	$html = do_blocks( $content );
	$ok( str_contains( $html, 'flx-s-cards' ) && '' === $bad( $html ), "$name: the page is harmless", $bad( $html ) . ' ' . $html );
};

$made = array();
foreach ( array( 'contributor', 'author' ) as $role ) {
	wp_set_current_user( $users[ $role ] );
	$ok( ! current_user_can( 'unfiltered_html' ), "$role has no unfiltered_html" );

	$r  = $call( 'POST', '/wp/v2/posts', array( 'title' => 'x', 'status' => 'draft', 'content' => $mark ) );
	$id = (int) ( $r->get_data()['id'] ?? 0 );
	$ok( 201 === $r->get_status() && $id > 0, "$role may write a post", $r->get_data() );
	$made[] = $id;
	$check( $id, "$role, posts API" );

	$made[] = $id = (int) wp_insert_post( wp_slash( array( 'post_title' => 'x', 'post_status' => 'draft', 'post_content' => $mark ) ) );
	$check( $id, "$role, wp_insert_post" );

	// The sections API refuses instead of cleaning in silence.
	$r = $call( 'POST', '/flx-blocks/v1/sections/pages/' . $id, array( 'dry' => false, 'ops' => array( array( 'op' => 'add', 'type' => 'cards', 'data' => $evil ) ), 'base' => FLXBK_Section_Service::read( $id )['base'] ?? '' ) );
	$ok( in_array( $r->get_status(), array( 400, 422 ), true ), "$role: the sections API refuses bad data", array( $r->get_status(), $r->get_data() ) );

	// The preview of the editor draws what it is given, cleaned.
	$r = $call( 'POST', '/flx-blocks/v1/sections/render', array( 'attributes' => array( 'type' => 'cards', 'tone' => $x, 'data' => $evil ), 'postId' => $id ) );
	$ok( 200 === $r->get_status() && '' === $bad( (string) wp_json_encode( $r->get_data()['html'] ?? '', JSON_HEX_TAG ) ) && '' === $bad( (string) ( $r->get_data()['html'] ?? '' ) ), "$role: the preview is harmless", array( $r->get_status(), $r->get_data() ) );
}

/* ---------- Somebody else's page ---------- */

wp_set_current_user( $users['administrator'] );
$page   = (int) wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'publish', 'post_title' => 'Owner', 'post_content' => '<!-- wp:flx/section {"type":"text","key":"a","data":{"heading":"Hello"}} /-->' ) );
$draft  = (int) wp_insert_post( array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'Draft', 'post_content' => '<!-- wp:flx/section {"type":"text","key":"a","data":{"heading":"Quiet"}} /-->' ) );
$base   = FLXBK_Section_Service::read( $page )['base'];
$before = get_post_field( 'post_content', $page, 'raw' );
$ops    = array( 'ops' => array( array( 'op' => 'update', 'key' => 'a', 'data' => array( 'heading' => 'Changed' ) ) ), 'base' => $base );
foreach ( array( 'contributor', 'author', 'subscriber', 'nobody' ) as $role ) {
	wp_set_current_user( $users[ $role ] ?? 0 );
	$codes = array();
	foreach ( array( array( 'GET', "/flx-blocks/v1/sections/pages/$draft", array() ), array( 'POST', "/flx-blocks/v1/sections/pages/$page", $ops ), array( 'POST', "/flx-blocks/v1/sections/pages/$page/preview", $ops ) ) as $c ) {
		$codes[] = $call( ...$c )->get_status();
	}
	$ok( ! array_filter( $codes, static fn( int $c ): bool => ! in_array( $c, array( 401, 403 ), true ) ), "$role cannot read, change or preview a page of somebody else", $codes );
}
foreach ( array( 'subscriber', 'nobody' ) as $role ) {
	wp_set_current_user( $users[ $role ] ?? 0 );
	$codes = array( $call( 'GET', '/flx-blocks/v1/sections/types' )->get_status(), $call( 'POST', '/flx-blocks/v1/sections/render', array( 'attributes' => array( 'type' => 'text' ) ) )->get_status() );
	$ok( ! array_diff( $codes, array( 401, 403 ) ), "$role gets no types and no preview", $codes );
}
$ok( get_post_field( 'post_content', $page, 'raw' ) === $before, 'the page did not change' );

wp_set_current_user( $users['administrator'] );
$ok( 200 === $call( 'GET', "/flx-blocks/v1/sections/pages/$draft" )->get_status() && 200 === $call( 'POST', "/flx-blocks/v1/sections/pages/$page", $ops )->get_status(), 'the administrator can (the routes exist)' );
foreach ( array_merge( $made, array( $page, $draft ) ) as $id ) {
	wp_delete_post( $id, true );
}
require_once ABSPATH . 'wp-admin/includes/user.php';
foreach ( array( 'contributor', 'author', 'subscriber' ) as $role ) {
	wp_delete_user( $users[ $role ] );
}
echo $fails ? "$fails of $count FAILED\n" : "$count checks passed\n";
exit( $fails ? 1 : 0 );
