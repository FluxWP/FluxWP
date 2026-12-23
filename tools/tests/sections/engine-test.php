<?php
/**
 * Section engine: registry, cleaning, drawing, outline, readable text, saving.
 *
 *     wp eval-file tools/tests/sections/engine-test.php --path=<test site>
 *
 * Makes and deletes its own posts, a user and a folder in the uploads directory.
 */

defined( 'ABSPATH' ) || exit;

$fails = 0;
$count = 0;
$ok    = static function ( bool $good, string $name, $more = null ) use ( &$fails, &$count ): void {
	++$count;
	if ( ! $good ) {
		++$fails;
		echo "FAIL  $name" . ( null === $more ? '' : "\n      " . ( is_string( $more ) ? $more : wp_json_encode( $more ) ) ) . "\n";
	}
};
$admin = (int) ( get_users( array( 'role' => 'administrator', 'fields' => 'ID', 'number' => 1 ) )[0] ?? 0 );
wp_set_current_user( $admin );
$draw = static function ( array $attrs, array $args = array() ): string {
	$clean = FLXBK_Section_Sanitizer::attrs( $attrs );
	return null === $clean ? '' : FLXBK_Section_Renderer::html( $clean, '', $args );
};

/* ---------- Registry ---------- */

$slugs = FLXBK_Section_Registry::slugs();
$ok( count( $slugs ) >= 2 && in_array( 'cards', $slugs, true ), 'types are found', $slugs );
$ok( null === FLXBK_Section_Registry::get( 'nothing' ) && null === FLXBK_Section_Registry::get( '../cards' ), 'unknown and odd names give nothing' );
foreach ( $slugs as $slug ) {
	$def = FLXBK_Section_Registry::definition( $slug );
	$ok( FLXBK_Section_Schema::compact( $def ) === array_intersect_key( FLXBK_Section_Registry::get( $slug ), FLXBK_Section_Schema::compact( $def ) ), "$slug: manifest and definition agree" );
	$ok( '' !== $def['title'] && '' !== $def['description'] && FLXBK_Section_Icons::exists( $def['icon'] ), "$slug: has a title, a description and an icon" );
	$ok( isset( FLXBK_Section_Registry::categories()[ $def['category'] ] ), "$slug: known category", $def['category'] );
	$ok( ! array_diff( $def['fill'], array_map( 'strval', array_keys( $def['looks'] ) ) ), "$slug: fill names its own looks" );
	$ok( array() === FLXBK_Section_Sanitizer::problems( $def['fields'], $def['example'] ), "$slug: sample passes its own checks", FLXBK_Section_Sanitizer::problems( $def['fields'], $def['example'] ) );
	$ok( FLXBK_Section_Sanitizer::data( $def['fields'], $def['example'] ) == $def['example'], "$slug: sample is clean", FLXBK_Section_Sanitizer::data( $def['fields'], $def['example'] ) ); // phpcs:ignore Universal.Operators.StrictComparisons.LooseEqual
	$walk = static function ( array $fields, string $at ) use ( &$walk, $ok, $slug, $def ): void {
		foreach ( $fields as $key => $f ) {
			$ok( $f['label'] !== (string) $key, "$slug: $at$key has a label" );
			$ok( ! isset( $f['default'] ) || null !== FLXBK_Section_Sanitizer::value( $f, $f['default'] ), "$slug: $at$key default is allowed" );
			foreach ( array_keys( (array) ( $f['when'] ?? array() ) ) as $on ) {
				$ok( 'look' === $on || isset( $fields[ $on ] ) || isset( $def['fields'][ $on ] ), "$slug: $at$key depends on a field there is", $on );
			}
			if ( 'list' === $f['type'] ) {
				$walk( $f['fields'], $at . $key . '.' );
			}
		}
	};
	$walk( $def['fields'], '' );
}

