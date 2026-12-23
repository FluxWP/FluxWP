<?php
/**
 * Certificate settings and the fonts added for the templates.
 *
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/log.php';
require_once dirname( __DIR__ ) . '/queue.php';

/**
 * Settings.
 *
 * @phpstan-type FlxsFont array{id:int,label:string}
 */
final class FLXS_Settings_Service {

	public const FONT_CONTEXT = 'flx-certificates/font';

	/** GraphQL field => stored key. Every one of them has a control on the Settings page. */
	private const FIELDS = array(
		'slug'              => 'slug',
		'orgName'           => 'org_name',
		'codeLength'        => 'code_length',
		'numberFormat'      => 'number_format',
		'noindex'           => 'noindex',
		'messageSms'        => 'msg_sms',
		'messageWhatsapp'   => 'msg_whatsapp',
		'emailSubject'      => 'email_subject',
		'emailBody'         => 'email_body',
		'queueBatch'        => 'queue_batch',
		'maxAttempts'       => 'max_attempts',
		'staffBulk'         => 'staff_bulk',
		'staffOwnOnly'      => 'staff_own_only',
		'lookupEnabled'     => 'lookup_enabled',
		'lookupChannels'    => 'lookup_channels',
		'logRetentionDays'  => 'log_retention',
		'deleteOnUninstall' => 'delete_on_uninstall',
	);

	private const FLAGS = array( 'noindex', 'staff_bulk', 'staff_own_only', 'lookup_enabled', 'delete_on_uninstall' );

	/**
	 * Settings with what the page shows beside them.
	 *
	 * @return array<string,mixed>
	 */
	public static function get(): array {
		global $wpdb;
		/** @var wpdb $wpdb */
		$s   = FLXS_Val::row( flxs_settings() );
		$out = array();
		foreach ( self::FIELDS as $field => $key ) {
			$out[ $field ] = $s[ $key ] ?? null;
			if ( in_array( $key, self::FLAGS, true ) ) {
				$out[ $field ] = ! empty( $s[ $key ] );
			} elseif ( 'lookup_channels' === $key ) {
				$out[ $field ] = self::channels( $s[ $key ] ?? array() );
			}
		}
		return $out + array(
			'homeUrl'     => trailingslashit( home_url() ),
			'cronUrl'     => site_url( 'wp-cron.php?doing_wp_cron' ),
			'runner'      => flxs_queue_runner_name(),
			'tablePrefix' => $wpdb->prefix . 'flxs_',
			'fonts'       => self::fonts(),
		);
	}

	/**
	 * @param mixed $raw Channel keys.
	 * @return list<string>
	 */
	private static function channels( mixed $raw ): array {
		$out = array();
		foreach ( FLXS_Val::arr( $raw ) as $c ) {
			$c = FLXS_Val::str( $c );
			if ( isset( flxs_channels()[ $c ] ) && ! in_array( $c, $out, true ) ) {
				$out[] = $c;
			}
		}
		return $out;
	}

	/** One value as the settings store it, inside the limits of the page. */
	private static function clean( string $key, mixed $v ): mixed {
		$n = FLXS_Val::int( $v );
		$s = FLXS_Val::str( $v );
		switch ( $key ) {
			case 'slug':
				$slug = sanitize_title( $s );
				return '' !== $slug ? $slug : 'sertifika';
			case 'code_length':
				return max( 8, min( 32, $n ) );
			case 'queue_batch':
				return max( 1, min( 200, $n ) );
			case 'max_attempts':
				return max( 1, min( 10, $n ) );
			case 'log_retention':
				return max( 0, $n );
			case 'lookup_channels':
				return self::channels( $v );
			case 'msg_sms':
			case 'msg_whatsapp':
			case 'email_body':
				return sanitize_textarea_field( $s );
			default:
				return in_array( $key, self::FLAGS, true ) ? ( empty( $v ) ? 0 : 1 ) : sanitize_text_field( $s );
		}
	}

	/**
	 * Saves the given fields; the ones left out keep their value.
	 *
	 * @param array<string,mixed> $in Fields.
	 */
	public static function save( array $in ): void {
		$old = FLXS_Val::row( flxs_settings() );
		$new = $old;
		foreach ( self::FIELDS as $field => $key ) {
			if ( array_key_exists( $field, $in ) && null !== $in[ $field ] ) {
				$new[ $key ] = self::clean( $key, $in[ $field ] );
			}
		}
		update_option( 'flxs_settings', $new, false );
		if ( $new['slug'] !== $old['slug'] ) {
			update_option( 'flxs_flush_rewrite', 1 );
		}
		flxs_install_roles();
		$diff = array();
		foreach ( $new as $key => $value ) {
			if ( ( $old[ $key ] ?? null ) !== $value ) {
				$diff[] = $key;
			}
		}
		flxs_log( 'settings_saved', 'settings', 0, $diff ? 'Değişen: ' . implode( ', ', $diff ) : 'Değişiklik yok' );
		// Links, issuer and channels are also on the public pages and in the lists.
		FLXS_Records::purge( array( FLXS_Records::TAG_SETTINGS, FLXS_Records::TAG_LIST ) );
	}

	/**
	 * @return list<FlxsFont>
	 */
	public static function fonts(): array {
		$out = array();
		foreach ( FLXS_Val::arr( get_option( 'flxs_custom_fonts', array() ) ) as $raw ) {
			$font = FLXS_Val::row( $raw );
			$id   = FLXS_Val::int( $font['attachment_id'] ?? 0 );
			if ( $id > 0 ) {
				$out[] = array(
					'id'    => $id,
					'label' => FLXS_Val::str( $font['label'] ?? '' ),
				);
			}
		}
		return $out;
	}

	/**
	 * @param list<FlxsFont> $fonts Fonts.
	 */
	private static function store_fonts( array $fonts ): void {
		update_option( 'flxs_custom_fonts', array_map( static fn( array $f ): array => array( 'attachment_id' => $f['id'], 'label' => $f['label'] ), $fonts ), false );
		FLXS_Records::purge( array( FLXS_Records::TAG_SETTINGS ) );
	}

	/**
	 * Adds an uploaded TTF or OTF to the fonts of the template editor.
	 */
	public static function add_font( string $upload_id, string $label ): ?WP_Error {
		$label = sanitize_text_field( $label );
		$id    = FLXS_Media_Service::attach( $upload_id, self::FONT_CONTEXT, $label );
		if ( $id instanceof WP_Error ) {
			return $id;
		}
		$fonts   = self::fonts();
		$fonts[] = array(
			'id'    => $id,
			'label' => '' !== $label ? $label : basename( (string) get_attached_file( $id ) ),
		);
		self::store_fonts( $fonts );
		return null;
	}

	/**
	 * Takes a font off the list. The file stays in the media library, as before.
	 */
	public static function delete_font( int $id ): ?WP_Error {
		$fonts = self::fonts();
		$left  = array_values( array_filter( $fonts, static fn( array $f ): bool => $f['id'] !== $id ) );
		if ( count( $left ) === count( $fonts ) ) {
			return FLXS_Records::error( 'flxs_404', __( 'Font not found.', 'flx-certificates' ), 'NOT_FOUND', 'id', 404 );
		}
		self::store_fonts( $left );
		return null;
	}
}
