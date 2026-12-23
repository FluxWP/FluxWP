<?php
/**
 * Events of the certificates (shared {prefix}flx_events table) and how they show on the site. Used by the
 * Events page of this package; with Flux CRM active the same events are managed there.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/events-crm.php';
require_once dirname( __DIR__ ) . '/events.php';
require_once dirname( __DIR__ ) . '/log.php';
require_once dirname( __DIR__ ) . '/site.php';

/**
 * Events and their site section.
 *
 * @phpstan-type FlxsEventTotals array{fidan:int,certs:int,people:int,first:string,last:string}
 */
final class FLXS_Event_Service {

	/** GraphQL field => event column. */
	private const FIELDS = array(
		'name'             => 'name',
		'date'             => 'event_date',
		'time'             => 'event_time',
		'summary'          => 'summary',
		'imageId'          => 'image_id',
		'locationName'     => 'loc_name',
		'locationAnnounce' => 'loc_announce',
		'locationAddress'  => 'loc_address',
		'locationMap'      => 'loc_map',
		'target'           => 'target',
		'baseCount'        => 'base_count',
		'pageId'           => 'post_id',
		'note'             => 'note',
	);

	/** Site option key => GraphQL field. */
	private const SITE = array(
		'home_section' => 'homeSection',
		'title'        => 'eventsTitle',
		'subtitle'     => 'eventsSubtitle',
		'donate_url'   => 'donateUrl',
		'site_base'    => 'siteBaseCount',
	);

	/**
	 * Events in one state, dated ones first, newest on top.
	 *
	 * @return array{total:int,items:list<array<string,mixed>>}
	 */
	public static function page( string $status, int $offset, int $limit ): array {
		$all    = flxs_get_events( 'closed' === $status ? 'closed' : 'open' );
		$rows   = array_slice( $all, max( 0, $offset ), max( 1, $limit ) );
		$totals = $rows ? self::totals() : array();
		$items  = array();
		foreach ( $rows as $row ) {
			$items[] = self::row( $row, $totals[ FLXS_Val::int( $row['id'] ) ] ?? null );
		}
		return array(
			'total' => count( $all ),
			'items' => $items,
		);
	}

	/**
	 * Tab counts, and the certificates that belong to no event.
	 *
	 * @return array{open:int,closed:int,withoutEvent:int,saplingsWithoutEvent:int,hasPages:bool}
	 */
	public static function summary(): array {
		$none = self::totals()[0] ?? null;
		return array(
			'open'                 => count( flxs_get_events( 'open' ) ),
			'closed'               => count( flxs_get_events( 'closed' ) ),
			'withoutEvent'         => $none ? $none['certs'] : 0,
			'saplingsWithoutEvent' => $none ? $none['fidan'] : 0,
			'hasPages'             => self::has_pages(),
		);
	}

	/** Does the theme have the event post type the pages are made of? */
	private static function has_pages(): bool {
		return post_type_exists( 'etkinlik' );
	}

	/**
	 * @return array<int,FlxsEventTotals>
	 */
	private static function totals(): array {
		$out = array();
		foreach ( flxs_event_totals() as $id => $t ) {
			$out[ $id ] = array(
				'fidan'  => FLXS_Val::int( $t['fidan'] ),
				'certs'  => FLXS_Val::int( $t['certs'] ),
				'people' => FLXS_Val::int( $t['people'] ),
				'first'  => FLXS_Val::str( $t['first'] ),
				'last'   => FLXS_Val::str( $t['last'] ),
			);
		}
		return $out;
	}

