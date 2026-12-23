<?php
/**
 * On-demand loading of the plugins' PHP files: reads the source, decides what can wait, writes the maps.
 * See tools/lazy/README.md.
 *
 * @package fluxwp-tools
 */

const FLX_LAZY_SKIP = '#(^|/)(vendor|languages|build|assets|tests?|tools|node_modules|flx-brand|flx-ai-sdk)/|(^|/)(uninstall|flx-autoload)\.php$#';

/** One token as array{id, text, line}; punctuation gets its own text as id. */
function flx_lazy_tokens( string $src ): array {
	$out  = array();
	$line = 1;
	foreach ( token_get_all( $src ) as $t ) {
		if ( is_array( $t ) ) {
			$line = $t[2];
			if ( ! in_array( $t[0], array( T_WHITESPACE, T_COMMENT, T_DOC_COMMENT ), true ) ) {
				$out[] = $t;
			}
			$line += substr_count( $t[1], "\n" );
		} else {
			$out[] = array( $t, $t, $line );
		}
	}
	return $out;
}

/** 'text' or "text" without its quotes. */
function flx_lazy_string( string $raw ): string {
	return stripslashes( substr( $raw, 1, -1 ) );
}

/**
 * Splits a file into its top-level statements.
 *
 * @return array<int, array{kind:string, tokens:array, from:int, to:int}> kind: class, function, const, meta, guard, load, code
 */
function flx_lazy_statements( array $t ): array {
	$out = array();
	$n   = count( $t );
	for ( $i = 0; $i < $n; $i++ ) {
		$id = $t[ $i ][0];
		if ( T_OPEN_TAG === $id || T_CLOSE_TAG === $id || ( T_INLINE_HTML === $id && '' === trim( $t[ $i ][1] ) ) ) {
			continue;
		}
		$start = $i;
		while ( T_ATTRIBUTE === $t[ $i ][0] ) {
			for ( $depth = 1, $i++; $depth > 0; $i++ ) {
				$depth += '[' === $t[ $i ][1] || T_ATTRIBUTE === $t[ $i ][0] ? 1 : ( ']' === $t[ $i ][1] ? -1 : 0 );
			}
		}
		while ( in_array( $t[ $i ][0], array( T_ABSTRACT, T_FINAL, T_READONLY ), true ) ) {
			$i++;
		}
		$id   = $t[ $i ][0];
		$kind = 'code';
		if ( in_array( $id, array( T_CLASS, T_INTERFACE, T_TRAIT, T_ENUM ), true ) ) {
			$kind = 'class';
		} elseif ( T_FUNCTION === $id && ( T_STRING === $t[ $i + 1 ][0] || '&' === $t[ $i + 1 ][1] ) ) {
			$kind = 'function';
		} elseif ( T_CONST === $id ) {
			$kind = 'const';
		} elseif ( in_array( $id, array( T_NAMESPACE, T_USE, T_DECLARE ), true ) ) {
			$kind = 'meta';
		}
		$brace = 0;
		$paren = 0;
		$items = array_slice( $t, $start, $i - $start );
		for ( ; $i < $n; $i++ ) {
			$items[] = $t[ $i ];
			$x       = $t[ $i ][1];
			if ( T_CURLY_OPEN === $t[ $i ][0] || T_DOLLAR_OPEN_CURLY_BRACES === $t[ $i ][0] || '{' === $t[ $i ][0] ) {
				$brace++;
			} elseif ( '(' === $t[ $i ][0] || '[' === $t[ $i ][0] || T_ATTRIBUTE === $t[ $i ][0] ) {
				$paren++;
			} elseif ( ')' === $t[ $i ][0] || ']' === $t[ $i ][0] ) {
				$paren--;
			} elseif ( '}' === $t[ $i ][0] ) {
				$brace--;
				if ( 0 === $brace && 0 === $paren ) {
					$next = $t[ $i + 1 ][0] ?? null;
					if ( 'code' !== $kind || ( ! in_array( $next, array( T_ELSE, T_ELSEIF, T_CATCH, T_FINALLY, ';' ), true ) && in_array( $items[0][0], array( T_IF, T_FOREACH, T_FOR, T_WHILE, T_TRY, T_SWITCH ), true ) ) ) {
						break;
					}
				}
			}
			if ( ';' === $t[ $i ][0] && 0 === $brace && 0 === $paren ) {
				break;
			}
		}
		$text = implode( '', array_column( $items, 1 ) );
		if ( 'code' === $kind ) {
			$flat = preg_replace( '/\s+/', '', $text );
			if ( preg_match( '/^(if\(!\\\\?defined\([\'"](ABSPATH|WPINC)[\'"]\)\)\{?(exit|die|return)(\([^)]*\))?;\}?|\\\\?defined\([\'"](ABSPATH|WPINC)[\'"]\)(\|\||or)(exit|die)(\([^)]*\))?;)$/i', $flat ) ) {
				$kind = 'guard';
			} elseif ( preg_match( '/^\\\\?define\(/i', $flat ) ) {
				$kind = 'const';
			} elseif ( preg_match( '/^require_once\(?[\w(),]+\.\'[^\']+\.php\'\)?;$/', $flat ) ) {
				$kind = 'load';
			}
		}
		$out[] = array(
			'kind'   => $kind,
			'tokens' => $items,
			'text'   => $text,
			'line'   => $items[0][2],
			'end'    => end( $items )[2],
		);
	}
	return $out;
}

