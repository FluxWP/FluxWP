<?php
/**
 * Changes to page sections that a client outside the site asked for (flxbk_section_patch of Flux Blocks). They
 * wait in the queue of patches on the Presets screen: page, operations, fingerprint of the page, note, person and
 * the name of the key; no HTML. Approving checks them again against the page as it is then, and is one change in
 * the history that can be undone.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type SectionPatch array{id:string,post_id:int,ops:list<array<string,mixed>>,base:string,note:string,source:string,status:string}
 * @phpstan-type SectionRow array{target:string,op:int,what:string,detail:string,status:string,old:string,new:string}
 */
final class FLXK_Section_Patches_Service {

	/** Largest stored list of operations, in bytes. */
	private const MAX = 262144;

	/** Is this waiting change about sections? */
	public static function handles( string $id ): bool {
		return null !== self::get( $id );
	}

	/**
	 * @return SectionPatch|null
	 */
	private static function get( string $id ): ?array {
		$p = FLXK_Val::arr( FLXK_Val::arr( flxk_patches() )[ $id ] ?? null );
		if ( 'sections' !== ( $p['kind'] ?? '' ) ) {
			return null;
		}
		return array(
			'id'      => $id,
			'post_id' => FLXK_Val::int( $p['post_id'] ?? 0 ),
			'ops'     => FLXK_Val::rows( $p['ops'] ?? array() ),
			'base'    => FLXK_Val::str( $p['base'] ?? '' ),
			'note'    => FLXK_Val::str( $p['note'] ?? '' ),
			'source'  => FLXK_Val::str( $p['source'] ?? '' ),
			'status'  => FLXK_Val::str( $p['status'] ?? '' ),
		);
	}

	/**
	 * Stores a change that waits for approval.
	 *
	 * @param array<mixed> $ops Operations.
	 * @return string|null ID; null when it cannot be kept.
	 */
	public static function submit( int $post_id, array $ops, string $base, string $note, string $key_name ): ?string {
		$ops = FLXK_Val::rows( $ops );
		if ( ! $ops || strlen( (string) wp_json_encode( $ops ) ) > self::MAX || ! get_post( $post_id ) instanceof WP_Post ) {
			return null;
		}
		$all        = FLXK_Val::arr( flxk_patches() );
		$id         = 'p' . substr( md5( $post_id . wp_json_encode( $ops ) . microtime() . wp_rand() ), 0, 10 );
		$all[ $id ] = array(
			'id'      => $id,
			'kind'    => 'sections',
			'post_id' => $post_id,
			'ops'     => $ops,
			'base'    => sanitize_key( $base ),
			'source'  => 'mcp',
			'note'    => sanitize_text_field( $note ),
			'key'     => sanitize_text_field( $key_name ),
			'at'      => current_time( 'mysql' ),
			'user'    => get_current_user_id(),
			'status'  => 'pending',
		);
		flxk_save_patches( $all );
		/** This action is documented in includes/patches.php. */
		do_action( 'flxk_patch_submitted', $id, $all[ $id ] );
		return $id;
	}

	/** What the list calls a change without a note. */
	public static function title( string $id ): string {
		$p = self::get( $id );
		if ( null === $p ) {
			return $id;
		}
		if ( '' !== $p['note'] ) {
			return $p['note'];
		}
		/* translators: %s: page title */
		return sprintf( __( 'Change of the page "%s"', 'flx-setup' ), get_the_title( $p['post_id'] ) );
	}