	/**
	 * An event with its numbers, its page and its location.
	 *
	 * @param array<string,mixed>  $e Row.
	 * @param FlxsEventTotals|null $t Totals of its certificates.
	 * @return array<string,mixed>
	 */
	private static function row( array $e, ?array $t ): array {
		$id       = FLXS_Val::int( $e['id'] );
		$t      ??= array( 'fidan' => 0, 'certs' => 0, 'people' => 0, 'first' => '', 'last' => '' );
		$base     = FLXS_Val::int( $e['base_count'] ?? 0 );
		$target   = FLXS_Val::int( $e['target'] ?? 0 );
		$date     = FLXS_Val::str( $e['event_date'] ?? '' );
		$pid      = FLXS_Val::int( $e['post_id'] ?? 0 );
		$post     = $pid > 0 ? get_post( $pid ) : null;
		$image    = FLXS_Val::int( $e['image_id'] ?? 0 );
		$name     = FLXS_Val::str( $e['loc_name'] ?? '' );
		$address  = FLXS_Val::str( $e['loc_address'] ?? '' );
		$map      = FLXS_Val::str( $e['loc_map'] ?? '' );
		$saplings = $t['fidan'] + $base;
		return array(
			'id'                  => $id,
			'name'                => FLXS_Val::str( $e['name'] ),
			'status'              => 'closed' === $e['status'] ? 'closed' : 'open',
			'date'                => '' !== $date ? $date : null,
			'dateLabel'           => flxs_tr_date( $date ),
			'time'                => FLXS_Val::str( $e['event_time'] ?? '' ),
			'summary'             => FLXS_Val::str( $e['summary'] ?? '' ),
			'imageId'             => $image,
			'imageUrl'            => $image > 0 ? FLXS_Val::str( wp_get_attachment_image_url( $image, 'medium_large' ) ) : '',
			'target'              => $target,
			'baseCount'           => $base,
			'saplings'            => $saplings,
			'certificateSaplings' => $t['fidan'],
			'certificates'        => $t['certs'],
			'people'              => $t['people'],
			'percent'             => $target > 0 ? (int) min( 100, round( $saplings / $target * 100 ) ) : 0,
			'firstAt'             => $t['first'],
			'lastAt'              => $t['last'],
			'closedAt'            => FLXS_Val::str( $e['closed_at'] ?? '' ),
			'locationName'        => $name,
			'locationAnnounce'    => FLXS_Val::str( $e['loc_announce'] ?? '' ),
			'locationAddress'     => $address,
			'locationMap'         => $map,
			'locationLabel'       => '' !== $name ? $name : ( '' !== $address ? wp_trim_words( $address, 8 ) : ( '' !== $map ? __( 'Location on the map', 'flx-certificates' ) : '' ) ),
			'locationHitsQr'      => FLXS_Val::int( $e['loc_hits_qr'] ?? 0 ),
			'locationHitsSite'    => FLXS_Val::int( $e['loc_hits_web'] ?? 0 ),
			'locationUrl'         => flxs_event_location_link( $e, 'qr' ),
			'locationReady'       => '' !== flxs_event_map_target( $e ),
			'pageId'              => $post instanceof WP_Post ? $pid : 0,
			'pagePublished'       => $post instanceof WP_Post && 'publish' === $post->post_status,
			'pageUrl'             => $post instanceof WP_Post ? (string) get_permalink( $post ) : '',
			'pageEditUrl'         => $post instanceof WP_Post ? (string) get_edit_post_link( $post, 'raw' ) : '',
			'note'                => FLXS_Val::str( $e['note'] ?? '' ),
		);
	}

	/**
	 * One event.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	public static function get( int $id ): array|WP_Error {
		$e = flxs_get_event( $id );
		if ( ! $e ) {
			return FLXS_Records::error( 'flxs_404', __( 'Event not found.', 'flx-certificates' ), 'NOT_FOUND', 'id', 404 );
		}
		return self::row( $e, self::totals()[ $id ] ?? null );
	}

	/**
	 * Event pages of the site to link an event to, the newest 200 and the linked one.
	 *
	 * @return list<array{id:int,title:string,status:string}>
	 */
	public static function site_pages( int $linked = 0 ): array {
		if ( ! self::has_pages() ) {
			return array();
		}
		$posts = get_posts(
			array(
				'post_type'   => 'etkinlik',
				'post_status' => array( 'publish', 'draft', 'future', 'private' ),
				'numberposts' => 200,
				'orderby'     => 'date',
				'order'       => 'DESC',
			)
		);
		$out = array();
		foreach ( $posts as $post ) {
			$out[ $post->ID ] = $post;
		}
		$own = $linked > 0 && ! isset( $out[ $linked ] ) ? get_post( $linked ) : null;
		if ( $own instanceof WP_Post ) {
			$out[ $linked ] = $own;
		}
		return array_values(
			array_map(
				static function ( WP_Post $post ): array {
					$status = get_post_status_object( $post->post_status );
					return array(
						'id'     => $post->ID,
						'title'  => $post->post_title,
						'status' => 'publish' === $post->post_status ? '' : FLXS_Val::str( $status->label ?? $post->post_status ),
					);
				},
				$out
			)
		);
	}

	/** Location link as a QR code (SVG), or '' when the library is missing. */
	public static function qr( string $url ): string {
		return flxs_event_location_qr_svg( $url );
	}