/** What the generated stand-in of a "name__lazy" function needs: its docblock, its signature and the call. */
function flx_lazy_door( string $src, array $s, string $name ): array {
	$sig  = '';
	$pass = array();
	$void = false;
	for ( $i = 0, $depth = 0, $c = count( $s['tokens'] ); $i < $c; $i++ ) {
		$x = $s['tokens'][ $i ];
		if ( '{' === $x[0] && 0 === $depth ) {
			break;
		}
		$depth += in_array( $x[1], array( '(', '[' ), true ) ? 1 : ( in_array( $x[1], array( ')', ']' ), true ) ? -1 : 0 );
		if ( T_VARIABLE === $x[0] ) {
			$pass[] = ( T_ELLIPSIS === $s['tokens'][ $i - 1 ][0] ? '...' : '' ) . $x[1];
		}
		$void = $void || ( 0 === $depth && 'void' === strtolower( $x[1] ) );
	}
	preg_match( '#((?:^/\*\*(?:(?!\*/).)*\*/\n)?)^(function\s+&?\s*' . preg_quote( $name, '#' ) . '\b[^{]*)\{#ms', $src, $m );
	return array(
		'doc'  => $m[1],
		'sig'  => str_replace( $name, substr( $name, 0, -6 ), rtrim( $m[2] ) ),
		'call' => $pass ? $name . '( ' . implode( ', ', $pass ) . ' )' : $name . '()',
		'void' => $void,
	);
}

/** Whether the string at $i is the name of a hook, an option or a similar key, so it cannot be a callback. */
function flx_lazy_not_callback( array $t, int $i ): bool {
	return isset( $t[ $i - 2 ] ) && '(' === $t[ $i - 1 ][0] && preg_match( '/^\\\\?(add_action|add_filter|remove_action|remove_filter|has_action|has_filter|did_action|doing_action|do_action|apply_filters|do_action_ref_array|apply_filters_ref_array|(get|update|add|delete)_(site_)?(option|transient)|wp_next_scheduled|wp_clear_scheduled_hook|wp_unschedule_hook|wp_cache_flush_group|add_shortcode|shortcode_exists|defined|check_admin_referer|check_ajax_referer|wp_create_nonce|wp_nonce_field|define)$/i', $t[ $i - 2 ][1] );
}

