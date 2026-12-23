<?php
/**
 * Page sections as data: list the types, read a page, change it, preview a change. The editor's REST
 * routes, GraphQL, MCP and presets all go through here, and patch() is the only way a change is written.
 *
 * A change is a list of operations on keys, checked against the type's schema. `base` is the fingerprint of
 * the page that was read; when somebody else has saved the page since, nothing is written (CONFLICT).
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section service.
 *
 * @phpstan-import-type Definition from FLXBK_Section_Schema
 * @phpstan-type Segment array{kind:'section'|'block'|'gap',name:string,raw:string,attrs:array<string,mixed>,inner:string|null,key:string}
 * @phpstan-type Change array{kind:string,key:string,path:string,message:string,before:string,after:string}
 * @phpstan-type Item array{kind:'section'|'block',index:int,key:string,name:string,type:string,title:string,known:bool,look:string,tone:string,pad:string,hide:string,anchor:string,data:array<string,mixed>,summary:string}
 * @phpstan-type Page array{postId:int,title:string,status:string,postType:string,url:string,base:string,items:list<Item>}
 * @phpstan-type Patched array{postId:int,written:bool,base:string,content:string,changes:list<Change>,warnings:list<string>,items:list<Item>}
 */
final class FLXBK_Section_Service {

	/** Largest page content a patch may make, in bytes. */
	const MAX_CONTENT = 2097152;

	/** Most operations in one patch. */
	const MAX_OPS = 100;

	/** Attributes an operation may set besides data. */
	const SETTINGS = array( 'look', 'tone', 'pad', 'hide', 'anchor' );

	/* ---------- Types ---------- */

	/**
	 * Section types with their looks, tones, fields and a sample.
	 *
	 * @param string $slug One type; '' = all.
	 * @return list<array{slug:string,title:string,description:string,icon:string,category:string,source:string,keywords:list<string>,looks:list<array{key:string,label:string}>,tones:list<array{key:string,label:string}>,fields:array<string,array<string,mixed>>,jsonSchema:array<string,mixed>,example:array<string,mixed>,inner:bool,note:string}>
	 */
	public static function types( string $slug = '' ): array {
		$out   = array();
		$tones = self::tone_labels();
		foreach ( '' === $slug ? FLXBK_Section_Registry::slugs() : array( $slug ) as $name ) {
			$def = FLXBK_Section_Registry::definition( $name );
			if ( null === $def ) {
				continue;
			}
			$looks = array();
			foreach ( $def['looks'] as $key => $look ) {
				$looks[] = array(
					'key'   => (string) $key,
					'label' => is_string( $look['label'] ?? null ) ? $look['label'] : (string) $key,
				);
			}
			$out[] = array(
				'slug'        => $def['slug'],
				'title'       => $def['title'],
				'description' => $def['description'],
				'icon'        => $def['icon'],
				'category'    => $def['category'],
				'source'      => $def['source'] ?? '',
				'keywords'    => $def['keywords'],
				'looks'       => $looks,
				'tones'       => array_map(
					static fn( string $t ): array => array(
						'key'   => $t,
						'label' => $tones[ $t ] ?? $t,
					),
					$def['tones']
				),
				'fields'      => $def['fields'],
				'jsonSchema'  => FLXBK_Section_Schema::json_schema( $def['fields'] ),
				'example'     => $def['example'],
				'inner'       => $def['inner'],
				'note'        => $def['requires'],
			);
		}
		return $out;
	}

	/**
	 * Names of the tones.
	 *
	 * @return array<string,string>
	 */
	public static function tone_labels(): array {
		return array(
			'base'    => __( 'Page colour', 'flx-blocks' ),
			'soft'    => __( 'Soft', 'flx-blocks' ),
			'primary' => __( 'Brand colour', 'flx-blocks' ),
			'dark'    => __( 'Dark', 'flx-blocks' ),
			'accent'  => __( 'Accent colour', 'flx-blocks' ),
		);
	}

	/* ---------- Reading ---------- */

	/**
	 * A page as a list of sections and, between them, other blocks (name and a few words only).
	 *
	 * @param int $post_id Page.
	 * @return Page|WP_Error
	 */
	public static function read( int $post_id ) {
		$post = self::post( $post_id );
		if ( $post instanceof WP_Error ) {
			return $post;
		}
		return array(
			'postId'   => $post->ID,
			'title'    => $post->post_title,
			'status'   => $post->post_status,
			'postType' => $post->post_type,
			'url'      => (string) get_permalink( $post ),
			'base'     => self::base( $post->post_content ),
			'items'    => self::items( self::split( $post->post_content ) ),
		);
	}

	/**
	 * Fingerprint of a page's content.
	 *
	 * @param string $content Block markup.
	 */
	public static function base( string $content ): string {
		return substr( md5( $content ), 0, 16 );
	}

	/**
	 * May the user change this page?
	 *
	 * @param int $post_id Page.
	 * @return WP_Post|WP_Error
	 */
	private static function post( int $post_id ) {
		$post = $post_id > 0 ? get_post( $post_id ) : null;
		if ( ! $post instanceof WP_Post || 'revision' === $post->post_type || 'trash' === $post->post_status ) {
			return self::error( 'not_found', __( 'There is no page with this ID.', 'flx-blocks' ), 404, 'postId' );
		}
		if ( ! current_user_can( 'edit_post', $post->ID ) ) {
			return self::error( 'forbidden', __( 'You are not allowed to edit this page.', 'flx-blocks' ), 403 );
		}
		if ( ! post_type_supports( $post->post_type, 'editor' ) ) {
			return self::error( 'invalid', __( 'This kind of content has no sections.', 'flx-blocks' ), 400, 'postId' );
		}
		return $post;
	}

	/* ---------- Changing ---------- */

