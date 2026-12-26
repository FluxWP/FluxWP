<?php
/**
 * Kimlik ↔ kullanıcı tablosu: {prefix}flxlg_identities. Bir kimlik tek hesaba, bir hesap sağlayıcı başına tek
 * kimliğe bağlanır; ikisini de veritabanı anahtarı korur.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit;

final class FLXLG_Identities {

	const NO_PASSWORD = 'flxlg_no_password';

	public static function table(): string {
		global $wpdb;
		return $wpdb->prefix . 'flxlg_identities';
	}

	public static function install(): void {
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		dbDelta(
			'CREATE TABLE ' . self::table() . " (
				id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
				user_id bigint(20) unsigned NOT NULL,
				provider varchar(20) NOT NULL,
				sub varchar(170) NOT NULL,
				email varchar(190) NOT NULL DEFAULT '',
				refresh text NOT NULL,
				created bigint(20) NOT NULL DEFAULT 0,
				last_used bigint(20) NOT NULL DEFAULT 0,
				PRIMARY KEY  (id),
				UNIQUE KEY identity (provider,sub),
				UNIQUE KEY account (user_id,provider)
			) " . $wpdb->get_charset_collate() . ';'
		);
		update_option( 'flxlg_db_version', FLXLG_DB, true );
	}

	public static function valid_sub( string $provider, string $sub ): bool {
		return (bool) preg_match( 'google' === $provider ? '/^[0-9]{1,170}$/D' : '/^[A-Za-z0-9._-]{1,170}$/D', $sub );
	}

	/** @return array<string,mixed>|null */
	public static function row( string $provider, string $sub ): ?array {
		global $wpdb;
		$r = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . self::table() . ' WHERE provider = %s AND sub = %s', $provider, $sub ), ARRAY_A ); // phpcs:ignore WordPress.DB
		return is_array( $r ) && hash_equals( (string) $r['sub'], $sub ) ? $r : null; // Tablo harf ayırmayabilir; kimlik ayırır.
	}

	/** @return array<string,mixed>|null */
	private static function row_of( int $user_id, string $provider ): ?array {
		global $wpdb;
		$r = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . self::table() . ' WHERE user_id = %d AND provider = %s', $user_id, $provider ), ARRAY_A ); // phpcs:ignore WordPress.DB
		return is_array( $r ) ? $r : null;
	}

	public static function find_user( string $provider, string $sub ): ?WP_User {
		$r = self::row( $provider, $sub );
		$u = $r ? get_userdata( (int) $r['user_id'] ) : false;
		return $u instanceof WP_User ? $u : null;
	}

	/** @return true|WP_Error */
	public static function link( int $user_id, string $provider, string $sub, string $email = '' ) {
		global $wpdb;
		if ( ! FLXLG_Providers::known( $provider ) || ! self::valid_sub( $provider, $sub ) || ! get_userdata( $user_id ) ) {
			return flxlg_error( 'link', __( 'Bu hesap bağlanamadı.', 'flx-login' ) );
		}
		$taken = flxlg_error( 'taken', sprintf( /* translators: %s: Google / Apple */ __( 'Bu %s hesabı başka bir üyeliğe bağlı.', 'flx-login' ), flxlg_label( $provider ) ), 409 );
		$row   = self::row( $provider, $sub );
		if ( $row && ! get_userdata( (int) $row['user_id'] ) ) {
			$wpdb->delete( self::table(), array( 'id' => (int) $row['id'] ) ); // phpcs:ignore WordPress.DB -- Silinmiş hesabın artığı.
			$row = null;
		}
		$email = is_email( $email ) ? strtolower( $email ) : '';
		if ( $row ) {
			if ( (int) $row['user_id'] !== $user_id ) {
				return $taken;
			}
			if ( '' !== $email && $email !== $row['email'] ) {
				$wpdb->update( self::table(), array( 'email' => $email ), array( 'id' => (int) $row['id'] ) ); // phpcs:ignore WordPress.DB
			}
			return true;
		}
		if ( self::row_of( $user_id, $provider ) ) {
			return flxlg_error( 'other_identity', sprintf( /* translators: %s: Google / Apple */ __( 'Bu üyeliğe başka bir %s hesabı bağlı.', 'flx-login' ), flxlg_label( $provider ) ), 409 );
		}
		$quiet = $wpdb->suppress_errors( true ); // İki istek aynı anda gelirse ikincisini benzersiz anahtar durdurur.
		$ok    = $wpdb->insert( // phpcs:ignore WordPress.DB
			self::table(),
			array(
				'user_id'  => $user_id,
				'provider' => $provider,
				'sub'      => $sub,
				'email'    => $email,
				'refresh'  => '',
				'created'  => time(),
			)
		);
		$wpdb->suppress_errors( $quiet );
		if ( ! $ok ) {
			$row = self::row( $provider, $sub );
			return $row && (int) $row['user_id'] === $user_id ? true : $taken;
		}
		/** Hesaba bir kimlik bağlandı. */
		do_action( 'flxlg_linked', $user_id, $provider, $email );
		return true;
	}

	/** @return true|WP_Error */
	public static function unlink( int $user_id, string $provider ) {
		global $wpdb;
		$row = self::row_of( $user_id, $provider );
		if ( ! $row ) {
			return flxlg_error( 'not_linked', __( 'Bu hesap zaten bağlı değil.', 'flx-login' ), 404 );
		}
		if ( ! self::other_way_in( $user_id, $provider ) ) {
			return flxlg_error( 'last_method', sprintf( /* translators: %s: Google / Apple */ __( '%s bu hesaba girmenin tek yolu. Bağlantıyı kaldırmadan önce bir parola belirleyin.', 'flx-login' ), flxlg_label( $provider ) ), 409 );
		}
		self::revoke( $user_id, $provider );
		$wpdb->delete( self::table(), array( 'id' => (int) $row['id'] ) ); // phpcs:ignore WordPress.DB
		/** Hesaptan bir kimlik ayrıldı. */
		do_action( 'flxlg_unlinked', $user_id, $provider );
		return true;
	}

	/** Bu sağlayıcı olmadan da hesaba girilebilir mi: bilinen parola ya da başka bir açık sağlayıcı. */
	public static function other_way_in( int $user_id, string $provider ): bool {
		if ( self::has_password( $user_id ) ) {
			return true;
		}
		foreach ( array_keys( self::links( $user_id ) ) as $p ) {
			if ( $p !== $provider && ! empty( FLXLG_Providers::info( $p )['enabled'] ) ) {
				return true;
			}
		}
		return false;
	}

	/** Kişinin bildiği bir parola var mı (sosyal girişle açılan hesaba rastgele parola yazılır). */
	public static function has_password( int $user_id ): bool {
		/**
		 * @param bool $has     Parola var mı.
		 * @param int  $user_id Kullanıcı.
		 */
		return (bool) apply_filters( 'flxlg_has_password', ! get_user_meta( $user_id, self::NO_PASSWORD, true ), $user_id );
	}

	/** @return array<string,array{email:string,created:int,last_used:int}> */
	public static function links( int $user_id ): array {
		global $wpdb;
		$out = array();
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( 'SELECT provider, email, created, last_used FROM ' . self::table() . ' WHERE user_id = %d ORDER BY id', $user_id ), ARRAY_A ) as $r ) { // phpcs:ignore WordPress.DB
			$out[ (string) $r['provider'] ] = array(
				'email'     => (string) $r['email'],
				'created'   => (int) $r['created'],
				'last_used' => (int) $r['last_used'],
			);
		}
		return $out;
	}

	/** Bu sağlayıcıya bağlı hesap sayısı. */
	public static function count( string $provider ): int {
		global $wpdb;
		return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . self::table() . ' WHERE provider = %s', $provider ) ); // phpcs:ignore WordPress.DB
	}

	public static function touch( int $user_id, string $provider ): void {
		global $wpdb;
		$wpdb->update( // phpcs:ignore WordPress.DB
			self::table(),
			array( 'last_used' => time() ),
			array(
				'user_id'  => $user_id,
				'provider' => $provider,
			)
		);
	}

	/** Apple yenileme belirtecini mühürlü saklar (hesap silinince izni geri almak için). */
	public static function keep_refresh( int $user_id, string $provider, string $token, string $client ): void {
		global $wpdb;
		$sealed = '' !== $token && flxlg_core() ? flx_secret_seal( (string) wp_json_encode( array( $token, $client ) ), 'flx-login' ) : '';
		if ( '' === $sealed ) {
			return;
		}
		$wpdb->update( // phpcs:ignore WordPress.DB
			self::table(),
			array( 'refresh' => $sealed ),
			array(
				'user_id'  => $user_id,
				'provider' => $provider,
			)
		);
	}

	/** @return true|WP_Error */
	public static function revoke( int $user_id, string $provider ) {
		global $wpdb;
		$row = self::row_of( $user_id, $provider );
		if ( ! $row || '' === (string) $row['refresh'] || ! flxlg_core() ) {
			return true;
		}
		$d = json_decode( flx_secret_open( (string) $row['refresh'], 'flx-login' ), true );
		if ( ! is_array( $d ) || 2 !== count( $d ) ) {
			return flxlg_error( 'revoke', sprintf( /* translators: %s: Google / Apple */ __( '%s izni geri alınamadı.', 'flx-login' ), flxlg_label( $provider ) ), 500 );
		}
		$r = FLXLG_Providers::revoke( $provider, (string) $d[0], (string) $d[1] );
		if ( true === $r ) {
			$wpdb->update( self::table(), array( 'refresh' => '' ), array( 'id' => (int) $row['id'] ) ); // phpcs:ignore WordPress.DB
		}
		return $r;
	}

	/** Hesap siliniyor: Apple izni geri alınır, bağlantılar silinir. */
	public static function forget( int $user_id ): void {
		global $wpdb;
		foreach ( array_keys( self::links( $user_id ) ) as $p ) {
			self::revoke( $user_id, $p );
		}
		$wpdb->delete( self::table(), array( 'user_id' => $user_id ) ); // phpcs:ignore WordPress.DB
	}
}