$own = trailingslashit( wp_upload_dir()['basedir'] ) . 'flx-section-test';
wp_mkdir_p( $own . '/cards' );
wp_mkdir_p( $own . '/broken' );
file_put_contents( $own . '/cards/section.php', "<?php return array( 'title' => 'Own cards', 'fields' => array( 'word' => array( 'type' => 'text', 'label' => 'Word' ) ) );" );
file_put_contents( $own . '/cards/render.php', "<?php echo '<b>own ' . \$s->text( 'word' ) . '</b>';" );
file_put_contents( $own . '/broken/section.php', "<?php return array( 'title' => 'Broken' );" );
file_put_contents( $own . '/broken/render.php', '<?php echo "half"; throw new Error( "no" );' );
$dirs = static fn( array $d ): array => $d + array( $own => 'test-preset' );
add_filter( 'flx_section_dirs', $dirs );
FLXBK_Section_Registry::reset();
$ok( str_contains( $draw( array( 'type' => 'cards', 'data' => array( 'word' => 'a&b' ) ) ), '<b>own a&amp;b</b>' ), 'a preset overrides a type, without a manifest' );
$ok( 'test-preset' === FLXBK_Section_Registry::definition( 'cards' )['source'], 'the source is named' );
ini_set( 'error_log', '/dev/null' );
$ok( '' === $draw( array( 'type' => 'broken' ) ), 'an error in a template draws nothing and stops nothing' );
remove_filter( 'flx_section_dirs', $dirs );
FLXBK_Section_Registry::reset();
$ok( ! str_contains( $draw( array( 'type' => 'cards', 'data' => array( 'heading' => 'x' ) ) ), 'own' ), 'without the preset the plugin\'s type is back' );
foreach ( array( 'cards', 'broken' ) as $d ) {
	unlink( "$own/$d/section.php" );
	unlink( "$own/$d/render.php" );
	rmdir( "$own/$d" );
}
rmdir( $own );

/* ---------- Cleaning ---------- */

