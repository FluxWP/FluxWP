<?php
/**
 * Pages of a preset that are described as sections (content[].sections): where they go on this site, what would
 * change section by section and field by field, writing them, and taking them back.
 *
 * Targets:
 *   content:page:home                 the page itself (title, template, order…)
 *   content:page:home#intro           a section
 *   content:page:home#intro:heading   a field that was changed by hand (offered, written only when forced)
 *   content:page:home#:title          the same for a value of the page itself
 *
 * What was written last is remembered as hashes in the option flxk_pages_<preset>: per page the post it went to,
 * how it was placed, its values, its sections with a hash per field, and their order. That is how an update knows
 * which field a person changed.
 *
 * Permission checks stay with the caller (flxk_cap()).
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/importers.php';

/**
 * @phpstan-import-type SectionAttrs from FLXK_Section_Merge
 * @phpstan-import-type FieldDiff from FLXK_Section_Merge
 * @phpstan-type SectionRecord array{key:string,type:string,leaves:array<string,string>}
 * @phpstan-type PageRecord array{id:int,mode:string,shell:bool,head:array<string,array{string,string}>,sections:array<string,SectionRecord>,order:list<string>}
 * @phpstan-type Placement array{mode:string,id:int,record:PageRecord|null}
 * @phpstan-type Op array<string,mixed>
 * @phpstan-type Snapshot array{row:array<string,string>,template:string,image:int}
 */
final class FLXK_Sections_Service {

	/** How a page can be placed. "update": the preset has placed it before. */
	public const MODES = array( 'new', 'append', 'replace', 'skip', 'update' );

	/** Columns of a post that are put back on undo. */
	private const COLUMNS = array( 'post_title', 'post_name', 'post_content', 'post_excerpt', 'post_status', 'post_parent', 'post_date', 'post_date_gmt', 'post_modified', 'post_modified_gmt', 'post_mime_type' );

	/** Values of a page the preset may set: item field => column. */
	private const HEAD = array(
		'title'    => 'post_title',
		'slug'     => 'post_name',
		'excerpt'  => 'post_excerpt',
		'status'   => 'post_status',
		'parent'   => 'post_parent',
		'template' => '',
		'image'    => '',
	);

	/* ---------- Records ---------- */

	/**
	 * Does this content item describe its page as sections?
	 *
	 * @param array<mixed> $item Content item.
	 */
	public static function handles( array $item ): bool {
		return isset( $item['sections'] ) && in_array( $item['type'] ?? null, array( 'page', 'post' ), true );
	}

	/**
	 * What a preset wrote into pages, by "type:key".
	 *
	 * @return array<string,PageRecord>
	 */
	public static function records( string $preset ): array {
		$out = array();
		foreach ( FLXK_Val::arr( get_option( 'flxk_pages_' . $preset, array() ) ) as $ref => $r ) {
			$out[ $ref ] = self::record_shape( FLXK_Val::arr( $r ) );
		}
		return $out;
	}

	/**
	 * @param array<string,mixed> $r Stored record.
	 * @return PageRecord
	 */
	private static function record_shape( array $r ): array {
		$head = array();
		foreach ( FLXK_Val::arr( $r['head'] ?? array() ) as $k => $pair ) {
			$pair       = FLXK_Val::strings( $pair );
			$head[ $k ] = array( $pair[0] ?? '', $pair[1] ?? '' );
		}
		$sections = array();
		foreach ( FLXK_Val::arr( $r['sections'] ?? array() ) as $k => $s ) {
			$s              = FLXK_Val::arr( $s );
			$sections[ $k ] = array(
				'key'    => FLXK_Val::str( $s['key'] ?? null, $k ),
				'type'   => FLXK_Val::str( $s['type'] ?? '' ),
				'leaves' => array_map( static fn( $h ): string => FLXK_Val::str( $h ), FLXK_Val::arr( $s['leaves'] ?? array() ) ),
			);
		}
		return array(
			'id'       => FLXK_Val::int( $r['id'] ?? 0 ),
			'mode'     => FLXK_Val::str( $r['mode'] ?? 'new', 'new' ),
			'shell'    => FLXK_Val::bool( $r['shell'] ?? false ),
			'head'     => $head,
			'sections' => $sections,
			'order'    => FLXK_Val::strings( $r['order'] ?? array() ),
		);
	}

	/**
	 * @param PageRecord|null $record Record; null forgets the page.
	 */
	public static function save_record( string $preset, string $ref, ?array $record ): void {
		$all = self::records( $preset );
		if ( null === $record ) {
			unset( $all[ $ref ] );
		} else {
			$all[ $ref ] = $record;
		}
		if ( $all ) {
			update_option( 'flxk_pages_' . $preset, $all, false );
		} else {
			delete_option( 'flxk_pages_' . $preset );
		}
	}

	/** Post a page of a preset stands for on this site (0: none). */
	private static function alive( int $id ): bool {
		$status = $id > 0 ? get_post_status( $id ) : false;
		return false !== $status && 'trash' !== $status;
	}

	/**
	 * Post ids of the placed pages, for references like "@page:about". 0 = known to be missing, so nothing else
	 * is looked up by address: the person said "make a new page" although one with this address exists.
	 *
	 * @param array<string,array{mode:string,id:int}> $pages Choices of the person, by page key.
	 * @return array<string,array<string,int>>
	 */
	public static function refs( string $preset, array $pages ): array {
		$out = array();
		foreach ( self::records( $preset ) as $ref => $r ) {
			list( $type, $key )   = explode( ':', $ref, 2 ) + array( '', '' );
			$out[ $type ][ $key ] = self::alive( $r['id'] ) ? $r['id'] : 0;
		}
		foreach ( $pages as $key => $choice ) {
			if ( 'new' === $choice['mode'] ) {
				$r                   = self::records( $preset )[ 'page:' . $key ] ?? null;
				$out['page'][ $key ] = null !== $r && $r['shell'] && self::alive( $r['id'] ) ? $r['id'] : 0;
			} elseif ( $choice['id'] > 0 ) {
				$out['page'][ $key ] = self::alive( $choice['id'] ) ? $choice['id'] : 0;
			} elseif ( 'skip' === $choice['mode'] ) {
				$out['page'][ $key ] = 0;
			}
		}
		return $out;
	}

	/* ---------- Where a page goes ---------- */

	/**
	 * Where a page of the preset goes: what the person chose, else where it went before, else a page with the same
	 * key or address.
	 *
	 * @param array<string,mixed> $item Content item, resolved.
	 * @param array<string,mixed> $st   State of the preset.
	 * @param array<string,mixed> $opts Plan options: pages, mode, whole.
	 * @return Placement
	 */
	public static function placement( string $preset, array $item, array $st, array $opts ): array {
		$type   = FLXK_Val::str( $item['type'] ?? 'page', 'page' );
		$key    = FLXK_Val::str( $item['key'] ?? '' );
		$record = self::records( $preset )[ $type . ':' . $key ] ?? null;
		$choice = 'page' === $type ? FLXK_Val::arr( FLXK_Val::arr( $opts['pages'] ?? array() )[ $key ] ?? array() ) : array();
		$mode   = FLXK_Val::str( $choice['mode'] ?? '' );
		$id     = FLXK_Val::int( $choice['id'] ?? 0 );
		if ( null !== $record && $record['shell'] && self::alive( $record['id'] ) ) {
			return array( 'mode' => 'new', 'id' => $record['id'], 'record' => $record );
		}
		if ( 'skip' === $mode ) {
			return array( 'mode' => 'skip', 'id' => $id, 'record' => $record );
		}
		if ( 'new' === $mode ) {
			return array( 'mode' => 'new', 'id' => 0, 'record' => null );
		}
		if ( in_array( $mode, array( 'append', 'replace' ), true ) && self::alive( $id ) ) {
			$placed = null !== $record && $record['id'] === $id && $record['sections'];
			return array( 'mode' => $placed && 'append' === $mode ? 'update' : $mode, 'id' => $id, 'record' => $placed ? $record : null );
		}
		if ( null !== $record && 'skip' === $record['mode'] && 'update' !== $mode ) {
			return array( 'mode' => 'skip', 'id' => $record['id'], 'record' => $record );
		}
		if ( null !== $record && $record['sections'] ) {
			return array( 'mode' => self::alive( $record['id'] ) ? 'update' : 'gone', 'id' => self::alive( $record['id'] ) ? $record['id'] : 0, 'record' => $record );
		}
		$id = self::find( $item );
		if ( ! $id ) {
			return array( 'mode' => 'new', 'id' => 0, 'record' => null );
		}
		if ( FLXK_SITE === $preset ) {
			return array( 'mode' => 'patch', 'id' => $id, 'record' => null );
		}
		// A page this preset wrote as one block of HTML before it had sections.
		$owned = FLXK_Val::str( FLXK_Val::arr( $st['owned'] ?? array() )[ 'content:' . $type . ':' . $key ] ?? '' );
		if ( '' !== $owned ) {
			return array( 'mode' => FLXK_Val::str( flxk_target_hash( 'content:' . $type . ':' . $key ) ) === $owned ? 'replace' : 'manual', 'id' => $id, 'record' => null );
		}
		$filled = '' !== trim( FLXK_Val::str( get_post_field( 'post_content', $id, 'raw' ) ) );
		if ( $filled && empty( $opts['whole'] ) ) {
			// An update of the preset, and the page is the site's own: nobody chose to give it up.
			return array( 'mode' => 'manual', 'id' => $id, 'record' => null );
		}
		return array( 'mode' => $filled && 'fill' === ( $opts['mode'] ?? '' ) ? 'skip' : 'replace', 'id' => $id, 'record' => null );
	}

