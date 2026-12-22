<?php
/**
 * Adds strings and their translations to the language files, without touching what is there.
 *
 *   php tools/i18n/add.php words.json          add; translations that exist stay as they are
 *   php tools/i18n/add.php words.json --force  the given translations win
 *
 * words.json:
 *   { "strings": [ { "id": "Cards", "ctx": "", "pl": "", "com": "", "files": [ "sections/cards/section.php" ] } ],
 *     "words": { "tr_TR": { "Cards": "Kartlar" }, "de_DE": { … } } }
 *
 * The key of a string with a context is "context\u0004id"; a string with a plural has a list of forms.
 * Written: .pot, .po, .mo, .l10n.php, messages.<locale>.json, and flx-blocks-<locale>-sections-editor.json
 * for the strings used in src/sections. Turkish also goes to tr_TR.json, which compile.py reads.
 */

if ( 'cli' !== PHP_SAPI ) {
	exit;
}

$dir   = dirname( __DIR__, 2 ) . '/languages/';
$given = json_decode( (string) file_get_contents( $argv[1] ?? '' ), true );
$force = in_array( '--force', $argv, true );
if ( ! is_array( $given ) || empty( $given['strings'] ) ) {
	fwrite( STDERR, "Give a JSON file with strings and words.\n" );
	exit( 1 );
}

/** A string as .po files write it. */
function po( string $s ): string {
	return '"' . strtr( $s, array( '\\' => '\\\\', '"' => '\\"', "\n" => '\\n', "\t" => '\\t' ) ) . '"';
}

/** Key of a string in the files WordPress reads. */
function key_of( array $s ): string {
	return ( $s['ctx'] ? $s['ctx'] . "\4" : '' ) . $s['id'];
}

/** Head of an entry in .po and .pot. */
function head( array $s ): string {
	return ( $s['ctx'] ? 'msgctxt ' . po( $s['ctx'] ) . "\n" : '' ) . 'msgid ' . po( $s['id'] ) . "\n" . ( $s['pl'] ? 'msgid_plural ' . po( $s['pl'] ) . "\n" : '' );
}

/** An entry with its translation. */
function entry( array $s, $t ): string {
	if ( ! $s['pl'] ) {
		return head( $s ) . 'msgstr ' . po( $t ) . "\n";
	}
	$out = head( $s );
	foreach ( $t as $i => $form ) {
		$out .= "msgstr[$i] " . po( $form ) . "\n";
	}
	return $out;
}

/** .mo file of a list of pairs. */
function mo( array $pairs ): string {
	ksort( $pairs, SORT_STRING );
	$n    = count( $pairs );
	$ids  = '';
	$strs = '';
	$a    = '';
	$b    = '';
	$from = 28 + 16 * $n;
	$len  = array_sum( array_map( static fn( $k ) => strlen( (string) $k ) + 1, array_keys( $pairs ) ) );
	foreach ( $pairs as $k => $v ) {
		$k     = (string) $k;
		$a    .= pack( 'VV', strlen( $k ), $from + strlen( $ids ) );
		$b    .= pack( 'VV', strlen( $v ), $from + $len + strlen( $strs ) );
		$ids  .= $k . "\0";
		$strs .= $v . "\0";
	}
	return pack( 'V7', 0x950412de, 0, $n, 28, 28 + 8 * $n, 0, 0 ) . $a . $b . $ids . $strs;
}

/** Pairs of a .mo file. */
function mo_read( string $file ): array {
	$raw = (string) file_get_contents( $file );
	$h   = unpack( 'V7', $raw );
	$out = array();
	for ( $i = 0; $i < $h[3]; $i++ ) {
		$k = unpack( 'V2', $raw, $h[4] + 8 * $i );
		$v = unpack( 'V2', $raw, $h[5] + 8 * $i );
		$out[ substr( $raw, $k[2], $k[1] ) ] = substr( $raw, $v[2], $v[1] );
	}
	return $out;
}

/** JSON the way the files here are written. */
function json( array $data ): string {
	$flags = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT;
	return preg_replace_callback( '/^ +/m', static fn( $m ) => str_repeat( ' ', (int) ( strlen( $m[0] ) / 2 ) ), (string) json_encode( $data, $flags ) ) . "\n";
}

/** A PHP string literal. */
function lit( string $s ): string {
	return str_replace( "\0", "' . chr(0) . '", "'" . addcslashes( $s, "\\'" ) . "'" );
}

$strings = $given['strings'];

