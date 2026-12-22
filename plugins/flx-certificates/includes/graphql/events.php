<?php
/**
 * Events of the Certificates package (used on their own page when Flux CRM is not active).
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

flx_gql_enum(
	'FlxCertificateEventStatus',
	array(
		'description' => __( 'State of an event.', 'flx-certificates' ),
		'values'      => array(
			'OPEN'   => array( 'value' => 'open', 'description' => __( 'Open.', 'flx-certificates' ) ),
			'CLOSED' => array( 'value' => 'closed', 'description' => __( 'Closed and archived.', 'flx-certificates' ) ),
		),
	)
);

$flxs_event_date = static fn( string $key, string $description ): array => array(
	'type'        => 'FlxDateTime',
	'description' => $description,
	'resolve'     => static fn( $e ): ?array => flx_gql_datetime( flx_gql_str( flx_gql_arr( $e )[ $key ] ?? '' ) ),
);

flx_gql_type(
	'FlxCertificateEvent',
	array(
		'description' => __( 'An event certificates are collected under.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId'          => array( 'type' => 'Int!', 'description' => __( 'Event number.', 'flx-certificates' ), 'resolve' => static fn( $e ): int => flx_gql_int( flx_gql_arr( $e )['id'] ?? 0 ) ),
			'name'                => array( 'type' => 'String!', 'description' => __( 'Name.', 'flx-certificates' ) ),
			'status'              => array( 'type' => 'FlxCertificateEventStatus!', 'description' => __( 'State.', 'flx-certificates' ) ),
			'date'                => array( 'type' => 'String', 'description' => __( 'Day of the event (YYYY-MM-DD).', 'flx-certificates' ) ),
			'dateLabel'           => array( 'type' => 'String!', 'description' => __( 'Day of the event in words, or empty.', 'flx-certificates' ) ),
			'time'                => array( 'type' => 'String!', 'description' => __( 'Time, as written.', 'flx-certificates' ) ),
			'summary'             => array( 'type' => 'String!', 'description' => __( 'Short description for visitors.', 'flx-certificates' ) ),
			'imageId'             => array( 'type' => 'Int!', 'description' => __( 'Picture in the media library; 0 without one.', 'flx-certificates' ) ),
			'imageUrl'            => array( 'type' => 'String!', 'description' => __( 'Address of the picture, or empty.', 'flx-certificates' ) ),
			'target'              => array( 'type' => 'Int!', 'description' => __( 'Sapling target; 0 without one.', 'flx-certificates' ) ),
			'baseCount'           => array( 'type' => 'Int!', 'description' => __( 'Saplings of donations without a certificate.', 'flx-certificates' ) ),
			'saplings'            => array( 'type' => 'Int!', 'description' => __( 'Saplings shown on the site: those of the certificates and baseCount.', 'flx-certificates' ) ),
			'certificateSaplings' => array( 'type' => 'Int!', 'description' => __( 'Saplings of the certificates.', 'flx-certificates' ) ),
			'certificates'        => array( 'type' => 'Int!', 'description' => __( 'Valid certificates.', 'flx-certificates' ) ),
			'people'              => array( 'type' => 'Int!', 'description' => __( 'People with a valid certificate.', 'flx-certificates' ) ),
			'percent'             => array( 'type' => 'Int!', 'description' => __( 'Saplings as a part of the target, 0 to 100.', 'flx-certificates' ) ),
			'firstAt'             => $flxs_event_date( 'firstAt', __( 'First certificate.', 'flx-certificates' ) ),
			'lastAt'              => $flxs_event_date( 'lastAt', __( 'Last certificate.', 'flx-certificates' ) ),
			'closedAt'            => $flxs_event_date( 'closedAt', __( 'When it was closed.', 'flx-certificates' ) ),
			'locationName'        => array( 'type' => 'String!', 'description' => __( 'Name of the place.', 'flx-certificates' ) ),
			'locationAnnounce'    => array( 'type' => 'String!', 'description' => __( 'Day the place is announced (YYYY-MM-DD), or empty.', 'flx-certificates' ) ),
			'locationAddress'     => array( 'type' => 'String!', 'description' => __( 'Address or directions.', 'flx-certificates' ) ),
			'locationMap'         => array( 'type' => 'String!', 'description' => __( 'Map link.', 'flx-certificates' ) ),
			'locationLabel'       => array( 'type' => 'String!', 'description' => __( 'The place in short, or empty.', 'flx-certificates' ) ),
			'locationHitsQr'      => array( 'type' => 'Int!', 'description' => __( 'Visits of the location link from the QR code.', 'flx-certificates' ) ),
			'locationHitsSite'    => array( 'type' => 'Int!', 'description' => __( 'Visits of the location link from the site.', 'flx-certificates' ) ),
			'locationUrl'         => array( 'type' => 'String!', 'description' => __( 'Counted location link for posters.', 'flx-certificates' ) ),
			'locationQr'          => array( 'type' => 'String!', 'description' => __( 'QR code of the location link as SVG, or empty.', 'flx-certificates' ), 'resolve' => static fn( $e ): string => FLXS_Event_Service::qr( flx_gql_str( flx_gql_arr( $e )['locationUrl'] ?? '' ) ) ),
			'locationReady'       => array( 'type' => 'Boolean!', 'description' => __( 'The location link opens a map. Until then it opens the event page.', 'flx-certificates' ) ),
			'pageId'              => array( 'type' => 'Int!', 'description' => __( 'Page of the event on the site; 0 without one.', 'flx-certificates' ) ),
			'pagePublished'       => array( 'type' => 'Boolean!', 'description' => __( 'That page is published.', 'flx-certificates' ) ),
			'pageUrl'             => array( 'type' => 'String!', 'description' => __( 'Address of the page, or empty.', 'flx-certificates' ) ),
			'pageEditUrl'         => array( 'type' => 'String!', 'description' => __( 'Editor of the page, or empty.', 'flx-certificates' ) ),
			'note'                => array( 'type' => 'String!', 'description' => __( 'Internal note.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_connection( 'FlxCertificateEvent', __( 'A page of the events.', 'flx-certificates' ) );

flx_gql_type(
	'FlxCertificateEventsSummary',
	array(
		'description' => __( 'Number of events, and the certificates outside of them.', 'flx-certificates' ),
		'fields'      => array(
			'open'                 => array( 'type' => 'Int!', 'description' => __( 'Open events.', 'flx-certificates' ) ),
			'closed'               => array( 'type' => 'Int!', 'description' => __( 'Archived events.', 'flx-certificates' ) ),
			'withoutEvent'         => array( 'type' => 'Int!', 'description' => __( 'Valid certificates without an event.', 'flx-certificates' ) ),
			'saplingsWithoutEvent' => array( 'type' => 'Int!', 'description' => __( 'Saplings of those certificates.', 'flx-certificates' ) ),
			'hasPages'             => array( 'type' => 'Boolean!', 'description' => __( 'The theme has event pages.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateEventPage',
	array(
		'description' => __( 'An event page of the site.', 'flx-certificates' ),
		'fields'      => array(
			'databaseId' => array( 'type' => 'Int!', 'description' => __( 'Page number.', 'flx-certificates' ), 'resolve' => static fn( $p ): int => flx_gql_int( flx_gql_arr( $p )['id'] ?? 0 ) ),
			'title'      => array( 'type' => 'String!', 'description' => __( 'Title.', 'flx-certificates' ) ),
			'status'     => array( 'type' => 'String!', 'description' => __( 'State in words when it is not published, or empty.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_type(
	'FlxCertificateSite',
	array(
		'description' => __( 'How the events show on the site.', 'flx-certificates' ),
		'fields'      => array(
			'homeSection'    => array( 'type' => 'Boolean!', 'description' => __( 'The open events are on the home page.', 'flx-certificates' ) ),
			'eventsTitle'    => array( 'type' => 'String!', 'description' => __( 'Title of that section.', 'flx-certificates' ) ),
			'eventsSubtitle' => array( 'type' => 'String!', 'description' => __( 'Description of that section.', 'flx-certificates' ) ),
			'donateUrl'      => array( 'type' => 'String!', 'description' => __( 'Address of the donate button.', 'flx-certificates' ) ),
			'siteBaseCount'  => array( 'type' => 'Int!', 'description' => __( 'Number added to the total sapling counter.', 'flx-certificates' ) ),
		),
	)
);

flx_gql_query(
	'flxCertificateEvents',
	array(
		'type'        => 'FlxCertificateEventConnection!',
		'description' => __( 'Events in one state, the latest first.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => flx_gql_connection_args( array( 'status' => array( 'type' => 'FlxCertificateEventStatus', 'description' => __( 'State. Open events when left out.', 'flx-certificates' ) ) ) ),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			$status = flx_gql_str( $args['status'] ?? '' );
			return flx_gql_paginate( flx_gql_arr( $args ), static fn( int $offset, int $limit ): array => FLXS_Event_Service::page( $status, $offset, $limit ) );
		},
	)
);

flx_gql_query(
	'flxCertificateEventsSummary',
	array(
		'type'        => 'FlxCertificateEventsSummary!',
		'description' => __( 'Number of events, and the certificates outside of them.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'resolve'     => static fn(): array => FLXS_Event_Service::summary(),
	)
);

flx_gql_query(
	'flxCertificateEvent',
	array(
		'type'        => 'FlxCertificateEvent',
		'description' => __( 'One event. Null for number 0 (a new event).', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => array( 'id' => array( 'type' => 'Int!', 'description' => __( 'Event number.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( $s, array $args ): array|WP_Error|null {
			unset( $s );
			$id = flx_gql_int( $args['id'] ?? 0 );
			return $id > 0 ? FLXS_Event_Service::get( $id ) : null;
		},
	)
);

flx_gql_query(
	'flxCertificateEventPages',
	array(
		'type'        => '[FlxCertificateEventPage!]!',
		'description' => __( 'Event pages of the site an event can be linked to: the newest 200 and the linked one.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'args'        => array( 'eventId' => array( 'type' => 'Int', 'description' => __( 'Event whose page is always in the list.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( $s, array $args ): array {
			unset( $s );
			$event = FLXS_Event_Service::get( flx_gql_int( $args['eventId'] ?? 0 ) );
			return FLXS_Event_Service::site_pages( $event instanceof WP_Error ? 0 : flx_gql_int( $event['pageId'] ?? 0 ) );
		},
	)
);

flx_gql_query(
	'flxCertificateSite',
	array(
		'type'        => 'FlxCertificateSite!',
		'description' => __( 'How the events show on the site.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'resolve'     => static fn(): array => FLXS_Event_Service::site(),
	)
);

$flxs_event_id     = array( 'id' => array( 'type' => 'Int!', 'description' => __( 'Event number.', 'flx-certificates' ) ) );
$flxs_event_out    = array( 'event' => array( 'type' => 'FlxCertificateEvent', 'description' => __( 'The event after the change.', 'flx-certificates' ) ) );
$flxs_event_answer = static fn( array|WP_Error $event ): array|WP_Error => $event instanceof WP_Error ? $event : array( 'event' => $event );

flx_gql_mutation(
	'flxCertificateEventSave',
	array(
		'description' => __( 'Creates an event, or changes the given fields of one.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(
			'id'               => array( 'type' => 'Int', 'description' => __( 'Event to change. A new one when left out.', 'flx-certificates' ) ),
			'name'             => array( 'type' => 'String', 'description' => __( 'Name. Required for a new event.', 'flx-certificates' ) ),
			'date'             => array( 'type' => 'String', 'description' => __( 'Day (YYYY-MM-DD). Empty clears it.', 'flx-certificates' ) ),
			'time'             => array( 'type' => 'String', 'description' => __( 'Time, as written.', 'flx-certificates' ) ),
			'summary'          => array( 'type' => 'String', 'description' => __( 'Short description for visitors.', 'flx-certificates' ) ),
			'imageId'          => array( 'type' => 'Int', 'description' => __( 'Picture from the media library. 0 takes it off.', 'flx-certificates' ) ),
			'locationName'     => array( 'type' => 'String', 'description' => __( 'Name of the place.', 'flx-certificates' ) ),
			'locationAnnounce' => array( 'type' => 'String', 'description' => __( 'Day the place is announced (YYYY-MM-DD).', 'flx-certificates' ) ),
			'locationAddress'  => array( 'type' => 'String', 'description' => __( 'Address or directions.', 'flx-certificates' ) ),
			'locationMap'      => array( 'type' => 'String', 'description' => __( 'Map link or coordinates.', 'flx-certificates' ) ),
			'target'           => array( 'type' => 'Int', 'description' => __( 'Sapling target.', 'flx-certificates' ) ),
			'baseCount'        => array( 'type' => 'Int', 'description' => __( 'Saplings of donations without a certificate.', 'flx-certificates' ) ),
			'pageId'           => array( 'type' => 'Int', 'description' => __( 'Page of the event on the site. 0 unlinks it.', 'flx-certificates' ) ),
			'createPage'       => array( 'type' => 'Boolean', 'description' => __( 'Make a page on the site when none is linked.', 'flx-certificates' ) ),
			'note'             => array( 'type' => 'String', 'description' => __( 'Internal note.', 'flx-certificates' ) ),
			'adopt'            => array( 'type' => 'Boolean', 'description' => __( 'New event: add the certificates without an event to it.', 'flx-certificates' ) ),
		),
		'output'      => $flxs_event_out + array( 'adopted' => array( 'type' => 'Int', 'description' => __( 'Certificates that were added to the new event.', 'flx-certificates' ) ) ),
		'resolve'     => static fn( array $in ): array|WP_Error => FLXS_Event_Service::save( FLXS_Val::row( $in ) ),
	)
);

flx_gql_mutation(
	'flxCertificateEventSetStatus',
	array(
		'description' => __( 'Closes an event (it goes to the archive and takes no new certificates) or reopens it.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => $flxs_event_id + array( 'status' => array( 'type' => 'FlxCertificateEventStatus!', 'description' => __( 'New state.', 'flx-certificates' ) ) ),
		'output'      => $flxs_event_out,
		'resolve'     => static fn( array $in ): array|WP_Error => $flxs_event_answer( FLXS_Event_Service::set_status( flx_gql_int( $in['id'] ?? 0 ), flx_gql_str( $in['status'] ?? '' ) ) ),
	)
);

flx_gql_mutation(
	'flxCertificateEventPublish',
	array(
		'description' => __( 'Makes, links or publishes the page of an event on the site.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => $flxs_event_id,
		'output'      => $flxs_event_out,
		'resolve'     => static fn( array $in ): array|WP_Error => $flxs_event_answer( FLXS_Event_Service::publish( flx_gql_int( $in['id'] ?? 0 ) ) ),
	)
);

flx_gql_mutation(
	'flxCertificateEventDelete',
	array(
		'description' => __( 'Deletes a closed event. Its certificates stay, without an event.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => $flxs_event_id,
		'output'      => array( 'deleted' => array( 'type' => 'Boolean', 'description' => __( 'The event is deleted.', 'flx-certificates' ) ) ),
		'resolve'     => static fn( array $in ): array|WP_Error => FLXS_Event_Service::delete( flx_gql_int( $in['id'] ?? 0 ) ) ?? array( 'deleted' => true ),
	)
);

flx_gql_mutation(
	'flxCertificateSiteSave',
	array(
		'description' => __( 'Saves how the events show on the site. The fields left out keep their value.', 'flx-certificates' ),
		'cap'         => flx_gql_any_cap( 'flxs_manage' ),
		'input'       => array(
			'homeSection'    => array( 'type' => 'Boolean', 'description' => __( 'Show the open events on the home page.', 'flx-certificates' ) ),
			'eventsTitle'    => array( 'type' => 'String', 'description' => __( 'Title of that section.', 'flx-certificates' ) ),
			'eventsSubtitle' => array( 'type' => 'String', 'description' => __( 'Description of that section.', 'flx-certificates' ) ),
			'donateUrl'      => array( 'type' => 'String', 'description' => __( 'Address of the donate button.', 'flx-certificates' ) ),
			'siteBaseCount'  => array( 'type' => 'Int', 'description' => __( 'Number added to the total sapling counter.', 'flx-certificates' ) ),
		),
		'output'      => array( 'site' => array( 'type' => 'FlxCertificateSite', 'description' => __( 'The settings after the change.', 'flx-certificates' ) ) ),
		'resolve'     => static function ( array $in ): array {
			FLXS_Event_Service::save_site( FLXS_Val::row( $in ) );
			return array( 'site' => FLXS_Event_Service::site() );
		},
	)
);