	/**
	 * Page with the item's key or address.
	 *
	 * @param array<string,mixed> $item Content item.
	 */
	private static function find( array $item ): int {
		$type = 'post' === ( $item['type'] ?? '' ) ? 'post' : 'page';
		$type = FLXK_Val::str( $item['post_type'] ?? '' ) !== '' ? sanitize_key( FLXK_Val::str( $item['post_type'] ) ) : $type;
		$key  = FLXK_Val::str( $item['key'] ?? '' );
		$id   = FLXK_Val::int( flxk_find_by_key( $type, $key ) );
		if ( ! $id ) {
			$post = get_page_by_path( FLXK_Val::str( $item['slug'] ?? $key ), OBJECT, $type );
			$id   = $post instanceof WP_Post ? $post->ID : 0;
		}
		return $id;
	}

	/**
	 * A draft nobody published, at the address of a preset page: WordPress makes one for the privacy policy on every
	 * new site. The preset takes it over whole; with its content alone the page would stay a draft.
	 */
	private static function unused_draft( int $id ): bool {
		return in_array( get_post_status( $id ), array( 'draft', 'auto-draft' ), true ) && '' === FLXK_Val::str( get_post_meta( $id, '_flxk_key', true ) );
	}

	/* ---------- Plan ---------- */

	/**
	 * What applying a page of the preset would do: one entry for the page, then its sections and the fields that
	 * were changed by hand. Writes nothing.
	 *
	 * @param array<string,mixed> $item Content item as in the preset.
	 * @param array<string,mixed> $ctx  Engine context (references, profile).
	 * @param array<string,mixed> $st   State of the preset.
	 * @param array<string,mixed> $opts mode, force, pages, whole.
	 * @return array{ops:list<Op>,warnings:list<string>}
	 */
	public static function plan( string $preset, array $item, array &$ctx, array $st, array $opts ): array {
		$type   = FLXK_Val::str( $item['type'] ?? 'page', 'page' );
		$key    = FLXK_Val::str( $item['key'] ?? '' );
		$target = 'content:' . $type . ':' . $key;
		$force  = static fn( string $t ): bool => ! empty( $opts['force'] ) && ( true === $opts['force'] || in_array( $t, (array) $opts['force'], true ) );
		$head   = self::head( $item, $ctx );
		$warn   = array();
		$page   = array(
			'target'  => $target,
			'section' => 'content',
			'type'    => $type,
			'key'     => $key,
			'id'      => 0,
			'item'    => $item,
			'label'   => 'post' === $type ? __( 'Post', 'flx-setup' ) : __( 'Page', 'flx-setup' ),
			'page'    => true,
			'place'   => 'new',
			'head'    => array(),
			'old'     => null,
			'new'     => array(
				'title'   => $head['title'] ?? '',
				'slug'    => $head['slug'] ?? $key,
				'content' => '',
			),
			'status'  => 'keep',
			'apply'   => false,
		);
		$other = FLXK_Val::strings( flxk_owner_of( $target, $preset ) )[0] ?? '';
		if ( '' !== $other ) {
			$page['conflict'] = $other;
		}
		if ( ! FLXK_Section_Merge::ready() ) {
			/* translators: %s: page */
			$warn[] = sprintf( __( '%s: its sections need Flux Blocks, which is not active; the page was left out.', 'flx-setup' ), FLXK_Val::str( $item['title'] ?? null, $key ) );
			return array( 'ops' => array( $page ), 'warnings' => $warn );
		}
		$place  = self::placement( $preset, $item, $st, $opts );
		$mode   = $place['mode'];
		$id     = $place['id'];
		$record = $place['record'];
		if ( in_array( $mode, array( 'gone', 'manual' ), true ) && $force( $target ) ) {
			$mode = 'gone' === $mode ? 'new' : 'replace';
			if ( 'new' === $mode ) {
				$record = null;
			}
		}
		$page['place'] = $mode;
		$page['id']    = $id;
		$content       = '';
		if ( $id ) {
			$post = get_post( $id );
			if ( $post instanceof WP_Post ) {
				$content     = $post->post_content;
				$page['old'] = array(
					'title'   => $post->post_title,
					'slug'    => $post->post_name,
					'content' => $post->post_content,
				);
			}
		}
		if ( in_array( $mode, array( 'skip', 'gone', 'manual' ), true ) ) {
			$page['status'] = 'skip' === $mode ? 'keep' : 'manual';
			return array( 'ops' => array( $page ), 'warnings' => array() );
		}

		$ops   = array();
		$fresh = in_array( $mode, array( 'new', 'replace' ), true );
		if ( 'new' === $mode ) {
			$page['status'] = 'add';
			$page['old']    = null;
			$page['head']   = $head;
		} elseif ( 'replace' === $mode ) {
			$page['status'] = 'change';
			$page['claim']  = self::unused_draft( $id ) && ! isset( FLXK_Val::arr( $opts['pages'] ?? array() )[ $key ] );
			$page['head']   = $page['claim'] ? $head : array_intersect_key( $head, array( 'template' => 1 ) );
			$page['new']    = array_merge( FLXK_Val::arr( $page['old'] ), array( 'content' => '' ) );
		} else {
			$page['status'] = 'same';
			$page['new']    = $page['old'];
			if ( null !== $record && in_array( $record['mode'], array( 'new', 'replace' ), true ) || 'patch' === $mode ) {
				$given = 'patch' === $mode || 'replace' !== ( $record['mode'] ?? '' ) ? $head : array_intersect_key( $head, array( 'template' => 1 ) );
				foreach ( self::head_plan( $target, $page, $given, $record, $force, 'patch' === $mode ) as $row ) {
					$ops[] = $row;
				}
			}
		}

		$on_page = $fresh ? array() : FLXK_Section_Merge::sections( $content );
		$whole   = ! empty( $opts['whole'] );
		$written = $fresh || null === $record ? array() : $record['sections'];
		$taken   = array_fill_keys( array_keys( $on_page ), true );
		$wanted  = array();
		$rows    = FLXK_Val::rows( $item['sections'] ?? array() );
		foreach ( $rows as $n => $row ) {
			$sec     = FLXK_Val::str( $row['key'] ?? '' );
			$key_now = $written[ $sec ]['key'] ?? $sec;
			if ( ! isset( $written[ $sec ] ) && 'append' === $mode && isset( $taken[ $sec ] ) ) {
				for ( $i = 2; isset( $taken[ $sec . '-' . $i ] ); $i++ ) {
					continue;
				}
				$key_now = $sec . '-' . $i;
			}
			$taken[ $key_now ] = true;
			$wanted[ $sec ]    = $key_now;
			$rows[ $n ]['key'] = $sec;
		}
		foreach ( $rows as $n => $row ) {
			$sec    = FLXK_Val::str( $row['key'] );
			$before = array_reverse( array_slice( array_values( $wanted ), 0, $n ) );
			$after  = array_slice( array_values( $wanted ), $n + 1 );
			$got    = self::section_plan( $target, $sec, $wanted[ $sec ], $row, $on_page[ $wanted[ $sec ] ] ?? null, $written[ $sec ] ?? null, $ctx, $mode, $whole, $force );
			foreach ( $got['ops'] as $op ) {
				$op['near'] = array( 'after' => $before, 'before' => $after );
				$ops[]      = $op + array(
					'section' => 'content',
					'type'    => $type,
					'key'     => $key,
					'id'      => $id,
					'part'    => $sec,
				);
			}
			array_push( $warn, ...$got['warnings'] );
		}
		// Sections of an earlier version that the new one no longer has.
		foreach ( $whole ? array_diff_key( $written, $wanted ) : array() as $sec => $was ) {
			$now = $on_page[ $was['key'] ] ?? null;
			if ( null !== $now ) {
				$ops[] = self::remove_op( $target, (string) $sec, $was, $now, $force ) + array(
					'section' => 'content',
					'type'    => $type,
					'key'     => $key,
					'id'      => $id,
				);
			}
		}
		$order = 'update' === $mode && $whole && null !== $record ? self::order_plan( $target, $on_page, $record, $wanted, $force ) : null;
		if ( null !== $order ) {
			$ops[] = $order + array(
				'section' => 'content',
				'type'    => $type,
				'key'     => $key,
				'id'      => $id,
			);
		}
		foreach ( $ops as $op ) {
			if ( ! empty( $op['apply'] ) && 'same' === $page['status'] ) {
				$page['status'] = 'change';
			}
		}
		$page['apply'] = in_array( $page['status'], array( 'add', 'change' ), true );
		$built         = self::compose( $content, $page, array_values( array_filter( $ops, static fn( array $op ): bool => ! empty( $op['apply'] ) ) ) );
		$page['new']   = array_merge( FLXK_Val::arr( $page['new'] ), array( 'content' => $built['content'] ) );
		foreach ( $built['errors'] as $t => $message ) {
			$warn[] = $message;
			foreach ( $ops as $i => $op ) {
				if ( $op['target'] === $t ) {
					$ops[ $i ]['apply']  = false;
					$ops[ $i ]['status'] = 'keep';
				}
			}
		}
		$title = FLXK_Val::arr( $page['head'] )['title'] ?? null;
		if ( $id && null !== $title ) {
			$page['new'] = array_merge( $page['new'], array( 'title' => $title ) );
		}
		return array(
			'ops'      => array_merge( array( $page ), $ops ),
			'warnings' => array_values( array_unique( $warn ) ),
		);
	}