	/**
	 * Changes a page. Operations, in order:
	 *
	 *   { op: "add", type, look?, tone?, data?, key?, pad?, hide?, anchor?, after? | before? | at? }
	 *   { op: "update", key, data?, look?, tone?, pad?, hide?, anchor? }   data: field by field; null clears a
	 *       field; "items.2.title" reaches into a list
	 *   { op: "move", key, after | before | at }
	 *   { op: "remove", key }
	 *   { op: "replace_all", sections: [ { type, … } ] }
	 *
	 * @param int          $post_id Page.
	 * @param array<mixed> $ops     Operations.
	 * @param bool         $dry     Only check and tell what would change.
	 * @param string       $base    Fingerprint of the page the change was made for (read()); needed to write.
	 * @return Patched|WP_Error
	 */
	public static function patch( int $post_id, array $ops, bool $dry = true, string $base = '' ) {
		$post = self::post( $post_id );
		if ( $post instanceof WP_Error ) {
			return $post;
		}
		$old = self::base( $post->post_content );
		if ( '' !== $base && ! hash_equals( $old, $base ) ) {
			return self::error( 'conflict', __( 'The page has been changed since you read it. Read it again and repeat your change.', 'flx-blocks' ), 409, 'base' );
		}
		if ( ! $dry && '' === $base ) {
			return self::error( 'invalid', __( 'Send the `base` value you got when reading the page.', 'flx-blocks' ), 400, 'base' );
		}
		$r = self::apply( $post->post_content, $ops );
		if ( $r instanceof WP_Error ) {
			return $r;
		}
		$warnings = self::warnings( $post );
		$written  = false;
		if ( ! $dry && $r['content'] !== $post->post_content ) {
			self::keep_revision( $post );
			$id = wp_update_post(
				wp_slash(
					array(
						'ID'           => $post->ID,
						'post_content' => $r['content'],
					)
				),
				true
			);
			if ( $id instanceof WP_Error ) {
				return $id;
			}
			$written = true;
			$post    = get_post( $post->ID );
			$content = $post instanceof WP_Post ? $post->post_content : $r['content'];
			/**
			 * Fires after sections of a page were changed through the service.
			 *
			 * @param int          $post_id Page.
			 * @param array        $ops     Operations.
			 * @param array        $changes What changed, in words.
			 */
			do_action( 'flx_sections_patched', $post_id, $ops, $r['changes'] );
		} else {
			$content = $r['content'];
		}
		return array(
			'postId'   => $post_id,
			'written'  => $written,
			'base'     => $dry ? $old : self::base( $content ),
			'content'  => $content,
			'changes'  => $r['changes'],
			'warnings' => $warnings,
			'items'    => self::items( self::split( $content ) ),
		);
	}

	/**
	 * Applies operations to block markup. Reads and writes no post, so presets can use it too.
	 *
	 * @param string       $content Block markup.
	 * @param array<mixed> $ops     Operations.
	 * @return array{content:string,changes:list<Change>}|WP_Error
	 */
	public static function apply( string $content, array $ops ) {
		if ( ! $ops || ! array_is_list( $ops ) || count( $ops ) > self::MAX_OPS ) {
			/* translators: %d: number. */
			return self::error( 'invalid', sprintf( __( 'A list of 1 to %d operations is expected.', 'flx-blocks' ), self::MAX_OPS ), 400, 'ops' );
		}
		$segments = self::split( $content );
		$changes  = array();
		foreach ( $ops as $i => $op ) {
			$op   = is_object( $op ) ? get_object_vars( $op ) : $op;
			$at   = 'ops.' . $i;
			$name = is_array( $op ) ? self::str( $op, 'op' ) : '';
			if ( ! is_array( $op ) || ! in_array( $name, array( 'add', 'update', 'move', 'remove', 'replace_all' ), true ) ) {
				return self::error( 'invalid', __( 'Unknown operation. Use add, update, move, remove or replace_all.', 'flx-blocks' ), 400, $at . '.op' );
			}
			$r = null;
			switch ( $name ) {
				case 'add':
					$r = self::op_add( $segments, $op, $at );
					break;
				case 'update':
					$r = self::op_update( $segments, $op, $at );
					break;
				case 'move':
					$r = self::op_move( $segments, $op, $at );
					break;
				case 'remove':
					$r = self::op_remove( $segments, $op, $at );
					break;
				case 'replace_all':
					$r = self::op_replace_all( $segments, $op, $at );
					break;
			}
			if ( $r instanceof WP_Error ) {
				return $r;
			}
			array_push( $changes, ...$r );
		}
		$out = self::join( $segments );
		if ( strlen( $out ) > self::MAX_CONTENT ) {
			return self::error( 'invalid', __( 'The page would be too large.', 'flx-blocks' ), 400, 'ops' );
		}
		return array(
			'content' => $out,
			'changes' => $changes,
		);
	}

	/**
	 * Operation add.
	 *
	 * @param list<Segment> $segments Page.
	 * @param array<mixed>  $op       Operation.
	 * @param string        $at       Where it is, for messages.
	 * @return list<Change>|WP_Error
	 */
	private static function op_add( array &$segments, array $op, string $at ) {
		$place = self::place( $segments, $op, $at );
		if ( $place instanceof WP_Error ) {
			return $place;
		}
		$new = self::build( $op, $at, self::keys( $segments ) );
		if ( $new instanceof WP_Error ) {
			return $new;
		}
		self::insert( $segments, $new, $place );
		/* translators: %s: name of a section. */
		return array( self::change( 'add', $new['key'], '', sprintf( __( '%s: added', 'flx-blocks' ), self::label( $new ) ), '', self::summary_of( $new ) ) );
	}

	/**
	 * Operation update.
	 *
	 * @param list<Segment> $segments Page.
	 * @param array<mixed>  $op       Operation.
	 * @param string        $at       Where it is, for messages.
	 * @return list<Change>|WP_Error
	 */
	private static function op_update( array &$segments, array $op, string $at ) {
		$i = self::find( $segments, self::str( $op, 'key' ), $at . '.key' );
		if ( $i instanceof WP_Error ) {
			return $i;
		}
		$old = $segments[ $i ];
		$def = FLXBK_Section_Registry::definition( self::str( $old['attrs'], 'type' ) );
		if ( null === $def ) {
			return self::error( 'invalid', __( 'The type of this section is not available now, so it cannot be changed. It can be moved or removed.', 'flx-blocks' ), 400, $at . '.key' );
		}
		if ( isset( $op['type'] ) && $op['type'] !== $def['slug'] ) {
			return self::error( 'invalid', __( 'The type of a section cannot be changed: remove it and add another.', 'flx-blocks' ), 400, $at . '.type' );
		}
		$attrs   = $old['attrs'];
		$changes = array();
		$label   = self::label( $old );
		if ( isset( $op['data'] ) ) {
			$give = self::map( $op['data'] );
			if ( null === $give ) {
				return self::error( 'invalid', __( 'An object with field names is expected.', 'flx-blocks' ), 400, $at . '.data' );
			}
			$before = self::map( $attrs['data'] ?? array() ) ?? array();
			$after  = self::merge( $before, $give, $def['fields'], $at . '.data' );
			if ( $after instanceof WP_Error ) {
				return $after;
			}
			$touched = array();
			foreach ( array_keys( $give ) as $path ) {
				$key = explode( '.', (string) $path )[0];
				if ( array_key_exists( $key, $after ) || ! array_key_exists( $key, $before ) ) {
					$touched[ $key ] = $after[ $key ] ?? null;
				}
			}
			$bad = self::problems( FLXBK_Section_Sanitizer::problems( $def['fields'], $touched, true ), $at . '.data.' );
			if ( null !== $bad ) {
				return $bad;
			}
			$from = FLXBK_Section_Sanitizer::data( $def['fields'], $before );
			$to   = FLXBK_Section_Sanitizer::data( $def['fields'], $after );
			array_push( $changes, ...self::compare( $def['fields'], $from, $to, $label, $old['key'] ) );
			$attrs['data'] = $to;
		}
		$set = self::settings( $op, $def, $at );
		if ( $set instanceof WP_Error ) {
			return $set;
		}
		foreach ( $set as $name => $value ) {
			$before = self::setting( $attrs, $name, $def );
			if ( $before !== $value ) {
				$attrs[ $name ] = $value;
				$changes[]      = self::change(
					'update',
					$old['key'],
					$name,
					/* translators: 1: name of a section, 2: setting ("look"), 3: old value, 4: new value. */
					sprintf( __( '%1$s: %2$s changed from “%3$s” to “%4$s”', 'flx-blocks' ), $label, self::setting_label( $name ), self::setting_value( $name, $before, $def ), self::setting_value( $name, $value, $def ) ),
					$before,
					$value
				);
			}
		}
		if ( $changes ) {
			$attrs['key']   = $old['key'];
			$segments[ $i ] = self::segment( $attrs, $old['inner'], $old['key'] );
		}
		return $changes;
	}