$evil = array(
	'type'      => 'cards',
	'look'      => '"><script>alert(1)</script>',
	'tone'      => 'x;background:url(javascript:1)',
	'pad'       => array( 'm' ),
	'key'       => '" onload="1',
	'anchor'    => '"><img src=x onerror=1>',
	'className' => 'good "><script> onmouseover=alert(1) also-good',
	'align'     => 'full" onclick="1',
	'hide'      => 'all',
	'data'      => array(
		'heading' => '<img src=x onerror=alert(1)>Hello <script>alert(2)</script>"quoted" & 20%20',
		'intro'   => 'a <a href="javascript:alert(1)" onclick="x()">b</a> <a href="https://x.org/?a=1&b=2" target="_blank" style="position:fixed">c</a> <strong onmouseover=1>d</strong><iframe src=//evil></iframe><b>e',
		'unknown' => '<script>1</script>',
		'items'   => array(
			array( 'title' => '</a></h3><script>1</script>T', 'icon' => '"><script>', 'image' => array( 'id' => '1 OR 1=1', 'alt' => '"onerror="1' ), 'link' => array( 'url' => 'javascript:alert(1)', 'label' => 'go' ) ),
			array( 'title' => "\u{E000}heading\u{E001}marks", 'link' => array( 'url' => " java\nscript:alert(1)" ) ),
			array( 'title' => 'data', 'link' => array( 'url' => 'data:text/html,<script>1</script>', 'label' => 'x' ) ),
			'not a row',
			array( 'title' => array( 'x' ) ),
			array( 'title' => 'ok', 'link' => array( 'url' => 'https://ok.org/"onmouseover="1', 'label' => '<b>ok</b>' ) ),
		),
		'columns' => '9;}',
		'link'    => array( 'page' => 'abc', 'url' => 'vbscript:x', 'label' => 'x' ),
	),
);
foreach ( array( false, true ) as $preview ) {
	$html = $draw( $evil, array( 'preview' => $preview ) );
	$bad  = preg_match( '/<script|<iframe|javascript:|vbscript:|data:text|\son[a-z]+\s*=(?![^<]*<\/)|style="position|onerror="?1|<img/i', (string) preg_replace( '/>[^<]*</', '><', $html ), $m );
	$ok( ! $bad, 'evil attributes are harmless' . ( $preview ? ' (preview)' : '' ), $bad ? $m[0] . ' … ' . $html : null );
	$ok( ! preg_match( '/[\x{E000}\x{E001}]/u', $html ), 'no field marks are left' );
	$dom = new DOMDocument();
	libxml_use_internal_errors( true );
	$dom->loadHTML( '<?xml encoding="utf-8"?>' . $html );
	foreach ( ( new DOMXPath( $dom ) )->query( '//@*' ) as $attr ) {
		$ok( ! str_starts_with( $attr->nodeName, 'on' ) && ( 'style' !== $attr->nodeName || preg_match( '/^(aspect-ratio|object-position):[\d.\/% ]+$/', $attr->nodeValue ) ), 'no event handler or free style', $attr->nodeName . '=' . $attr->nodeValue );
	}
}
$ok( str_contains( $html, '20%20' ) && str_contains( $html, '&quot;quoted&quot; &amp;' ), 'percent signs, quotes and & survive as text' );
$ok( str_contains( $html, 'https://x.org/?a=1&#038;b=2" target="_blank" rel="noopener"' ), 'a link in rich text keeps its address, gets rel=noopener', $html );
$c = FLXBK_Section_Sanitizer::attrs( $evil );
$ok( 'image' === $c['look'] && 'base' === $c['tone'] && 'm' === $c['pad'] && '' === $c['key'] && 'full' === $c['align'], 'unknown look, tone … fall back to the first', array_diff_key( $c, array( 'data' => 1 ) ) );
$ok( 'good script onmouseoveralert1 also-good' === $c['className'], 'classes are only names', $c['className'] );
$ok( FLXBK_Section_Sanitizer::attrs( $c ) === $c, 'cleaning twice changes nothing' );
$ok( null === FLXBK_Section_Sanitizer::attrs( array( 'type' => 'not-there' ) ), 'unknown type is null' );
foreach ( array( null, 'x', 5, array( 'a' ), new stdClass() ) as $odd ) {
	$ok( is_string( $draw( array( 'type' => 'cards', 'data' => $odd ) ) ), 'odd data does not break drawing' );
}
$big = $draw( array( 'type' => 'cards', 'data' => array( 'heading' => str_repeat( 'a<b>', 400000 ), 'items' => array_fill( 0, 5000, array( 'title' => str_repeat( 'x', 500 ), 'text' => 'y' ) ) ) ) );
$ok( strlen( $big ) < 60000, 'huge data is cut', strlen( $big ) );
$ok( null === FLXBK_Section_Sanitizer::video_source( 'https://evil.org/?x=youtube.com/embed/aaaaaaaaaaa' ) && 'youtube' === FLXBK_Section_Sanitizer::video_source( 'https://youtu.be/dQw4w9WgXcQ?t=3' )['host'], 'only YouTube and Vimeo are videos' );
$p = FLXBK_Section_Sanitizer::problems( FLXBK_Section_Registry::definition( 'cards' )['fields'], array( 'heading' => str_repeat( 'a', 500 ), 'nope' => 1, 'items' => array( array( 'text' => 'no title' ), array( 'title' => 'x', 'icon' => 'no-such-icon' ) ), 'columns' => '9' ) );
$ok( array( 'heading', 'nope', 'items.0.title', 'items.1.icon', 'columns' ) === array_column( $p, 'path' ), 'problems() names every mistake', $p );
$ok( "a\n\nb" === FLXBK_Section_Sanitizer::text( "a\r\n\r\n\r\n\r\nb", 99, true ) && 'a b' === FLXBK_Section_Sanitizer::text( "a\n\tb", 99 ), 'line breaks' );
$ok( 'a<br><br>b' === FLXBK_Section_Sanitizer::rich( "a\n\nb", 99 ) && 'a<br><br>b' === FLXBK_Section_Sanitizer::rich( '<p>a</p> <p class="x">b</p>', 99 ), 'paragraphs in a rich text' );

