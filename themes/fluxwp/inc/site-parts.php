<?php
/**
 * Header and footer as page sections (sections/site-header, topbar, site-footer) and pages made of sections.
 *
 * The section types need Flux Blocks. Without it, and on every site that does not choose them, parts/header.html and
 * parts/footer.html work as before. To use one: Site Editor › Patterns › Header (or Footer) › Replace, or put a
 * flx/section block with the type in the template part. Texts and contact details come from the organisation profile,
 * menus from WordPress.
 *
 * @package fluxwp
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Is a page made of sections? Flux Blocks may bring its own answer.
 */
if ( ! function_exists( 'flx_page_has_sections' ) ) {
	/**
	 * @param int|WP_Post|null $post Page; null = the one being shown.
	 */
	function flx_page_has_sections( $post = null ): bool {
		$post = null === $post ? ( is_singular() ? get_queried_object() : null ) : get_post( $post );
		return $post instanceof WP_Post && WP_Block_Type_Registry::get_instance()->is_registered( 'flx/section' ) && has_block( 'flx/section', $post );
	}
}

/**
 * Does the page open with a section? Only then does the section carry the title; a page of older content with a
 * section added below keeps the page template and its title.
 *
 * @param WP_Post $post Page.
 */
function flx_page_opens_with_section( WP_Post $post ): bool {
	return flx_page_has_sections( $post ) && 1 === preg_match( '/^\s*<!--\s+wp:flx\/section[\s{]/', $post->post_content );
}

/*
 * A page of sections gets the full-width template: its first section has the title, the page template must not print
 * it a second time. A template chosen for the page, or made for it (page-<slug>), stays.
 */
add_filter(
	'page_template_hierarchy',
	static function ( $templates ) {
		$i    = array_search( 'page.php', (array) $templates, true );
		$page = get_queried_object();
		if ( false !== $i && $page instanceof WP_Post && flx_page_opens_with_section( $page ) ) {
			array_splice( $templates, $i, 0, array( 'page-full.php' ) );
		}
		return $templates;
	}
);
add_filter(
	'flx_section_title_in_template',
	static function ( $prints, $post ) {
		return $prints && ! ( $post instanceof WP_Post && 'page' === $post->post_type && '' === (string) get_page_template_slug( $post ) && flx_page_opens_with_section( $post ) );
	},
	10,
	2
);

/*
 * The home page: templates/front-page.html prints fixed patterns. When the page chosen as home page is made of
 * sections, its own content is the home page. A front page template saved on the site, or one of a child theme, stays.
 */
add_filter(
	'frontpage_template_hierarchy',
	static function ( $templates ) {
		$page = get_queried_object();
		if ( ! $page instanceof WP_Post || ! is_page() || ! flx_page_has_sections( $page ) ) {
			return $templates;
		}
		$used = get_block_templates( array( 'slug__in' => array( 'front-page' ) ) )[0] ?? null;
		$file = get_block_file_template( get_stylesheet() . '//front-page' );
		if ( ( $used && ( ! $file || $used->content !== $file->content ) ) || ( is_child_theme() && is_readable( get_stylesheet_directory() . '/templates/front-page.html' ) ) ) {
			return $templates; // Saved on the site, or shown by a preview as if it were.
		}
		$own = (string) get_page_template_slug( $page );
		return array_merge( '' !== $own ? array( $own . '.php' ) : array(), array( 'page-full.php' ), (array) $templates );
	}
);

/** A page of sections without a heading still needs its H1: the title, for screen readers. */
add_filter(
	'render_block_core/post-content',
	static function ( $html ) {
		global $_wp_current_template_content;
		$html = (string) $html;
		$at   = strpos( $html, '>' );
		if ( false === $at || ! is_page() || false !== stripos( $html, '<h1' ) || ! flx_page_has_sections()
			|| ! class_exists( 'FLXBK_Section_Outline' ) || FLXBK_Section_Outline::prints_h1( (string) $_wp_current_template_content ) ) {
			return $html;
		}
		return substr_replace( $html, '<h1 class="screen-reader-text">' . esc_html( get_the_title() ) . '</h1>', $at + 1, 0 );
	}
);

/*
 * Flux Blocks switched off while the header or footer is made of sections: the theme's own part stands in, a site
 * never loses its menu.
 */