	/**
	 * Operation move.
	 *
	 * @param list<Segment> $segments Page.
	 * @param array<mixed>  $op       Operation.
	 * @param string        $at       Where it is, for messages.
	 * @return list<Change>|WP_Error
	 */
	private static function op_move( array &$segments, array $op, string $at ) {
		$i = self::find( $segments, self::str( $op, 'key' ), $at . '.key' );
		if ( $i instanceof WP_Error ) {
			return $i;
		}
		if ( ! isset( $op['after'] ) && ! isset( $op['before'] ) && ! isset( $op['at'] ) ) {
			return self::error( 'invalid', __( 'Say where to: after, before or at.', 'flx-blocks' ), 400, $at );
		}
		$item  = $segments[ $i ];
		$was   = self::position( $segments, $item['key'] );
		$rest  = $segments;
		$self  = in_array( $item['key'], array( self::str( $op, 'after' ), self::str( $op, 'before' ) ), true );
		$place = $i;
		if ( ! $self ) {
			self::cut( $rest, $i );
			$place = self::place( $rest, $op, $at );
			if ( $place instanceof WP_Error ) {
				return $place;
			}
			self::insert( $rest, $item, $place );
		}
		$now = self::position( $rest, $item['key'] );
		if ( $now === $was ) {
			return array();
		}
		$segments = $rest;
		return array(
			self::change(
				'move',
				$item['key'],
				'',
				/* translators: 1: name of a section, 2: old place, 3: new place. */
				sprintf( __( '%1$s: moved from place %2$d to %3$d', 'flx-blocks' ), self::label( $item ), $was, $now ),
				(string) $was,
				(string) $now
			),
		);
	}

	/**
	 * Operation remove.
	 *
	 * @param list<Segment> $segments Page.
	 * @param array<mixed>  $op       Operation.
	 * @param string        $at       Where it is, for messages.
	 * @return list<Change>|WP_Error
	 */
	private static function op_remove( array &$segments, array $op, string $at ) {
		$i = self::find( $segments, self::str( $op, 'key' ), $at . '.key' );
		if ( $i instanceof WP_Error ) {
			return $i;
		}
		$item = $segments[ $i ];
		self::cut( $segments, $i );
		/* translators: %s: name of a section. */
		return array( self::change( 'remove', $item['key'], '', sprintf( __( '%s: removed', 'flx-blocks' ), self::label( $item ) ), self::summary_of( $item ), '' ) );
	}

	/**
	 * Operation replace_all.
	 *
	 * @param list<Segment> $segments Page.
	 * @param array<mixed>  $op       Operation.
	 * @param string        $at       Where it is, for messages.
	 * @return list<Change>|WP_Error
	 */
	private static function op_replace_all( array &$segments, array $op, string $at ) {
		$rows = $op['sections'] ?? null;
		if ( ! is_array( $rows ) || ! array_is_list( $rows ) ) {
			return self::error( 'invalid', __( 'A list of sections is expected.', 'flx-blocks' ), 400, $at . '.sections' );
		}
		$changes = array();
		$others  = 0;
		foreach ( $segments as $s ) {
			if ( 'section' === $s['kind'] ) {
				/* translators: %s: name of a section. */
				$changes[] = self::change( 'remove', $s['key'], '', sprintf( __( '%s: removed', 'flx-blocks' ), self::label( $s ) ), self::summary_of( $s ), '' );
			} elseif ( 'block' === $s['kind'] ) {
				++$others;
			}
		}
		if ( $others ) {
			/* translators: %d: number of blocks. */
			$changes[] = self::change( 'remove', '', '', sprintf( _n( '%d other block: removed', '%d other blocks: removed', $others, 'flx-blocks' ), $others ), '', '' );
		}
		$segments = array();
		foreach ( $rows as $n => $row ) {
			$row = is_object( $row ) ? get_object_vars( $row ) : $row;
			$new = is_array( $row ) ? self::build( $row, $at . '.sections.' . $n, self::keys( $segments ) ) : self::error( 'invalid', __( 'A section is expected.', 'flx-blocks' ), 400, $at . '.sections.' . $n );
			if ( $new instanceof WP_Error ) {
				return $new;
			}
			self::insert( $segments, $new, count( $segments ) );
			/* translators: %s: name of a section. */
			$changes[] = self::change( 'add', $new['key'], '', sprintf( __( '%s: added', 'flx-blocks' ), self::label( $new ) ), '', self::summary_of( $new ) );
		}
		return $changes;
	}

	/**
	 * Address that shows a page with a change, without saving it: works once, for an hour, and only for the
	 * person who asked.
	 *
	 * @param int          $post_id Page.
	 * @param array<mixed> $ops     Operations.
	 * @return string|WP_Error
	 */
	public static function preview_url( int $post_id, array $ops ) {
		return FLXBK_Section_Preview::link( $post_id, $ops );
	}

	/* ---------- Drawing for the editor ---------- */