	/**
	 * Values of the page itself that the item gives, references resolved. What cannot be resolved is left out.
	 *
	 * @param array<string,mixed> $item Content item.
	 * @param array<string,mixed> $ctx  Engine context.
	 * @return array<string,string>
	 */
	private static function head( array $item, array &$ctx ): array {
		$out = array();
		foreach ( array_keys( self::HEAD ) as $name ) {
			if ( ! isset( $item[ $name ] ) || ! is_scalar( $item[ $name ] ) ) {
				continue;
			}
			$pending = array();
			$value   = self::resolve( $item[ $name ], $ctx, $pending, '' );
			if ( null !== $value && is_scalar( $value ) ) {
				$out[ $name ] = (string) $value;
			}
		}
		return $out;
	}

	/** A value of the page itself as it is now. */
	private static function head_now( int $id, string $name ): string {
		if ( 'template' === $name ) {
			return FLXK_Val::str( get_page_template_slug( $id ) );
		}
		if ( 'image' === $name ) {
			return (string) FLXK_Val::int( get_post_thumbnail_id( $id ) );
		}
		$column = self::HEAD[ $name ] ?? '';
		return '' === $column ? '' : FLXK_Val::str( get_post_field( $column, $id, 'raw' ) );
	}

	/**
	 * Values of a page that is already placed: what changes goes into $page['head'], what a person changed comes
	 * back as entries of its own.
	 *
	 * @param Op                     $page   Entry of the page.
	 * @param array<string,string>   $given  Values of the preset.
	 * @param PageRecord|null        $record What was written last.
	 * @param callable(string): bool $force  Forced targets.
	 * @return list<Op>
	 */
	private static function head_plan( string $target, array &$page, array $given, ?array $record, callable $force, bool $patch ): array {
		$id     = FLXK_Val::int( $page['id'] ?? 0 );
		$out    = array();
		$head   = array();
		$labels = array(
			'title'    => __( 'Title', 'flx-setup' ),
			'slug'     => __( 'Address', 'flx-setup' ),
			'excerpt'  => __( 'Summary', 'flx-setup' ),
			'status'   => __( 'Status', 'flx-setup' ),
			'parent'   => __( 'Parent page', 'flx-setup' ),
			'template' => __( 'Page layout', 'flx-setup' ),
			'image'    => __( 'Featured image', 'flx-setup' ),
		);
		foreach ( $given as $name => $new ) {
			$now               = self::head_now( $id, $name );
			list( $was, $say ) = $record['head'][ $name ] ?? array( '', '' );
			$hash              = FLXK_Section_Merge::hash( $now );
			if ( $now === $new || ( $hash === $was && FLXK_Section_Merge::hash( $new ) === $say ) ) {
				continue; // The same, or WordPress stored it in its own way ("contact-2") and the preset did not change.
			}
			$t = $target . '#:' . $name;
			if ( $patch || '' === $was || $hash === $was || $force( $t ) ) {
				if ( ! $patch && '' === $was && '' !== $now ) {
					continue; // The person filled it in; the preset did not have it before.
				}
				$head[ $name ]  = $new;
				$page['status'] = 'change';
				continue;
			}
			$out[] = array(
				'target'     => $t,
				'part'       => '',
				'part_label' => $labels[ $name ],
				'old'        => $now,
				'new'        => $new,
				'status'     => 'manual',
				'apply'      => false,
				'section'    => 'content',
				'type'       => FLXK_Val::str( $page['type'] ?? '' ),
				'key'        => FLXK_Val::str( $page['key'] ?? '' ),
				'id'         => $id,
			);
		}
		$page['head'] = $head;
		return $out;
	}

	/**
	 * One section.
	 *
	 * @param string                    $sec     Key in the preset.
	 * @param string                    $key     Key on the page.
	 * @param array<string,mixed>       $row     Section of the preset.
	 * @param array<string,mixed>|null  $now     Attributes on the page.
	 * @param SectionRecord|null        $was     What was written last.
	 * @param array<string,mixed>       $ctx     Engine context.
	 * @param string                    $mode    Placement.
	 * @param bool                      $whole   The preset describes the whole page.
	 * @param callable(string): bool    $force   Forced targets.
	 * @return array{ops:list<Op>,warnings:list<string>}
	 */
	private static function section_plan( string $target, string $sec, string $key, array $row, ?array $now, ?array $was, array &$ctx, string $mode, bool $whole, callable $force ): array {
		$at     = $target . '#' . $sec;
		$type   = FLXK_Val::str( $row['type'] ?? ( $now['type'] ?? '' ) );
		$fields = FLXK_Section_Merge::fields( $type );
		$none   = static fn( string $text ): array => array( 'ops' => array(), 'warnings' => array( $target . ' · ' . $sec . ': ' . $text ) );
		if ( ! empty( $row['remove'] ) ) {
			if ( null === $now ) {
				return array( 'ops' => array(), 'warnings' => array() );
			}
			return array( 'ops' => array( self::remove_op( $target, $sec, $was ?? array( 'key' => $key, 'type' => '', 'leaves' => array() ), $now, $force, 'patch' === $mode ) ), 'warnings' => array() );
		}
		$def = FLXBK_Section_Registry::definition( $type );
		if ( ! $fields || null === $def ) {
			/* translators: %s: section type */
			return $none( sprintf( __( 'the section type "%s" does not exist on this site, skipped.', 'flx-setup' ), $type ) );
		}
		$warn    = '' === $def['requires'] ? array() : array( $target . ' · ' . $sec . ': ' . $def['requires'] );
		$pending = array();
		$data    = self::resolve( FLXK_Val::arr( $row['data'] ?? array() ), $ctx, $pending, '' );
		$data    = FLXK_Val::arr( $data );
		$partial = null !== $now && ( 'patch' === $mode || ! $whole );
		$paths   = array_filter( array_keys( $data ), static fn( string $p ): bool => ! str_contains( $p, '.' ) );
		$bad     = FLXBK_Section_Sanitizer::problems( $fields, array_intersect_key( $data, array_flip( $paths ) ), $partial );
		$bad     = array_values( array_filter( $bad, static fn( array $b ): bool => ! isset( $pending[ $b['path'] ] ) ) );
		if ( $bad ) {
			return $none( $bad[0]['path'] . ': ' . $bad[0]['message'] );
		}
		$given = array_intersect_key( $row, array_flip( FLXK_Section_Merge::SETTINGS ) );
		$new   = FLXK_Section_Merge::clean( array( 'type' => $type, 'data' => $data ) + $given );
		if ( null === $new ) {
			return $none( __( 'cannot be read, skipped.', 'flx-setup' ) );
		}
		$add  = array( 'op' => 'add', 'key' => $key, 'type' => $type, 'data' => $data ) + $given;
		$base = array(
			'target'     => $at,
			'part'       => $sec,
			'part_label' => FLXK_Section_Merge::title( $new ),
			'on_page'    => $key,
		);

		if ( null === $now ) {
			$gone = null !== $was;
			return array(
				'ops'      => array(
					$base + array(
						'old'    => null,
						'new'    => FLXK_Section_Merge::text( $new ),
						'status' => $gone && ! $force( $at ) ? 'manual' : 'add',
						'apply'  => ! $gone || $force( $at ),
						'gone'   => $gone,
						'do'     => array( $add ),
					),
				),
				'warnings' => $warn,
			);
		}
		$cur = FLXK_Section_Merge::clean( $now );
		if ( null === $cur ) {
			return $none( __( 'the section on the page belongs to a plugin that is off, skipped.', 'flx-setup' ) );
		}
		$base['part_label'] = FLXK_Section_Merge::title( $cur );
		if ( $cur['type'] !== $type ) {
			$free = null !== $was && empty( $now['_inner'] ) && self::untouched( $was, $cur ) || $force( $at );
			return array(
				'ops'      => array(
					$base + array(
						'old'    => FLXK_Section_Merge::text( $cur ),
						'new'    => FLXK_Section_Merge::text( $new ),
						'status' => $free ? 'change' : 'manual',
						'apply'  => $free,
						'do'     => array( array( 'op' => 'swap', 'key' => $key ), $add ),
					),
				),
				'warnings' => $warn,
			);
		}
		if ( 'patch' === $mode ) {
			return self::patch_section( $base, $key, $row, $data, $given, $now, $warn );
		}
		if ( null === $was ) {
			// The page has a section with this key that the preset did not write: it belongs to the person.
			$was = array( 'key' => $key, 'type' => $type, 'leaves' => array() );
		}
		$skip = $whole ? array() : array_values( array_diff( FLXK_Section_Merge::SETTINGS, array_keys( $given ) ) );
		$m    = FLXK_Section_Merge::merge( $was['leaves'], $cur, $new, $whole, $pending, $skip, static fn( string $path ): bool => $force( $at ) );
		$ops  = array();
		if ( $m['changed'] ) {
			$do = array( 'op' => 'update', 'key' => $key ) + $m['settings'];
			if ( $m['set'] ) {
				$do['data'] = $m['set'];
			}
			$ops[] = $base + array(
				'old'    => FLXK_Section_Merge::lines( $type, $m['changed'], 'old' ),
				'new'    => FLXK_Section_Merge::lines( $type, $m['changed'], 'new' ),
				'status' => 'change',
				'apply'  => true,
				'kept'   => array_map( 'strval', array_keys( $m['kept'] ) ),
				'do'     => array( $do ),
			);
		} else {
			$ops[] = $base + array(
				'old'    => FLXK_Section_Merge::text( $cur ),
				'new'    => FLXK_Section_Merge::text( $cur ),
				'status' => 'same',
				'apply'  => false,
				'kept'   => array_map( 'strval', array_keys( $m['kept'] ) ),
			);
		}
		foreach ( $m['kept'] as $path => $diff ) {
			$ops[] = array(
				'target'     => $at . ':' . $path,
				'part'       => $sec,
				'leaf'       => (string) $path,
				'part_label' => $base['part_label'] . ' · ' . FLXK_Section_Merge::path_label( $type, (string) $path ),
				'on_page'    => $key,
				'old'        => FLXK_Section_Merge::say( $type, (string) $path, $diff['old'] ),
				'new'        => FLXK_Section_Merge::say( $type, (string) $path, $diff['new'] ),
				'status'     => $force( $at . ':' . $path ) ? 'change' : 'manual',
				'apply'      => $force( $at . ':' . $path ),
				'do'         => array( array( 'op' => 'set', 'key' => $key, 'path' => (string) $path, 'value' => $diff['new'] ) ),
			);
		}
		return array( 'ops' => $ops, 'warnings' => $warn );
	}