	/**
	 * Creates or changes an event. Fields left out keep their value.
	 *
	 * @param array<string,mixed> $in GraphQL input.
	 * @return array{event:array<string,mixed>,adopted:int}|WP_Error
	 */
	public static function save( array $in ): array|WP_Error {
		global $wpdb;
		/** @var wpdb $wpdb */
		$id   = FLXS_Val::int( $in['id'] ?? 0 );
		$data = array();
		if ( $id > 0 && ! flxs_get_event( $id ) ) {
			return FLXS_Records::error( 'flxs_404', __( 'Event not found.', 'flx-certificates' ), 'NOT_FOUND', 'id', 404 );
		}
		foreach ( self::FIELDS as $field => $column ) {
			if ( array_key_exists( $field, $in ) && null !== $in[ $field ] ) {
				$data[ $column ] = $in[ $field ];
			}
		}
		$name = array_key_exists( 'name', $data ) ? trim( sanitize_text_field( FLXS_Val::str( $data['name'] ) ) ) : null;
		if ( '' === $name || ( null === $name && $id < 1 ) ) {
			return FLXS_Records::error( 'flxs_event', __( 'The event name cannot be empty.', 'flx-certificates' ), 'INVALID_INPUT', 'name' );
		}
		$map = trim( FLXS_Val::str( $data['loc_map'] ?? '' ) );
		if ( '' !== $map && '' === FLXS_Val::str( flxs_event_map_url( $map ) ) ) {
			return FLXS_Records::error( 'flxs_event_map', __( 'Enter a map link that starts with https:// or coordinates such as 41.1612, 28.9271.', 'flx-certificates' ), 'INVALID_INPUT', 'locationMap' );
		}
		$image = FLXS_Val::int( $data['image_id'] ?? 0 );
		if ( $image > 0 && ! wp_attachment_is_image( $image ) ) {
			return FLXS_Records::error( 'flxs_event_image', __( 'That picture is not in the media library.', 'flx-certificates' ), 'INVALID_INPUT', 'imageId' );
		}
		if ( ! empty( $in['createPage'] ) && empty( $data['post_id'] ) ) {
			$data['create_post'] = 1;
		}
		$saved = flxs_save_event( $data, $id );
		if ( $saved instanceof WP_Error ) {
			return FLXS_Records::error( 'flxs_event', __( 'The event could not be saved.', 'flx-certificates' ), 'INTERNAL', '', 500 );
		}
		$adopted = 0;
		if ( $id < 1 && ! empty( $in['adopt'] ) ) {
			$adopted = (int) $wpdb->query( (string) $wpdb->prepare( 'UPDATE %i SET event_id = %d WHERE event_id = 0', flxs_table( 'certificates' ), $saved ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
			if ( $adopted > 0 ) {
				flxs_log( 'event_saved', 'event', $saved, sprintf( '%d etkinliksiz sertifika etkinliğe eklendi', $adopted ) );
			}
		}
		self::purge();
		$event = self::get( $saved );
		return $event instanceof WP_Error ? $event : array(
			'event'   => $event,
			'adopted' => $adopted,
		);
	}

	/**
	 * Closes (archives) or reopens an event. Setting the state it already has changes nothing.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	public static function set_status( int $id, string $status ): array|WP_Error {
		$e = self::get( $id );
		if ( $e instanceof WP_Error || $e['status'] === $status ) {
			return $e;
		}
		flxs_set_event_status( $id, $status );
		self::purge();
		return self::get( $id );
	}

	/**
	 * Deletes a closed event; its certificates stay, without an event.
	 */
	public static function delete( int $id ): ?WP_Error {
		$e = self::get( $id );
		if ( $e instanceof WP_Error ) {
			return $e;
		}
		if ( 'closed' !== $e['status'] ) {
			return FLXS_Records::error( 'flxs_event_open', __( 'Close the event before you delete it.', 'flx-certificates' ), 'CONFLICT', 'id', 409 );
		}
		flxs_delete_event( $id );
		self::purge();
		return null;
	}

	/**
	 * Makes, links or publishes the page of the event on the site.
	 *
	 * @return array<string,mixed>|WP_Error
	 */
	public static function publish( int $id ): array|WP_Error {
		$e = self::get( $id );
		if ( $e instanceof WP_Error ) {
			return $e;
		}
		if ( ! flxs_event_ensure_post( $id, true ) ) {
			return FLXS_Records::error( 'flxs_event_page', __( 'The page could not be created: the theme has no event post type.', 'flx-certificates' ), 'CONFLICT', 'id', 409 );
		}
		self::purge();
		return self::get( $id );
	}

	/**
	 * How the events show on the site.
	 *
	 * @return array{homeSection:bool,eventsTitle:string,eventsSubtitle:string,donateUrl:string,siteBaseCount:int}
	 */
	public static function site(): array {
		return array(
			'homeSection'    => FLXS_Val::int( flxs_site_opt( 'home_section' ) ) > 0,
			'eventsTitle'    => FLXS_Val::str( flxs_site_opt( 'title' ) ),
			'eventsSubtitle' => FLXS_Val::str( flxs_site_opt( 'subtitle' ) ),
			'donateUrl'      => FLXS_Val::str( flxs_site_opt( 'donate_url' ) ),
			'siteBaseCount'  => FLXS_Val::int( flxs_site_opt( 'site_base' ) ),
		);
	}

	/**
	 * Saves the site section; fields left out keep their value.
	 *
	 * @param array<string,mixed> $in GraphQL input.
	 */
	public static function save_site( array $in ): void {
		$data = array();
		foreach ( self::SITE as $key => $field ) {
			$data[ $key ] = $in[ $field ] ?? flxs_site_opt( $key );
		}
		flxs_site_save( $data );
		self::purge();
	}

	/** Event names are also in the lists and on the public pages. */
	private static function purge(): void {
		FLXS_Records::purge( array( FLXS_Records::TAG_EVENTS, FLXS_Records::TAG_LIST ) );
	}
}