add_filter(
	'render_block_core/template-part',
	static function ( $html, $block ) {
		$slug = (string) ( $block['attrs']['slug'] ?? '' );
		if ( ! in_array( $slug, array( 'header', 'footer' ), true ) || '' !== trim( wp_strip_all_tags( (string) $html ) ) || WP_Block_Type_Registry::get_instance()->is_registered( 'flx/section' ) ) {
			return $html;
		}
		$saved = get_block_template( get_stylesheet() . '//' . $slug, 'wp_template_part' );
		$file  = get_theme_file_path( 'parts/' . $slug . '.html' );
		if ( ! $saved || ! has_block( 'flx/section', $saved->content ) || ! is_readable( $file ) ) {
			return $html;
		}
		$part = do_blocks( (string) file_get_contents( $file ) );
		return (string) preg_replace_callback( '#^\s*(<[a-z]+[^>]*>).*?(</[a-z]+>)\s*$#s', static fn( array $m ): string => $m[1] . $part . $m[2], (string) $html );
	},
	10,
	2
);

/**
 * May the transparent header lie on the first section? Yes when the page starts with a section on which the words of
 * the header can be read: a picture under a light header, or a plain ground with enough contrast in light and dark.
 * Otherwise the header keeps its own ground, whatever was chosen.
 *
 * @param string $html Finished page (template-canvas.php makes it before wp_head()).
 * @return string '' (no), 'flat' or 'picture'.
 */
function flx_clear_header_on( string $html ): string {
	$main = strpos( $html, '<main' );
	if ( false === $main || ! class_exists( 'FLXBK_Section_Tones' ) || ! preg_match( '/<section class="flx-s [^"]*flx-look-clear[^"]*flx-tone-([a-z]+)/', substr( $html, 0, $main ), $head ) ) {
		return '';
	}
	// Wrappers and the hidden title may come first, nothing else.
	if ( ! preg_match( '#^<main[^>]*>(?:\s*<div[^>]*>)*\s*(?:<h1 class="screen-reader-text">[^<]*</h1>)?\s*(<section class="flx-s [^"]*flx-tone-([a-z]+)[^>]*>(?:\s*<(?:div|ul|li)[^>]*>)*)#', substr( $html, $main, 6000 ), $first ) ) {
		return '';
	}
	$picture = false !== strpos( $first[1], 'flx-over' );
	if ( ! $picture && false !== strpos( $first[1], 'flx-fill' ) ) {
		return ''; // A picture beside the words: half of the menu would lie on it.
	}
	foreach ( FLXBK_Section_Tones::colors() as $tones ) {
		$words  = $tones[ $head[1] ]['head'] ?? '#000000';
		$ground = $picture ? '#6c6e70' : ( $tones[ $first[2] ]['bg'] ?? '#ffffff' ); // The veil on a white picture.
		if ( flx_color_contrast( flx_color_hex( $words ), flx_color_hex( $ground ) ) < 4.5 ) {
			return '';
		}
	}
	return $picture ? 'picture' : 'flat';
}
add_filter(
	'body_class',
	static function ( $classes ) {
		$html = $GLOBALS['template_html'] ?? '';
		$on   = is_string( $html ) && false !== strpos( $html, 'flx-look-clear' ) ? flx_clear_header_on( $html ) : '';
		if ( '' !== $on ) {
			$classes[] = 'flx-clear-head';
			$classes[] = 'flx-clear-head--' . $on;
		}
		return $classes;
	}
);

/**
 * Is the ground of a tone dark, so that the light logo belongs on it?
 *
 * @param string $tone Tone.
 */
function flx_tone_is_dark( string $tone ): bool {
	$bg = class_exists( 'FLXBK_Section_Tones' ) ? (string) ( FLXBK_Section_Tones::colors()['light'][ $tone ]['bg'] ?? '#ffffff' ) : '#ffffff';
	return flx_color_luminance( $bg ) < 0.18;
}

/**
 * The Site Logo block for a ground.
 *
 * @param string $tone Tone.
 */
function flx_site_logo( string $tone ): string {
	return do_blocks( '<!-- wp:site-logo {"width":180,"shouldSyncIcon":false,"className":"flx-logo' . ( flx_tone_is_dark( $tone ) ? ' flx-logo\u002d\u002dbeyaz' : '' ) . '"} /-->' );
}