	/**
	 * A patch names the fields it changes; the rest of the section stays as it is.
	 *
	 * @param Op                  $base  Entry so far.
	 * @param array<string,mixed> $row   Section of the patch.
	 * @param array<string,mixed> $data  Its data, resolved.
	 * @param array<string,mixed> $given Its settings.
	 * @param array<string,mixed> $now   Attributes on the page.
	 * @param list<string>        $warn  Warnings so far.
	 * @return array{ops:list<Op>,warnings:list<string>}
	 */
	private static function patch_section( array $base, string $key, array $row, array $data, array $given, array $now, array $warn ): array {
		foreach ( FLXK_Val::arr( $row['data'] ?? array() ) as $name => $v ) {
			if ( null === $v ) {
				$data[ $name ] = null; // null clears a field.
			}
		}
		$do = array( 'op' => 'update', 'key' => $key ) + $given;
		if ( $data ) {
			$do['data'] = $data;
		}
		$one = FLXBK_Section_Service::apply( FLXBK_Section_Block::comment( array( 'key' => $key ) + array_diff_key( $now, array( '_inner' => 1 ) ) ), array( $do ) );
		if ( $one instanceof WP_Error ) {
			$warn[] = FLXK_Val::str( $base['target'] ?? '' ) . ': ' . $one->get_error_message();
			return array( 'ops' => array(), 'warnings' => $warn );
		}
		$old = array();
		$new = array();
		foreach ( $one['changes'] as $c ) {
			$label = FLXK_Section_Merge::path_label( FLXK_Val::str( $now['type'] ?? '' ), in_array( $c['path'], FLXK_Section_Merge::SETTINGS, true ) ? '@' . $c['path'] : $c['path'] );
			$old[] = $label . ': ' . $c['before'];
			$new[] = $label . ': ' . $c['after'];
		}
		return array(
			'ops'      => array(
				$base + array(
					'old'    => implode( "\n", $old ),
					'new'    => implode( "\n", $new ),
					'status' => $one['changes'] ? 'change' : 'same',
					'apply'  => (bool) $one['changes'],
					'do'     => array( $do ),
				),
			),
			'warnings' => $warn,
		);
	}

	/**
	 * Nobody changed the section since it was written.
	 *
	 * @param SectionRecord $was What was written last.
	 * @param SectionAttrs  $cur On the page.
	 */
	private static function untouched( array $was, array $cur ): bool {
		$now = FLXK_Section_Merge::leaves( $cur );
		ksort( $now );
		$old = $was['leaves'];
		ksort( $old );
		return $now === $old;
	}

	/**
	 * A section that goes away.
	 *
	 * @param SectionRecord          $was   What was written last.
	 * @param array<string,mixed>    $now   On the page.
	 * @param callable(string): bool $force Forced targets.
	 * @param bool                   $asked The person asked for exactly this (a patch).
	 * @return Op
	 */
	private static function remove_op( string $target, string $sec, array $was, array $now, callable $force, bool $asked = false ): array {
		$cur  = FLXK_Section_Merge::clean( $now );
		$free = $asked || ( null !== $cur && empty( $now['_inner'] ) && self::untouched( $was, $cur ) ) || $force( $target . '#' . $sec );
		return array(
			'target'     => $target . '#' . $sec,
			'part'       => $sec,
			'part_label' => FLXK_Section_Merge::title( $now ),
			'on_page'    => $was['key'],
			'old'        => FLXK_Section_Merge::text( $now ),
			'new'        => null,
			'status'     => $free ? 'change' : 'manual',
			'apply'      => $free,
			'removed'    => true,
			'do'         => array( array( 'op' => 'remove', 'key' => $was['key'] ) ),
		);
	}

	/**
	 * The order of the sections: follows the preset only while nobody moved them.
	 *
	 * @param array<string,array<string,mixed>> $on_page Sections on the page.
	 * @param PageRecord                        $record  What was written last.
	 * @param array<string,string>              $wanted  Preset key => key on the page, in the wanted order.
	 * @param callable(string): bool            $force   Forced targets.
	 * @return Op|null
	 */
	private static function order_plan( string $target, array $on_page, array $record, array $wanted, callable $force ): ?array {
		$shared = array();
		foreach ( $record['order'] as $sec ) {
			if ( isset( $wanted[ $sec ], $record['sections'][ $sec ] ) && isset( $on_page[ $wanted[ $sec ] ] ) ) {
				$shared[] = $wanted[ $sec ];
			}
		}
		$now  = array_values( array_intersect( array_map( 'strval', array_keys( $on_page ) ), $shared ) );
		$want = array_values( array_intersect( array_values( $wanted ), $shared ) );
		if ( $now === $want || $want === $shared ) {
			return null;
		}
		$t     = $target . '#:order';
		$free  = $now === $shared || $force( $t );
		$names = static fn( array $keys ): string => implode( "\n", array_map( static fn( $k ): string => FLXK_Section_Merge::title( $on_page[ FLXK_Val::str( $k ) ] ?? array() ), $keys ) );
		return array(
			'target'     => $t,
			'part'       => '',
			'part_label' => __( 'Order of the sections', 'flx-setup' ),
			'old'        => $names( $now ),
			'new'        => $names( $want ),
			'status'     => $free ? 'change' : 'manual',
			'apply'      => $free,
			'order'      => array_values( $wanted ),
		);
	}

	/**
	 * Resolves placeholders in a value. References that lead nowhere yet are taken out and named in $pending, so a
	 * link keeps its words and a picture is simply left out.
	 *
	 * @param mixed                $v       Value.
	 * @param array<string,mixed>  $ctx     Engine context.
	 * @param array<string,string> $pending Path => reference.
	 * @param string               $path    Where we are ("items.2.image").
	 * @return mixed Null: leave it out.
	 */
	private static function resolve( $v, array &$ctx, array &$pending, string $path ) {
		if ( is_string( $v ) ) {
			if ( preg_match( '/^@([a-z_]+):([A-Za-z0-9_\-\/]+)$/', $v, $m ) ) {
				$id = FLXK_Val::int( flxk_ref_id( $m[1], $m[2], $ctx ) );
				if ( $id ) {
					return $id;
				}
				if ( ! in_array( $m[1] . ':' . $m[2], FLXK_Val::strings( $ctx['skipped'] ?? array() ), true ) ) {
					$pending[ $path ] = $v;
				}
				return null;
			}
			return str_contains( $v, '{' ) ? FLXK_Val::str( flxk_resolve( $v, $ctx ) ) : $v;
		}
		if ( ! is_array( $v ) ) {
			return $v;
		}
		$list = array_is_list( $v );
		$out  = array();
		foreach ( $v as $k => $x ) {
			// "id" and "page" belong to one value (a picture, a link): report the value, not its part.
			$part = is_string( $k ) && in_array( $k, array( 'id', 'page', 'url', 'alt', 'label' ), true ) && '' !== $path && ! ctype_digit( (string) substr( (string) strrchr( '.' . $path, '.' ), 1 ) );
			$r    = self::resolve( $x, $ctx, $pending, $part ? $path : ( '' === $path ? (string) $k : $path . '.' . $k ) );
			if ( null === $r && null !== $x ) {
				if ( 'id' === $k ) {
					return null;
				}
				if ( 'page' === $k && $part && isset( $pending[ $path ] ) && ! isset( $v['label'] ) ) {
					$out['label'] = substr( FLXK_Val::str( $x ), (int) strpos( FLXK_Val::str( $x ), ':' ) + 1 ); // Until the page is there.
				}
				continue;
			}
			$out[ $k ] = $r;
		}
		if ( ! $out && $v ) {
			return null;
		}
		return $list ? array_values( $out ) : $out;
	}

	/* ---------- Build ---------- */