	/**
	 * HTML of a section for the editor canvas, with every text marked with its field.
	 *
	 * @param array<mixed> $attrs   Block attributes.
	 * @param int          $post_id Post it is in (0: none, e.g. a template).
	 * @param int          $level   Heading level it will have on the page.
	 * @return array{html:string,known:bool}|WP_Error
	 */
	public static function render( array $attrs, int $post_id = 0, int $level = 2 ) {
		if ( $post_id > 0 ) {
			$post = self::post( $post_id );
			if ( $post instanceof WP_Error ) {
				return $post;
			}
			$GLOBALS['post'] = $post; // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- as WordPress's own block renderer does.
			setup_postdata( $post );
		}
		// Words of the design itself are in the language of the site, not of the person who edits.
		$switched = switch_to_locale( get_locale() );
		$clean    = FLXBK_Section_Sanitizer::attrs( $attrs );
		$html     = null === $clean ? '' : FLXBK_Section_Renderer::html(
			$clean,
			'<!--flx-inner-->',
			array(
				'post_id' => $post_id,
				'preview' => true,
				'level'   => 1 === $level ? 1 : 2,
				'assets'  => false,
			)
		);
		if ( $switched ) {
			restore_previous_locale();
		}
		return array(
			'html'  => $html,
			'known' => null !== $clean,
		);
	}

	/* ---------- Page as segments ---------- */

	/**
	 * Splits block markup into its top-level parts. What is not a section keeps its exact text.
	 *
	 * @param string $content Block markup.
	 * @return list<Segment>
	 */
	private static function split( string $content ): array {
		$out   = array();
		$depth = 0;
		$pos   = 0;
		$open  = 0;
		$first = array();
		$body  = 0;
		preg_match_all( '/<!--\s+(\/)?wp:((?:[a-z][a-z0-9_-]*\/)?[a-z][a-z0-9_-]*)\s+(?:(\{.*?\})\s+)?(\/)?-->/s', $content, $m, PREG_SET_ORDER | PREG_OFFSET_CAPTURE | PREG_UNMATCHED_AS_NULL );
		foreach ( $m as $row ) {
			$start  = $row[0][1];
			$end    = $start + strlen( (string) $row[0][0] );
			$closer = null !== $row[1][0];
			$void   = null !== $row[4][0];
			if ( $closer ) {
				if ( 0 === $depth ) {
					continue; // A closing comment without its opening one: loose text.
				}
				--$depth;
				if ( 0 === $depth ) {
					$out[] = self::part( $first, substr( $content, $open, $end - $open ), substr( $content, $body, $start - $body ) );
					$pos   = $end;
				}
				continue;
			}
			if ( 0 === $depth ) {
				self::gap( $out, substr( $content, $pos, $start - $pos ) );
				$pos = $end;
				if ( $void ) {
					$out[] = self::part( array( (string) $row[2][0], (string) $row[3][0] ), (string) $row[0][0], null );
					continue;
				}
				$first = array( (string) $row[2][0], (string) $row[3][0] );
				$open  = $start;
				$body  = $end;
			}
			if ( ! $void ) {
				++$depth;
			}
		}
		if ( $depth > 0 ) {
			$out[] = array(
				'kind'  => 'block',
				'name'  => self::full_name( $first[0] ?? '' ),
				'raw'   => substr( $content, $open ),
				'attrs' => array(),
				'inner' => null,
				'key'   => '',
			);
		} else {
			self::gap( $out, substr( $content, $pos ) );
		}
		// Sections without a key, or with one that is taken, get a name for this visit.
		$taken = array();
		foreach ( $out as $i => $s ) {
			if ( 'section' === $s['kind'] ) {
				$key = FLXBK_Section_Sanitizer::word( $s['attrs']['key'] ?? '' );
				if ( '' !== $key && ! isset( $taken[ $key ] ) ) {
					$out[ $i ]['key'] = $key;
					$taken[ $key ]    = true;
				}
			}
		}
		foreach ( $out as $i => $s ) {
			if ( 'section' === $s['kind'] && '' === $out[ $i ]['key'] ) {
				$out[ $i ]['key'] = self::free_key( self::str( $s['attrs'], 'type' ), $taken );
				$taken[ $out[ $i ]['key'] ] = true;
			}
		}
		return $out;
	}

	/**
	 * A top-level block.
	 *
	 * @param array<int,string> $first Name and attribute JSON of its opening comment.
	 * @param string            $raw   Its text.
	 * @param string|null       $inner Text inside it.
	 * @return Segment
	 */
	private static function part( array $first, string $raw, ?string $inner ): array {
		$name  = self::full_name( $first[0] ?? '' );
		$attrs = 'flx/section' === $name ? self::map( json_decode( '' !== ( $first[1] ?? '' ) ? $first[1] : '{}', true ) ) : array();
		return array(
			'kind'  => 'flx/section' === $name && null !== $attrs ? 'section' : 'block',
			'name'  => $name,
			'raw'   => $raw,
			'attrs' => $attrs ?? array(),
			'inner' => $inner,
			'key'   => '',
		);
	}

	/**
	 * A new or changed section.
	 *
	 * @param array<string,mixed> $attrs Attributes.
	 * @param string|null         $inner Text inside it.
	 * @param string              $key   Key.
	 * @return Segment
	 */
	private static function segment( array $attrs, ?string $inner, string $key ): array {
		$open = FLXBK_Section_Block::comment( $attrs, null === $inner );
		return array(
			'kind'  => 'section',
			'name'  => 'flx/section',
			'raw'   => null === $inner ? $open : $open . $inner . '<!-- /wp:flx/section -->',
			'attrs' => $attrs,
			'inner' => $inner,
			'key'   => $key,
		);
	}

	/**
	 * Text between blocks: only spaces, or loose HTML (a page of the classic editor).
	 *
	 * @param list<Segment> $out  Segments so far.
	 * @param string        $text Text.
	 * @param-out list<Segment> $out
	 */
	private static function gap( array &$out, string $text ): void {
		if ( '' !== $text ) {
			$out[] = array(
				'kind'  => '' === trim( $text ) ? 'gap' : 'block',
				'name'  => 'core/freeform',
				'raw'   => $text,
				'attrs' => array(),
				'inner' => null,
				'key'   => '',
			);
		}
	}

	/** Block name with its namespace. */
	private static function full_name( string $name ): string {
		return str_contains( $name, '/' ) ? $name : 'core/' . $name;
	}

	/**
	 * Segments as block markup.
	 *
	 * @param list<Segment> $segments Segments.
	 */
	private static function join( array $segments ): string {
		return implode( '', array_column( $segments, 'raw' ) );
	}

