<?php
/** Standalone tests. Run with php tools/brand/tests/assets.php. */
define( 'ABSPATH', __DIR__ );
require dirname( __DIR__ ) . '/flx-brand/assets/image.php';
require dirname( __DIR__ ) . '/flx-brand/assets/publisher.php';

function asset_check( $condition, $label ) {
	if ( ! $condition ) {
		throw new RuntimeException( $label );
	}
	echo "PASS $label\n";
}

$dir  = sys_get_temp_dir() . '/flx-test-' . bin2hex( random_bytes( 8 ) );
$pkg  = $dir . '/plugin';
$base = 'https://example.org/blog/wp-content/plugins/flx-test';
$up   = 'https://example.org/blog/wp-content/uploads';
$dst  = 'https://example.org/blog/assets';
$make = static function ( $key = 'secret', $cache = null ) use ( $dir, $pkg, $base, $dst, $up ) {
	return new FLX_Asset_Publisher(
		array( $base => $pkg ),
		$dir . '/published',
		$dst,
		$key,
		array(
			'url'   => $up,
			'dir'   => $dir . '/uploads',
			'paths' => static function ( $path ) { return 'logo.png' === $path; },
		),
		$cache
	);
};
$read = static function ( $url ) use ( $dir ) {
	return file_get_contents( $dir . '/published/' . basename( $url ) );
};