	/**
	 * Content of a page with the chosen entries carried out.
	 *
	 * @param string    $content Content now.
	 * @param Op        $page    Entry of the page.
	 * @param list<Op>  $ops     Chosen entries.
	 * @return array{content:string,errors:array<string,string>}
	 */
	public static function compose( string $content, array $page, array $ops ): array {
		if ( in_array( $page['place'] ?? null, array( 'new', 'replace' ), true ) ) {
			$content = '';
		}
		$errors = array();
		foreach ( $ops as $op ) {
			$todo = FLXK_Val::rows( $op['do'] ?? array() );
			if ( isset( $op['order'] ) ) {
				$there = array_keys( FLXK_Section_Merge::sections( $content ) );
				$order = array_values( array_intersect( FLXK_Val::strings( $op['order'] ), array_map( 'strval', $there ) ) );
				foreach ( $order as $i => $key ) {
					if ( $i ) {
						$todo[] = array( 'op' => 'move', 'key' => $key, 'after' => $order[ $i - 1 ] );
					}
				}
			}
			if ( ! $todo ) {
				continue;
			}
			$at    = null;
			$steps = array();
			foreach ( $todo as $do ) {
				if ( 'swap' === ( $do['op'] ?? '' ) ) {
					foreach ( FLXK_Section_Merge::parts( $content ) as $i => $part ) {
						if ( $part['key'] === $do['key'] ) {
							$at = $i;
						}
					}
					$do['op'] = 'remove';
				} elseif ( 'set' === ( $do['op'] ?? '' ) ) {
					$do = self::set_leaf( $content, $do );
				} elseif ( 'add' === ( $do['op'] ?? '' ) ) {
					$do += null !== $at ? array( 'at' => $at ) : self::beside( $content, FLXK_Val::arr( $op['near'] ?? array() ) );
				}
				$steps[] = $do;
			}
			$r = FLXBK_Section_Service::apply( $content, $steps );
			if ( $r instanceof WP_Error ) {
				$target            = FLXK_Val::str( $op['target'] ?? '' );
				$errors[ $target ] = $target . ': ' . $r->get_error_message();
				continue;
			}
			$content = $r['content'];
		}
		return array(
			'content' => trim( $content ),
			'errors'  => $errors,
		);
	}

	/**
	 * One field, or one field of a list item, as a change of its section.
	 *
	 * @param Op $set key, path, value.
	 * @return Op
	 */
	private static function set_leaf( string $content, array $set ): array {
		$key   = FLXK_Val::str( $set['key'] ?? '' );
		$path  = FLXK_Val::str( $set['path'] ?? '' );
		$value = $set['value'] ?? null;
		$do    = array( 'op' => 'update', 'key' => $key );
		if ( str_starts_with( $path, '@' ) ) {
			return $do + array( substr( $path, 1 ) => $value );
		}
		$at = explode( '.', $path );
		if ( ! isset( $at[2] ) ) {
			return $do + array( 'data' => array( $at[0] => $value ) );
		}
		$data = FLXK_Val::arr( FLXK_Section_Merge::sections( $content )[ $key ]['data'] ?? array() );
		$rows = FLXK_Val::rows( $data[ $at[0] ] ?? array() );
		$n    = (int) $at[1];
		if ( isset( $rows[ $n ] ) ) {
			$rows[ $n ][ $at[2] ] = $value;
			$rows[ $n ]           = array_filter( $rows[ $n ], static fn( $v ): bool => null !== $v );
		}
		return $do + array( 'data' => array( $at[0] => $rows ) );
	}

	/**
	 * Place of a new section: after the nearest section of the preset before it, else before the nearest after it.
	 *
	 * @param array<string,mixed> $near after: keys before it, nearest first; before: keys after it.
	 * @return array<string,string>
	 */
	private static function beside( string $content, array $near ): array {
		$there = FLXK_Section_Merge::sections( $content );
		foreach ( array_intersect_key( $near, array( 'after' => 1, 'before' => 1 ) ) as $side => $keys ) {
			foreach ( FLXK_Val::strings( $keys ) as $key ) {
				if ( isset( $there[ $key ] ) ) {
					return array( $side => $key );
				}
			}
		}
		return array( 'at' => 'end' );
	}

	/* ---------- Write ---------- */

	/**
	 * Puts empty drafts in place for the new pages of a preset, so pages can link to each other from the start.
	 * They are published when their sections are written.
	 *
	 * @param list<array<string,mixed>> $items Content items.
	 * @param array<string,mixed>       $ctx   Engine context.
	 * @param array<string,mixed>       $run   Run record.
	 * @param array<string,mixed>       $st    State of the preset.
	 * @param array<string,mixed>       $opts  Plan options.
	 */
	public static function shells( string $preset, array $items, array &$ctx, array &$run, array $st, array $opts ): void {
		if ( ! FLXK_Section_Merge::ready() ) {
			return;
		}
		foreach ( $items as $item ) {
			$ref = FLXK_Val::str( $item['type'] ?? '' ) . ':' . FLXK_Val::str( $item['key'] ?? '' );
			if ( ! self::handles( $item ) || ! self::selected( 'content:' . $ref, $opts ) ) {
				continue;
			}
			$place = self::placement( $preset, $item, $st, $opts );
			$force = ! empty( $opts['force'] ) && ( true === $opts['force'] || in_array( 'content:' . $ref, (array) $opts['force'], true ) );
			if ( $place['id'] || ! ( 'new' === $place['mode'] || ( 'gone' === $place['mode'] && $force ) ) ) {
				continue;
			}
			$head = self::head( $item, $ctx );
			$id   = self::left_behind( $ref, FLXK_Val::str( $run['id'] ?? '' ) );
			if ( ! $id ) {
				$id = wp_insert_post(
					wp_slash(
						array(
							'post_type'   => FLXK_Val::str( $item['post_type'] ?? null, 'post' === ( $item['type'] ?? '' ) ? 'post' : 'page' ),
							'post_status' => 'draft',
							'post_title'  => $head['title'] ?? FLXK_Val::str( $item['key'] ),
							'post_name'   => $head['slug'] ?? FLXK_Val::str( $item['key'] ),
							'meta_input'  => array(
								'_flxk_key' => FLXK_Val::str( $item['key'] ),
								'_flxk_run' => FLXK_Val::str( $run['id'] ?? '' ),
							),
						)
					),
					true
				);
			}
			if ( $id instanceof WP_Error ) {
				$run['errors'] = array_merge( FLXK_Val::strings( $run['errors'] ?? array() ), array( 'content:' . $ref . ': ' . $id->get_error_message() ) );
				continue;
			}
			$old = self::records( $preset )[ $ref ] ?? null;
			self::save_record(
				$preset,
				$ref,
				array( 'id' => $id, 'mode' => 'new', 'shell' => true, 'head' => array(), 'sections' => array(), 'order' => array() )
			);
			$pages                      = FLXK_Val::arr( $run['pages'] ?? array() );
			$pages[ 'content:' . $ref ] = array( 'id' => $id, 'created' => true, 'record' => $old );
			$run['pages']               = $pages;
			$refs                       = FLXK_Val::arr( $ctx['refs'] ?? array() );
			$type                       = FLXK_Val::str( $item['type'] ?? '' );
			$refs[ $type ]              = array( FLXK_Val::str( $item['key'] ) => $id ) + FLXK_Val::arr( $refs[ $type ] ?? array() );
			$ctx['refs']                = $refs;
		}
	}

	/** A draft this run made before it was interrupted. */
	private static function left_behind( string $ref, string $run ): int {
		$ids = get_posts(
			array(
				'post_type'      => 'any',
				'post_status'    => 'draft',
				'fields'         => 'ids',
				'posts_per_page' => 1,
				'no_found_rows'  => true,
				'meta_query'     => array( // phpcs:ignore WordPress.DB.SlowDBQuery
					array( 'key' => '_flxk_run', 'value' => $run ),
					array( 'key' => '_flxk_key', 'value' => substr( $ref, (int) strpos( $ref, ':' ) + 1 ) ),
				),
			)
		);
		return FLXK_Val::int( $ids[0] ?? 0 );
	}

