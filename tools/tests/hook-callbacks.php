<?php
/**
 * A hook whose method has been removed stops the page that fires it: "call_user_func_array(): Argument #1 must be a
 * valid callback". PHPStan does not look into add_action(), and the hook may fire rarely (a pending update, say).
 *
 * The rule: a method an own class hooks ($this, self::class, static::class, __CLASS__) is defined in the package, and
 * so is a function with one of our prefixes.
 *
 *   php tools/tests/hook-callbacks.php
 *
 * @package FluxWP
 */

declare( strict_types=1 );

/** Methods of classes outside the repository that ours extend. */
$inherited = array( 'process_admin_options' ); // WC_Settings_API: a payment gateway.

$root    = dirname( __DIR__, 2 );
$sources = array();
$defined = array(); // Package => name => true. Functions of every package under ''.
foreach ( array( 'plugins', 'themes' ) as $folder ) {
	foreach ( new RecursiveIteratorIterator( new RecursiveDirectoryIterator( "$root/$folder", FilesystemIterator::SKIP_DOTS ) ) as $entry ) {
		$path = str_replace( '\\', '/', substr( $entry->getPathname(), strlen( $root ) + 1 ) );
		if ( 'php' !== $entry->getExtension() || preg_match( '#/(languages|node_modules|tests|tools)/#', $path ) ) {
			continue;
		}
		$source  = (string) file_get_contents( $entry->getPathname() );
		$package = implode( '/', array_slice( explode( '/', $path ), 0, 2 ) );
		preg_match_all( '/\bfunction\s+&?\s*(\w+)\s*\(/', $source, $names );
		foreach ( $names[1] as $name ) {
			$defined[ $package ][ strtolower( $name ) ] = true;
			$defined[''][ strtolower( $name ) ]         = true;
		}
		if ( ! str_contains( $path, '/vendor/' ) ) {
			$sources[ $path ] = array( $package, $source );
		}
	}
}

$failed = array();
$count  = 0;
$text   = static fn( $token ): string => is_array( $token ) ? $token[1] : (string) $token;
foreach ( $sources as $path => list( $package, $source ) ) {
	$tokens = array_values( array_filter( token_get_all( $source ), static fn( $t ) => ! is_array( $t ) || ! in_array( $t[0], array( T_WHITESPACE, T_COMMENT, T_DOC_COMMENT ), true ) ) );
	foreach ( $tokens as $i => $token ) {
		if ( ! is_array( $token ) || T_STRING !== $token[0] || ! in_array( $token[1], array( 'add_action', 'add_filter' ), true ) || '(' !== ( $tokens[ $i + 1 ] ?? '' ) ) {
			continue;
		}
		// The second argument: after the first comma that is not inside brackets.
		$depth = 0;
		for ( $n = $i + 2; isset( $tokens[ $n ] ); $n++ ) {
			$t = $text( $tokens[ $n ] );
			if ( ',' === $t && 0 === $depth ) {
				break;
			}
			$depth += in_array( $t, array( '(', '[' ), true ) ? 1 : ( in_array( $t, array( ')', ']' ), true ) ? -1 : 0 );
		}
		$rest = implode( '', array_map( $text, array_slice( $tokens, $n + 1, 12 ) ) );
		if ( preg_match( '/^(?:array\(|\[)(?:\$this|__CLASS__|(?:self|static)::class),([\'"])(\w+)\1,?[)\]]/', $rest, $m ) ) {
			++$count;
			if ( ! isset( $defined[ $package ][ strtolower( $m[2] ) ] ) && ! in_array( $m[2], $inherited, true ) ) {
				$failed[] = "$path:{$token[2]}: no method $m[2]() in $package";
			}
		} elseif ( preg_match( '/^([\'"])(flx?\w+)\1[,)]/i', $rest, $m ) ) {
			++$count;
			if ( ! isset( $defined[''][ strtolower( $m[2] ) ] ) ) {
				$failed[] = "$path:{$token[2]}: no function $m[2]()";
			}
		}
	}
}

if ( $failed ) {
	echo implode( "\n", $failed ), "\n", count( $failed ), " problem(s)\n";
	exit( 1 );
}
echo "ok: $count hooks name a method or function that exists\n";
