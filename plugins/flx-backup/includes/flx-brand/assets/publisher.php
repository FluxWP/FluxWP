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

	/** $roots maps trusted package base URLs to local directories. */
	public function __construct( $roots, $dir, $base, $key, $uploads = array() ) {
		$this->dir  = rtrim( $dir, '/' );
		$this->base = rtrim( $base, '/' );
		$this->key  = $key;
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
		if ( 'js' === $ext && 'assets/flux' === dirname( $rel ) && is_file( dirname( $path ) . '/chunks.json' ) ) {
			$this->chunks( dirname( $path ) );
			if ( isset( $this->names[ $path ] ) ) {
				return $this->names[ $path ];
			}
		}
		$this->names[ $path ] = null; // Stop unbounded recursion in malformed imports.
		if ( in_array( $ext, array( 'css', 'js', 'mjs' ), true ) ) {
			$text = file_get_contents( $path );
			if ( false === $text ) {
				return null;
			}
			$text = $this->dependencies( $root, $rel, $text, 'css' === $ext );
			if ( null === $text ) {
				return null;
			}
			$name = $this->name( hash( 'sha256', $text ), $ext );
			$ok   = $this->write( $name, $text );
		} else {
			$name = $this->media( $path, $ext );
			$ok   = (bool) $name;
		}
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
					$chunks[ $id ] = $this->publish( $root, 'vendor/wp-graphql/build/' . basename( $path ) );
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
			return $name ? $m[1] . './' . $name : $m[0];
		}, $text );
		return $failed ? null : $text;
	}

	/** Vite chunks have cyclic imports. Assign names for the complete graph before writing any edges. */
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
				return;
			}
			$js = preg_replace( '~^//[#@] sourceMappingURL=.*$~m', '', $js );
			$js = preg_replace_callback( '~(["\x27\x60](?:\./)?)(flux-[\w.-]+\.js)(?=["\x27\x60])~', static function ( $m ) use ( $names ) {
				return isset( $names[ $m[2] ] ) ? $m[1] . $names[ $m[2] ] : $m[0];
			}, $js );
			if ( null === $js || ! $this->write( $name, $js ) ) {
				return;
			}
		}
		foreach ( $names as $file => $name ) {
			$this->names[ $dir . '/' . $file ] = $name;
		}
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

	/** Publish atomically, including when two PHP workers build the same page. */
	private function write( $name, $data, $source = null ) {
		$dest = $this->dir . '/' . $name;
		if ( is_file( $dest ) ) {
			return true;
		}
		if ( ! is_dir( $this->dir ) && ! @mkdir( $this->dir, 0755, true ) && ! is_dir( $this->dir ) ) {
			return false;
		}
		$tmp = $this->dir . '/.flx-' . bin2hex( random_bytes( 12 ) );
		$ok  = $source ? @copy( $source, $tmp ) : strlen( $data ) === @file_put_contents( $tmp, $data );
		if ( $ok && @rename( $tmp, $dest ) ) {
			return true;
		}
		@unlink( $tmp );
		return is_file( $dest );
	}
}