/** Everything the tool needs to know about one file. */
function flx_lazy_scan( string $file ): array {
	$src  = (string) file_get_contents( $file );
	$t    = flx_lazy_tokens( $src );
	$st   = flx_lazy_statements( $t );
	$r    = array(
		'classes'   => array(),   // Declared at the top level, with namespace.
		'parents'   => array(),   // Names they need at declaration time.
		'functions' => array(),
		'constants' => array(),
		'hooks'     => array(),   // Hook names of the top-level add_action/add_filter/add_shortcode calls.
		'code'      => array(),   // Other top-level code: it runs when the file is loaded.
		'names'     => array(),   // Identifiers and identifier-like strings the file mentions (lower case).
		'strings'   => array(),   // The strings among them.
		'prefixes'  => array(),   // Strings a function name could be built from ('flxc_tool_' . $x).
		'requires'  => array(),   // Base names of the files it requires.
		'doors'     => array(),   // name => signature and call of the functions whose name ends in __lazy.
		'order'     => 100,       // @flx-lazy-order: place among the plugin's files that wait for the same hook.
		'lazy'      => null,      // Hooks of the @flx-lazy tag; null without the tag.
	);
	if ( preg_match( '/^[ \t]*\*[ \t]*@flx-lazy(?![\w-])[ \t]*([^\n]*)/m', $src, $m ) ) {
		$r['lazy'] = array_values( array_filter( array_map( 'trim', explode( ',', $m[1] ) ) ) );
	}
	if ( preg_match( '/^[ \t]*\*[ \t]*@flx-lazy-order[ \t]+(\d+)/m', $src, $m ) ) {
		$r['order'] = (int) $m[1];
	}
	$ns   = '';
	$uses = array();
	foreach ( $st as $s ) {
		$k = $s['kind'];
		if ( 'meta' === $k && T_NAMESPACE === $s['tokens'][0][0] ) {
			$ns = isset( $s['tokens'][1] ) && in_array( $s['tokens'][1][0], array( T_STRING, T_NAME_QUALIFIED ), true ) ? $s['tokens'][1][1] . '\\' : '';
			if ( str_contains( $s['text'], '{' ) ) {
				$r['code'][] = array( $s['line'], 'namespace block' );
			}
		} elseif ( 'meta' === $k && T_USE === $s['tokens'][0][0] ) {
			if ( in_array( $s['tokens'][1][0], array( T_FUNCTION, T_CONST ), true ) ) {
				continue;
			}
			$name  = $s['tokens'][1][1];
			$last  = $s['tokens'][ count( $s['tokens'] ) - 2 ];
			$alias = count( $s['tokens'] ) > 3 && T_STRING === $last[0] ? $last[1] : substr( (string) strrchr( '\\' . $name, '\\' ), 1 );
			$uses[ strtolower( $alias ) ] = ltrim( $name, '\\' );
		} elseif ( 'class' === $k ) {
			$tk = $s['tokens'];
			for ( $i = 0; ! in_array( $tk[ $i ][0], array( T_CLASS, T_INTERFACE, T_TRAIT, T_ENUM ), true ); $i++ ); // phpcs:ignore
			$r['classes'][] = $ns . $tk[ $i + 1 ][1];
			$resolve        = static function ( string $x ) use ( $ns, &$uses ): string {
				if ( '\\' === $x[0] ) {
					return substr( $x, 1 );
				}
				$first = strtolower( explode( '\\', $x )[0] );
				if ( isset( $uses[ $first ] ) ) {
					return $uses[ $first ] . substr( $x, strlen( $first ) );
				}
				return $ns . $x;
			};
			for ( $i += 2; '{' !== $tk[ $i ][0]; $i++ ) {
				if ( in_array( $tk[ $i ][0], array( T_STRING, T_NAME_QUALIFIED, T_NAME_FULLY_QUALIFIED ), true ) && ! in_array( strtolower( $tk[ $i ][1] ), array( 'int', 'string' ), true ) ) {
					$r['parents'][] = $resolve( $tk[ $i ][1] );
				}
			}
			for ( $depth = 0, $c = count( $tk ); $i < $c; $i++ ) {
				$depth += in_array( $tk[ $i ][0], array( '{', T_CURLY_OPEN, T_DOLLAR_OPEN_CURLY_BRACES ), true ) ? 1 : ( '}' === $tk[ $i ][0] ? -1 : 0 );
				if ( 1 === $depth && T_USE === $tk[ $i ][0] ) {
					for ( $i++; ! in_array( $tk[ $i ][0], array( ';', '{' ), true ); $i++ ) {
						if ( ',' !== $tk[ $i ][0] ) {
							$r['parents'][] = $resolve( $tk[ $i ][1] );
						}
					}
					$depth += '{' === $tk[ $i ][0] ? 1 : 0;
				}
			}
		} elseif ( 'function' === $k ) {
			$name             = $s['tokens'][ '&' === $s['tokens'][1][1] ? 2 : 1 ][1];
			$r['functions'][] = $ns . $name;
			if ( str_ends_with( $name, '__lazy' ) ) {
				$r['doors'][ substr( $name, 0, -6 ) ] = flx_lazy_door( $src, $s, $name );
			}
		} elseif ( 'const' === $k ) {
			if ( T_CONST === $s['tokens'][0][0] ) {
				$r['constants'][] = $ns . $s['tokens'][1][1];
			} else {
				$first = $s['tokens'][2];
				if ( T_CONSTANT_ENCAPSED_STRING === $first[0] ) {
					$r['constants'][] = flx_lazy_string( $first[1] );
				} else {
					$r['code'][] = array( $s['line'], 'define() with a computed name' );
				}
			}
		} elseif ( 'code' === $k ) {
			$tk = $s['tokens'];
			if ( preg_match( '/^\\\\?add_(action|filter|shortcode)$/', $tk[0][1], $m ) && T_CONSTANT_ENCAPSED_STRING === $tk[2][0] && ',' === $tk[3][0] ) {
				$r['hooks'][] = 'shortcode' === $m[1] ? '[' . flx_lazy_string( $tk[2][1] ) . ']' : flx_lazy_string( $tk[2][1] );
				if ( null !== $r['lazy'] && preg_match( '/,PHP_INT_MIN(,\d+)?,?\);$/', $s['text'] ) ) {
					$r['code'][] = array( $s['line'], 'priority PHP_INT_MIN: this round has started already, so the callback would not run; hook it from boot.php' );
				}
			} elseif ( preg_match( '/^\\\\?class_alias\(\s*\'([\w\\\\]+)\'\s*,\s*\'([\w\\\\]+)\'\s*\);$/', $s['text'], $m ) && in_array( ltrim( stripslashes( $m[1] ), '\\' ), $r['classes'], true ) ) {
				$r['classes'][] = ltrim( stripslashes( $m[2] ), '\\' ); // An older name of the class above.
			} else {
				$r['code'][] = array( $s['line'], substr( preg_replace( '/\s+/', ' ', implode( ' ', array_column( array_slice( $tk, 0, 14 ), 1 ) ) ), 0, 90 ) );
			}
		}
	}
	foreach ( $t as $i => $x ) {
		if ( T_STRING === $x[0] ) {
			$r['names'][ strtolower( $x[1] ) ] = $x[2];
		} elseif ( T_NAME_QUALIFIED === $x[0] || T_NAME_FULLY_QUALIFIED === $x[0] ) {
			$r['names'][ strtolower( ltrim( $x[1], '\\' ) ) ] = $x[2];
		} elseif ( T_CONSTANT_ENCAPSED_STRING === $x[0] || T_ENCAPSED_AND_WHITESPACE === $x[0] ) {
			$v = T_ENCAPSED_AND_WHITESPACE === $x[0] ? $x[1] : flx_lazy_string( $x[1] );
			if ( preg_match( '/^\\\\?[a-z_][\w\\\\]*(::\w+)?$/i', $v ) && ! flx_lazy_not_callback( $t, $i ) ) {
				$name                  = strtolower( explode( '::', ltrim( $v, '\\' ) )[0] );
				$r['names'][ $name ] ??= $x[2];
				$r['strings'][]        = $name;
				if ( str_ends_with( $v, '_' ) && strlen( $v ) > 3 ) {
					$r['prefixes'][ strtolower( $v ) ] = $x[2];
				}
			}
			if ( str_ends_with( $v, '.php' ) ) {
				$r['requires'][ basename( $v ) ] = $x[2];
			}
		}
	}
	return $r;
}

/** Every PHP file of a plugin that takes part, relative path => scan. */
function flx_lazy_plugin( string $dir ): array {
	$out = array();
	$it  = new RecursiveIteratorIterator( new RecursiveDirectoryIterator( $dir, FilesystemIterator::SKIP_DOTS ) );
	foreach ( $it as $f ) {
		$rel = substr( $f->getPathname(), strlen( $dir ) + 1 );
		if ( str_ends_with( $rel, '.php' ) && ! preg_match( FLX_LAZY_SKIP, $rel ) ) {
			$out[ $rel ] = flx_lazy_scan( $f->getPathname() );
		}
	}
	ksort( $out );
	return $out;
}

/** Only declares classes: loading it does nothing else. */
function flx_lazy_is_class_file( array $r ): bool {
	return $r['classes'] && ! $r['functions'] && ! $r['constants'] && ! $r['hooks'] && ! $r['code'];
}
