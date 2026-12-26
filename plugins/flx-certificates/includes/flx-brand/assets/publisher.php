<?php
/** Static copies of public package files. No request path is ever used as a download endpoint. */
defined( 'ABSPATH' ) || exit;

final class FLX_Asset_Publisher {
	const EXT = 'css|m?js|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|eot|mp4|webm|mp3|ogg|wav|glb|pdf|wasm|json';
	// Keep PHP, config, sources, source maps and unregistered directories out of the public tree.
	const PUBLIC_PATH = '~^(?:
		assets/ | preset/assets/ | build/ | screens/ | public/ | providers/assets/ |
		vendor/(?:leaflet/ | wp-graphql/build/ | logic/logic/assets/ | offline/json/) |
		(?:inc|includes)/(?:
			flx-brand/(?:phone|date|field|dialog)/ | (?:admin/)?assets/ | (?:header|settings)/img/ |
			flx/(?:dashboard|assets|blocks/(?:build|assets)|(?:payments|automations)/assets)/ |
			page-builders/(?:gutenberg|elementor/assets|wpbakery/assets)/
		) |
		modules/[\w-]+/assets/ | style\.css$ | screenshot\.(?:jpg|png)$
	)~xD';

	private $roots = array();
	private $dir;
	private $base;
	private $key;
	private $names = array();
	private $patterns = array();
	private $uploads;
	private $allowed;
	/** Names worked out by earlier requests: 'f' file => [ signatures, name, dependencies ], 'd' chunk folder => [ signatures, revision, time ]. */
	private $cache;
	private $dirty  = false;
	private $graphs = array();
	private $deps   = array();

	/**
	 * $roots maps trusted package base URLs to local directories. $cache is what cache() returned in an earlier
	 * request: a file whose time and size did not change keeps its name without being read and hashed again.
	 */
	public function __construct( $roots, $dir, $base, $key, $uploads = array(), $cache = null ) {
		$this->dir   = rtrim( $dir, '/' );
		$this->base  = rtrim( $base, '/' );
		$this->key   = $key;
		$stamp       = substr( hash_hmac( 'sha256', 'names-v1:' . $this->dir, $key ), 0, 16 );
		$this->cache = is_array( $cache ) && isset( $cache['k'], $cache['f'], $cache['d'] ) && $stamp === $cache['k'] && is_array( $cache['f'] ) && is_array( $cache['d'] )
			? $cache
			: array( 'k' => $stamp, 'f' => array(), 'd' => array() );
		if ( ! empty( $uploads['paths'] ) ) {
			$this->uploads = realpath( $uploads['dir'] );
			$this->allowed = $uploads['paths'];
			$roots[ $uploads['url'] ] = $uploads['dir'];
		}
		foreach ( $roots as $url => $dir ) {
			$root = realpath( $dir );
			if ( ! $root ) {
				continue;
			}
			$url  = rtrim( $url, '/' ) . '/';
			$path = parse_url( $url, PHP_URL_PATH );
			foreach ( array( $url, preg_replace( '~^https?:~', '', $url ), $path ) as $prefix ) {
				if ( $prefix && '/' !== $prefix ) {
					$this->roots[ $prefix ] = $root;
				}
			}
		}
	}

	/** The names to keep for the next request; null when this request learned nothing new. */
	public function cache() {
		return $this->dirty ? $this->cache : null;
	}

	/** Also handles CSS in HTML, srcset, preload tags and URLs escaped by wp_json_encode(). */
	public function rewrite( $text ) {
		if ( ! $this->roots || ! is_string( $text ) || false === strpos( $text, '/' ) ) {
			return $text;
		}
		foreach ( array( '/', '\\/' ) as $slash ) {
			if ( false === strpos( $text, $slash ) ) {
				continue;
			}
			if ( ! isset( $this->patterns[ $slash ] ) ) {
				$prefixes = array_map( static function ( $prefix ) use ( $slash ) {
					return preg_quote( str_replace( '/', $slash, $prefix ), '~' );
				}, array_keys( $this->roots ) );
				// Do not match the path portion of a URL on another origin or a partial filename.
				$this->patterns[ $slash ] = '~(?<![\w./:%@-])(' . implode( '|', $prefixes ) . ')((?:[\w.%+@-]|' . preg_quote( $slash, '~' ) . ')+\.(?:' . self::EXT . '))(?=[?#\s"\x27\x60),<>\\\\&]|$)(?:\?(?:ver|v)=[\w.-]+(?![\w.-]|&))?~';
			}
			$out = preg_replace_callback( $this->patterns[ $slash ], function ( $m ) use ( $slash ) {
				$prefix = str_replace( $slash, '/', $m[1] );
				$rel    = preg_replace( '~/+~', '/', rawurldecode( str_replace( $slash, '/', $m[2] ) ) );
				$name   = $this->publish( $this->roots[ $prefix ], $rel );
				if ( ! $name ) {
					return $m[0];
				}
				$base = $this->base;
				if ( '/' === $prefix[0] ) {
					$base = '//' === substr( $prefix, 0, 2 ) ? preg_replace( '~^https?:~', '', $base ) : parse_url( $base, PHP_URL_PATH );
				}
				return str_replace( '/', $slash, $base . '/' . $name );
			}, $text );
			if ( null !== $out ) {
				$text = $out;
			}
		}
		return $text;
	}

	private function name( $digest, $ext ) {
		return substr( hash_hmac( 'sha256', 'public-v1:' . $digest, $this->key ), 0, 32 ) . '.' . $ext;
	}

	/** Only regular, allowlisted files inside the registered package. */
	private function publish( $root, $rel ) {
		$path = $root . '/' . $rel;
		if ( array_key_exists( $path, $this->names ) ) {
			return $this->names[ $path ];
		}
		$preset = $root === $this->uploads;
		if ( preg_match( '~(?:^|/)\.|[\\\\\x00-\x1f]~', $rel )
			|| ! preg_match( '~\.(' . self::EXT . ')$~D', $rel, $match )
			|| ( 'json' === $match[1] && ! preg_match( '~^(?:includes/assets/lottie/default|vendor/offline/json/(?:states/[a-z]{2}|cites/[a-z]{2}/[a-z0-9_-]+))\.json$~D', $rel ) )
			|| realpath( $path ) !== $path || ! is_file( $path ) || ! is_readable( $path ) ) {
			return null;
		}
		$ext = $match[1];
		if ( $preset ) {
			if ( ! in_array( $ext, array( 'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg', 'mp4', 'webm' ), true )
				|| ! call_user_func( $this->allowed, $rel ) ) {
				return null;
			}
		} elseif ( ! preg_match( self::PUBLIC_PATH, $rel ) ) {
			return null;
		}
		if ( 'js' === $ext && 'assets/flux' === dirname( $rel ) && 0 === strpos( basename( $rel ), 'flux-' ) && is_file( dirname( $path ) . '/chunks.json' ) ) {
			$name = $this->chunk( dirname( $path ), basename( $path ) );
			if ( $name ) {
				$this->names[ $path ] = $name;
				return $name;
			}
		}
		$this->names[ $path ] = null; // Stop unbounded recursion in malformed imports.
		$sign = $this->signature( $path );
		$name = $this->recall( $root, $path, $sign );
		if ( ! $name ) {
			$outer      = $this->deps;
			$this->deps = array();
			$name       = $this->copy( $root, $rel, $path, $ext );
			$deps       = $this->deps;
			$this->deps = $outer;
			if ( $name && $sign ) {
				$this->remember( 'f', $path, $sign, $name, $deps );
			}
		}
		$ok = (bool) $name;
		if ( $ok && $preset ) {
			// Mirror only confirmed preset filenames, never whole upload directories.
			$marker = $this->dir . '/.flx-media/' . $rel;
			if ( ! is_file( $marker ) ) {
				if ( ! is_dir( dirname( $marker ) ) ) {
					@mkdir( dirname( $marker ), 0755, true );
				}
				@touch( $marker );
			}
		}
		$this->names[ $path ] = $ok ? $name : null;
		return $this->names[ $path ];
	}

	/** Write the public copy of one file and return its name. */
	private function copy( $root, $rel, $path, $ext ) {
		if ( ! in_array( $ext, array( 'css', 'js', 'mjs' ), true ) ) {
			return $this->media( $path, $ext );
		}
		$text = file_get_contents( $path );
		if ( false === $text ) {
			return null;
		}
		$text = $this->dependencies( $root, $rel, $text, 'css' === $ext );
		if ( null === $text ) {
			return null;
		}
		$name = $this->name( hash( 'sha256', $text ), $ext );
		return $this->write( $name, $text ) ? $name : null;
	}

	/**
	 * What tells a file from its next version without reading it: size, modification and inode change time (images
	 * built with fixed modification times still get a new inode). Empty while the file may still be being written.
	 */
	private function signature( $path ) {
		$stat = @stat( $path );
		return $stat && $stat['mtime'] < time() - 1 ? $stat['size'] . '-' . $stat['mtime'] . '-' . $stat['ctime'] : '';
	}

	/** The name an earlier request gave to an unchanged file whose copy and dependencies are still in place. */
	private function recall( $root, $path, $sign ) {
		$known = isset( $this->cache['f'][ $path ] ) ? $this->cache['f'][ $path ] : null;
		if ( ! $sign || ! $known || ! in_array( $sign, $known[0], true ) || ! is_file( $this->dir . '/' . $known[1] ) ) {
			return null;
		}
		foreach ( $known[2] as $rel => $name ) {
			if ( $name !== $this->publish( $root, $rel ) ) {
				return null;
			}
		}
		return $known[1];
	}

	/** Several web servers can share the list: the same content keeps the signatures of the last few of them. */
	private function remember( $kind, $path, $sign, $name, $extra ) {
		// Files that packages no longer have are never asked for again: start over instead of growing.
		if ( count( $this->cache[ $kind ] ) > 3000 ) {
			$this->cache[ $kind ] = array();
		}
		$old   = isset( $this->cache[ $kind ][ $path ] ) ? $this->cache[ $kind ][ $path ] : null;
		$signs = $old && $name === $old[1] ? array_diff( $old[0], array( $sign ) ) : array();
		$signs[] = $sign;
		$this->cache[ $kind ][ $path ] = array( array_slice( array_values( $signs ), -4 ), $name, $extra );
		$this->dirty = true;
	}

	/** CSS url(), quoted @import and image-set(), ES imports and new URL(..., import.meta.url). */
	private function dependencies( $root, $rel, $text, $css ) {
		if ( 'style.css' === $rel ) {
			$text = preg_replace( '~^\s*/\*\s*Theme Name:.*?\*/~is', '', $text );
		}
		// Preset CSS fragments are compiled relative to the parent stylesheet.
		if ( $css && 'assets/css/b' === dirname( $rel ) && is_file( $root . '/assets/css/b/bundles.json' ) ) {
			$rel = 'assets/css/' . basename( $rel );
		}
		// WordPress GraphiQL's webpack runtime loads numbered siblings from the script directory.
		if ( 'vendor/wp-graphql/build/app.js' === $rel ) {
			$chunks = array();
			foreach ( glob( $root . '/vendor/wp-graphql/build/[0-9]*.js' ) as $path ) {
				$id = basename( $path, '.js' );
				if ( ctype_digit( $id ) ) {
					$child         = 'vendor/wp-graphql/build/' . basename( $path );
					$chunks[ $id ] = $this->publish( $root, $child );
					$this->deps[ $child ] = $chunks[ $id ];
				}
			}
			if ( $chunks ) {
				$text = str_replace( '.u=e=>e+".js"', '.u=e=>(' . json_encode( $chunks ) . ')[e]', $text );
			}
		}
		$text = preg_replace( '~(?://[#@] sourceMappingURL=[^\r\n]*|/\*[#@] sourceMappingURL=.*?\*/)~s', '', $text );
		$start = $css ? '(?:url\(\s*["\x27]?|["\x27])' : '["\x27\x60](?=\.{1,2}/)';
		$pattern = '~(' . $start . ')([\w@./%+-]+\.(?:' . self::EXT . '))(?:\?[^\s"\x27\x60)#]*)?(?=["\x27\x60)#])~';
		$failed = false;
		$text = preg_replace_callback( $pattern, function ( $m ) use ( $root, $rel, &$failed ) {
			if ( '/' === $m[2][0] ) {
				return $m[0];
			}
			$parts = '.' === dirname( $rel ) ? array() : explode( '/', dirname( $rel ) );
			foreach ( explode( '/', rawurldecode( $m[2] ) ) as $segment ) {
				if ( '..' === $segment ) {
					if ( ! array_pop( $parts ) ) {
						return $m[0];
					}
				} elseif ( '.' !== $segment ) {
					$parts[] = $segment;
				}
			}
			$child = implode( '/', $parts );
			$name  = $this->publish( $root, $child );
			if ( ! $name && is_file( $root . '/' . $child ) ) {
				$failed = true;
			}
			$this->deps[ $child ] = $name; // Also a missing file: once it is there, this text needs a new name.
			return $name ? $m[1] . './' . $name : $m[0];
		}, $text );
		return $failed ? null : $text;
	}

	/**
	 * Vite chunks have cyclic imports: one revision of the whole folder names every file in it. The manifest lists the
	 * chunks, whose names carry their own hash, so an unchanged manifest and entry mean an unchanged folder. The
	 * revision is still worked out again once an hour, and when a copy is missing.
	 */
	private function chunk( $dir, $file ) {
		$fresh = false;
		if ( ! array_key_exists( $dir, $this->graphs ) ) {
			$sign  = $this->signature( $dir . '/flux-modules.js' );
			$sign  = $sign ? md5_file( $dir . '/chunks.json' ) . '-' . $sign : '';
			$known = isset( $this->cache['d'][ $dir ] ) ? $this->cache['d'][ $dir ] : null;
			if ( $sign && $known && in_array( $sign, $known[0], true ) && $known[2] > time() - 3600 ) {
				$this->graphs[ $dir ] = $known[1];
			} else {
				$this->graphs[ $dir ] = $this->chunks( $dir );
				$fresh                = true;
				if ( $sign && $this->graphs[ $dir ] ) {
					$this->remember( 'd', $dir, $sign, $this->graphs[ $dir ], time() );
				}
			}
		}
		$name = $this->graphs[ $dir ] ? $this->name( $this->graphs[ $dir ] . '/' . $file, 'js' ) : '';
		if ( $name && ! $fresh && ! is_file( $this->dir . '/' . $name ) ) {
			// The public folder was cleaned: write the graph again.
			$this->graphs[ $dir ] = $this->chunks( $dir );
			$name                 = $this->graphs[ $dir ] ? $this->name( $this->graphs[ $dir ] . '/' . $file, 'js' ) : '';
		}
		return $name && is_file( $this->dir . '/' . $name ) ? $name : null;
	}

	/** Assign names for the complete graph before writing any edges. Returns its revision. */
	private function chunks( $dir ) {
		$files = array();
		foreach ( glob( $dir . '/flux-*.js' ) ?: array() as $path ) {
			if ( realpath( $path ) === $path && is_file( $path ) && is_readable( $path ) ) {
				$files[ basename( $path ) ] = hash_file( 'sha256', $path );
			}
		}
		$graph = hash( 'sha256', serialize( $files ) );
		$names = array();
		foreach ( array_keys( $files ) as $file ) {
			$names[ $file ] = $this->name( $graph . '/' . $file, 'js' );
		}
		foreach ( $names as $file => $name ) {
			if ( is_file( $this->dir . '/' . $name ) ) {
				continue;
			}
			$js = file_get_contents( $dir . '/' . $file );
			if ( false === $js ) {
				return null;
			}
			$js = preg_replace( '~^//[#@] sourceMappingURL=.*$~m', '', $js );
			$js = preg_replace_callback( '~(["\x27\x60](?:\./)?)(flux-[\w.-]+\.js)(?=["\x27\x60])~', static function ( $m ) use ( $names ) {
				return isset( $names[ $m[2] ] ) ? $m[1] . $names[ $m[2] ] : $m[0];
			}, $js );
			if ( null === $js || ! $this->write( $name, $js ) ) {
				return null;
			}
		}
		return $graph;
	}

	private function media( $path, $ext ) {
		$digest = hash_file( 'sha256', $path );
		if ( ! $digest ) {
			return null;
		}
		$name = $this->name( $digest, $ext );
		if ( is_file( $this->dir . '/' . $name ) ) {
			return $name;
		}
		if ( in_array( $ext, array( 'jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'svg' ), true ) ) {
			$data = FLX_Asset_Image::clean( $path, $ext );
			return is_string( $data ) && $this->write( $name, $data ) ? $name : null;
		}
		return $this->write( $name, null, $path ) ? $name : null;
	}

	/**
	 * The web server must be able to enter the public folder. wp_mkdir_p() copies the mode of the parent folder, and on
	 * cPanel that is 0750 with the web server's group, which a new folder does not get: every copy answered 404.
	 */
	public static function folder( $dir ) {
		if ( ! is_dir( $dir ) && ! @mkdir( $dir, 0755, true ) && ! is_dir( $dir ) ) {
			return false;
		}
		$mode = @fileperms( $dir );
		if ( $mode && 0055 !== ( $mode & 0055 ) ) {
			@chmod( $dir, ( $mode & 07777 ) | 0055 );
			clearstatcache( true, $dir );
		}
		return true;
	}

	/** Publish atomically, including when two PHP workers build the same page. */
	private function write( $name, $data, $source = null ) {
		$dest = $this->dir . '/' . $name;
		if ( is_file( $dest ) ) {
			return true;
		}
		if ( ! self::folder( $this->dir ) ) {
			return false;
		}
		$tmp = $this->dir . '/.flx-' . bin2hex( random_bytes( 12 ) );
		$ok  = $source ? @copy( $source, $tmp ) : strlen( $data ) === @file_put_contents( $tmp, $data );
		if ( $ok ) {
			@chmod( $tmp, 0644 ); // Some hosts let PHP write files only their owner can read.
		}
		if ( $ok && @rename( $tmp, $dest ) ) {
			return true;
		}
		@unlink( $tmp );
		return is_file( $dest );
	}
}