	/**
	 * Puts a section before the segment at $place, with an empty line around it.
	 *
	 * @param list<Segment> $segments Page.
	 * @param Segment       $item     Section.
	 * @param int           $place    Index.
	 * @param-out list<Segment> $segments
	 */
	private static function insert( array &$segments, array $item, int $place ): void {
		$gap        = $item;
		$gap['kind']  = 'gap';
		$gap['name']  = 'core/freeform';
		$gap['raw']   = "\n\n";
		$gap['attrs'] = array();
		$gap['inner'] = null;
		$gap['key']   = '';
		$new        = array( $item );
		if ( $place > 0 && 'gap' !== $segments[ $place - 1 ]['kind'] ) {
			array_unshift( $new, $gap );
		}
		if ( $place < count( $segments ) && 'gap' !== $segments[ $place ]['kind'] ) {
			$new[] = $gap;
		}
		array_splice( $segments, $place, 0, $new );
	}

	/**
	 * Takes a segment out, with the space after it.
	 *
	 * @param list<Segment> $segments Page.
	 * @param int           $i        Index.
	 * @param-out list<Segment> $segments
	 */
	private static function cut( array &$segments, int $i ): void {
		$last = $i === count( $segments ) - 1;
		array_splice( $segments, $i, isset( $segments[ $i + 1 ] ) && 'gap' === $segments[ $i + 1 ]['kind'] ? 2 : 1 );
		if ( $last && $i > 0 && 'gap' === $segments[ $i - 1 ]['kind'] ) {
			array_splice( $segments, $i - 1, 1 );
		}
	}

	/**
	 * Index of a section.
	 *
	 * @param list<Segment> $segments Page.
	 * @param string        $key      Key.
	 * @param string        $field    Field, for the message.
	 * @return int|WP_Error
	 */
	private static function find( array $segments, string $key, string $field ) {
		foreach ( $segments as $i => $s ) {
			if ( '' !== $key && $key === $s['key'] ) {
				return $i;
			}
		}
		/* translators: %s: list of keys. */
		return self::error( 'not_found_key', sprintf( __( 'There is no section with this key. Keys on the page: %s', 'flx-blocks' ), implode( ', ', array_keys( self::keys( $segments ) ) ) ), 400, $field );
	}

	/**
	 * Place of a section among the sections and blocks of the page, from 1.
	 *
	 * @param list<Segment> $segments Page.
	 * @param string        $key      Key.
	 */
	private static function position( array $segments, string $key ): int {
		$n = 0;
		foreach ( $segments as $s ) {
			$n += 'gap' === $s['kind'] ? 0 : 1;
			if ( $key === $s['key'] ) {
				return $n;
			}
		}
		return 0;
	}

	/**
	 * Index a section goes to: after or before a key, or `at` (0 = first; "start", "end").
	 *
	 * @param list<Segment> $segments Page.
	 * @param array<mixed>  $op       Operation.
	 * @param string        $at       Where it is, for messages.
	 * @return int|WP_Error
	 */
	private static function place( array $segments, array $op, string $at ) {
		foreach ( array( 'after', 'before' ) as $side ) {
			if ( isset( $op[ $side ] ) && '' !== $op[ $side ] ) {
				$i = self::find( $segments, self::str( $op, $side ), $at . '.' . $side );
				return $i instanceof WP_Error ? $i : $i + ( 'after' === $side ? 1 : 0 );
			}
		}
		$to = $op['at'] ?? 'end';
		if ( 'start' === $to ) {
			return 0;
		}
		if ( is_numeric( $to ) && $to >= 0 ) {
			$n = 0;
			foreach ( $segments as $i => $s ) {
				if ( 'gap' !== $s['kind'] && $n++ === (int) $to ) {
					return $i;
				}
			}
		} elseif ( 'end' !== $to ) {
			return self::error( 'invalid', __( '`at` is a number from 0, "start" or "end".', 'flx-blocks' ), 400, $at . '.at' );
		}
		return count( $segments );
	}

	/**
	 * Keys on the page.
	 *
	 * @param list<Segment> $segments Page.
	 * @return array<string,true>
	 */
	private static function keys( array $segments ): array {
		$out = array();
		foreach ( $segments as $s ) {
			if ( '' !== $s['key'] ) {
				$out[ $s['key'] ] = true;
			}
		}
		return $out;
	}

	/**
	 * A key that is not taken.
	 *
	 * @param string             $wish  Preferred key.
	 * @param array<string,true> $taken Keys on the page.
	 */
	private static function free_key( string $wish, array $taken ): string {
		$wish = '' !== FLXBK_Section_Sanitizer::word( $wish ) ? substr( $wish, 0, 58 ) : 'section';
		$key  = $wish;
		for ( $n = 2; isset( $taken[ $key ] ); $n++ ) {
			$key = $wish . '-' . $n;
		}
		return $key;
	}

	/**
	 * A new section from an operation.
	 *
	 * @param array<mixed>       $op    Type, look, tone, data …
	 * @param string             $at    Where it is, for messages.
	 * @param array<string,true> $taken Keys on the page.
	 * @return Segment|WP_Error
	 */
	private static function build( array $op, string $at, array $taken ) {
		$slug = self::str( $op, 'type' );
		$def  = FLXBK_Section_Registry::definition( $slug );
		if ( null === $def ) {
			/* translators: %s: list of section types. */
			return self::error( 'invalid', sprintf( __( 'There is no such section type. Types: %s', 'flx-blocks' ), implode( ', ', FLXBK_Section_Registry::slugs() ) ), 400, $at . '.type' );
		}
		$data = self::map( $op['data'] ?? array() );
		if ( null === $data ) {
			return self::error( 'invalid', __( 'An object with field names is expected.', 'flx-blocks' ), 400, $at . '.data' );
		}
		$bad = self::problems( FLXBK_Section_Sanitizer::problems( $def['fields'], $data ), $at . '.data.' );
		if ( null !== $bad ) {
			return $bad;
		}
		$set = self::settings( $op, $def, $at );
		if ( $set instanceof WP_Error ) {
			return $set;
		}
		$wish = self::str( $op, 'key' );
		if ( '' !== $wish && ( '' === FLXBK_Section_Sanitizer::word( $wish ) || isset( $taken[ $wish ] ) ) ) {
			return self::error( 'invalid', __( 'A key has small letters, digits and "-", and is used once on a page.', 'flx-blocks' ), 400, $at . '.key' );
		}
		$key   = self::free_key( '' !== $wish ? $wish : $slug, $taken );
		$attrs = array(
			'type' => $slug,
			'look' => $set['look'] ?? (string) array_key_first( $def['looks'] ),
			'tone' => $set['tone'] ?? $def['tones'][0],
			'key'  => $key,
			'data' => FLXBK_Section_Sanitizer::data( $def['fields'], $data ),
		);
		foreach ( array( 'pad', 'hide', 'anchor' ) as $name ) {
			if ( isset( $set[ $name ] ) && ! in_array( $set[ $name ], array( '', 'pad' === $name ? 'm' : '' ), true ) ) {
				$attrs[ $name ] = $set[ $name ];
			}
		}
		$attrs['align'] = 'full';
		return self::segment( $attrs, $def['inner'] ? "\n\n" : null, $key );
	}

