<?php
/**
 * Diğer FluxWP paketleriyle bağlar: Flux App (masaüstü/mobil), Flux Admin, Flux AI.
 *
 * @flx-lazy flxapp_modules, flxa_app_screens, flxa_apps, flxai_systems
 */

defined( 'ABSPATH' ) || exit;

/* Flux App: Stüdyo uygulamada yerel ekranla açılır (wp-admin ile aynı React ekranı, @fluxwp/modules `studio`; veri GraphQL).
 * Mobil uygulamanın bildirimli galeri listesi (app/manifest.json) GraphQL ile çalışır; REST uçları eski uygulama sürümleri için durur. */
add_filter(
	'flxapp_modules',
	function ( $m ) {
		$m['studio'] = array(
			'title'   => __( 'Studio', 'flx-studio' ),
			'cap'     => FLXST_CAP_USE,
			'menu'    => 'flx-studio',
			'api'     => home_url( '/graphql' ),
			'icon'    => 'image',
			'version' => FLXST_VERSION,
		);
		return $m;
	}
);

/* Flux Admin: tam ekran uygulama ve uygulama geçişi. */
add_filter(
	'flxa_app_screens',
	function ( $map ) {
		$map['flx-studio'] = 'studio';
		return $map;
	}
);
add_filter(
	'flxa_apps',
	function ( $apps ) {
		$apps['studio'] = array(
			'label' => __( 'Studio', 'flx-studio' ),
			'url'   => admin_url( 'admin.php?page=flx-studio' ),
			'cap'   => FLXST_CAP_USE,
			'icon'  => 'image',
		);
		return $apps;
	}
);

/* Flux AI & MCP › Bağlı sistemler. */
add_filter(
	'flxai_systems',
	function ( $s ) {
		$s['flx-studio'] = array(
			'label'  => 'Flux Studio',
			'plugin' => plugin_basename( FLXST_FILE ),
			'page'   => 'admin.php?page=flx-studio',
		);
		return $s;
	}
);