/* ---------- Drawing ---------- */

$html = $draw( array( 'type' => 'cards', 'look' => 'image', 'tone' => 'soft', 'key' => 'programlar', 'data' => FLXBK_Section_Registry::definition( 'cards' )['example'] ), array( 'level' => 1 ) );
$ok( str_contains( $html, '<section class="flx-s flx-s-cards flx-look-image flx-tone-soft alignfull" aria-labelledby="flx-h-programlar">' ), 'root element', substr( $html, 0, 200 ) );
$ok( str_contains( $html, '<h1 id="flx-h-programlar"' ) && str_contains( $html, '<h2 class="flx-cards__title"' ) && ! str_contains( $html, '<h3' ), 'items are one level below the heading' );
$html = $draw( array( 'type' => 'cards', 'data' => array( 'items' => array( array( 'title' => 'x' ) ) ) ) );
$ok( str_contains( $html, '<h2 class="flx-cards__title"' ) && ! str_contains( $html, 'aria-labelledby' ), 'without a heading items take its level' );
$html = $draw( array( 'type' => 'cards', 'key' => 'k', 'data' => array( 'heading' => 'H', 'items' => array( array( 'title' => 'T', 'link' => array( 'url' => '/a', 'label' => 'L' ) ) ) ) ), array( 'preview' => true ) );
$ok( str_contains( $html, 'data-flx-f="heading"' ) && str_contains( $html, 'data-flx-f="items.0.title"' ), 'the preview says which field a text is', $html );

/* ---------- Tones ---------- */

foreach ( FLXBK_Section_Tones::colors() as $mode => $tones ) {
	foreach ( $tones as $tone => $v ) {
		foreach ( array( array( 'fg', 'bg' ), array( 'head', 'bg' ), array( 'muted', 'bg' ), array( 'muted', 'card' ), array( 'card-fg', 'card' ), array( 'accent-fg', 'accent' ), array( 'accent-fg', '_ah' ), array( '_at', 'bg' ), array( '_at', 'card' ), array( '_at', '_disc' ) ) as $pair ) {
			$r = FLXBK_Section_Tones::contrast( $v[ $pair[0] ], $v[ $pair[1] ] );
			$ok( $r >= 4.5, "$mode $tone: {$pair[0]} on {$pair[1]}", round( $r, 2 ) );
		}
	}
}

/* ---------- Saving ---------- */

$around = "<!-- wp:paragraph -->\n<p>Tırnak \" ' \\ ters & <strong>ok</strong></p>\n<!-- /wp:paragraph -->\n\n";
$good   = FLXBK_Section_Block::comment( array( 'type' => 'cards', 'look' => 'icon', 'data' => array( 'heading' => 'Ünlü "tırnak" -- a < b \\ & 5 > 3', 'items' => array( array( 'title' => 'A' ) ) ), 'align' => 'full' ) );
$gone   = '<!-- wp:flx/section {"type":"other-plugin","data":{"html":"\u003cscript\u003e1\u003c/script\u003e"}} /-->';
$bad    = '<!-- wp:flx/section {"type":"cards","data":{"heading":"\u003cscript\u003e1\u003c/script\u003eHi","evil":"x"},"evil":"y","align":"full"} /-->';
$id     = wp_insert_post( wp_slash( array( 'post_type' => 'page', 'post_status' => 'draft', 'post_title' => 'Section test', 'post_content' => $around . $good . "\n\n" . $gone . "\n\n" . $bad ) ) );
$now    = get_post( $id )->post_content;
$ok( str_starts_with( $now, $around . $good . "\n\n" . $gone ), 'clean content and unknown types are saved byte for byte', $now );
$ok( str_ends_with( $now, '<!-- wp:flx/section {"type":"cards","data":{"heading":"Hi"},"align":"full"} /-->' ), 'bad data is cleaned when saved', $now );
$ok( '' === trim( do_blocks( $gone ) ), 'an unknown type draws nothing' );

