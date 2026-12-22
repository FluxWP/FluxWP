<?php
/**
 * A page of a preset, an update or a patch on the real site before it is applied. The link works once, for an
 * hour, and only for the person who asked. Nothing is written: what does not exist yet (a new page, a picture of
 * the preset) stands in the memory of that one request.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type PreviewAsk array{kind:string,id:string,update:string,opts:array<string,mixed>,site:bool,variant:string,target:string,user:int,frame:bool}
 */
final class FLXK_Preview_Service {

	/** Name of the token in the address. */
	private const ARG = 'flx_preset_preview';

	/** Added to a section preview of Flux Blocks: only its look changes, no bars and nothing that moves. */
	private const FRAME = 'flx_frame';

	/** IDs of what only exists in the preview start here. */
	private const STAND_IN = 2000000000;

	/** Hooks. Nothing happens on a normal page view. */
	public static function init(): void {
		if ( isset( $_GET[ self::ARG ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- the token is the check.
			add_action( 'wp_loaded', array( self::class, 'open' ), 20 );
		} elseif ( isset( $_GET[ self::FRAME ], $_GET['flx_section_preview'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display only; Flux Blocks checks the token.
			self::frame();
		}
	}

	/** The page is shown small, inside the screen. */
	private static function frame(): void {
		add_filter( 'show_admin_bar', '__return_false', 999 );
		add_filter( 'wp_lazy_loading_enabled', '__return_false', 999 );
		add_action( 'wp_footer', array( self::class, 'calm' ), 99 );
	}

	/**
	 * Address that shows a page the way applying would leave it.
	 *
	 * @param string              $kind   preset | update | patch.
	 * @param string              $id     Preset or patch.
	 * @param string              $update Update of the preset.
	 * @param array<string,mixed> $opts   mode, pages, only, force.
	 * @param array{site:bool,variant:string} $more Own details, start.
	 * @param string              $target Target of the page ("content:page:home") or a part of it.
	 * @param bool                $frame  For the small picture on the screen: without the line at the bottom.
	 * @return array{after:string,before:string}|WP_Error
	 */
	public static function link( string $kind, string $id, string $update, array $opts, array $more, string $target, bool $frame = false ) {
		$target = explode( '#', $target )[0];
		$ask    = array(
			'kind'    => $kind,
			'id'      => $id,
			'update'  => $update,
			'opts'    => $opts,
			'site'    => $more['site'],
			'variant' => $more['variant'],
			'target'  => $target,
			'user'    => get_current_user_id(),
			'frame'   => $frame,
		);
		if ( 'patch' === $kind && FLXK_Section_Patches_Service::handles( $id ) ) {
			$link = FLXK_Section_Patches_Service::link( $id, FLXK_Val::strings( $opts['only'] ?? array() ) );
			if ( $frame && is_array( $link ) ) {
				$link['after'] = add_query_arg( self::FRAME, '1', $link['after'] );
			}
			return $link;
		}
		$page = self::page( $ask );
		if ( $page instanceof WP_Error ) {
			return $page;
		}
		$token = wp_generate_password( 32, false );
		set_transient( self::name( $token ), $ask, HOUR_IN_SECONDS );
		$post = $page['stand_in'] ? null : get_post( $page['id'] );
		$type = $post instanceof WP_Post ? $post->post_type : 'page';
		$args = array( self::ARG => $token, ( 'page' === $type ? 'page_id' : 'p' ) => $page['id'] );
		if ( 'page' !== $type && 'post' !== $type ) {
			$args['post_type'] = $type;
		}
		return array(
			'after'  => add_query_arg( $args, home_url( '/' ) ),
			'before' => $post instanceof WP_Post ? FLXK_Val::str( 'publish' === $post->post_status ? get_permalink( $post ) : get_preview_post_link( $post ) ) : '',
		);
	}

	/**
	 * The page as it would be: its content, values and what is made up for it.
	 *
	 * @param PreviewAsk $ask What was asked.
	 * @return array{id:int,stand_in:bool,title:string,slug:string,content:string,template:string|null,ops:list<array<string,mixed>>,refs:array<string,array<string,int>>,data:array<string,mixed>}|WP_Error
	 */
	private static function page( array $ask ) {
		$src = FLXK_Presets_Service::source( $ask['kind'], $ask['id'], $ask['update'], $ask['variant'], $ask['site'] );
		if ( $src instanceof WP_Error ) {
			return $src;
		}
		$opts = array_intersect_key( $ask['opts'], array_flip( array( 'mode', 'pages', 'only', 'force' ) ) ) + array( 'whole' => 'preset' === $ask['kind'] );
		$plan = FLXK_Val::arr( flxk_plan( $src['owner'], $src['data'], $opts ) );
		$refs = array();
		$next = self::STAND_IN;
		foreach ( FLXK_Val::rows( $plan['ops'] ?? array() ) as $op ) {
			$t = FLXK_Val::str( $op['target'] ?? '' );
			++$next;
			if ( 'media' === ( $op['section'] ?? '' ) && 'add' === ( $op['status'] ?? '' ) ) {
				$refs['media'][ substr( $t, 6 ) ] = $next;
			} elseif ( 'content' === ( $op['section'] ?? '' ) && ! isset( $op['part'] ) && ! FLXK_Val::int( $op['id'] ?? 0 ) && in_array( $op['type'] ?? '', array( 'page', 'post' ), true ) ) {
				$refs[ FLXK_Val::str( $op['type'] ) ][ FLXK_Val::str( $op['key'] ?? '' ) ] = $next;
			}
		}
		self::stand_in( $refs, $plan, $src['view'] );
		$plan  = FLXK_Val::arr( flxk_plan( $src['owner'], $src['data'], $opts + array( 'stand_in' => $refs ) ) );
		$ops   = FLXK_Val::rows( $plan['ops'] ?? array() );
		$page  = null;
		$parts = array();
		foreach ( $ops as $op ) {
			$t = FLXK_Val::str( $op['target'] ?? '' );
			if ( $t === $ask['target'] ) {
				$page = $op;
			} elseif ( str_starts_with( $t, $ask['target'] . '#' ) && ! empty( $op['apply'] ) ) {
				$parts[] = $op;
			}
		}
		if ( null === $page || ! in_array( $page['type'] ?? '', array( 'page', 'post' ), true ) ) {
			return new WP_Error( 'target', __( 'Only pages and posts have a preview.', 'flx-setup' ), array( 'graphql_code' => 'NOT_FOUND', 'field' => 'target' ) );
		}
		$new  = FLXK_Val::arr( $page['new'] ?? array() );
		$id   = FLXK_Val::int( $page['id'] ?? 0 );
		$post = $id ? get_post( $id ) : null;
		$old  = $post instanceof WP_Post ? $post->post_content : '';
		$body = $old;
		if ( ! empty( $page['page'] ) ) {
			$body = $parts || ! empty( $page['apply'] ) ? FLXK_Sections_Service::compose( $old, $page, $parts )['content'] : $old;
		} elseif ( ! empty( $page['apply'] ) || ! $id ) {
			$body = FLXK_Val::str( $new['content'] ?? '' );
		}
		$item     = FLXK_Val::arr( $page['item'] ?? array() );
		$template = empty( $page['page'] ) ? ( empty( $page['apply'] ) ? null : ( $item['template'] ?? null ) ) : ( FLXK_Val::arr( $page['head'] ?? array() )['template'] ?? null );
		return array(
			'id'       => $id ? $id : ( $refs[ FLXK_Val::str( $page['type'] ) ][ FLXK_Val::str( $page['key'] ?? '' ) ] ?? 0 ),
			'stand_in' => ! $id,
			'title'    => FLXK_Val::str( $new['title'] ?? '' ),
			'slug'     => FLXK_Val::str( $new['slug'] ?? '' ),
			'content'  => $body,
			'template' => is_string( $template ) ? $template : null,
			'ops'      => $ops,
			'refs'     => $refs,
			'data'     => $src['data'],
		);
	}

	/**
	 * Puts pages and pictures that do not exist yet into the cache of this request.
	 *
	 * @param array<string,array<string,int>> $refs Type => key => ID.
	 * @param array<string,mixed>             $plan Plan.
	 * @param array<string,mixed>             $view The preset, for its files.
	 */
	private static function stand_in( array $refs, array $plan, array $view ): void {
		if ( ! function_exists( 'wp_cache_add_non_persistent_groups' ) ) {
			return;
		}
		wp_cache_add_non_persistent_groups( array( 'posts', 'post_meta' ) );
		foreach ( FLXK_Val::rows( $plan['ops'] ?? array() ) as $op ) {
			$type = FLXK_Val::str( $op['type'] ?? '' );
			$id   = $refs[ $type ][ FLXK_Val::str( $op['key'] ?? '' ) ] ?? 0;
			if ( $id && ! isset( $op['part'] ) ) {
				$new  = FLXK_Val::arr( $op['new'] ?? array() );
				$item = FLXK_Val::arr( $op['item'] ?? array() );
				self::cache( $id, $type, FLXK_Val::str( $new['title'] ?? '' ), FLXK_Val::str( $new['slug'] ?? '' ), FLXK_Val::str( $new['content'] ?? '' ), isset( $item['template'] ) ? array( '_wp_page_template' => FLXK_Val::str( $item['template'] ) ) : array() );
			}
		}
		$urls = array();
		foreach ( $refs['media'] ?? array() as $key => $id ) {
			$def  = FLXK_Val::arr( $view['media'] ?? array() )[ $key ] ?? null;
			$def  = is_array( $def ) ? $def : array( 'file' => $def );
			$file = FLXK_Presets_Service::file_url( $def, FLXK_Val::str( $view['dir'] ?? '' ) );
			$path = FLXK_Val::str( flxk_media_source( $def, FLXK_Val::str( $view['dir'] ?? '' ) ) );
			if ( '' === $file ) {
				continue;
			}
			$size = '' !== $path ? wp_getimagesize( $path ) : false;
			$name = basename( (string) wp_parse_url( $file, PHP_URL_PATH ) );
			$mime = wp_check_filetype( $name )['type'];
			$urls[ $id ] = array( $file, is_array( $size ) ? $size[0] : 1600, is_array( $size ) ? $size[1] : 1000, false );
			self::cache(
				$id,
				'attachment',
				$name,
				$name,
				'',
				array(
					'_wp_attached_file'         => $name,
					'_wp_attachment_metadata'   => array( 'width' => $urls[ $id ][1], 'height' => $urls[ $id ][2], 'file' => $name, 'sizes' => array() ),
					'_wp_attachment_image_alt'  => FLXK_Val::str( $def['alt'] ?? '' ),
				),
				$mime ? $mime : 'image/webp'
			);
		}
		add_filter( 'wp_get_attachment_url', static fn( $url, $id ) => $urls[ FLXK_Val::int( $id ) ][0] ?? $url, 99, 2 );
		add_filter( 'image_downsize', static fn( $out, $id ) => $urls[ FLXK_Val::int( $id ) ] ?? $out, 99, 2 );
		add_filter( 'wp_calculate_image_srcset', static fn( $sources, $size, $src, $meta, $id ) => isset( $urls[ FLXK_Val::int( $id ) ] ) ? false : $sources, 99, 5 );
	}

	/**
	 * @param array<string,mixed> $meta Fields.
	 */
	private static function cache( int $id, string $type, string $title, string $slug, string $content, array $meta, string $mime = '' ): void {
		$now  = current_time( 'mysql' );
		$post = (object) array(
			'ID'                    => $id,
			'post_author'           => (string) get_current_user_id(),
			'post_date'             => $now,
			'post_date_gmt'         => current_time( 'mysql', true ),
			'post_content'          => $content,
			'post_title'            => $title,
			'post_excerpt'          => '',
			'post_status'           => 'attachment' === $type ? 'inherit' : 'publish',
			'comment_status'        => 'closed',
			'ping_status'           => 'closed',
			'post_password'         => '',
			'post_name'             => $slug,
			'to_ping'               => '',
			'pinged'                => '',
			'post_modified'         => $now,
			'post_modified_gmt'     => current_time( 'mysql', true ),
			'post_content_filtered' => '',
			'post_parent'           => 0,
			'guid'                  => home_url( '/?p=' . $id ),
			'menu_order'            => 0,
			'post_type'             => $type,
			'post_mime_type'        => $mime,
			'comment_count'         => '0',
			'filter'                => 'raw',
		);
		wp_cache_set( $id, $post, 'posts' );
		wp_cache_set( $id, array_map( static fn( $v ): array => array( maybe_serialize( $v ) ), $meta ), 'post_meta' );
	}

	/** Opens a preview: checks the token and the person, uses the token up. */
	public static function open(): void {
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true );
		}
		do_action( 'litespeed_control_set_nocache', 'flx-setup preview' );
		add_action( 'template_redirect', 'nocache_headers', 0 );
		$token = isset( $_GET[ self::ARG ] ) && is_string( $_GET[ self::ARG ] ) ? sanitize_text_field( wp_unslash( $_GET[ self::ARG ] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- the token is the check.
		$ask   = FLXK_Val::arr( preg_match( '/^[A-Za-z0-9]{32}$/', $token ) ? get_transient( self::name( $token ) ) : null );
		$mine  = $ask && get_current_user_id() > 0 && get_current_user_id() === FLXK_Val::int( $ask['user'] ?? 0 ) && current_user_can( FLXK_Val::str( flxk_cap(), 'manage_options' ) );
		$page  = null;
		if ( $mine ) {
			delete_transient( self::name( $token ) );
			$page = self::page(
				array(
					'kind'    => FLXK_Val::str( $ask['kind'] ?? '' ),
					'id'      => FLXK_Val::str( $ask['id'] ?? '' ),
					'update'  => FLXK_Val::str( $ask['update'] ?? '' ),
					'opts'    => FLXK_Val::arr( $ask['opts'] ?? array() ),
					'site'    => FLXK_Val::bool( $ask['site'] ?? false ),
					'variant' => FLXK_Val::str( $ask['variant'] ?? '' ),
					'target'  => FLXK_Val::str( $ask['target'] ?? '' ),
					'user'    => FLXK_Val::int( $ask['user'] ?? 0 ),
					'frame'   => FLXK_Val::bool( $ask['frame'] ?? false ),
				)
			);
		}
		if ( null === $page || $page instanceof WP_Error ) {
			// The token of another person stays: opening the link by mistake does not use it up.
			$text = $page instanceof WP_Error ? $page->get_error_message() : __( 'This preview has expired, was already opened, or belongs to someone else. Ask for a new one.', 'flx-setup' );
			add_action(
				'template_redirect',
				static function () use ( $text ): void {
					wp_die( esc_html( $text ), esc_html__( 'Preview', 'flx-setup' ), array( 'response' => 410 ) );
				},
				1
			);
			return;
		}
		self::show( $page );
		add_filter( 'wp_robots', 'wp_robots_no_robots' );
		add_filter( 'redirect_canonical', '__return_false' );
		if ( FLXK_Val::bool( $ask['frame'] ?? false ) ) {
			self::frame();
		} else {
			add_action( 'wp_footer', array( self::class, 'bar' ), 99 );
		}
	}

	/**
	 * Shows the page and the settings that go with it, for this request only.
	 *
	 * @param array{id:int,stand_in:bool,title:string,slug:string,content:string,template:string|null,ops:list<array<string,mixed>>,refs:array<string,array<string,int>>,data:array<string,mixed>} $page Page.
	 */
	private static function show( array $page ): void {
		$id = $page['id'];
		if ( $page['stand_in'] ) {
			self::cache( $id, 'page', $page['title'], $page['slug'], $page['content'], null === $page['template'] ? array() : array( '_wp_page_template' => $page['template'] ) );
			add_filter(
				'posts_pre_query',
				static function ( $posts, $query ) use ( $id ) {
					$post = $query instanceof WP_Query && $query->is_main_query() && FLXK_Val::int( $query->get( 'page_id' ) ) === $id ? get_post( $id ) : null;
					return $post instanceof WP_Post ? array( $post ) : $posts;
				},
				99,
				2
			);
		} else {
			$content = $page['content'];
			add_filter(
				'the_posts',
				static function ( $posts ) use ( $id, $content ) {
					$put = static function ( $post ) use ( $id, $content ) {
						if ( $post instanceof WP_Post && $post->ID === $id ) {
							$post               = clone $post;
							$post->post_content = $content;
						}
						return $post;
					};
					return is_array( $posts ) ? array_map( $put, $posts ) : $posts;
				},
				99
			);
			if ( null !== $page['template'] ) {
				$template = $page['template'];
				add_filter( 'get_post_metadata', static fn( $v, $post, $key ) => $post === $id && '_wp_page_template' === $key ? array( $template ) : $v, 99, 3 );
			}
		}
		$profile  = FLXK_Val::arr( flxk_profile_all() );
		$styles   = array();
		$template = '';
		$ctx      = FLXK_Val::arr( flxk_context( $page['data'] ) );
		$known    = FLXK_Val::arr( $ctx['refs'] ?? array() );
		foreach ( $page['refs'] as $type => $ids ) {
			$known[ $type ] = $ids + FLXK_Val::arr( $known[ $type ] ?? array() );
		}
		$ctx['refs'] = $known;
		foreach ( $page['ops'] as $op ) {
			if ( empty( $op['apply'] ) ) {
				continue;
			}
			$t = FLXK_Val::str( $op['target'] ?? '' );
			if ( str_starts_with( $t, 'profile:' ) ) {
				$profile = FLXK_Val::arr( flxk_path_set( $profile, substr( $t, 8 ), flxk_resolve( $op['new'] ?? '', $ctx ) ) );
			} elseif ( 'wp:page_on_front' === $t && FLXK_Val::int( $op['new'] ?? 0 ) === $id ) {
				add_filter( 'pre_option_show_on_front', static fn(): string => 'page' );
				add_filter( 'pre_option_page_on_front', static fn(): string => (string) $id );
			} elseif ( in_array( $t, array( 'wp:blogname', 'wp:blogdescription' ), true ) ) {
				$value = FLXK_Val::str( $op['new'] ?? '' );
				add_filter( 'pre_option_' . substr( $t, 3 ), static fn(): string => $value );
			} elseif ( 'styles' === ( $op['type'] ?? '' ) ) {
				$styles = FLXK_Val::arr( $op['new'] ?? array() );
			} elseif ( 'content:template:front-page' === $t ) {
				$template = FLXK_Val::str( FLXK_Val::arr( $op['new'] ?? array() )['content'] ?? '' );
			}
		}
		add_filter( 'option_flx_profile', static fn(): array => $profile );
		add_filter( 'default_option_flx_profile', static fn(): array => $profile );
		if ( $styles ) {
			add_filter(
				'wp_theme_json_data_user',
				static function ( $json ) use ( $styles ) {
					return $json instanceof WP_Theme_JSON_Data ? $json->update_with( array( 'version' => 3 ) + $styles ) : $json;
				},
				99
			);
		}
		if ( '' !== $template ) {
			add_filter(
				'get_block_templates',
				static function ( $list ) use ( $template ) {
					foreach ( is_array( $list ) ? $list : array() as $row ) {
						if ( $row instanceof WP_Block_Template && 'front-page' === $row->slug && 'wp_template' === $row->type ) {
							$row->content = $template;
						}
					}
					return $list;
				},
				99
			);
		}
	}

	/** In the small picture: no banner or chat button over the page, nothing that waits to be scrolled to. */
	public static function calm(): void {
		echo '<style>*,*::before,*::after{animation:none!important;transition:none!important}</style>';
		wp_print_inline_script_tag( 'addEventListener("load",function(){function f(){document.querySelectorAll("img").forEach(function(i){i.loading="eager"});document.querySelectorAll("body *").forEach(function(e){var c=getComputedStyle(e);if(c.position==="fixed"&&!e.closest("header")){e.style.setProperty("display","none","important")}if(+c.opacity===0&&e.closest("main")){e.style.setProperty("opacity","1","important");e.style.setProperty("transform","none","important")}})}f();setTimeout(f,600);setTimeout(f,1800)});' );
	}

	/** A line at the bottom that says this is not applied. */
	public static function bar(): void {
		echo '<div role="status" style="position:fixed;inset:auto 0 0;z-index:99999;padding:.75rem 1rem;background:#111827;color:#fff;font:600 .9375rem/1.4 system-ui,sans-serif;text-align:center">'
			. esc_html__( 'Preview: nothing is applied yet. The link worked once; open it again from the Presets screen.', 'flx-setup' ) . '</div>';
	}

	/** Name of a token's record. The token itself is not stored. */
	private static function name( string $token ): string {
		return 'flxk_pre_' . hash_hmac( 'md5', $token, wp_salt( 'nonce' ) );
	}
}
