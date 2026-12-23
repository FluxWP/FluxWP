<?php
/**
 * Previews. In the editor: which field each part of a drawn section comes from. On the site: a page with a
 * change that is not saved, behind a link that works once, for an hour, for the person who asked.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section preview.
 */
final class FLXBK_Section_Preview {

	/** Name of the token in the address. */
	const ARG = 'flx_section_preview';

	/** @var array{post_id:int,content:string}|null Preview shown in this request. */
	private static $shown = null;

	/**
	 * Hooks. Nothing happens on a normal page view.
	 */
	public static function init(): void {
		if ( isset( $_GET[ self::ARG ] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- the token is the check.
			add_action( 'wp_loaded', array( __CLASS__, 'open' ) );
		}
	}

	/**
	 * Address that shows a page with a change, without saving it.
	 *
	 * @param int          $post_id Page.
	 * @param array<mixed> $ops     Operations (FLXBK_Section_Service::patch()).
	 * @return string|WP_Error
	 */
	public static function link( int $post_id, array $ops ) {
		$r = FLXBK_Section_Service::patch( $post_id, $ops, true );
		if ( $r instanceof WP_Error ) {
			return $r;
		}
		$token = wp_generate_password( 32, false );
		set_transient(
			self::name( $token ),
			array(
				'post_id' => $post_id,
				'user'    => get_current_user_id(),
				// The way it would be saved, so the preview shows what the change will really look like.
				'content' => FLXBK_Section_Block::clean( $r['content'] ),
			),
			HOUR_IN_SECONDS
		);
		$post = get_post( $post_id );
		$type = $post instanceof WP_Post ? $post->post_type : 'page';
		$args = array(
			'preview'  => 'true',
			self::ARG  => $token,
		);
		$args[ 'page' === $type ? 'page_id' : 'p' ] = $post_id;
		if ( 'page' !== $type && 'post' !== $type ) {
			$args['post_type'] = $type;
		}
		return add_query_arg( $args, home_url( '/' ) );
	}

	/**
	 * Opens a preview: checks the token and the person, uses the token up.
	 */
	public static function open(): void {
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true );
		}
		$token = isset( $_GET[ self::ARG ] ) && is_string( $_GET[ self::ARG ] ) ? sanitize_text_field( wp_unslash( $_GET[ self::ARG ] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- the token is the check.
		$data  = preg_match( '/^[A-Za-z0-9]{32}$/', $token ) ? get_transient( self::name( $token ) ) : false;
		$mine  = is_array( $data ) && get_current_user_id() > 0 && get_current_user_id() === (int) $data['user'] && current_user_can( 'edit_post', (int) $data['post_id'] );
		add_action( 'template_redirect', 'nocache_headers', 0 );
		if ( ! $mine ) {
			// The token of another person stays: opening the link by mistake does not use it up.
			add_action(
				'template_redirect',
				static function (): void {
					wp_die(
						esc_html__( 'This preview has expired, was already opened, or belongs to someone else. Ask for a new one.', 'flx-blocks' ),
						esc_html__( 'Preview', 'flx-blocks' ),
						array( 'response' => 410 )
					);
				},
				1
			);
			return;
		}
		delete_transient( self::name( $token ) );
		self::$shown = array(
			'post_id' => (int) $data['post_id'],
			'content' => (string) $data['content'],
		);
		add_filter( 'the_posts', array( __CLASS__, 'swap' ), 99 );
		add_filter( 'wp_robots', 'wp_robots_no_robots' );
		add_filter( 'redirect_canonical', '__return_false' );
		add_action( 'wp_footer', array( __CLASS__, 'bar' ), 99 );
	}

	/**
	 * Filter the_posts: puts the content of the preview in. Works on a copy; the stored post and its cache
	 * stay as they are.
	 *
	 * @param mixed $posts Posts.
	 * @return mixed
	 */
	public static function swap( $posts ) {
		if ( null === self::$shown || ! is_array( $posts ) ) {
			return $posts;
		}
		foreach ( $posts as $i => $post ) {
			if ( $post instanceof WP_Post && $post->ID === self::$shown['post_id'] ) {
				$copy               = clone $post;
				$copy->post_content = self::$shown['content'];
				$posts[ $i ]        = $copy;
			}
		}
		return $posts;
	}

	/**
	 * A line at the bottom that says this is not saved.
	 */
	public static function bar(): void {
		echo '<div role="status" style="position:fixed;inset:auto 0 0;z-index:99999;padding:.75rem 1rem;background:#111827;color:#fff;font:600 .9375rem/1.4 system-ui,sans-serif;text-align:center">'
			. esc_html__( 'Preview: this change is not saved. The link worked once; ask for a new one to see it again.', 'flx-blocks' ) . '</div>';
	}

	/**
	 * Name of a token's record. The token itself is not stored.
	 *
	 * @param string $token Token.
	 */
	private static function name( string $token ): string {
		return 'flxbk_sec_' . hash_hmac( 'md5', $token, wp_salt( 'nonce' ) );
	}

	/**
	 * Turns the field marks the view left in the text into `data-flx-f="field"` on the element around them, so
	 * a click in the editor can open the field.
	 *
	 * @param string $html HTML with marks.
	 */
	public static function fields( string $html ): string {
		$open  = FLXBK_Section_View::MARK_OPEN;
		$close = FLXBK_Section_View::MARK_CLOSE;
		if ( ! str_contains( $html, $open ) ) {
			return $html;
		}
		$parts = preg_split( '/(<[^>]+>|' . $open . '[^' . $close . ']*' . $close . ')/u', $html, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY );
		$stack = array();
		foreach ( $parts ? $parts : array() as $i => $part ) {
			if ( str_starts_with( $part, $open ) ) {
				$parts[ $i ] = '';
				$at          = end( $stack );
				if ( false !== $at ) {
					$name         = esc_attr( substr( $part, strlen( $open ), -strlen( $close ) ) );
					$tag          = (string) preg_replace( '/\sdata-flx-f="[^"]*"/', '', $parts[ $at ] );
					$parts[ $at ] = (string) preg_replace( '/^<[a-z0-9-]+/i', '$0 data-flx-f="' . $name . '"', $tag );
				}
			} elseif ( '<' === $part[0] && preg_match( '#^<(/?)([a-z][a-z0-9-]*)#i', $part, $m ) ) {
				if ( str_contains( $part, $open ) ) {
					$parts[ $i ] = (string) preg_replace( '/' . $open . '[^' . $close . ']*' . $close . '/u', '', $part );
				}
				if ( '/' === $m[1] ) {
					array_pop( $stack );
				} elseif ( ! str_ends_with( $part, '/>' ) && ! in_array( strtolower( $m[2] ), array( 'img', 'br', 'hr', 'input', 'source', 'wbr', 'meta', 'link' ), true ) ) {
					$stack[] = $i;
				}
			}
		}
		return implode( '', $parts ? $parts : array() );
	}
}
