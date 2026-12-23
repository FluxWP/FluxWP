<?php
/**
 * Writes plugins/<slug>/includes/flx-autoload.php: which file each class lives in and which hooks bring in a lazy file.
 *
 *   php tools/lazy/build.php            write the maps
 *   php tools/lazy/build.php --check    CI: fail when a map is stale or a lazy file is used without being loaded
 *
 * The rules are in tools/lazy/README.md.
 *
 * @package fluxwp-tools
 */

require __DIR__ . '/lib.php';

/* WordPress loads these on every request, before any plugin. */
const FLX_LAZY_CORE = array( 'wp_rest_controller', 'wp_rest_posts_controller', 'wp_sitemaps_posts', 'wp_sitemaps_provider', 'wp_widget' );

/* Files that stay with their own loader, and why. */
const FLX_LAZY_KEEP = array(
	'flx-donate/includes/wc/'                     => "class_exists( 'FLXB_WC_…' ) means that the WooCommerce side is switched on",
	'flx-forms/includes/flx/payments/'            => "class_exists( 'FLXF_Payment_…' ) decides who owns the payment classes (Flux Forms or Flux Donate)",
	'flx-blocks/includes/sections/'               => 'loaded by the autoloader in includes/sections/sections.php',
	'flx-blocks/includes/services/class-flxbk-section-service.php' => 'loaded by the autoloader in includes/sections/sections.php',
);

/* 'slug/file' => strings in it that look like the start of a function name but are transient, nonce or key names. */
const FLX_LAZY_NOT_NAMES = array(
	'flx-ai/includes/skills.php'                               => array( 'flxai_skill_' ),
	'flx-blocks/includes/sections/sections.php'                => array( 'flxbk_section_' ),
	'flx-blocks/includes/services/class-flxbk-section-service.php' => array( 'flxbk_section_' ),
	'flx-chat/includes/staff-guard.php'                        => array( 'flxc_wa_' ),
	'flx-chat/includes/integrations.php'                       => array( 'flxc_receipt_' ),
	'flx-chat/includes/ingest.php'                             => array( 'flxc_origin_' ),
	'flx-donate/includes/wc/class-flxb-wc-certificates.php'    => array( 'flxb_order_' ),
	'flx-lang/includes/admin.php'                              => array( 'flxl_translate_' ),
	'flx-mail/includes/services/class-flxi-campaign-service.php' => array( 'flxi_send_' ),
);

$check  = in_array( '--check', $argv, true );
$root   = dirname( __DIR__, 2 );
$errors = array();
$notes  = array();
$scans  = array();
foreach ( glob( $root . '/plugins/*', GLOB_ONLYDIR ) as $dir ) {
	$scans[ basename( $dir ) ] = flx_lazy_plugin( $dir );
}

/* Who mentions what: every package file, templates and uninstall.php included. */
$mentions = array();
$prefixes = array();
foreach ( $scans as $slug => $files ) {
	$un = "$root/plugins/$slug/uninstall.php";
	if ( is_file( $un ) ) {
		$files['uninstall.php']          = flx_lazy_scan( $un );
		$files['uninstall.php']['prefixes'] = array();
		$files['uninstall.php']['names'] = array_diff_key( $files['uninstall.php']['names'], array_flip( $files['uninstall.php']['strings'] ) ); // Option and table names.
	}
	foreach ( $files as $rel => $r ) {
		foreach ( $r['names'] as $name => $line ) {
			$mentions[ $name ][] = array( $slug, $rel, $line, $r['requires'] );
		}
		foreach ( array_diff_key( $r['prefixes'], array_flip( FLX_LAZY_NOT_NAMES[ "$slug/$rel" ] ?? array() ) ) as $p => $line ) {
			$prefixes[] = array( $p, $slug, $rel, $line, $r['requires'] );
		}
	}
}
foreach ( glob( $root . '/themes/*', GLOB_ONLYDIR ) as $dir ) {
	foreach ( flx_lazy_plugin( $dir ) as $rel => $r ) {
		foreach ( $r['names'] as $name => $line ) {
			$mentions[ $name ][] = array( basename( $dir ), $rel, $line, array() );
		}
	}
}