	/**
	 * May this person decide about the page?
	 *
	 * @param SectionPatch $p Change.
	 * @return WP_Post|WP_Error
	 */
	private static function page( array $p ) {
		$post = get_post( $p['post_id'] );
		if ( ! $post instanceof WP_Post || 'trash' === $post->post_status ) {
			return self::error( __( 'The page of this change is no longer there. Reject the change.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		if ( ! current_user_can( 'edit_post', $post->ID ) ) {
			return self::error( __( 'You are not allowed to edit the page of this change.', 'flx-setup' ), 'FORBIDDEN', 'id' );
		}
		if ( ! FLXK_Section_Merge::ready() ) {
			return self::error( __( 'Page sections need Flux Blocks, which is not active.', 'flx-setup' ), 'CONFLICT', 'id' );
		}
		return $post;
	}

	/**
	 * The change section by section, against the page as it is now.
	 *
	 * @return array{title:string,page:string,slug:string,target:string,base:string,rows:list<SectionRow>,warnings:list<string>}|WP_Error
	 */
	public static function preview( string $id ) {
		$p = self::get( $id );
		if ( null === $p ) {
			return self::error( __( 'Patch not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		$post = self::page( $p );
		if ( $post instanceof WP_Error ) {
			return $post;
		}
		$target = 'content:' . $post->post_type . ':' . $post->ID;
		$now    = FLXBK_Section_Service::base( $post->post_content );
		$rows   = array();
		$warn   = array();
		$ops    = 'pending' === $p['status'] ? $p['ops'] : array(); // Nothing is left of a change that was decided.
		if ( $ops && $now !== $p['base'] ) {
			$warn[] = __( 'The page was changed after this was proposed. What you see is the difference to the page as it is now.', 'flx-setup' );
		}
		$content = $post->post_content;
		foreach ( $ops as $n => $op ) {
			$r = FLXBK_Section_Service::apply( $content, array( $op ) );
			if ( $r instanceof WP_Error ) {
				$warn[] = __( 'A part of this change no longer fits the page:', 'flx-setup' ) . ' ' . $r->get_error_message();
				continue;
			}
			$rows[]  = self::row( $target . '#' . $n, $n, $op, $content, $r );
			$content = $r['content'];
		}
		return array(
			'title'    => self::title( $id ),
			'page'     => $post->post_title,
			'slug'     => $post->post_name,
			'target'   => $target,
			'base'     => $now,
			'rows'     => $rows,
			'warnings' => $warn,
		);
	}

	/**
	 * @param array<string,mixed>                                                                                                $op      Operation.
	 * @param string                                                                                                             $content Page before it.
	 * @param array{content:string,changes:list<array{kind:string,key:string,path:string,message:string,before:string,after:string}>} $r   Page after it.
	 * @return SectionRow
	 */
	private static function row( string $target, int $n, array $op, string $content, array $r ): array {
		$before = FLXK_Section_Merge::sections( $content );
		$after  = FLXK_Section_Merge::sections( $r['content'] );
		$name   = FLXK_Val::str( $op['op'] ?? '' );
		$key    = FLXK_Val::str( $r['changes'][0]['key'] ?? ( $op['key'] ?? '' ) );
		$attrs  = $before[ $key ] ?? ( $after[ $key ] ?? array() );
		$old    = array();
		$new    = array();
		$labels = array(
			'add'         => __( 'New section', 'flx-setup' ),
			'update'      => __( 'Section changes', 'flx-setup' ),
			'move'        => __( 'Section moves', 'flx-setup' ),
			'remove'      => __( 'Section is removed', 'flx-setup' ),
			'replace_all' => __( 'Everything on the page is replaced', 'flx-setup' ),
		);
		if ( 'add' === $name ) {
			$new[] = isset( $after[ $key ] ) ? FLXK_Section_Merge::text( $after[ $key ] ) : '';
		} elseif ( 'remove' === $name ) {
			$old[] = isset( $before[ $key ] ) ? FLXK_Section_Merge::text( $before[ $key ] ) : '';
		} elseif ( 'replace_all' === $name ) {
			$old = array_map( array( 'FLXK_Section_Merge', 'title' ), array_values( $before ) );
			$new = array_map( array( 'FLXK_Section_Merge', 'title' ), array_values( $after ) );
		} elseif ( 'move' === $name ) {
			foreach ( $r['changes'] as $c ) {
				/* translators: %s: number */
				$old[] = sprintf( __( 'Place %s', 'flx-setup' ), $c['before'] );
				/* translators: %s: number */
				$new[] = sprintf( __( 'Place %s', 'flx-setup' ), $c['after'] );
			}
		} else {
			$type = FLXK_Val::str( $attrs['type'] ?? '' );
			foreach ( $r['changes'] as $c ) {
				$label = FLXK_Section_Merge::path_label( $type, in_array( $c['path'], FLXK_Section_Merge::SETTINGS, true ) ? '@' . $c['path'] : $c['path'] );
				$old[] = $label . ': ' . $c['before'];
				$new[] = $label . ': ' . $c['after'];
			}
		}
		return array(
			'target' => $target,
			'op'     => $n,
			'what'   => 'replace_all' === $name ? __( 'Whole page', 'flx-setup' ) : FLXK_Section_Merge::title( $attrs ),
			'detail' => $labels[ $name ] ?? '',
			'status' => $r['changes'] ? ( 'add' === $name ? 'add' : 'change' ) : 'same',
			'old'    => implode( "\n", $old ),
			'new'    => implode( "\n", $new ),
		);
	}

	/**
	 * Operations that were chosen; no choice means all.
	 *
	 * @param SectionPatch $p        Change.
	 * @param list<string> $selected Targets of the rows.
	 * @return array{list<array<string,mixed>>,list<array<string,mixed>>} Chosen, left.
	 */
	private static function split( array $p, array $selected ): array {
		if ( ! $selected ) {
			return array( $p['ops'], array() );
		}
		$take = array();
		foreach ( $selected as $t ) {
			$at = strrpos( $t, '#' );
			if ( false !== $at && ctype_digit( substr( $t, $at + 1 ) ) ) {
				$take[ (int) substr( $t, $at + 1 ) ] = true;
			}
		}
		$yes = array();
		$no  = array();
		foreach ( $p['ops'] as $n => $op ) {
			if ( isset( $take[ $n ] ) ) {
				$yes[] = $op;
			} else {
				$no[] = $op;
			}
		}
		return array( $yes, $no );
	}

	/**
	 * A fresh link that shows the page with the change, for the person who decides.
	 *
	 * @param list<string> $selected Targets.
	 * @return array{after:string,before:string}|WP_Error
	 */
	public static function link( string $id, array $selected ) {
		$p = self::get( $id );
		if ( null === $p ) {
			return self::error( __( 'Patch not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		$post = self::page( $p );
		if ( $post instanceof WP_Error ) {
			return $post;
		}
		list( $ops ) = self::split( $p, $selected );
		$url         = FLXBK_Section_Service::preview_url( $post->ID, $ops );
		if ( $url instanceof WP_Error ) {
			return self::error( $url->get_error_message(), 'CONFLICT', 'selected' );
		}
		return array(
			'after'  => $url,
			'before' => FLXK_Val::str( 'publish' === $post->post_status ? get_permalink( $post ) : get_preview_post_link( $post ) ),
		);
	}

	/**
	 * Approves the chosen parts.
	 *
	 * @param list<string> $selected Targets of the rows.
	 * @param string       $base     Fingerprint of the page the person saw the difference to.
	 * @return array<string,mixed>|WP_Error Summary as of flxk_execute().
	 */
	public static function apply( string $id, array $selected, string $base ) {
		$p = self::get( $id );
		if ( null === $p ) {
			return self::error( __( 'Patch not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		if ( 'pending' !== ( FLXK_Val::arr( FLXK_Val::arr( flxk_patches() )[ $id ] ?? null )['status'] ?? '' ) ) {
			return self::error( __( 'This patch has already been processed.', 'flx-setup' ), 'CONFLICT', 'id' );
		}
		$post = self::page( $p );
		if ( $post instanceof WP_Error ) {
			return $post;
		}
		list( $ops, $rest ) = self::split( $p, $selected );
		if ( ! $selected || ! $ops ) {
			return self::error( __( 'Select at least one change.', 'flx-setup' ), 'INVALID_INPUT', 'selected' );
		}
		$now = FLXBK_Section_Service::base( $post->post_content );
		if ( $now !== ( '' !== $base ? $base : $p['base'] ) ) {
			return self::error( __( 'The page has been changed in the meantime. Look at the difference again before you approve.', 'flx-setup' ), 'CONFLICT', 'base' );
		}
		if ( flxk_unfinished() ) {
			return new WP_Error( 'unfinished', __( 'An earlier change was interrupted. Continue it or undo it first.', 'flx-setup' ) );
		}
		if ( ! flxk_lock() ) {
			return new WP_Error( 'busy', __( 'Another change is being applied right now. Try again in a few minutes.', 'flx-setup' ) );
		}
		$target = 'content:' . $post->post_type . ':' . $post->ID;
		$had    = FLXK_Sections_Service::revision_ids( $post->ID );
		$entry  = array(
			'id'     => $post->ID,
			'mode'   => 'patch',
			'before' => FLXK_Sections_Service::snapshot( $post->ID ),
			'record' => null,
			'had'    => $had,
		);
		$run    = array(
			'id'      => wp_generate_uuid4(),
			'preset'  => FLXK_SITE,
			'kind'    => 'patch',
			'title'   => self::title( $id ),
			'source'  => $p['source'],
			'mig'     => '',
			'backup'  => array(),
			'created' => array(),
			'written' => array(),
			'owned'   => array(),
			'pages'   => array( $target => $entry ),
			'errors'  => array(),
		);
		$r      = FLXBK_Section_Service::patch( $post->ID, $ops, true, $now );
		if ( ! $r instanceof WP_Error ) {
			flxk_save_run( $run );
			$r = FLXBK_Section_Service::patch( $post->ID, $ops, false, $now );
		}
		if ( $r instanceof WP_Error ) {
			delete_option( 'flxk_run_' . $run['id'] );
			flxk_unlock();
			$data = FLXK_Val::arr( $r->get_error_data() );
			return self::error( $rest ? __( 'These parts do not work without the others:', 'flx-setup' ) . ' ' . $r->get_error_message() : $r->get_error_message(), 409 === ( $data['status'] ?? 0 ) ? 'CONFLICT' : 'INVALID_INPUT', 'selected' );
		}
		unset( $entry['had'] );
		$entry['after']   = FLXK_Sections_Service::snapshot( $post->ID );
		$entry['revs']    = array_values( array_diff( FLXK_Sections_Service::revision_ids( $post->ID ), $had ) );
		$run['pages']     = array( $target => $entry );
		$run['written']   = array( $target => $r['base'] );
		flxk_save_run( $run );
		$st                                  = FLXK_Val::arr( flxk_state( FLXK_SITE ) );
		$st['runs']                          = array_merge( FLXK_Val::strings( $st['runs'] ?? array() ), array( $run['id'] ) );
		$st['applied_at']                  ??= current_time( 'mysql' );
		$st['updated_at']                    = current_time( 'mysql' );
		flxk_save_state( FLXK_SITE, $st );
		$all  = FLXK_Val::arr( flxk_patches() );
		$item = FLXK_Val::arr( $all[ $id ] ?? array() );
		$item['run'] = $run['id'];
		if ( $rest ) { // What was not chosen goes on waiting, against the page as it is now.
			$item['ops']  = $rest;
			$item['base'] = $r['base'];
		} else {
			$item['status'] = 'applied';
		}
		$all[ $id ] = $item;
		flxk_save_patches( $all );
		$summary = array(
			'run'       => $run['id'],
			'preset'    => FLXK_SITE,
			'kind'      => 'patch',
			'title'     => $run['title'],
			'source'    => $run['source'],
			'written'   => count( $ops ),
			'counts'    => array( 'change' => count( $ops ) ),
			'errors'    => array(),
			'remaining' => count( $rest ),
		);
		flxk_log( $summary );
		flxk_unlock();
		do_action( 'flxk_applied', FLXK_SITE, $summary );
		do_action( 'litespeed_purge_all' );
		return $summary + array( 'finished' => true );
	}

	private static function error( string $message, string $code, string $field ): WP_Error {
		return new WP_Error( 'patch', $message, array( 'graphql_code' => $code, 'field' => $field ) );
	}
}