/**
 * The main menu as in parts/header.html: the panel on phones, submenus and the focus trap are the Navigation block's.
 *
 * @param int $menu Menu (wp_navigation), 0 = the site's main menu.
 */
function flx_site_menu( int $menu = 0 ): string {
	$ref = $menu > 0 && 'wp_navigation' === get_post_type( $menu ) && 'publish' === get_post_status( $menu ) ? '"ref":' . $menu . ',' : '';
	return do_blocks( '<!-- wp:navigation {' . $ref . '"overlayMenu":"mobile","className":"flx-mainnav","style":{"spacing":{"blockGap":"1.4rem"}},"layout":{"type":"flex","justifyContent":"center"}} /-->' );
}

/**
 * A menu without links of its own lists the pages. WordPress puts that list, a <ul>, straight into the <ul> of the
 * menu, which is not valid HTML and is read as an empty list: the entries become entries of the menu itself.
 */
add_filter(
	'render_block_core/page-list',
	static function ( $html, $parsed, $block ) {
		if ( ! $block instanceof WP_Block || ! array_key_exists( 'showSubmenuIcon', $block->context ) ) { // Set by the Navigation block only.
			return $html;
		}
		return (string) preg_replace( '#^\s*<ul\b[^>]*>(.*)</ul>\s*$#s', '$1', (string) $html );
	},
	10,
	3
);

/**
 * First-level links of a menu, for the footer.
 *
 * @param int    $menu  Menu (wp_navigation), 0 = the site's main menu.
 * @param string $label Name for screen readers.
 * @param bool   $row   Side by side instead of one under the other.
 */
function flx_menu_links( int $menu, string $label, bool $row = false ): string {
	$post = $menu > 0 ? get_post( $menu ) : ( class_exists( 'WP_Navigation_Fallback' ) ? WP_Navigation_Fallback::get_fallback() : null );
	if ( ! $post instanceof WP_Post || 'wp_navigation' !== $post->post_type || 'publish' !== $post->post_status ) {
		return '';
	}
	$out = '';
	foreach ( parse_blocks( $post->post_content ) as $block ) {
		if ( in_array( $block['blockName'], array( 'core/navigation-link', 'core/navigation-submenu' ), true ) ) {
			$out .= get_comment_delimited_block_content( 'core/navigation-link', $block['attrs'], '' );
		} elseif ( 'core/page-list' === $block['blockName'] ) {
			$out .= '<!-- wp:page-list /-->';
		}
	}
	if ( '' === $out ) {
		return '';
	}
	$attrs = array(
		'overlayMenu' => 'never',
		'ariaLabel'   => $label,
		'layout'      => $row ? array(
			'type'           => 'flex',
			'justifyContent' => 'center',
		) : array(
			'type'        => 'flex',
			'orientation' => 'vertical',
		),
	);
	return do_blocks( get_comment_delimited_block_content( 'core/navigation', $attrs, $out ) );
}

/**
 * Social accounts of the organisation profile as round icon links.
 *
 * @param string $class Class of the list.
 */
function flx_social_icons( string $class = '' ): string {
	$out = '';
	foreach ( class_exists( 'FLXBK_Section_Sources' ) ? FLXBK_Section_Sources::social() : array() as $name => $url ) {
		$service = array( 'twitter' => 'x' )[ $name ] ?? $name;
		$icon    = function_exists( 'block_core_social_link_get_icon' ) ? block_core_social_link_get_icon( $service ) : '';
		$label   = function_exists( 'block_core_social_link_get_name' ) ? block_core_social_link_get_name( $service ) : '';
		if ( '' === $icon ) {
			continue;
		}
		$out .= '<li><a href="' . esc_url( $url ) . '" target="_blank" rel="noopener me" aria-label="' . esc_attr( '' !== (string) $label ? $label : ucfirst( $service ) ) . '">' . $icon . '</a></li>';
	}
	return '' === $out ? '' : '<ul class="' . esc_attr( trim( 'flx-social ' . $class ) ) . '">' . $out . '</ul>';
}

/**
 * Contact details of the profile with their icons.
 *
 * @param FLXBK_Section_View $s    Section.
 * @param list<string>       $keys Profile names.
 * @return list<string>
 */