	/**
	 * Settings an operation gives, checked.
	 *
	 * @param array<mixed> $op  Operation.
	 * @param Definition   $def Type.
	 * @param string       $at  Where it is, for messages.
	 * @return array<string,string>|WP_Error
	 */
	private static function settings( array $op, array $def, string $at ) {
		$allowed = array(
			'look' => array_map( 'strval', array_keys( $def['looks'] ) ),
			'tone' => $def['tones'],
			'pad'  => FLXBK_Section_Schema::PADS,
			'hide' => FLXBK_Section_Schema::HIDES,
		);
		$out     = array();
		foreach ( self::SETTINGS as $name ) {
			if ( ! isset( $op[ $name ] ) ) {
				continue;
			}
			$value = is_scalar( $op[ $name ] ) ? (string) $op[ $name ] : '?';
			if ( 'anchor' === $name ) {
				$value = FLXBK_Section_Sanitizer::anchor( $value );
			} elseif ( ! in_array( $value, $allowed[ $name ], true ) ) {
				/* translators: %s: list of allowed values. */
				return self::error( 'invalid', sprintf( __( 'This value is not allowed. Use one of: %s', 'flx-blocks' ), implode( ', ', array_map( static fn( string $v ): string => '' === $v ? '""' : $v, $allowed[ $name ] ) ) ), 400, $at . '.' . $name );
			}
			$out[ $name ] = $value;
		}
		return $out;
	}

	/**
	 * Puts given fields into data. A key like "items.2.title" reaches into a list.
	 *
	 * @param array<string,mixed>               $data   Data now.
	 * @param array<string,mixed>               $give   Fields to set; null clears one.
	 * @param array<string,array<string,mixed>> $fields Schema.
	 * @param string                            $at     Where it is, for messages.
	 * @return array<string,mixed>|WP_Error
	 */
	private static function merge( array $data, array $give, array $fields, string $at ) {
		foreach ( $give as $path => $value ) {
			$value = is_object( $value ) ? get_object_vars( $value ) : $value;
			$steps = explode( '.', (string) $path );
			$key   = array_shift( $steps );
			if ( ! $steps ) {
				if ( null === $value ) {
					unset( $data[ $key ] );
					if ( ! empty( $fields[ $key ]['required'] ) ) {
						return self::error( 'invalid', __( 'This field is required.', 'flx-blocks' ), 400, $at . '.' . $path );
					}
				} else {
					$data[ $key ] = $value;
				}
				continue;
			}
			// Into a list: its number, then the field of the item.
			$list  = $data[ $key ] ?? null;
			$n     = $steps[0];
			$child = self::fields( $fields[ $key ]['fields'] ?? null );
			if ( ! is_array( $list ) || ! ctype_digit( $n ) || ! array_key_exists( (int) $n, $list ) || ! $child ) {
				return self::error( 'invalid', __( 'There is no such item in the list.', 'flx-blocks' ), 400, $at . '.' . $path );
			}
			$rest = implode( '.', array_slice( $steps, 1 ) );
			if ( '' === $rest ) {
				if ( null === $value ) {
					array_splice( $list, (int) $n, 1 );
				} else {
					$list[ (int) $n ] = $value;
				}
			} else {
				$row = self::merge( self::map( $list[ (int) $n ] ) ?? array(), array( $rest => $value ), $child, $at . '.' . $key . '.' . $n );
				if ( $row instanceof WP_Error ) {
					return $row;
				}
				$list[ (int) $n ] = $row;
			}
			$data[ $key ] = $list;
		}
		return $data;
	}

	/* ---------- Changes in words ---------- */

	/**
	 * What differs between two versions of a section's data, one line per field.
	 *
	 * @param array<string,array<string,mixed>> $fields Schema.
	 * @param array<string,mixed>               $from   Before.
	 * @param array<string,mixed>               $to     After.
	 * @param string                            $label  "Programmes" section, or a part of it.
	 * @param string                            $key    Key of the section.
	 * @param string                            $path   Path of the item.
	 * @return list<Change>
	 */
	public static function compare( array $fields, array $from, array $to, string $label, string $key, string $path = '' ): array {
		$out = array();
		foreach ( $fields as $name => $f ) {
			$a = $from[ $name ] ?? null;
			$b = $to[ $name ] ?? null;
			if ( $a === $b ) {
				continue;
			}
			$field = is_string( $f['label'] ?? null ) ? $f['label'] : (string) $name;
			$at    = $path . $name;
			if ( 'list' === ( $f['type'] ?? '' ) && is_array( $a ) && is_array( $b ) ) {
				array_push( $out, ...self::compare_list( $f, array_values( $a ), array_values( $b ), $label, $field, $key, $at ) );
				continue;
			}
			if ( null === $a || '' === $a || array() === $a ) {
				/* translators: 1: name of a section, 2: field. */
				$text = __( '%1$s: %2$s was filled in', 'flx-blocks' );
			} elseif ( null === $b || '' === $b || array() === $b ) {
				/* translators: 1: name of a section, 2: field. */
				$text = __( '%1$s: %2$s was emptied', 'flx-blocks' );
			} else {
				/* translators: 1: name of a section, 2: field. */
				$text = __( '%1$s: %2$s changed', 'flx-blocks' );
			}
			$out[] = self::change( 'update', $key, $at, sprintf( $text, $label, $field ), self::short( $a ), self::short( $b ) );
		}
		return $out;
	}