try {
	foreach ( array( 'plugin/assets/css', 'plugin/assets/flux', 'plugin/preset/assets', 'plugin/private', 'uploads' ) as $folder ) {
		mkdir( "$dir/$folder", 0755, true );
	}
	$png   = base64_decode( 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' );
	$chunk = "tEXtAuthor\0GPS";
	$image = substr_replace( $png, pack( 'N', strlen( $chunk ) - 4 ) . $chunk . pack( 'N', crc32( $chunk ) ), 33, 0 );
	foreach ( array( 'plugin/preset/assets/sample.png', 'uploads/logo.png', 'uploads/own.png' ) as $file ) {
		file_put_contents( "$dir/$file", $image );
	}
	$pub = $make();
	$src = "$base/preset/assets/sample.png";
	$url = $pub->rewrite( "$src?ver=1.2" );
	asset_check( preg_match( '~^' . $dst . '/[0-9a-f]{32}\.png$~D', $url ), 'Opaque subdirectory URL, no version' );
	$mode = static function ( $path ) { clearstatcache(); return fileperms( $path ) & 0777; };
	asset_check( 0755 === $mode( "$dir/published" ) && 0644 === $mode( "$dir/published/" . basename( $url ) ), 'The web server can read the public copies' );
	$mask = umask( 0077 );
	mkdir( "$dir/closed", 0750 );
	asset_check( FLX_Asset_Publisher::folder( "$dir/closed" ) && 0755 === $mode( "$dir/closed" ), 'A closed public folder is opened' );
	asset_check( FLX_Asset_Publisher::folder( "$dir/fresh" ) && 0755 === $mode( "$dir/fresh" ), 'A new public folder is open whatever the umask' );
	umask( $mask );
	asset_check( $png === $read( $url ) && $image === file_get_contents( "$pkg/preset/assets/sample.png" ), 'Remove metadata from the copy only' );
	asset_check( $make()->rewrite( "$src?v=2" ) === $url && $make( 'another site' )->rewrite( $src ) !== $url, 'Stable per site, independent of version' );
	asset_check( $pub->rewrite( json_encode( array( $src ) ) ) === json_encode( array( $url ) ), 'JSON slash escaping' );
	asset_check( $pub->rewrite( "$src 1x, $src?v=2 2x" ) === "$url 1x, $url 2x", 'Responsive images' );
	asset_check( $pub->rewrite( parse_url( $src, PHP_URL_PATH ) ) === parse_url( $url, PHP_URL_PATH ), 'Root-relative URL' );
	asset_check( $pub->rewrite( "$up/logo.png" ) === $url && $pub->rewrite( "$up/own.png" ) === "$up/own.png", 'Only registered preset media' );

	file_put_contents( "$pkg/private/secret.js", 'private' );
	file_put_contents( "$pkg/assets/config.json", '{}' );
	file_put_contents( "$pkg/assets/server.php", '<?php' );
	symlink( "$pkg/private/secret.js", "$pkg/assets/link.js" );
	foreach ( array( 'assets/config.json', 'assets/server.php', 'private/secret.js', 'assets/link.js', 'assets/%2e%2e/private/secret.js', 'assets/missing.svg' ) as $rel ) {
		asset_check( "$base/$rel" === $pub->rewrite( "$base/$rel" ), "Exclude $rel" );
	}
	$other = str_replace( 'example.org', 'external.example', $src );
	asset_check( $other === $pub->rewrite( $other ), 'Ignore unrelated domains' );

	file_put_contents( "$pkg/assets/font.woff2", 'original' );
	file_put_contents( "$pkg/assets/icon.svg", '<svg><!-- tool --><metadata>private</metadata><path/></svg>' );
	file_put_contents( "$pkg/assets/css/main.css", 'a{src:url(../font.woff2?v=3);mask:url("../icon.svg#id");background:image-set("../icon.svg" 2x)}' );
	$style = $pub->rewrite( "$base/assets/css/main.css" );
	$css   = $read( $style );
	$icon  = $pub->rewrite( "$base/assets/icon.svg" );
	asset_check( 2 === substr_count( $css, basename( $icon ) ) && false !== strpos( $css, '#id' ) && false === strpos( $css, '../' ), 'CSS font, fragment and image-set' );
	asset_check( '<svg><path/></svg>' === $read( $icon ), 'SVG metadata' );
	file_put_contents( "$pkg/assets/font.woff2", 'new font' );
	asset_check( $style !== $make()->rewrite( "$base/assets/css/main.css" ) && $css === $read( $style ), 'Dependency update invalidates CSS while old references still work' );
	file_put_contents( "$pkg/assets/flux/chunks.json", '{}' );
	file_put_contents( "$pkg/assets/flux/flux-a.js", 'export * from "./flux-b.js";' );
	file_put_contents( "$pkg/assets/flux/flux-b.js", 'import(`./flux-a.js`);' );
	$a = $pub->rewrite( "$base/assets/flux/flux-a.js" );
	$b = $pub->rewrite( "$base/assets/flux/flux-b.js" );
	asset_check( false !== strpos( $read( $a ), './' . basename( $b ) ) && false !== strpos( $read( $b ), './' . basename( $a ) ), 'Cyclic ES module graph' );

	// Names kept between requests: unchanged files are not read again, changed ones get a new name at once.
	file_put_contents( "$pkg/assets/flux/flux-modules.js", 'export * from "./flux-a.js";' );
	file_put_contents( "$pkg/assets/flux/chunks.json", '{"files":["flux-a.js","flux-b.js"]}' );
	$age = static function () use ( $pkg ) {
		foreach ( glob( $pkg . '/{assets/*.*,assets/css/*,assets/flux/*,preset/assets/*}', GLOB_BRACE ) as $file ) {
			is_link( $file ) || touch( $file, time() - 60 );
		}
		clearstatcache();
	};
	$age();
	$all  = array( "$base/assets/css/main.css", "$base/assets/flux/flux-a.js", "$base/assets/flux/flux-b.js", $src, "$up/logo.png" );
	$want = $make()->rewrite( implode( ' ', $all ) );
	$pub  = $make();
	$pub->rewrite( implode( ' ', $all ) );
	$list = $pub->cache();
	asset_check( is_array( $list ) && $list === json_decode( json_encode( $list ), true ), 'The name list is plain data' );
	$pub = $make( 'secret', $list );
	asset_check( $want === $pub->rewrite( implode( ' ', $all ) ) && null === $pub->cache(), 'Same names from the list, nothing new to keep' );
	asset_check( $make( 'other', $list )->rewrite( $src ) === $make( 'other' )->rewrite( $src ), 'A list of another key is ignored' );
	unlink( $dir . '/published/' . basename( $pub->rewrite( $src ) ) );
	asset_check( is_file( $dir . '/published/' . basename( $make( 'secret', $list )->rewrite( $src ) ) ), 'A deleted copy is written again' );
	unlink( $dir . '/published/' . basename( $pub->rewrite( "$base/assets/flux/flux-b.js" ) ) );
	asset_check( is_file( $dir . '/published/' . basename( $make( 'secret', $list )->rewrite( "$base/assets/flux/flux-b.js" ) ) ), 'A deleted chunk is written again' );
	file_put_contents( "$pkg/assets/font.woff2", 'the third font' );
	$age();
	$style = $make( 'secret', $list )->rewrite( "$base/assets/css/main.css" );
	asset_check( $style === $make()->rewrite( "$base/assets/css/main.css" ) && false === strpos( $want, $style ), 'A changed dependency renames the stylesheet that uses it' );
	file_put_contents( "$pkg/assets/css/later.css", 'a{background:url(../later.png)}' );
	$age();
	$pub   = $make( 'secret', $list );
	$early = $pub->rewrite( "$base/assets/css/later.css" );
	file_put_contents( "$pkg/assets/later.png", file_get_contents( "$pkg/preset/assets/sample.png" ) );
	$age();
	$late = $make( 'secret', $pub->cache() )->rewrite( "$base/assets/css/later.css" );
	asset_check( $early !== $late && false !== strpos( $read( $late ), './' ), 'A dependency that arrives later is noticed' );
	file_put_contents( "$pkg/assets/flux/flux-c.js", 'export {};' );
	file_put_contents( "$pkg/assets/flux/flux-modules.js", 'export * from "./flux-c.js";' );
	file_put_contents( "$pkg/assets/flux/chunks.json", '{"files":["flux-a.js","flux-c.js"]}' );
	$age();
	$entry = $make( 'secret', $list )->rewrite( "$base/assets/flux/flux-modules.js" );
	asset_check( $entry === $make()->rewrite( "$base/assets/flux/flux-modules.js" ) && false !== strpos( $read( $entry ), basename( $make()->rewrite( "$base/assets/flux/flux-c.js" ) ) ), 'A new build is published at once' );
	// Files that may still be being written are not remembered.
	file_put_contents( "$pkg/assets/late.css", 'a{}' );
	clearstatcache();
	$pub = $make();
	$pub->rewrite( "$base/assets/late.css" );
	asset_check( null === $pub->cache(), 'A file of this second is read again next time' );
	// Two web servers with their own copies of the same package share one list.
	$pub = $make( 'secret', $list );
	touch( "$pkg/preset/assets/sample.png", time() - 90 );
	clearstatcache();
	$pub->rewrite( $src );
	$both = $pub->cache();
	touch( "$pkg/preset/assets/sample.png", time() - 60 );
	clearstatcache();
	asset_check( 2 === count( $both['f'][ realpath( $pkg ) . '/preset/assets/sample.png' ][0] ), 'Several signatures per file' );

	// Optional package inventory check. Never write to the actual site or source packages.
	$roots = array();
	foreach ( array_slice( $argv ?? array(), 1 ) as $repo ) {
		foreach ( array( 'plugins', 'themes' ) as $kind ) {
			foreach ( glob( "$repo/$kind/*", GLOB_ONLYDIR ) as $root ) {
				if ( is_file( $root . '/inc/flx-brand/loader.php' ) || is_file( $root . '/includes/flx-brand/loader.php' ) ) {
					$roots[ "https://example.org/wp-content/$kind/" . basename( $root ) ] = realpath( $root );
				}
			}
		}
	}
	if ( $roots ) {
		$scan  = new FLX_Asset_Publisher( $roots, "$dir/published", $dst, 'scan' );
		$count = 0;
		foreach ( $roots as $url => $root ) {
			$files = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $root, FilesystemIterator::SKIP_DOTS ) );
			foreach ( $files as $file ) {
				$rel = substr( $file->getPathname(), strlen( $root ) + 1 );
				if ( ! preg_match( FLX_Asset_Publisher::PUBLIC_PATH, $rel ) || ! preg_match( '~\.(' . FLX_Asset_Publisher::EXT . ')$~D', $rel ) ) {
					continue;
				}
				if ( 'json' === $file->getExtension() && ! preg_match( '~^(vendor/offline/json/(states/[a-z]{2}|cites/[a-z]{2}/[a-z0-9_-]+)|includes/assets/lottie/default)\.json$~D', $rel ) ) {
					if ( "$url/$rel" !== $scan->rewrite( "$url/$rel" ) ) {
						throw new RuntimeException( "Unexpected public JSON $url/$rel" );
					}
					continue;
				}
				$public = $scan->rewrite( "$url/$rel" );
				if ( ! preg_match( '~^' . preg_quote( $dst, '~' ) . '/[a-f0-9]{32}\.[a-z0-9]+$~D', $public ) ||
					! is_file( "$dir/published/" . basename( $public ) ) ) {
					throw new RuntimeException( "Unable to publish $url/$rel" );
				}
				++$count;
			}
		}
		echo 'PASS ' . count( $roots ) . " packages, $count public files\n";
	}
} finally {
	$files = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $dir, FilesystemIterator::SKIP_DOTS ), RecursiveIteratorIterator::CHILD_FIRST );
	foreach ( $files as $file ) {
		$file->isDir() && ! $file->isLink() ? rmdir( $file->getPathname() ) : unlink( $file->getPathname() );
	}
	rmdir( $dir );
}