function flx_contact_items( FLXBK_Section_View $s, array $keys ): array {
	$icons = array(
		'phone'    => 'phone',
		'whatsapp' => 'message-circle',
		'email'    => 'mail',
		'address'  => 'map-pin',
	);
	$out   = array();
	foreach ( $keys as $key ) {
		$html = isset( $icons[ $key ] ) ? $s->profile( $key ) : '';
		if ( '' !== $html ) {
			$out[] = '<span class="flx-contact flx-contact--' . esc_attr( $key ) . '">' . $s->svg( $icons[ $key ] ) . '<span>' . $html . '</span></span>';
		}
	}
	return $out;
}

/**
 * Links every site needs at the very bottom: privacy, cookies, terms of sale.
 */
function flx_legal_links(): string {
	$links   = array();
	$privacy = (int) get_option( 'wp_page_for_privacy_policy' );
	if ( $privacy && 'publish' === get_post_status( $privacy ) ) {
		$links[ get_permalink( $privacy ) ] = get_the_title( $privacy );
	}
	$cookie = flx_ayar_policy_url();
	if ( '' !== $cookie ) {
		$links[ $cookie ] = __( 'Cookie Policy', 'fluxwp' );
	}
	$terms = function_exists( 'wc_terms_and_conditions_page_id' ) ? (int) wc_terms_and_conditions_page_id() : 0;
	if ( $terms && 'publish' === get_post_status( $terms ) ) {
		$links[ get_permalink( $terms ) ] = get_the_title( $terms );
	}
	/** Filters the legal links of the footer: address => words. */
	$links = (array) apply_filters( 'flx_footer_legal_links', $links );
	$out   = '';
	foreach ( $links as $url => $words ) {
		$out .= '<li><a href="' . esc_url( (string) $url ) . '">' . esc_html( (string) $words ) . '</a></li>';
	}
	if ( flx_cookie_active() ) { // Shown by the class of the body while the notice is on; assets/js/cerez.js opens it.
		$out .= '<li class="flx-cookie-open"><a href="#cerez-tercihleri">' . esc_html__( 'Cookie preferences', 'fluxwp' ) . '</a></li>';
	}
	return '' === $out ? '' : '<ul class="flx-sf__legal">' . $out . '</ul>';
}

/** Headers and footers to choose in the Site Editor. */
add_action(
	'init',
	static function () {
		if ( ! WP_Block_Type_Registry::get_instance()->is_registered( 'flx/section' ) ) {
			return;
		}
		$section = static fn( string $type, string $look, string $tone ): string => '<!-- wp:flx/section {"type":"' . $type . '","look":"' . $look . '","tone":"' . $tone . '","align":"full"} /-->';
		$list    = array(
			'header' => array(
				'header-classic' => array( __( 'Header: classic', 'fluxwp' ), $section( 'site-header', 'classic', 'base' ) ),
				'header-center'  => array( __( 'Header: logo in the middle', 'fluxwp' ), $section( 'site-header', 'center', 'base' ) ),
				'header-rows'    => array( __( 'Header: contact bar and menu', 'fluxwp' ), $section( 'topbar', 'info', 'primary' ) . "\n\n" . $section( 'site-header', 'classic', 'base' ) ),
				'header-clear'   => array( __( 'Header: transparent, on the first section', 'fluxwp' ), $section( 'site-header', 'clear', 'dark' ) ),
			),
			'footer' => array(
				'footer-columns' => array( __( 'Footer: columns', 'fluxwp' ), $section( 'site-footer', 'columns', 'dark' ) ),
				'footer-simple'  => array( __( 'Footer: simple', 'fluxwp' ), $section( 'site-footer', 'simple', 'soft' ) ),
				'footer-wide'    => array( __( 'Footer: wide, with a call to action', 'fluxwp' ), $section( 'site-footer', 'wide', 'dark' ) ),
			),
		);
		foreach ( $list as $area => $patterns ) {
			foreach ( $patterns as $slug => $p ) {
				register_block_pattern(
					'fluxwp/' . $slug,
					array(
						'title'      => $p[0],
						'content'    => $p[1],
						'categories' => array( $area ),
						'blockTypes' => array( 'core/template-part/' . $area ),
					)
				);
			}
		}
	},
	20
);