$owner = array();
foreach ( $scans as $slug => $files ) {
	$main = $files[ "$slug.php" ] ?? null;
	$own  = array();
	foreach ( $files as $rel => $r ) {
		foreach ( $r['classes'] as $c ) {
			$own[ strtolower( $c ) ] = true;
		}
	}
	$classes = array();
	$hooks   = array();
	$lazy    = array();
	$doors   = '';
	foreach ( $files as $rel => $r ) {
		$is_class = flx_lazy_is_class_file( $r );
		foreach ( array_keys( FLX_LAZY_KEEP ) as $keep ) {
			if ( null === $r['lazy'] && str_starts_with( "$slug/$rel", $keep ) ) {
				continue 2;
			}
		}
		if ( null !== $r['lazy'] ) {
			$lazy[ $rel ] = $r;
			foreach ( $r['code'] as $c ) {
				$errors[] = "plugins/$slug/$rel:{$c[0]}: a @flx-lazy file may only declare things and call add_action/add_filter with a literal hook name: {$c[1]}";
			}
			foreach ( array_diff( array_unique( $r['hooks'] ), $r['lazy'] ) as $h ) {
				$errors[] = "plugins/$slug/$rel: hooks '$h', which is missing from its @flx-lazy tag: the callback would never run";
			}
			foreach ( $r['lazy'] as $h ) {
				$hooks[ $h ][] = $rel;
			}
			foreach ( $r['doors'] as $name => $d ) {
				$doors .= "\n{$d['doc']}{$d['sig']} {\n\trequire_once dirname( __DIR__ ) . '/$rel';\n\t" . ( $d['void'] ? '' : 'return ' ) . "{$d['call']};\n}\n";
			}
		} elseif ( ! $is_class ) {
			continue;
		}
		foreach ( $r['parents'] as $p ) {
			$k = strtolower( $p );
			if ( isset( $own[ $k ] ) || in_array( $k, FLX_LAZY_CORE, true ) || ( ( class_exists( $p, false ) || interface_exists( $p, false ) ) && ( new ReflectionClass( $p ) )->isInternal() ) ) {
				continue;
			}
			if ( isset( $main ) && str_starts_with( $k, 'fluxwp\\blocks\\' ) ) {
				continue; // Flux Blocks resolves this namespace itself.
			}
			$notes[] = "plugins/$slug/$rel: not in the map, $p comes from outside the plugin";
			continue 2;
		}
		foreach ( $r['classes'] as $c ) {
			$k = strtolower( $c );
			if ( isset( $main ) && str_starts_with( $k, 'fluxwp\\blocks\\' ) ) {
				continue;
			}
			if ( isset( $classes[ $k ] ) ) {
				$errors[] = "plugins/$slug/$rel: class $c is also declared in {$classes[ $k ]}";
				continue;
			}
			if ( isset( $owner[ $k ] ) ) {
				$errors[] = "plugins/$slug/$rel: class $c is also declared in plugins/{$owner[ $k ]}";
			}
			$classes[ $k ] = $rel;
			$owner[ $k ]   = "$slug/$rel";
		}
	}

	/* A function of a lazy file is only there once the file is loaded: every other file that names it has to require it. */
	foreach ( $lazy as $rel => $r ) {
		$base = basename( $rel );
		foreach ( array_merge( $r['functions'], $r['constants'] ) as $symbol ) {
			foreach ( $mentions[ strtolower( $symbol ) ] ?? array() as list( $s, $f, $line, $req ) ) {
				if ( ( $s === $slug && $f === $rel ) || ( $s === $slug && isset( $req[ $base ] ) ) ) {
					continue;
				}
				$errors[] = "plugins/$s/$f:$line: uses $symbol from the lazy file plugins/$slug/$rel without requiring it";
			}
			foreach ( $prefixes as list( $p, $s, $f, $line, $req ) ) {
				if ( $s === $slug && $f !== $rel && ! isset( $req[ $base ] ) && strlen( $p ) > strlen( strtok( $symbol, '_' ) ) + 1 && str_starts_with( strtolower( $symbol ), $p ) ) {
					$errors[] = "plugins/$s/$f:$line: '$p' may build $symbol from the lazy file plugins/$slug/$rel";
				}
			}
		}
	}

	$out = "$root/plugins/$slug/includes/flx-autoload.php";
	if ( ! $classes && ! $hooks && '' === $doors ) {
		continue;
	}
	ksort( $classes );
	ksort( $hooks );
	foreach ( $hooks as &$list ) {
		usort( $list, static fn( $a, $b ) => $lazy[ $a ]['order'] <=> $lazy[ $b ]['order'] ?: strcmp( $a, $b ) );
	}
	unset( $list );
	$silent = array_values( array_filter( array_keys( $lazy ), static fn( $f ) => ! $lazy[ $f ]['lazy'] ) );
	$rows = static function ( array $map ): string {
		$s = '';
		foreach ( $map as $k => $v ) {
			$s .= "\t\t" . var_export( $k, true ) . ' => ' . ( is_array( $v ) ? 'array( ' . implode( ', ', array_map( static fn( $x ) => var_export( $x, true ), $v ) ) . ' )' : var_export( $v, true ) ) . ",\n";
		}
		return $s;
	};
	$php  = strtr(
		(string) file_get_contents( __DIR__ . '/flx-autoload.tpl' ),
		array(
			'{{slug}}'    => $slug,
			'{{package}}' => 'flx-' === substr( $slug, 0, 4 ) ? $slug : 'fluxwp',
			'{{classes}}' => $rows( $classes ),
			'{{hooks}}'   => $rows( $hooks ),
			'{{silent}}'  => implode( '', array_map( static fn( $f ) => "\t\t" . var_export( $f, true ) . ",\n", $silent ) ),
			'{{doors}}'   => '' === $doors ? '' : "\n/* Functions that other files and plugins may call at any time: the call loads their file. */\n" . $doors,
		)
	);
	if ( ! $check ) {
		file_put_contents( $out, $php );
	} elseif ( ! is_file( $out ) || file_get_contents( $out ) !== $php ) {
		$errors[] = "plugins/$slug/includes/flx-autoload.php is stale: run php tools/lazy/build.php";
	}
	if ( ! isset( $main['requires']['flx-autoload.php'] ) && ! isset( $files[ "$slug-load.php" ]['requires']['flx-autoload.php'] ) ) {
		$errors[] = "plugins/$slug/$slug.php does not load includes/flx-autoload.php";
	}
}

if ( in_array( '-v', $argv, true ) ) {
	echo implode( "\n", $notes ), "\n";
}
if ( $errors ) {
	fwrite( STDERR, implode( "\n", array_unique( $errors ) ) . "\n\n" . count( array_unique( $errors ) ) . " problem(s). See tools/lazy/README.md\n" );
	exit( 1 );
}
echo 'Lazy loading: ' . count( $owner ) . " classes mapped, no problems.\n";