$user = wp_insert_user( array( 'user_login' => 'flx-section-test', 'user_pass' => wp_generate_password(), 'user_email' => 'flx-section-test@example.org', 'role' => 'author' ) );
wp_set_current_user( $user );
$request = new WP_REST_Request( 'POST', '/wp/v2/posts' );
$request->set_param( 'title', 'x' );
$request->set_param( 'content', $bad . '<!-- wp:flx/section {"type":"cards","data":{"items":[{"title":"t","link":{"url":"javascript:alert(1)","label":"l"}}]}} /-->' );
$made = rest_do_request( $request )->get_data();
$raw  = get_post( $made['id'] ?? 0 )->post_content ?? '';
$ok( '' !== $raw && ! preg_match( '/script|evil/i', $raw ), 'an author cannot store bad data through REST', $raw );
wp_delete_post( $made['id'] ?? 0, true );

/* ---------- Tables in a long text ---------- */

$words = static fn( string $body ): string => $draw( array( 'type' => 'text', 'look' => 'legal', 'data' => array( 'items' => array( array( 'title' => 'Data "1"', 'body' => $body ) ) ) ) );
$html  = $words( 'Before<br><br>| Name | Why |<br>| <strong>A</strong> &lt;b&gt; | <a href="https://example.org/?a|b">x</a> |<br>| only one | |<br>| a | b | c |<br><br>After' );
$ok( str_contains( $html, '<thead><tr><th scope="col">Name</th><th scope="col">Why</th></tr></thead>' ) && str_contains( $html, 'aria-label="Data &quot;1&quot;"' ), 'the first line of a table names the columns', $html );
$ok( str_contains( $html, '<td><strong>A</strong> &lt;b&gt;</td><td><a href="https://example.org/?a' ) && str_contains( $html, '<td>only one</td><td></td>' ) && str_contains( $html, '<td>a</td><td>b</td></tr></tbody>' ), 'cells keep their words and fit the columns', $html );
$ok( str_contains( $html, '<p>Before</p>' ) && str_contains( $html, '<p>After</p>' ), 'text around a table stays text', $html );
$ok( ! str_contains( $words( '| a | b |' ) . $words( '| a | b |<br>c' ) . $words( '|a|<br>|b|' ), '<table' ), 'one line, a mixed paragraph and a single column are no table' );
$toc = static fn( string ...$titles ): string => $draw( array( 'type' => 'text', 'look' => 'legal', 'data' => array( 'items' => array_map( static fn( string $t ): array => array( 'title' => $t, 'body' => 'x' ), $titles ) ) ) );
$ok( str_contains( $toc( '1. Who', '2. Why', '3) How' ), '<ol class="is-own">' ) && str_contains( $toc( 'Who', 'Why', '30 days' ), '<ol><li>' ), 'headings with their own number are not numbered twice in the contents list' );
$ok( ! preg_match( '/<script|onerror/i', $words( '| <img src=x onerror=alert(1)> | b |<br>| <script>alert(1)</script> | <strong>c |' ) ), 'nothing hostile in a table' );

/* ---------- Events ---------- */