// Template.
$pot = rtrim( (string) file_get_contents( $dir . 'flx-blocks.pot' ) ) . "\n";
$new = 0;
foreach ( $strings as $s ) {
	if ( str_contains( $pot, "\n" . head( $s ) . 'msgstr' ) ) {
		continue;
	}
	$pot .= "\n" . ( empty( $s['com'] ) ? '' : '#. translators: ' . $s['com'] . "\n" );
	foreach ( array_unique( $s['files'] ) as $f ) {
		$pot .= "#: $f\n";
	}
	$pot .= ( str_contains( $s['id'], '%' ) ? '#, ' . ( str_ends_with( $s['files'][0], '.js' ) ? 'js' : 'php' ) . "-format\n" : '' ) . head( $s ) . ( $s['pl'] ? "msgstr[0] \"\"\nmsgstr[1] \"\"\n" : "msgstr \"\"\n" );
	++$new;
}
file_put_contents( $dir . 'flx-blocks.pot', $pot );
echo "pot: $new new\n";

// Source list.
$en = json_decode( (string) file_get_contents( $dir . 'messages.en.json' ), true );
foreach ( $strings as $s ) {
	if ( ! $s['ctx'] && ! $s['pl'] ) {
		$en['messages'][ $s['id'] ] = $s['id'];
	}
}
file_put_contents( $dir . 'messages.en.json', json( $en ) );

foreach ( $given['words'] as $locale => $words ) {
	$base = $dir . 'flx-blocks-' . $locale;
	$l10n = include $base . '.l10n.php';
	$had  = $l10n['messages'];
	$mo   = mo_read( $base . '.mo' );
	$po   = rtrim( (string) file_get_contents( $base . '.po' ) ) . "\n";
	$list = json_decode( (string) file_get_contents( $dir . "messages.$locale.json" ), true );
	$js   = array();
	preg_match( '/nplurals=(\d)/', $l10n['plural-forms'], $m );
	$forms = (int) $m[1];
	$count = array( 0, 0 );

	foreach ( $strings as $s ) {
		$key = key_of( $s );
		if ( ! isset( $words[ $key ] ) ) {
			continue;
		}
		$t    = $words[ $key ];
		$full = $s['pl'] ? $key . "\0" . $s['pl'] : $key;
		if ( $s['pl'] && count( $t ) !== $forms ) {
			fwrite( STDERR, "$locale: \"$key\" needs $forms forms.\n" );
			exit( 1 );
		}
		if ( isset( $had[ $full ] ) && ! $force ) {
			$t = $s['pl'] ? explode( "\0", $had[ $full ] ) : $had[ $full ];
		} else {
			++$count[ isset( $had[ $full ] ) ? 1 : 0 ];
		}
		$flat                      = is_array( $t ) ? implode( "\0", $t ) : $t;
		$l10n['messages'][ $full ] = $flat;
		$mo[ $full ]               = $flat;
		if ( ! $s['ctx'] && ! $s['pl'] ) {
			$list['messages'][ $s['id'] ] = $t;
		}
		$at = strpos( $po, "\n" . head( $s ) . 'msgstr' );
		if ( false === $at ) {
			$po .= "\n" . entry( $s, $t );
		} else {
			$end = strpos( $po, "\n\n", $at + 1 );
			$po  = substr( $po, 0, $at + 1 ) . entry( $s, $t ) . ( false === $end ? '' : substr( $po, $end + 1 ) );
		}
		if ( preg_grep( '#^src/sections/#', $s['files'] ) ) {
			$js[ $key ] = (array) $t;
		}
	}

	$php = "<?php\nreturn array(\n 'language' => " . lit( $l10n['language'] ) . ",\n 'plural-forms' => " . lit( $l10n['plural-forms'] ) . ",\n 'messages' => array(\n";
	foreach ( $l10n['messages'] as $k => $v ) {
		$php .= '  ' . lit( (string) $k ) . ' => ' . lit( $v ) . ",\n";
	}
	file_put_contents( $base . '.l10n.php', $php . " ),\n);\n" );
	file_put_contents( $base . '.mo', mo( $mo ) );
	file_put_contents( $base . '.po', $po );
	file_put_contents( $dir . "messages.$locale.json", json( $list ) );
	if ( $js ) {
		$head = array( 'domain' => 'messages', 'lang' => $locale, 'plural-forms' => $l10n['plural-forms'] );
		file_put_contents( $base . '-sections-editor.json', json( array( 'domain' => 'messages', 'locale_data' => array( 'messages' => array( '' => $head ) + $js ) ) ) );
	}
	if ( 'tr_TR' === $locale ) {
		$own = json_decode( (string) file_get_contents( __DIR__ . '/tr_TR.json' ), true );
		foreach ( $words as $k => $t ) {
			if ( $force || ! isset( $own[ $k ] ) ) {
				$own[ $k ] = $t;
			}
		}
		file_put_contents( __DIR__ . '/tr_TR.json', preg_replace( '/^ +/m', '', json( $own ) ) );
	}
	echo "$locale: $count[0] new, $count[1] changed, " . count( $js ) . " for the editor\n";
}