	/**
	 * What differs between two lists: items added, removed, put in another order, or changed.
	 *
	 * @param array<string,mixed> $f     Field.
	 * @param list<mixed>         $a     Before.
	 * @param list<mixed>         $b     After.
	 * @param string              $label Section.
	 * @param string              $field Name of the list.
	 * @param string              $key   Key of the section.
	 * @param string              $at    Path of the list.
	 * @return list<Change>
	 */
	private static function compare_list( array $f, array $a, array $b, string $label, string $field, string $key, string $at ): array {
		$id    = static fn( $v ): string => (string) wp_json_encode( $v );
		$ids_a = array_map( $id, $a );
		$ids_b = array_map( $id, $b );
		$item  = is_string( $f['item'] ?? null ) ? $f['item'] : $field;
		$out   = array();
		if ( count( $a ) === count( $b ) ) {
			$sort_a = $ids_a;
			$sort_b = $ids_b;
			sort( $sort_a );
			sort( $sort_b );
			if ( $sort_a === $sort_b ) {
				/* translators: 1: name of a section, 2: name of a list. */
				return array( self::change( 'update', $key, $at, sprintf( __( '%1$s: the order of %2$s changed', 'flx-blocks' ), $label, $field ), '', '' ) );
			}
			$child = self::fields( $f['fields'] ?? null );
			foreach ( $b as $i => $row ) {
				/* translators: 1: name of a section, 2: number, 3: what an item is called ("Card"). */
				$part = sprintf( __( '%1$s, %3$s %2$d', 'flx-blocks' ), $label, $i + 1, $item );
				array_push( $out, ...self::compare( $child, self::map( $a[ $i ] ) ?? array(), self::map( $row ) ?? array(), $part, $key, $at . '.' . $i . '.' ) );
			}
			return $out;
		}
		$rest = $ids_b;
		foreach ( $ids_a as $i => $one ) {
			$hit = array_search( $one, $rest, true );
			if ( false !== $hit ) {
				unset( $rest[ $hit ] );
				unset( $ids_a[ $i ] );
			}
		}
		foreach ( array_keys( $ids_a ) as $i ) {
			/* translators: 1: name of a section, 2: what an item is called ("Card"), 3: its title. */
			$out[] = self::change( 'update', $key, $at . '.' . $i, sprintf( __( '%1$s: %2$s “%3$s” was removed or changed', 'flx-blocks' ), $label, $item, self::short( $a[ $i ] ) ), self::short( $a[ $i ] ), '' );
		}
		foreach ( array_keys( $rest ) as $i ) {
			/* translators: 1: name of a section, 2: what an item is called ("Card"), 3: its title. */
			$out[] = self::change( 'update', $key, $at . '.' . $i, sprintf( __( '%1$s: %2$s “%3$s” was added', 'flx-blocks' ), $label, $item, self::short( $b[ $i ] ) ), '', self::short( $b[ $i ] ) );
		}
		return $out;
	}

	/**
	 * A line of the list of changes.
	 *
	 * @param string $kind    add, update, move or remove.
	 * @param string $key     Section.
	 * @param string $path    Field.
	 * @param string $message Words.
	 * @param string $before  Old value, short.
	 * @param string $after   New value, short.
	 * @return Change
	 */
	private static function change( string $kind, string $key, string $path, string $message, string $before, string $after ): array {
		return array(
			'kind'    => $kind,
			'key'     => $key,
			'path'    => $path,
			'message' => $message,
			'before'  => $before,
			'after'   => $after,
		);
	}

	/**
	 * What people call a section: its heading, else its type.
	 *
	 * @param Segment $s Section.
	 */
	private static function label( array $s ): string {
		$data  = self::map( $s['attrs']['data'] ?? array() ) ?? array();
		$words = '';
		foreach ( array( 'heading', 'title', 'eyebrow' ) as $name ) {
			if ( '' === $words && isset( $data[ $name ] ) && is_scalar( $data[ $name ] ) ) {
				$words = self::cut_words( wp_strip_all_tags( (string) $data[ $name ] ), 40 );
			}
		}
		$slug = self::str( $s['attrs'], 'type' );
		$def  = FLXBK_Section_Registry::definition( $slug );
		$type = null === $def ? $slug : $def['title'];
		/* translators: 1: heading of the section, 2: kind of section ("Cards"). */
		return '' === $words ? $type : sprintf( __( '“%1$s” (%2$s)', 'flx-blocks' ), $words, $type );
	}

	/**
	 * A value in a few words.
	 *
	 * @param mixed $value Value.
	 */
	private static function short( $value ): string {
		if ( null === $value ) {
			return '';
		}
		if ( is_bool( $value ) ) {
			return $value ? __( 'on', 'flx-blocks' ) : __( 'off', 'flx-blocks' );
		}
		if ( is_scalar( $value ) ) {
			return self::cut_words( wp_strip_all_tags( str_replace( '<br>', ' ', (string) $value ) ), 80 );
		}
		if ( is_array( $value ) ) {
			foreach ( array( 'title', 'heading', 'name', 'question', 'label', 'text', 'url' ) as $name ) {
				if ( isset( $value[ $name ] ) && is_scalar( $value[ $name ] ) ) {
					return self::short( $value[ $name ] );
				}
			}
			if ( isset( $value['id'] ) && is_numeric( $value['id'] ) ) {
				return get_the_title( (int) $value['id'] );
			}
			if ( isset( $value['page'] ) && is_numeric( $value['page'] ) ) {
				return get_the_title( (int) $value['page'] );
			}
			/* translators: %d: number. */
			return array_is_list( $value ) ? sprintf( _n( '%d item', '%d items', count( $value ), 'flx-blocks' ), count( $value ) ) : self::cut_words( (string) wp_json_encode( $value ), 80 );
		}
		return '';
	}

	/** A text cut at $max characters. */
	private static function cut_words( string $text, int $max ): string {
		$text = trim( (string) preg_replace( '/\s+/u', ' ', $text ) );
		return mb_strlen( $text ) > $max ? rtrim( mb_substr( $text, 0, $max - 1 ) ) . '…' : $text;
	}

	/**
	 * Words of a section in one line.
	 *
	 * @param Segment $s Section or block.
	 */
	private static function summary_of( array $s ): string {
		if ( 'section' === $s['kind'] ) {
			$clean = FLXBK_Section_Sanitizer::attrs( $s['attrs'] );
			$html  = null === $clean ? '' : FLXBK_Section_Text::html( $clean );
		} else {
			$html = (string) preg_replace( '/<!--.*?-->/s', ' ', $s['raw'] );
		}
		return self::cut_words( html_entity_decode( wp_strip_all_tags( (string) preg_replace( '/<[^>]+>/', ' $0', $html ) ), ENT_QUOTES, 'UTF-8' ), 160 );
	}

	/**
	 * Name of a setting.
	 *
	 * @param string $name Setting.
	 */
	private static function setting_label( string $name ): string {
		return array(
			'look'   => __( 'look', 'flx-blocks' ),
			'tone'   => __( 'tone', 'flx-blocks' ),
			'pad'    => __( 'space', 'flx-blocks' ),
			'hide'   => __( 'visibility', 'flx-blocks' ),
			'anchor' => __( 'anchor', 'flx-blocks' ),
		)[ $name ] ?? $name;
	}