$day    = static fn( int $n ): string => gmdate( 'Y-m-d', strtotime( current_time( 'Y-m-d' ) ) + $n * DAY_IN_SECONDS );
$events = array(
	array( 'name' => 'Long ago', 'date' => $day( -30 ), 'goal' => 10, 'done' => 25, 'unit' => 'trees' ),
	array( 'name' => 'No day yet' ),
	array( 'name' => 'Next month', 'date' => $day( 30 ), 'time' => '25:99', 'place' => 'Hill <b>x</b>', 'place_url' => 'javascript:alert(1)', 'goal' => 200, 'done' => 50, 'unit' => 'trees' ),
	array( 'name' => 'Now', 'date' => $day( 0 ), 'time' => '10:00' ),
	array( 'name' => 'Yesterday', 'date' => $day( -1 ) ),
	array( 'name' => 'Closed early', 'date' => $day( 9 ), 'closed' => true ),
	array( 'date' => $day( 3 ) ),
	'not a row',
);
$source = static fn(): array => $events;
add_filter( 'flx_section_events', $source );
$names = static fn( string $when, int $n = 12 ): array => array_column( FLXBK_Section_Sources::events( $when, $n ), 'name' );
$ok( array( 'Now', 'Next month', 'No day yet', 'Closed early', 'Yesterday', 'Long ago' ) === $names( 'all' ), 'the next event is first, past ones follow, newest first', $names( 'all' ) );
$ok( array( 'Now', 'Next month', 'No day yet' ) === $names( 'upcoming' ) && array( 'Closed early', 'Yesterday' ) === $names( 'past', 2 ), 'only upcoming, only past', array( $names( 'upcoming' ), $names( 'past', 2 ) ) );
$html = $draw( array( 'type' => 'events', 'data' => array( 'heading' => 'H', 'count' => 6, 'action' => array( 'url' => '/give', 'label' => 'Give' ) ) ) );
$ok( 3 === substr_count( $html, 'href="/give"' ) && 3 === substr_count( $html, 'flx-event__past' ), 'a past event is marked and has no button', $html );
$ok( str_contains( $html, '<h3 class="flx-event__name">' ) && str_contains( $html, 'width:25%' ) && str_contains( $html, 'width:100%' ) && ! preg_match( '/javascript:|<b>x|25:99/', $html ), 'goal, headings, nothing hostile from a source', $html );
$html = $draw( array( 'type' => 'events', 'look' => 'featured', 'data' => array( 'count' => 2, 'goal' => false ) ) );
$ok( 1 === substr_count( $html, 'is-big' ) && 1 === substr_count( $html, 'is-row' ) && ! str_contains( $html, 'flx-event__bar' ), 'one large, the rest in rows' );
$text = FLXBK_Section_Text::html( (array) FLXBK_Section_Sanitizer::attrs( array( 'type' => 'events', 'data' => array( 'heading' => 'H' ) ) ) );
$ok( str_contains( $text, '<p>Now, ' ), 'events are in the readable text', $text );
remove_filter( 'flx_section_events', $source );
add_filter( 'flx_section_events', '__return_empty_array', 99 );
$ok( '' === $draw( array( 'type' => 'events', 'data' => array( 'heading' => 'H' ) ) ), 'without events (or without their plugin) nothing is drawn' );
remove_filter( 'flx_section_events', '__return_empty_array', 99 );

/* ---------- Prices ---------- */