	/**
	 * Is the page, or a part of it, chosen?
	 *
	 * @param array<string,mixed> $opts Plan options.
	 */
	private static function selected( string $target, array $opts ): bool {
		if ( ! isset( $opts['only'] ) ) {
			return true;
		}
		foreach ( FLXK_Val::strings( $opts['only'] ) as $t ) {
			if ( $t === $target || str_starts_with( $t, $target . '#' ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Writes one page: all its chosen sections in one save, so visitors never see half of it. The backup goes
	 * into the run record before the page is touched.
	 *
	 * @param list<Op>            $ops  Entries of the page: the page first, then its parts ("apply" says what is chosen).
	 * @param array<string,mixed> $ctx  Engine context.
	 * @param array<string,mixed> $run  Run record.
	 * @param array<string,mixed> $st   State of the preset.
	 */
	public static function write( string $preset, array $ops, array &$ctx, array &$run, array &$st ): void {
		$page   = array_shift( $ops ) ?? array();
		$target = FLXK_Val::str( $page['target'] ?? '' );
		$type   = FLXK_Val::str( $page['type'] ?? '' );
		$key    = FLXK_Val::str( $page['key'] ?? '' );
		$ref    = $type . ':' . $key;
		$mode   = FLXK_Val::str( $page['place'] ?? '' );
		$id     = FLXK_Val::int( $page['id'] ?? 0 );
		$chosen = array_values( array_filter( $ops, static fn( array $op ): bool => ! empty( $op['apply'] ) ) );
		if ( 'skip' === $mode ) {
			$old = self::records( $preset )[ $ref ] ?? null;
			if ( $id && ( null === $old || ! $old['sections'] ) ) { // Remember the page the links go to.
				self::save_record( $preset, $ref, array( 'id' => $id, 'mode' => 'skip', 'shell' => false, 'head' => array(), 'sections' => array(), 'order' => array() ) );
			}
			return;
		}
		$record = self::records( $preset )[ $ref ] ?? null;
		if ( ! $chosen && ( empty( $page['apply'] ) || in_array( $mode, array( 'append', 'replace' ), true ) ) ) {
			self::adopt( $preset, $ref, $record, $id, $ops );
			return;
		}
		if ( ! $id ) {
			return; // The draft could not be made; the reason is in the run.
		}
		$post = get_post( $id );
		if ( ! $post instanceof WP_Post ) {
			return;
		}
		$pages   = FLXK_Val::arr( $run['pages'] ?? array() );
		$entry   = FLXK_Val::arr( $pages[ $target ] ?? array() );
		$created = ! empty( $entry['created'] );
		if ( ! $created && ! isset( $entry['before'] ) ) {
			$entry            = array(
				'id'     => $id,
				'mode'   => $mode,
				'before' => self::snapshot( $id ),
				'had'    => self::revision_ids( $id ),
				'record' => null !== $record && $record['shell'] ? null : $record,
			);
			$pages[ $target ] = $entry;
			$run['pages']     = $pages;
			flxk_save_run( $run );
		}
		$built = self::compose( $post->post_content, $page, $chosen );
		foreach ( $built['errors'] as $message ) {
			$run['errors'] = array_merge( FLXK_Val::strings( $run['errors'] ?? array() ), array( $message ) );
		}
		$head = array_map( static fn( $v ): string => FLXK_Val::str( $v ), FLXK_Val::arr( $page['head'] ?? array() ) );
		if ( empty( $page['apply'] ) && ! $created ) {
			$head = array();
		}
		$arr = array( 'post_content' => $built['content'] );
		foreach ( self::HEAD as $name => $column ) {
			if ( '' !== $column && isset( $head[ $name ] ) ) {
				$arr[ $column ] = $head[ $name ];
			}
		}
		if ( $created && ! isset( $arr['post_status'] ) ) {
			$arr['post_status'] = 'publish';
		}
		if ( ! $created ) {
			self::keep_revision( $post );
		}
		$r = wp_update_post( wp_slash( self::postarr( $id, $arr ) ), true );
		if ( $r instanceof WP_Error ) {
			$run['errors'] = array_merge( FLXK_Val::strings( $run['errors'] ?? array() ), array( $target . ': ' . $r->get_error_message() ) );
			return;
		}
		if ( isset( $head['template'] ) ) {
			$head['template'] ? update_post_meta( $id, '_wp_page_template', $head['template'] ) : delete_post_meta( $id, '_wp_page_template' );
		}
		if ( isset( $head['image'] ) && (int) $head['image'] ) {
			set_post_thumbnail( $id, (int) $head['image'] );
		}
		if ( $created ) {
			self::extras( $id, FLXK_Val::arr( $page['item'] ?? array() ), $ctx );
		} elseif ( ! empty( $page['claim'] ) ) {
			$had = array_keys( FLXK_Val::arr( get_post_meta( $id ) ) );
			update_post_meta( $id, '_flxk_key', $key );
			self::extras( $id, FLXK_Val::arr( $page['item'] ?? array() ), $ctx );
			$entry['metas'] = array_values( array_diff( array_keys( FLXK_Val::arr( get_post_meta( $id ) ) ), $had, array( '_wp_page_template', '_thumbnail_id' ) ) );
		}
		$entry['after'] = self::snapshot( $id );
		$entry['revs']  = array_values( array_diff( self::revision_ids( $id ), array_map( 'intval', FLXK_Val::strings( $entry['had'] ?? array() ) ) ) );
		unset( $entry['had'] );

		// Remember what was written, field by field.
		$sections = FLXK_Section_Merge::sections( $entry['after']['row']['post_content'] ?? '' );
		$fresh    = in_array( $mode, array( 'new', 'replace' ), true );
		$next     = array(
			'id'       => $id,
			'mode'     => 'update' === $mode && null !== $record ? $record['mode'] : ( 'patch' === $mode ? 'append' : $mode ),
			'shell'    => false,
			'head'     => $fresh || null === $record ? array() : $record['head'],
			'sections' => $fresh || null === $record ? array() : $record['sections'],
			'order'    => $fresh || null === $record ? array() : $record['order'],
		);
		foreach ( $head as $name => $want ) {
			$next['head'][ $name ] = array( FLXK_Section_Merge::hash( self::head_now( $id, $name ) ), FLXK_Section_Merge::hash( $want ) );
		}
		$written = FLXK_Val::arr( $run['written'] ?? array() );
		$done    = array();
		$taken   = array(); // Fields the person gave back to the preset.
		foreach ( $ops as $op ) {
			if ( isset( $op['leaf'] ) && ! empty( $op['apply'] ) && ! isset( $built['errors'][ FLXK_Val::str( $op['target'] ?? '' ) ] ) ) {
				$taken[ FLXK_Val::str( $op['part'] ?? '' ) ][] = FLXK_Val::str( $op['leaf'] );
			}
		}
		foreach ( $ops as $op ) {
			$sec = FLXK_Val::str( $op['part'] ?? '' );
			$t   = FLXK_Val::str( $op['target'] ?? '' );
			if ( isset( $built['errors'][ $t ] ) ) {
				continue;
			}
			if ( ! empty( $op['apply'] ) ) {
				$written[ $t ] = FLXK_Section_Merge::hash( $sections[ FLXK_Val::str( $op['on_page'] ?? '' ) ] ?? null );
			}
			if ( '' === $sec || isset( $op['leaf'] ) || ( empty( $op['apply'] ) && 'same' !== $op['status'] ) ) {
				continue;
			}
			if ( ! empty( $op['removed'] ) ) {
				unset( $next['sections'][ $sec ] );
				continue;
			}
			$on    = FLXK_Val::str( $op['on_page'] ?? null, $sec );
			$clean = isset( $sections[ $on ] ) ? FLXK_Section_Merge::clean( $sections[ $on ] ) : null;
			if ( null === $clean ) {
				continue;
			}
			$next['sections'][ $sec ] = array(
				'key'    => $on,
				'type'   => $clean['type'],
				'leaves' => FLXK_Section_Merge::remember( $next['sections'][ $sec ]['leaves'] ?? array(), FLXK_Section_Merge::leaves( $clean ), array_values( array_diff( FLXK_Val::strings( $op['kept'] ?? array() ), $taken[ $sec ] ?? array() ) ) ),
			);
			$done[]                   = $sec;
			unset( $taken[ $sec ] );
		}
		foreach ( $taken as $sec => $paths ) { // Only these fields were chosen, not the rest of the section.
			if ( ! isset( $next['sections'][ $sec ] ) ) {
				continue;
			}
			$clean = FLXK_Section_Merge::clean( $sections[ $next['sections'][ $sec ]['key'] ] ?? array() );
			foreach ( null === $clean ? array() : FLXK_Section_Merge::leaves( $clean ) as $path => $hash ) {
				foreach ( $paths as $p ) {
					if ( $path === $p || str_starts_with( $path, $p . '.' ) ) {
						$next['sections'][ $sec ]['leaves'][ $path ] = $hash;
					}
				}
			}
		}
		$next['order'] = self::order_after( $next, array_map( 'strval', array_keys( $sections ) ), $ops, $done );
		if ( FLXK_SITE !== $preset ) {
			self::save_record( $preset, $ref, $next );
		}
		if ( ! empty( $page['apply'] ) || $created ) {
			$written[ $target ] = FLXK_Section_Merge::hash( $entry['after']['row']['post_content'] ?? '' );
		}
		$pages[ $target ]         = $entry;
		$run['pages']             = $pages;
		$run['written']           = $written;
		$owned                    = FLXK_Val::arr( $st['owned'] ?? array() );
		$owned[ $target ]         = flxk_target_hash( $target );
		$st['owned']              = $owned;
		$refs                     = FLXK_Val::arr( $ctx['refs'] ?? array() );
		$refs[ $type ]            = array( $key => $id ) + FLXK_Val::arr( $refs[ $type ] ?? array() );
		$ctx['refs']              = $refs;
		flxk_release_owners( $target, $preset );
		/** This action is documented in Flux Blocks. Other packages read sections after a change. */
		do_action( 'flx_sections_patched', $id, array(), array() );
	}

	/**
	 * Order to compare with next time: the order on the page after the preset arranged it; what a person moved
	 * keeps the old one, so it goes on counting as moved.
	 *
	 * @param PageRecord   $next    New record.
	 * @param list<string> $on_page Keys on the page.
	 * @param list<Op>     $ops     Entries of the page.
	 * @param list<string> $done    Preset keys that were written.
	 * @return list<string>
	 */
	private static function order_after( array $next, array $on_page, array $ops, array $done ): array {
		$moved = false;
		foreach ( $ops as $op ) {
			$moved = $moved || ( isset( $op['order'] ) && empty( $op['apply'] ) );
		}
		$by_key = array();
		foreach ( $next['sections'] as $sec => $s ) {
			$by_key[ $s['key'] ] = (string) $sec;
		}
		$now = array();
		foreach ( $on_page as $key ) {
			if ( isset( $by_key[ $key ] ) ) {
				$now[] = $by_key[ $key ];
			}
		}
		$old = array_values( array_intersect( $next['order'], array_keys( $next['sections'] ) ) );
		if ( ! $moved && ( ! $old || array_values( array_intersect( $now, $old ) ) === $old || self::ordered( $ops ) ) ) {
			return $now;
		}
		return array_values( array_unique( array_merge( $old, $done ) ) );
	}

	/**
	 * The preset arranged the sections in this write.
	 *
	 * @param list<Op> $ops Entries.
	 */
	private static function ordered( array $ops ): bool {
		foreach ( $ops as $op ) {
			if ( isset( $op['order'] ) && ! empty( $op['apply'] ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Nothing to write, but fields that already read as the preset wants count as its own from now on.
	 *
	 * @param PageRecord|null $record Record.
	 * @param list<Op>        $ops    Parts of the page.
	 */
	private static function adopt( string $preset, string $ref, ?array $record, int $id, array $ops ): void {
		if ( null === $record || ! $id || $record['shell'] ) {
			return;
		}
		$sections = FLXK_Section_Merge::sections( FLXK_Val::str( get_post_field( 'post_content', $id, 'raw' ) ) );
		$next     = $record;
		foreach ( $ops as $op ) {
			$sec = FLXK_Val::str( $op['part'] ?? '' );
			$on  = FLXK_Val::str( $op['on_page'] ?? '' );
			if ( 'same' !== ( $op['status'] ?? '' ) || ! isset( $next['sections'][ $sec ], $sections[ $on ] ) ) {
				continue;
			}
			$clean = FLXK_Section_Merge::clean( $sections[ $on ] );
			if ( null !== $clean ) {
				$next['sections'][ $sec ]['leaves'] = FLXK_Section_Merge::remember( $next['sections'][ $sec ]['leaves'], FLXK_Section_Merge::leaves( $clean ), FLXK_Val::strings( $op['kept'] ?? array() ) );
			}
		}
		if ( $next !== $record ) {
			self::save_record( $preset, $ref, $next );
		}
	}

	/**
	 * Terms and fields of a page the preset made.
	 *
	 * @param array<string,mixed> $item Content item.
	 * @param array<string,mixed> $ctx  Engine context.
	 */
	private static function extras( int $id, array $item, array &$ctx ): void {
		foreach ( FLXK_Val::arr( $item['terms'] ?? array() ) as $tax => $terms ) {
			if ( taxonomy_exists( $tax ) ) {
				wp_set_object_terms( $id, FLXK_Val::strings( (array) $terms ), $tax );
			}
		}
		foreach ( FLXK_Val::arr( $item['meta'] ?? array() ) as $name => $value ) {
			if ( ! in_array( $name, array( '_flxk_key', '_flxk_run' ), true ) && ! flxk_is_secret_key( $name ) ) {
				update_post_meta( $id, $name, self::slash( flxk_resolve( $value, $ctx ) ) );
			}
		}
	}

	/**
	 * @param mixed $v Value.
	 * @return mixed
	 */
	private static function slash( $v ) {
		return is_array( $v ) || is_string( $v ) ? wp_slash( $v ) : $v;
	}

	/**
	 * Columns as wp_update_post() takes them.
	 *
	 * @param array<string,string> $row Column => value.
	 * @return array{ID:int,post_title?:string,post_name?:string,post_content?:string,post_excerpt?:string,post_status?:string,post_parent?:int}
	 */
	private static function postarr( int $id, array $row ): array {
		$out = array( 'ID' => $id );
		if ( isset( $row['post_title'] ) ) {
			$out['post_title'] = $row['post_title'];
		}
		if ( isset( $row['post_name'] ) ) {
			$out['post_name'] = $row['post_name'];
		}
		if ( isset( $row['post_content'] ) ) {
			$out['post_content'] = $row['post_content'];
		}
		if ( isset( $row['post_excerpt'] ) ) {
			$out['post_excerpt'] = $row['post_excerpt'];
		}
		if ( isset( $row['post_status'] ) ) {
			$out['post_status'] = $row['post_status'];
		}
		if ( isset( $row['post_parent'] ) ) {
			$out['post_parent'] = (int) $row['post_parent'];
		}
		return $out;
	}

	/** Makes sure the content of before is in the revisions. */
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
	 * @return list<int>
	 */
	public static function revision_ids( int $id ): array {
		$ids = array();
		foreach ( wp_get_post_revisions( $id, array( 'fields' => 'ids', 'check_enabled' => false ) ) as $r ) {
			$ids[] = $r instanceof WP_Post ? $r->ID : FLXK_Val::int( $r );
		}
		return $ids;
	}

	/* ---------- Export ---------- */

	/**
	 * A page as sections, for a preset: pages and pictures become references. Null when the page is not made of
	 * sections only; then its HTML is what describes it.
	 *
	 * @param array<string,array<string,string>> $media Pictures that are used, collected here.
	 * @return list<array<string,mixed>>|null
	 */
	public static function export( string $content, array &$media ): ?array {
		if ( ! FLXK_Section_Merge::ready() ) {
			return null;
		}
		$out  = array();
		$used = array();
		foreach ( FLXK_Section_Merge::parts( $content ) as $p ) {
			$clean = $p['section'] && '' !== $p['key'] && empty( $p['attrs']['_inner'] ) ? FLXK_Section_Merge::clean( $p['attrs'] ) : null;
			if ( null === $clean || isset( $out[ $p['key'] ] ) ) {
				return null;
			}
			$row = array( 'key' => $p['key'], 'type' => $clean['type'] );
			foreach ( FLXK_Section_Merge::SETTINGS as $name ) {
				if ( isset( $p['attrs'][ $name ] ) ) {
					$row[ $name ] = $clean[ $name ];
				}
			}
			$row['data']      = self::export_value( $clean['data'], $used );
			$out[ $p['key'] ] = $row;
		}
		$media += $used;
		return $out ? array_values( $out ) : null;
	}

	/**
	 * @param array<array-key,mixed>             $v     Value of a section.
	 * @param array<string,array<string,string>> $media Pictures.
	 * @return array<array-key,mixed>
	 */
	private static function export_value( array $v, array &$media ): array {
		$out = array();
		foreach ( $v as $k => $x ) {
			if ( 'id' === $k && is_int( $x ) ) {
				$url = wp_get_attachment_url( $x );
				if ( ! $url ) {
					return array();
				}
				$media[ 'img-' . $x ] = array( 'url' => $url );
				$x                    = '@media:img-' . $x;
			} elseif ( 'page' === $k && is_int( $x ) ) {
				$post = get_post( $x );
				if ( ! $post instanceof WP_Post ) {
					continue;
				}
				if ( 'page' !== $post->post_type || 'publish' !== $post->post_status ) {
					$out['url'] = FLXK_Val::str( get_permalink( $post ) );
					continue;
				}
				$x = '@page:' . $post->post_name;
			} elseif ( 'category' === $k && is_array( $x ) ) {
				continue; // Numbers of this site mean nothing on another one.
			} elseif ( is_array( $x ) ) {
				$list = array_is_list( $x );
				$x    = self::export_value( $x, $media );
				if ( ! $x && ! $list ) {
					continue;
				}
			}
			$out[ $k ] = $x;
		}
		return $out;
	}

	/* ---------- Undo ---------- */

	/**
	 * A post as it is, to put it back later.
	 *
	 * @return Snapshot|array{}
	 */
	public static function snapshot( int $id ): array {
		$post = get_post( $id );
		if ( ! $post instanceof WP_Post ) {
			return array();
		}
		$row = array();
		foreach ( self::COLUMNS as $c ) {
			$row[ $c ] = FLXK_Val::str( $post->$c );
		}
		return array(
			'row'      => $row,
			'template' => FLXK_Val::str( get_post_meta( $id, '_wp_page_template', true ) ),
			'image'    => FLXK_Val::int( get_post_thumbnail_id( $id ) ),
		);
	}

	/**
	 * Puts a post back. Other packages hear about it as a normal save, but it makes no revision, and the row is
	 * what it was, dates included.
	 *
	 * @param array<string,mixed> $snap Snapshot.
	 */
	public static function put_back( int $id, array $snap ): void {
		global $wpdb;
		$row = array_intersect_key( array_map( static fn( $v ): string => FLXK_Val::str( $v ), FLXK_Val::arr( $snap['row'] ?? array() ) ), array_flip( self::COLUMNS ) );
		if ( ! $row || ! $wpdb instanceof wpdb || ! get_post( $id ) instanceof WP_Post ) {
			return;
		}
		$none = static fn(): int => 0;
		add_filter( 'wp_revisions_to_keep', $none, 999 );
		wp_update_post( wp_slash( self::postarr( $id, $row ) ) );
		remove_filter( 'wp_revisions_to_keep', $none, 999 );
		$wpdb->update( $wpdb->posts, $row, array( 'ID' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		clean_post_cache( $id );
		if ( isset( $snap['template'] ) ) {
			$template = FLXK_Val::str( $snap['template'] );
			$template ? update_post_meta( $id, '_wp_page_template', $template ) : delete_post_meta( $id, '_wp_page_template' );
		}
		if ( isset( $snap['image'] ) ) {
			$image = FLXK_Val::int( $snap['image'] );
			$image ? update_post_meta( $id, '_thumbnail_id', $image ) : delete_post_meta( $id, '_thumbnail_id' );
		}
	}

	/**
	 * Takes back what a run did to one page. What a person changed on it later stays.
	 *
	 * @param array<string,mixed> $entry Entry of the run (run.pages[target]).
	 * @return array{restored:int,skipped:list<string>}
	 */
	public static function undo( string $preset, string $target, array $entry ): array {
		$ref    = substr( $target, strlen( 'content:' ) );
		$id     = FLXK_Val::int( $entry['id'] ?? 0 );
		$old    = isset( $entry['record'] ) ? self::record_shape( FLXK_Val::arr( $entry['record'] ) ) : null;
		$forget = static function () use ( $preset, $ref, $old ): void {
			if ( FLXK_SITE !== $preset ) {
				self::save_record( $preset, $ref, $old );
			}
		};
		if ( ! empty( $entry['created'] ) ) {
			if ( self::alive( $id ) ) {
				wp_trash_post( $id );
			}
			$forget();
			return array( 'restored' => 1, 'skipped' => array() );
		}
		$before = FLXK_Val::arr( $entry['before'] ?? array() );
		$after  = FLXK_Val::arr( $entry['after'] ?? array() );
		$now    = self::snapshot( $id );
		if ( ! $now || ! $before || ! self::alive( $id ) ) {
			$forget();
			return array( 'restored' => 0, 'skipped' => array( $target ) );
		}
		if ( ! $after ) {
			$after = $now; // Interrupted right after the write.
		}
		$b       = self::row( $before );
		$a       = self::row( $after );
		$n       = self::row( $now );
		$skipped = array();
		$put     = $before;
		$row     = $b;
		if ( $n['post_content'] !== $a['post_content'] ) {
			$r                   = self::undo_content( $b['post_content'], $a['post_content'], $n['post_content'], 'replace' === ( $entry['mode'] ?? '' ) );
			$row['post_content'] = $r['content'];
			foreach ( $r['kept'] as $path ) {
				$skipped[] = $target . '#' . $path;
			}
		}
		foreach ( array( 'post_title', 'post_name', 'post_excerpt', 'post_status', 'post_parent' ) as $c ) {
			if ( $n[ $c ] !== $a[ $c ] ) {
				$row[ $c ] = $n[ $c ];
				if ( $n[ $c ] !== $b[ $c ] ) {
					$skipped[] = $target . '#:' . (string) array_search( $c, self::HEAD, true );
				}
			}
		}
		foreach ( array( 'template', 'image' ) as $c ) {
			if ( $now[ $c ] !== ( $after[ $c ] ?? '' ) ) {
				$put[ $c ] = $now[ $c ];
			}
		}
		foreach ( array( 'post_date', 'post_date_gmt' ) as $c ) { // Publishing a draft gave it a date; one set later stays.
			$row[ $c ] = isset( FLXK_Val::arr( $before['row'] ?? array() )[ $c ] ) && $n[ $c ] === $a[ $c ] ? $b[ $c ] : $n[ $c ];
		}
		if ( $skipped ) { // Not the page of before: keep the later date.
			$row['post_modified']     = $n['post_modified'];
			$row['post_modified_gmt'] = $n['post_modified_gmt'];
		}
		$put['row'] = $row;
		self::put_back( $id, $put );
		foreach ( FLXK_Val::strings( $entry['metas'] ?? array() ) as $name ) {
			delete_post_meta( $id, $name );
		}
		$revs = FLXK_Val::strings( $entry['revs'] ?? ( isset( $entry['had'] ) ? array_diff( self::revision_ids( $id ), array_map( 'intval', FLXK_Val::strings( $entry['had'] ) ) ) : array() ) );
		foreach ( $revs as $rev ) {
			if ( 'revision' === get_post_type( (int) $rev ) ) {
				wp_delete_post_revision( (int) $rev );
			}
		}
		$forget();
		return array( 'restored' => 1, 'skipped' => $skipped );
	}

	/**
	 * @param array<string,mixed> $snap Snapshot.
	 * @return array<string,string>
	 */
	private static function row( array $snap ): array {
		$row = FLXK_Val::arr( $snap['row'] ?? array() );
		$out = array();
		foreach ( self::COLUMNS as $c ) {
			$out[ $c ] = FLXK_Val::str( $row[ $c ] ?? '' );
		}
		return $out;
	}

	/**
	 * Content after undo, when the page was edited since: sections the run added go, sections it took out come
	 * back, fields it changed return unless a person changed them again, and what the person added stays.
	 *
	 * @param string $before Content before the run.
	 * @param string $after  Content the run wrote.
	 * @param string $now    Content now.
	 * @param bool   $all    The run replaced the whole page.
	 * @return array{content:string,kept:list<string>}
	 */
	private static function undo_content( string $before, string $after, string $now, bool $all ): array {
		$b     = FLXK_Section_Merge::parts( $before );
		$a     = FLXK_Section_Merge::parts( $after );
		$n     = FLXK_Section_Merge::parts( $now );
		$name  = static function ( array $p ): string {
			$key = FLXK_Val::str( $p['key'] ?? '' );
			return ! empty( $p['section'] ) && '' !== $key ? 'key:' . $key : 'raw:' . md5( FLXK_Val::str( $p['raw'] ?? '' ) );
		};
		$known = array_fill_keys( array_map( $name, array_merge( $a, $b ) ), true );
		$own   = array_values( array_filter( $n, static fn( array $p ): bool => ! isset( $known[ $name( $p ) ] ) ) );
		$kept  = array();
		$was   = FLXK_Section_Merge::sections( $before );
		$wrote = FLXK_Section_Merge::sections( $after );
		$page  = FLXK_Section_Merge::sections( $now );
		$fixed = array();
		if ( ! $all ) {
			foreach ( array_keys( array_diff_key( array_intersect_key( $was, $wrote ), $page ) ) as $key ) {
				$kept[] = (string) $key; // Taken out by hand later: stays out.
			}
		}
		foreach ( FLXK_Section_Merge::ready() ? array_intersect_key( $was, $wrote, $page ) : array() as $key => $attrs ) {
			$x = FLXK_Section_Merge::clean( $attrs );
			$y = FLXK_Section_Merge::clean( $wrote[ $key ] );
			$z = FLXK_Section_Merge::clean( $page[ $key ] );
			if ( null === $x || null === $y || null === $z || $z['type'] !== $x['type'] || $y['type'] !== $x['type'] ) {
				continue;
			}
			$m = FLXK_Section_Merge::merge( FLXK_Section_Merge::leaves( $y ), $z, $x, true, array(), array(), static fn( string $path ): bool => false );
			// A field the run did not touch and the person changed later is simply theirs.
			foreach ( $z['data'] as $field => $value ) {
				if ( ! array_key_exists( $field, $x['data'] ) && ! isset( $y['data'][ $field ] ) ) {
					$m['kept'][ $field ] = array( 'old' => $value, 'new' => null );
				}
			}
			foreach ( array_keys( $m['kept'] ) as $path ) {
				$kept[] = $key . ':' . $path;
			}
			if ( $m['kept'] ) {
				$do = array( 'op' => 'update', 'key' => $key ) + $m['settings'];
				if ( $m['set'] ) {
					$do['data'] = $m['set'];
				}
				$fixed[ $key ] = $do;
			}
		}
		if ( ! $own && ! $kept ) {
			return array( 'content' => $before, 'kept' => array() );
		}
		if ( $all ) { // The run replaced the page: the old one comes back, with what the person added below it.
			$content = $before;
			foreach ( $own as $p ) {
				$content .= "\n\n" . $p['raw'];
			}
			return array( 'content' => $content, 'kept' => array() );
		}
		// The run added or changed sections: take those out of the page as it is now.
		$ops = array();
		foreach ( array_keys( $page ) as $key ) {
			if ( isset( $wrote[ $key ] ) && ! isset( $was[ $key ] ) ) {
				$ops[] = array( 'op' => 'remove', 'key' => (string) $key );
			}
		}
		foreach ( array_intersect_key( $was, $wrote, $page ) as $key => $attrs ) {
			if ( isset( $fixed[ $key ] ) ) {
				$ops[] = $fixed[ $key ];
				continue;
			}
			$x = FLXK_Section_Merge::clean( $attrs );
			$z = FLXK_Section_Merge::clean( $page[ $key ] );
			if ( null !== $x && null !== $z && $x !== $z ) {
				$set = array_fill_keys( array_keys( array_diff_key( $z['data'], $x['data'] ) ), null ) + $x['data'];
				$ops[] = array( 'op' => 'update', 'key' => $key, 'data' => $set, 'look' => $x['look'], 'tone' => $x['tone'], 'pad' => $x['pad'], 'hide' => $x['hide'], 'anchor' => $x['anchor'] );
			}
		}
		$last = '';
		foreach ( $was as $key => $attrs ) {
			if ( ! isset( $wrote[ $key ] ) && ! isset( $page[ $key ] ) ) {
				$ops[] = array( 'op' => 'add', 'key' => (string) $key ) + ( '' === $last ? array( 'at' => 'start' ) : array( 'after' => $last ) ) + array_intersect_key( $attrs, array_flip( array( 'type', 'data', 'look', 'tone', 'pad', 'hide', 'anchor' ) ) );
			}
			$last = isset( $page[ $key ] ) || ! isset( $wrote[ $key ] ) ? (string) $key : $last;
		}
		$content = $now;
		foreach ( $ops as $op ) {
			$r = FLXBK_Section_Service::apply( $content, array( $op ) );
			if ( $r instanceof WP_Error ) {
				$kept[] = FLXK_Val::str( $op['key'] );
				continue;
			}
			$content = $r['content'];
		}
		return array( 'content' => $content, 'kept' => $kept );
	}
}