	/**
	 * A setting's value in words.
	 *
	 * @param string     $name  Setting.
	 * @param string     $value Value.
	 * @param Definition $def   Type.
	 */
	private static function setting_value( string $name, string $value, array $def ): string {
		if ( 'look' === $name ) {
			$label = $def['looks'][ $value ]['label'] ?? $value;
			return is_string( $label ) ? $label : $value;
		}
		if ( 'tone' === $name ) {
			return self::tone_labels()[ $value ] ?? $value;
		}
		return $value;
	}

	/**
	 * A setting as it works now (an empty one is the first choice).
	 *
	 * @param array<string,mixed> $attrs Attributes.
	 * @param string              $name  Setting.
	 * @param Definition          $def   Type.
	 */
	private static function setting( array $attrs, string $name, array $def ): string {
		$value = self::str( $attrs, $name );
		if ( 'look' === $name && ! isset( $def['looks'][ $value ] ) ) {
			return (string) array_key_first( $def['looks'] );
		}
		if ( 'tone' === $name && ! in_array( $value, $def['tones'], true ) ) {
			return $def['tones'][0] ?? '';
		}
		return 'pad' === $name && '' === $value ? 'm' : $value;
	}

	/**
	 * The page for people and AI clients.
	 *
	 * @param list<Segment> $segments Page.
	 * @return list<Item>
	 */
	private static function items( array $segments ): array {
		$out = array();
		foreach ( $segments as $s ) {
			if ( 'gap' === $s['kind'] ) {
				continue;
			}
			$type = self::str( $s['attrs'], 'type' );
			$def  = 'section' === $s['kind'] ? FLXBK_Section_Registry::definition( $type ) : null;
			$data = self::map( $s['attrs']['data'] ?? array() ) ?? array();
			$out[] = array(
				'kind'    => $s['kind'],
				'index'   => count( $out ),
				'key'     => $s['key'],
				'name'    => $s['name'],
				'type'    => $type,
				'title'   => 'section' === $s['kind'] ? self::label( $s ) : $s['name'],
				'known'   => 'block' === $s['kind'] || null !== $def,
				'look'    => null === $def ? self::str( $s['attrs'], 'look' ) : self::setting( $s['attrs'], 'look', $def ),
				'tone'    => null === $def ? self::str( $s['attrs'], 'tone' ) : self::setting( $s['attrs'], 'tone', $def ),
				'pad'     => 'section' === $s['kind'] && '' === self::str( $s['attrs'], 'pad' ) ? 'm' : self::str( $s['attrs'], 'pad' ),
				'hide'    => self::str( $s['attrs'], 'hide' ),
				'anchor'  => self::str( $s['attrs'], 'anchor' ),
				'data'    => null === $def ? $data : FLXBK_Section_Sanitizer::data( $def['fields'], $data ),
				'summary' => self::summary_of( $s ),
			);
		}
		return $out;
	}

	/* ---------- Small helpers ---------- */

	/**
	 * What the person should know before writing.
	 *
	 * @param WP_Post $post Page.
	 * @return list<string>
	 */
	private static function warnings( WP_Post $post ): array {
		$out  = array();
		$lock = get_post_meta( $post->ID, '_edit_lock', true );
		$lock = is_string( $lock ) ? explode( ':', $lock ) : array();
		if ( isset( $lock[1] ) && (int) $lock[0] > time() - 150 && get_current_user_id() !== (int) $lock[1] ) {
			$user = get_userdata( (int) $lock[1] );
			/* translators: %s: name of a person. */
			$out[] = sprintf( __( '%s has this page open in the editor now. Saving there will not take in this change.', 'flx-blocks' ), $user ? $user->display_name : __( 'Somebody', 'flx-blocks' ) );
		}
		return $out;
	}

	/**
	 * Makes sure the content before the change can be brought back.
	 *
	 * @param WP_Post $post Page.
	 */
	private static function keep_revision( WP_Post $post ): void {
		if ( ! wp_revisions_enabled( $post ) ) {
			return;
		}
		$last = wp_get_post_revisions( $post->ID, array( 'posts_per_page' => 1 ) );
		$last = reset( $last );
		if ( ! $last instanceof WP_Post || $last->post_content !== $post->post_content ) {
			_wp_put_post_revision( $post );
		}
	}

	/**
	 * problems() of the sanitizer as an error; null when there are none.
	 *
	 * @param list<array{path:string,message:string}> $rows Problems.
	 * @param string                                  $at   Path before theirs.
	 */
	private static function problems( array $rows, string $at ): ?WP_Error {
		$error = null;
		foreach ( array_slice( $rows, 0, 20 ) as $i => $row ) {
			$data = array(
				'status' => 400,
				'field'  => $at . $row['path'],
			);
			if ( null === $error ) {
				$error = new WP_Error( 'flxbk_section_invalid', $row['message'], $data );
			} else {
				$error->add( 'flxbk_section_invalid_' . $i, $row['message'], $data );
			}
		}
		return $error;
	}

	/**
	 * An error.
	 *
	 * @param string $code    Code.
	 * @param string $message Words.
	 * @param int    $status  HTTP status.
	 * @param string $field   Field.
	 */
	private static function error( string $code, string $message, int $status, string $field = '' ): WP_Error {
		$data = array( 'status' => $status );
		if ( '' !== $field ) {
			$data['field'] = $field;
		}
		return new WP_Error( 'flxbk_section_' . $code, $message, $data );
	}

	/**
	 * A text value of an array.
	 *
	 * @param array<mixed> $row Array.
	 * @param string       $key Key.
	 */
	private static function str( array $row, string $key ): string {
		$v = $row[ $key ] ?? '';
		return is_scalar( $v ) ? (string) $v : '';
	}

	/**
	 * An object or a map with text keys; null for anything else.
	 *
	 * @param mixed $value Value.
	 * @return array<string,mixed>|null
	 */
	private static function map( $value ): ?array {
		$value = is_object( $value ) ? get_object_vars( $value ) : $value;
		if ( ! is_array( $value ) || ( $value && array_is_list( $value ) ) ) {
			return null;
		}
		$out = array();
		foreach ( $value as $k => $v ) {
			$out[ (string) $k ] = $v;
		}
		return $out;
	}

	/**
	 * Fields of a list.
	 *
	 * @param mixed $value Fields.
	 * @return array<string,array<string,mixed>>
	 */
	private static function fields( $value ): array {
		$out = array();
		foreach ( is_array( $value ) ? $value : array() as $k => $f ) {
			$f = self::map( $f );
			if ( null !== $f ) {
				$out[ (string) $k ] = $f;
			}
		}
		return $out;
	}
}