$typed = array( 'heading' => 'H', 'save' => 'Two months', 'items' => array( array( 'title' => 'Typed', 'price' => '5', 'period' => 'a month' ) ) );
$price = static fn( array $data, string $look = 'cards' ): string => (string) preg_replace( '/plans-\d+/', 'plans', $draw( array( 'type' => 'pricing', 'look' => $look, 'key' => 'plans', 'data' => $data ) ) );
$html  = $price( $typed );
$ok( str_contains( $html, 'Typed' ) && ! str_contains( $html, 'type="radio"' ), 'typed prices as before, no choice with one price' );
$ok( $html === $price( array( 'live' => true ) + $typed ), 'live without a source: the typed ones' );
$where  = array();
$source = static function ( array $rows, array $at ) use ( &$where ): array {
	$where = $at;
	return array(
		array( 'title' => 'Small <script>1</script>', 'price' => '10', 'period' => 'a month', 'price_year' => '100', 'period_year' => 'a year', 'features' => array( 'One', 'Two' ), 'link' => array( 'url' => 'javascript:1', 'label' => 'x' ), 'unknown' => 1 ),
		array( 'title' => 'Large', 'price' => '99', 'features' => "Two\nThree", 'best' => true ),
		array( 'price' => 'no name' ),
		'not a row',
	);
};
add_filter( 'flx_section_prices', $source, 10, 2 );
$ok( $html === $price( $typed ), 'a source changes nothing where it is not asked for' );
foreach ( array( 'cards', 'table' ) as $look ) {
	$html = $price( array( 'live' => true ) + $typed, $look );
	$ok( str_contains( $html, 'Small' ) && str_contains( $html, 'Large' ) && ! preg_match( '/Typed|<script|javascript:|no name/', $html ), "live prices replace the typed ones ($look)", $html );
	$ok( 2 === substr_count( $html, 'type="radio"' ) && 1 === substr_count( $html, 'is-month' ) && 1 === substr_count( $html, 'is-year' ) && str_contains( $html, 'Two months' ), "monthly or yearly; a package with one price keeps it ($look)", $html );
}
$ok( array( 'key' => 'plans', 'look' => 'table' ) === $where, 'the source knows which section asks', $where );
$text = FLXBK_Section_Text::html( (array) FLXBK_Section_Sanitizer::attrs( array( 'type' => 'pricing', 'key' => 'plans', 'data' => array( 'live' => true ) + $typed ) ) );
$ok( str_contains( $text, 'Large' ) && ! str_contains( $text, 'Typed' ), 'live prices are in the readable text', $text );
$ok( ! str_contains( $draw( array( 'type' => 'pricing', 'data' => array( 'live' => true ) + $typed ), array( 'preview' => true ) ), 'data-flx-f="title"' ), 'live words are not marked as fields in the editor' );
remove_filter( 'flx_section_prices', $source, 10 );

/* ---------- Readable text ---------- */

wp_set_current_user( $admin );
$post = get_post( $id );
$text = apply_filters( 'flx_readable_content', $around . $good, $post );
$ok( str_starts_with( $text, $around ) && str_contains( $text, '<h2>Ünlü &quot;tırnak&quot; -- a &lt; b \\ &amp; 5 &gt; 3</h2>' ) && str_contains( $text, '<h3>A</h3>' ) && ! str_contains( $text, 'wp:flx/section' ), 'sections open up as plain HTML', $text );
update_post_meta( $id, '_wp_page_template', 'page-full' );
$ok( str_contains( (string) apply_filters( 'flx_readable_content', $good, get_post( $id ) ), '<h1>' ), 'the first heading is the H1 when the template prints no title' );
wp_update_post( array( 'ID' => $id, 'post_excerpt' => '', 'post_content' => wp_slash( FLXBK_Section_Block::comment( array( 'type' => 'text', 'data' => array( 'intro' => 'Giriş <strong>metni</strong>', 'items' => array( array( 'body' => 'Gövde' ) ) ) ) ) ) ) );
$ok( 'Giriş metni Gövde' === trim( preg_replace( '/\s+/', ' ', get_the_excerpt( $id ) ) ), 'an excerpt has the words of a section', get_the_excerpt( $id ) );
$ok( str_contains( (string) wp_json_encode( FLXBK_Section_Schema::json_schema( FLXBK_Section_Registry::definition( 'cards' )['fields'] ) ), '"maxLength":120' ), 'JSON Schema' );

wp_delete_post( $id, true );
require_once ABSPATH . 'wp-admin/includes/user.php';
wp_delete_user( $user );

echo ( $fails ? "$fails of $count checks failed" : "$count checks passed" ) . "\n";
if ( $fails ) {
	exit( 1 );
}
