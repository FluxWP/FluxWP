<?php
/**
 * 3.1.0: the organisation's own payment receipt ("makbuz"), one for all packages.
 *
 * A receipt belongs to a payment: a WooCommerce order ('order', id) or a record of another package ('donation', id…).
 * It has a number (MB-2026-00001), a page with a secret address (/makbuz/{code}) and a PDF (the same address + ".pdf",
 * drawn with Flux Certificates' PDF engine; without it the page is printed). The address is the permission: the payer
 * opens it without an account, so phone, e-mail and address are never on it.
 *
 * The look comes from the site: name, light logo and colours of the organisation profile (Flux Setup) or the theme.
 * A site with its own design changes the texts with flxpay_slip_data, the PDF with flxpay_slip_pdf and the page with
 * the theme file flx-payment/makbuz.php.
 *
 * Off until it is switched on (Payments › Receipt). Then a paid order's receipt goes out by itself, once. An official
 * document made elsewhere (alındı belgesi, e-invoice) can be added to it; the payer downloads it from the same page.
 * The receipt is for information, it does not replace an official document; the note at the bottom says so.
 *
 * Packages:
 *   FLXPAY_Slip::of( 'order', $order_id )       the receipt of a payment (made on first use), null while unpaid
 *   flxpay_slip_subject ( ?array, $source, $id ) what was paid; Flux Donate fills in donations here
 *   flxpay_slip_can     ( bool, $slip )          who may send it and add documents
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Slip {

	/** Raise when the drawing changes: stored PDFs are drawn again. */
	const DESIGN = 1;

	const OPTION = 'flxpay_slip';

	/** Address words that are understood; the site's language decides which one is printed. */
	const SLUGS = array( 'makbuz', 'payment-receipt' );

	/** A receipt goes out by itself only for a payment of the last days, not when an old order is touched. */
	const FRESH = 3 * DAY_IN_SECONDS;

	/* ---------- Settings ---------- */

	/** @return array{on:bool,orders:bool,channels:list<string>,prefix:string,color:string,accent:string,signer:string,signer_title:string,thanks:string,note:string} */
	public static function settings(): array {
		$s = get_option( self::OPTION, array() );
		$s = is_array( $s ) ? $s : array();
		$t = static fn( string $k, string $d = '' ): string => is_string( $s[ $k ] ?? null ) ? $s[ $k ] : $d;
		return array(
			'on'           => ! empty( $s['on'] ),
			'orders'       => (bool) ( $s['orders'] ?? ! defined( 'FLXB_VERSION' ) ), // With Flux Donate: donations only, until product orders are switched on too.
			'channels'     => array_values( array_intersect( array( 'whatsapp', 'email' ), (array) ( $s['channels'] ?? array( 'whatsapp', 'email' ) ) ) ),
			'prefix'       => $t( 'prefix', 'MB' ),
			'color'        => $t( 'color' ),
			'accent'       => $t( 'accent' ),
			'signer'       => $t( 'signer' ),
			'signer_title' => $t( 'signer_title' ),
			'thanks'       => $t( 'thanks' ),
			'note'         => $t( 'note' ),
		);
	}

	public static function on(): bool {
		return self::settings()['on'];
	}

	/** @param array<string,mixed> $in Keys of settings(); the ones left out stay as they are. */
	public static function save_settings( array $in ): void {
		$s = self::settings();
		foreach ( array( 'on', 'orders' ) as $k ) {
			$s[ $k ] = isset( $in[ $k ] ) ? (bool) $in[ $k ] : $s[ $k ];
		}
		if ( isset( $in['channels'] ) ) {
			$s['channels'] = array_values( array_intersect( array( 'whatsapp', 'email' ), (array) $in['channels'] ) );
		}
		if ( isset( $in['prefix'] ) && is_string( $in['prefix'] ) ) {
			$s['prefix'] = substr( strtoupper( (string) preg_replace( '/[^A-Za-z0-9]/', '', $in['prefix'] ) ), 0, 8 );
		}
		foreach ( array( 'color', 'accent' ) as $k ) {
			$s[ $k ] = isset( $in[ $k ] ) && is_string( $in[ $k ] ) ? self::hex( $in[ $k ] ) : $s[ $k ];
		}
		foreach ( array( 'signer', 'signer_title' ) as $k ) {
			$s[ $k ] = isset( $in[ $k ] ) && is_string( $in[ $k ] ) ? sanitize_text_field( $in[ $k ] ) : $s[ $k ];
		}
		foreach ( array( 'thanks', 'note' ) as $k ) {
			$s[ $k ] = isset( $in[ $k ] ) && is_string( $in[ $k ] ) ? trim( sanitize_textarea_field( $in[ $k ] ) ) : $s[ $k ];
		}
		update_option( self::OPTION, $s, true );
	}

	public static function default_thanks(): string {
		return __( 'Ödemeniz için teşekkür ederiz.', 'flx-payment' );
	}

	public static function default_note(): string {
		return __( 'Bu makbuz, ödemenizin bize ulaştığını gösterir. Resmî belge yerine geçmez; banka dekontunuzu da saklayınız.', 'flx-payment' );
	}

	/* ---------- Look: from the site ---------- */

	private static function hex( string $c ): string {
		$c = strtolower( trim( $c ) );
		return preg_match( '/^#[0-9a-f]{6}$/', $c ) ? $c : '';
	}

	/** Mix with white (+) or black (-). */
	public static function shade( string $hex, float $f ): string {
		$out = '#';
		foreach ( str_split( substr( $hex, 1 ), 2 ) as $c ) {
			$v    = hexdec( $c );
			$v    = $f < 0 ? $v * ( 1 + $f ) : $v + ( 255 - $v ) * $f;
			$out .= str_pad( dechex( (int) round( max( 0, min( 255, $v ) ) ) ), 2, '0', STR_PAD_LEFT );
		}
		return $out;
	}

	/** 0 (black) … 1 (white). */
	private static function light( string $hex ): float {
		list( $r, $g, $b ) = array_map( 'hexdec', str_split( substr( $hex, 1 ), 2 ) );
		return ( 0.299 * $r + 0.587 * $g + 0.114 * $b ) / 255;
	}

	/** @param mixed $v Media id or address. */
	private static function media_url( $v ): string {
		return is_numeric( $v ) ? ( (int) $v > 0 ? (string) wp_get_attachment_url( (int) $v ) : '' ) : ( is_string( $v ) ? $v : '' );
	}

	/** A file of this site (SVG, PNG, JPG) behind an address; '' when it is elsewhere. */
	public static function local_file( string $url ): string {
		$cut  = static fn( string $u ): string => (string) preg_replace( '#^https?:#i', '', $u );
		$url  = $cut( (string) strtok( $url, '?' ) );
		$up   = wp_upload_dir( null, false );
		$real = false;
		foreach ( array( (string) $up['baseurl'] => (string) $up['basedir'], content_url() => WP_CONTENT_DIR ) as $base => $dir ) {
			$base = $cut( trailingslashit( $base ) );
			if ( '' !== $url && 0 === strpos( $url, $base ) ) {
				$real = realpath( $dir . '/' . rawurldecode( substr( $url, strlen( $base ) ) ) );
				$root = realpath( $dir );
				$real = $real && $root && 0 === strpos( $real, $root . DIRECTORY_SEPARATOR ) ? $real : false;
				break;
			}
		}
		return $real && preg_match( '/\.(svg|png|jpe?g)$/i', $real ) && is_readable( $real ) ? $real : '';
	}

	/**
	 * Name, logo and colours of the site.
	 *
	 * @return array{name:string,logo:string,on_dark:bool,color:string,accent:string}
	 */
	public static function brand(): array {
		$p     = static fn( string $k ) => function_exists( 'flx_profile' ) ? flx_profile( $k, '' ) : '';
		$name  = (string) $p( 'name' );
		$light = self::media_url( $p( 'logo_light' ) );
		$logo  = self::media_url( $p( 'logo' ) );
		if ( '' === $light && function_exists( 'flx_logo_files' ) ) {
			$f     = flx_logo_files();
			$logo  = '' !== $logo ? $logo : (string) $f['light'];
			$light = $f['dark'] !== $f['light'] ? (string) $f['dark'] : '';
		}
		$logo = '' !== $logo ? $logo : self::media_url( (int) get_theme_mod( 'custom_logo' ) );
		$main = self::theme_color( 'primary' );
		$main = '' !== $main ? $main : self::hex( (string) $p( 'colors.primary' ) );
		$main = '' !== $main ? $main : '#1f2937';
		$dark = self::hex( self::settings()['color'] );
		$dark = '' !== $dark ? $dark : self::theme_color( 'primary-dark' );
		$dark = '' !== $dark ? $dark : self::shade( $main, -0.45 );
		while ( self::light( $dark ) > 0.32 ) { // White text is read on it.
			$dark = self::shade( $dark, -0.15 );
		}
		$accent = self::hex( self::settings()['accent'] );
		$accent = '' !== $accent ? $accent : self::theme_color( 'leaf' );
		$accent = '' !== $accent ? $accent : $main;
		while ( self::light( $accent ) < 0.62 ) {
			$accent = self::shade( $accent, 0.15 );
		}
		$b = array(
			'name'    => '' !== $name ? $name : wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ),
			'logo'    => '' !== $light ? $light : $logo,
			'on_dark' => '' !== $light,
			'color'   => $dark,
			'accent'  => $accent,
		);
		return array_merge( $b, array_intersect_key( (array) apply_filters( 'flxpay_slip_brand', $b ), $b ) );
	}

	private static function theme_color( string $slug ): string {
		foreach ( (array) wp_get_global_settings( array( 'color', 'palette', 'theme' ) ) as $c ) {
			if ( is_array( $c ) && ( $c['slug'] ?? '' ) === $slug && '' !== self::hex( (string) ( $c['color'] ?? '' ) ) ) {
				return self::hex( (string) $c['color'] );
			}
		}
		return '';
	}

	/* ---------- Records ---------- */

	public static function table(): string {
		global $wpdb;
		return $wpdb->prefix . 'flxpay_slips';
	}

	public static function schema( string $collate ): string {
		return 'CREATE TABLE ' . self::table() . " (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			number varchar(40) NOT NULL,
			code varchar(40) NOT NULL,
			source varchar(20) NOT NULL,
			source_id bigint(20) unsigned NOT NULL,
			doc varchar(120) NOT NULL DEFAULT '',
			doc_name varchar(190) NOT NULL DEFAULT '',
			sent_at datetime NULL,
			doc_sent_at datetime NULL,
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY number (number),
			UNIQUE KEY code (code),
			UNIQUE KEY src (source,source_id)
		) $collate;";
	}

	/** @return array<string,string>|null */
	private static function row( string $where, ...$args ): ?array {
		global $wpdb;
		$r = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . self::table() . ' WHERE ' . $where, ...$args ), ARRAY_A ); // phpcs:ignore WordPress.DB -- fixed conditions of this class
		return is_array( $r ) ? array_map( 'strval', $r ) : null;
	}

	/** @return array<string,string>|null */
	public static function get( int $id ): ?array {
		return self::row( 'id = %d', $id );
	}

	/**
	 * The receipt of a payment; made on first use, null while it is not paid.
	 *
	 * @return array<string,string>|null
	 */
	public static function of( string $source, int $id ): ?array {
		$have = self::row( 'source = %s AND source_id = %d', $source, $id );
		if ( $have ) {
			return $have;
		}
		$s = self::subject( $source, $id );
		if ( ! $s || 'paid' !== $s['state'] ) {
			return null;
		}
		global $wpdb;
		$lock = 'flxpay_slip_' . get_current_blog_id();
		$wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 5)', $lock ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		$have = self::row( 'source = %s AND source_id = %d', $source, $id );
		if ( ! $have ) {
			$year = (string) wp_date( 'Y' );
			$key  = 'flxpay_slip_seq_' . $year;
			$n    = 1 + (int) $wpdb->get_var( $wpdb->prepare( "SELECT option_value FROM {$wpdb->options} WHERE option_name = %s", $key ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery -- a cached value may be old inside the lock
			update_option( $key, $n, false );
			$pre = self::settings()['prefix'];
			$wpdb->insert( // phpcs:ignore WordPress.DB.DirectDatabaseQuery
				self::table(),
				array(
					'number'     => ( '' !== $pre ? $pre . '-' : '' ) . $year . '-' . str_pad( (string) $n, 5, '0', STR_PAD_LEFT ),
					'code'       => bin2hex( random_bytes( 12 ) ),
					'source'     => $source,
					'source_id'  => $id,
					'created_at' => current_time( 'mysql', true ),
				)
			);
			$have = self::row( 'source = %s AND source_id = %d', $source, $id );
		}
		$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		return $have;
	}

	/** @param array<string,mixed> $set Columns. */
	private static function update( int $id, array $set ): void {
		global $wpdb;
		$wpdb->update( self::table(), $set, array( 'id' => $id ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	}

	/** A payment deleted for good: its receipt and files go too. */
	public static function forget( string $source, int $id ): void {
		$slip = self::row( 'source = %s AND source_id = %d', $source, $id );
		if ( $slip ) {
			self::drop_pdf( (int) $slip['id'] );
			self::remove_doc( $slip );
			global $wpdb;
			$wpdb->delete( self::table(), array( 'id' => (int) $slip['id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
		}
	}

	/**
	 * @param array<string,string> $slip Receipt.
	 * @param string               $what '' the page, 'pdf' the PDF, 'doc' the official document.
	 */
	public static function url( array $slip, string $what = '' ): string {
		if ( ! get_option( 'permalink_structure' ) ) {
			return add_query_arg( array_filter( array( 'flxpay_slip' => $slip['code'], 'part' => $what ) ), home_url( '/' ) );
		}
		$slug = 0 === strpos( get_locale(), 'tr' ) ? self::SLUGS[0] : self::SLUGS[1];
		return home_url( '/' . $slug . '/' . $slip['code'] . ( 'pdf' === $what ? '.pdf' : ( 'doc' === $what ? '/belge' : '' ) ) );
	}

	/* ---------- What was paid ---------- */

	/**
	 * State, texts and lines of a payment.
	 *
	 * @return array<string,mixed>|null state (paid|refunded|unpaid), kind (payment|donation…), title, party, donor, under, date,
	 *         method, ref_label, ref, rows (title, count, unit, amount, names), total, currency, thanks, locale,
	 *         contact {name, phone, email}, order_id
	 */
	public static function subject( string $source, int $id ): ?array {
		$order = 'order' === $source && function_exists( 'wc_get_order' ) ? wc_get_order( $id ) : null;
		$s     = apply_filters( 'flxpay_slip_subject', $order instanceof WC_Order ? FLXPAY_Slip_Order::subject( $order ) : null, $source, $id );
		if ( ! is_array( $s ) ) {
			return null;
		}
		return $s + array(
			'state'     => 'unpaid',
			'kind'      => 'payment',
			'title'     => __( 'Ödeme makbuzu', 'flx-payment' ),
			'party'     => __( 'Ödeyen', 'flx-payment' ),
			'donor'     => '',
			'under'     => array(),
			'date'      => '',
			'method'    => '',
			'ref_label' => __( 'Sipariş no', 'flx-payment' ),
			'ref'       => '',
			'item'      => __( 'Açıklama', 'flx-payment' ),
			'rows'      => array(),
			'total'     => 0.0,
			'currency'  => flxpay_currency(),
			'thanks'    => '',
			'locale'    => '',
			'contact'   => array(),
			'order_id'  => 0,
		);
	}

	/**
	 * Everything the page and the PDF print, in the current language.
	 *
	 * @param array<string,string> $slip Receipt.
	 * @param array<string,mixed>  $s    Its subject.
	 * @return array<string,mixed>
	 */
	public static function data( array $slip, array $s ): array {
		$set = self::settings();
		$b   = self::brand();
		$s   = array_merge(
			$s,
			array(
				'number' => $slip['number'],
				'url'    => self::url( $slip ),
				'brand'  => $b,
				'words'  => 0 === strpos( determine_locale(), 'tr' ) ? self::words_tr( (float) $s['total'], (string) $s['currency'] ) : '',
				'thanks' => '' !== $set['thanks'] ? $set['thanks'] : ( '' !== $s['thanks'] ? $s['thanks'] : self::default_thanks() ),
				'note'   => '' !== $set['note'] ? $set['note'] : self::default_note(),
				'signer' => array( 'name' => '' !== $set['signer'] ? $set['signer'] : $b['name'], 'title' => $set['signer_title'] ),
			)
		);
		unset( $s['contact'] );
		return (array) apply_filters( 'flxpay_slip_data', $s, $slip );
	}

	/** "yedi yüz elli Türk lirası"; '' for a currency without words here. */
	public static function words_tr( float $amount, string $currency ): string {
		$units = array(
			'TRY' => array( 'Türk lirası', 'kuruş' ),
			'EUR' => array( 'avro', 'sent' ),
			'USD' => array( 'ABD doları', 'sent' ),
			'GBP' => array( 'İngiliz sterlini', 'peni' ),
		);
		$cents = (int) round( $amount * 100 );
		if ( ! isset( $units[ $currency ] ) || $cents <= 0 || $cents >= 100000000000000 ) {
			return '';
		}
		$one   = array( '', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz' );
		$ten   = array( '', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan' );
		$three = static function ( int $n ) use ( $one, $ten ): array {
			$h = intdiv( $n, 100 );
			return array_filter( array( $h > 1 ? $one[ $h ] : '', $h ? 'yüz' : '', $ten[ intdiv( $n % 100, 10 ) ], $one[ $n % 10 ] ) );
		};
		$say   = static function ( int $n ) use ( $three ): string {
			$out = array();
			foreach ( array( 'milyar' => 1000000000, 'milyon' => 1000000, 'bin' => 1000, '' => 1 ) as $word => $size ) {
				$part = intdiv( $n, $size );
				$n   %= $size;
				if ( $part ) {
					$out = array_merge( $out, 'bin' === $word && 1 === $part ? array() : $three( $part ), array_filter( array( $word ) ) );
				}
			}
			return implode( ' ', $out );
		};
		$main = intdiv( $cents, 100 );
		$rest = $cents % 100;
		return implode( ' ', array_filter( array( $main ? $say( $main ) . ' ' . $units[ $currency ][0] : '', $rest ? $say( $rest ) . ' ' . $units[ $currency ][1] : '' ) ) );
	}

	/**
	 * Run with the payer's language.
	 *
	 * @param array<string,mixed> $s  Subject.
	 * @param callable            $fn Work.
	 * @return mixed
	 */
	private static function in_locale( array $s, callable $fn ) {
		$loc = '' !== (string) $s['locale'] ? (string) $s['locale'] : get_locale();
		$on  = determine_locale() !== $loc && switch_to_locale( $loc );
		try {
			return $fn();
		} finally {
			if ( $on ) {
				restore_previous_locale();
			}
		}
	}

	/* ---------- Files ---------- */

	public static function dir(): string {
		$dir = trailingslashit( (string) wp_upload_dir( null, false )['basedir'] ) . 'flxpay-makbuz';
		flx_private_dir( $dir );
		return $dir;
	}

	/** Can this site draw PDFs (Flux Certificates)? */
	public static function pdf_ready(): bool {
		return ( defined( 'FLXS_DIR' ) && function_exists( 'flxs_load_tcpdf' ) ) || has_filter( 'flxpay_slip_pdf' );
	}

	/** @param array<string,mixed> $data data(). */
	public static function filename( array $data ): string {
		return sanitize_file_name( str_replace( ' ', '-', remove_accents( (string) $data['title'] ) ) . '-' . $data['number'] ) . '.pdf';
	}

	/**
	 * The PDF as a file; drawn again only when something on it changed. '' when it cannot be made.
	 *
	 * @param array<string,string> $slip Receipt.
	 * @param array<string,mixed>  $data data().
	 */
	public static function pdf( array $slip, array $data ): string {
		if ( ! self::pdf_ready() ) {
			return '';
		}
		$logo = self::local_file( (string) $data['brand']['logo'] );
		$mark = hash( 'sha256', (string) wp_json_encode( array( self::DESIGN, FLXPAY_VERSION, $data, '' !== $logo ? filemtime( $logo ) : 0, $slip['code'], determine_locale() ) ) );
		$file = self::dir() . '/' . (int) $slip['id'] . '-' . substr( $mark, 0, 40 ) . '.pdf';
		if ( is_file( $file ) ) {
			return $file;
		}
		$own = apply_filters( 'flxpay_slip_pdf', null, $data, $slip );
		$pdf = is_string( $own ) && '' !== $own ? $own : FLXPAY_Slip_Pdf::draw( $data );
		if ( '' === $pdf ) {
			return '';
		}
		self::drop_pdf( (int) $slip['id'] );
		$tmp = $file . '.' . wp_generate_password( 8, false ) . '.tmp';
		return false !== file_put_contents( $tmp, $pdf ) && rename( $tmp, $file ) ? $file : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions
	}

	private static function drop_pdf( int $id ): void {
		foreach ( (array) glob( self::dir() . '/' . $id . '-*.pdf' ) as $old ) {
			wp_delete_file( (string) $old );
		}
	}

	/**
	 * The official document added to a receipt.
	 *
	 * @param array<string,string> $slip Receipt.
	 * @return array{path:string,name:string,type:string}|null
	 */
	public static function doc( array $slip ): ?array {
		if ( ! preg_match( '/^belge-' . (int) $slip['id'] . '-[a-f0-9]{32}\.(pdf|jpg|png)$/D', $slip['doc'], $m ) || ! is_file( self::dir() . '/' . $slip['doc'] ) ) {
			return null;
		}
		return array(
			'path' => self::dir() . '/' . $slip['doc'],
			'name' => '' !== $slip['doc_name'] ? $slip['doc_name'] : $slip['doc'],
			'type' => array( 'pdf' => 'application/pdf', 'jpg' => 'image/jpeg', 'png' => 'image/png' )[ $m[1] ],
		);
	}

	/**
	 * @param array<string,string> $slip Receipt.
	 * @param array<string,mixed>  $file Uploaded file ($_FILES entry).
	 * @return true|WP_Error
	 */
	public static function add_doc( array $slip, array $file ) {
		$tmp = (string) ( $file['tmp_name'] ?? '' );
		if ( '' === $tmp || ! empty( $file['error'] ) || ! is_uploaded_file( $tmp ) ) {
			return new WP_Error( 'flxpay_file', __( 'Dosya yüklenemedi. Lütfen yeniden deneyin.', 'flx-payment' ), array( 'status' => 400 ) );
		}
		$check = wp_check_filetype_and_ext( $tmp, (string) $file['name'], array( 'pdf' => 'application/pdf', 'jpg|jpeg' => 'image/jpeg', 'png' => 'image/png' ) );
		$ext   = array( 'application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png' )[ (string) $check['type'] ] ?? '';
		if ( '' === $ext || ( 'pdf' === $ext && '%PDF-' !== file_get_contents( $tmp, false, null, 0, 5 ) ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions
			return new WP_Error( 'flxpay_type', __( 'Yalnız PDF, JPG veya PNG dosyası eklenebilir.', 'flx-payment' ), array( 'status' => 415 ) );
		}
		$name = 'belge-' . (int) $slip['id'] . '-' . bin2hex( random_bytes( 16 ) ) . '.' . $ext;
		if ( ! move_uploaded_file( $tmp, self::dir() . '/' . $name ) ) {
			return new WP_Error( 'flxpay_move', __( 'Dosya kaydedilemedi.', 'flx-payment' ), array( 'status' => 500 ) );
		}
		$old  = self::doc( $slip );
		$orig = sanitize_file_name( wp_basename( (string) $file['name'] ) );
		self::update( (int) $slip['id'], array( 'doc' => $name, 'doc_name' => mb_substr( $orig, -190 ), 'doc_sent_at' => null ) );
		if ( $old ) {
			wp_delete_file( $old['path'] );
		}
		return true;
	}

	/** @param array<string,string> $slip Receipt. */
	public static function remove_doc( array $slip ): void {
		$old = self::doc( $slip );
		self::update( (int) $slip['id'], array( 'doc' => '', 'doc_name' => '', 'doc_sent_at' => null ) );
		if ( $old ) {
			wp_delete_file( $old['path'] );
		}
	}

	/* ---------- Sending ---------- */

	/** Do paid orders of this kind get a receipt? */
	public static function wants( array $subject ): bool {
		$s = self::settings();
		return $s['on'] && ( 'payment' !== $subject['kind'] || $s['orders'] );
	}

	/** An order was paid: its receipt goes out shortly after, behind the certificates. */
	public static function on_paid( $order_id ): void {
		$id = (int) $order_id;
		if ( $id && self::on() && ! wp_next_scheduled( 'flxpay_slip_send', array( $id ) ) ) {
			$order = wc_get_order( $id );
			if ( $order instanceof WC_Order && ! $order->get_meta( '_flxpay_slip_sent' ) ) {
				wp_schedule_single_event( time() + 45, 'flxpay_slip_send', array( $id ) );
			}
		}
	}

	/** Cron: send an order's receipt once. */
	public static function auto( $order_id ): void {
		$order = wc_get_order( (int) $order_id );
		if ( ! $order instanceof WC_Order || ! $order->is_paid() || $order->get_meta( '_flxpay_slip_sent' ) ) {
			return;
		}
		$when = $order->get_date_paid();
		$s    = self::subject( 'order', $order->get_id() );
		if ( ! $s || ! self::wants( $s ) || ! $when || $when->getTimestamp() < time() - self::FRESH ) {
			return;
		}
		$order->update_meta_data( '_flxpay_slip_sent', (string) time() ); // First: two runs must not send twice.
		$order->save_meta_data();
		$slip = self::of( 'order', $order->get_id() );
		if ( $slip ) {
			self::send( $slip );
		}
	}

	/**
	 * Text, file and address of the message, in the payer's language.
	 *
	 * @param array<string,string> $slip Receipt.
	 * @return array{text:string,title:string,number:string,url:string,file:string,file_name:string,file_url:string,name:string,phone:string,email:string}|null
	 */
	public static function message( array $slip, string $kind = 'slip' ): ?array {
		$s   = self::subject( $slip['source'], (int) $slip['source_id'] );
		$doc = 'doc' === $kind ? self::doc( $slip ) : null;
		if ( ! $s || 'paid' !== $s['state'] || ( 'doc' === $kind && ! $doc ) ) {
			return null;
		}
		return self::in_locale(
			$s,
			static function () use ( $slip, $doc ): ?array {
				$s = self::subject( $slip['source'], (int) $slip['source_id'] );
				if ( ! $s ) {
					return null;
				}
				$d    = self::data( $slip, $s );
				$name = trim( (string) ( $s['contact']['name'] ?? '' ) );
				$url  = self::url( $slip );
				$line = $doc
					? __( 'Ödemenizin resmî belgesi hazır.', 'flx-payment' )
					/* translators: 1: receipt title, 2: number */
					: sprintf( __( '%1$s hazır (%2$s).', 'flx-payment' ), $d['title'], $slip['number'] );
				/* translators: %s: name */
				$hello = '' !== $name ? sprintf( __( 'Sayın %s,', 'flx-payment' ), $name ) . "\n\n" : '';
				$file  = $doc ? $doc['path'] : self::pdf( $slip, $d );
				return array(
					'text'      => $hello . ( $doc ? '' : $d['thanks'] . "\n\n" ) . $line . "\n" . $url . "\n\n" . $d['brand']['name'],
					'title'     => $doc ? __( 'Resmî belge', 'flx-payment' ) : (string) $d['title'],
					'number'    => $slip['number'],
					'url'       => $url,
					'file'      => $file,
					'file_name' => $doc ? $doc['name'] : self::filename( $d ),
					'file_url'  => '' !== $file ? self::url( $slip, $doc ? 'doc' : 'pdf' ) : '',
					'name'      => $name,
					'phone'     => (string) ( $s['contact']['phone'] ?? '' ),
					'email'     => (string) ( $s['contact']['email'] ?? '' ),
				);
			}
		);
	}

	/**
	 * Send the receipt ('slip') or the official document ('doc') to the payer.
	 *
	 * @param array<string,string> $slip Receipt.
	 * @return array{sent:list<string>,failed:list<string>}
	 */
	public static function send( array $slip, string $kind = 'slip' ): array {
		$out = array( 'sent' => array(), 'failed' => array() );
		$m   = self::message( $slip, $kind );
		if ( ! $m ) {
			return $out;
		}
		$ways = self::settings()['channels'];
		if ( in_array( 'whatsapp', $ways, true ) && '' !== $m['phone'] ) {
			$ok = self::whatsapp( $m );
			if ( null !== $ok ) {
				$out[ $ok ? 'sent' : 'failed' ][] = 'WhatsApp';
			}
		}
		if ( in_array( 'email', $ways, true ) && is_email( $m['email'] ) ) {
			$out[ self::email( $m, $kind ) ? 'sent' : 'failed' ][] = __( 'E-posta', 'flx-payment' );
		}
		if ( $out['sent'] ) {
			self::mark_sent( $slip, $kind );
		}
		$order = 'order' === $slip['source'] && function_exists( 'wc_get_order' ) ? wc_get_order( (int) $slip['source_id'] ) : null;
		if ( $order instanceof WC_Order && ( $out['sent'] || $out['failed'] ) ) {
			$note = array();
			if ( $out['sent'] ) {
				/* translators: 1: document, 2: channels */
				$note[] = sprintf( __( '%1$s gönderildi: %2$s.', 'flx-payment' ), $m['title'], implode( ', ', $out['sent'] ) );
			}
			if ( $out['failed'] ) {
				/* translators: 1: document, 2: channels */
				$note[] = sprintf( __( '%1$s gönderilemedi: %2$s.', 'flx-payment' ), $m['title'], implode( ', ', $out['failed'] ) );
			}
			$order->add_order_note( implode( ' ', $note ) );
		}
		return $out;
	}

	/** @param array<string,string> $slip Receipt. */
	public static function mark_sent( array $slip, string $kind = 'slip' ): void {
		self::update( (int) $slip['id'], array( 'doc' === $kind ? 'doc_sent_at' : 'sent_at' => current_time( 'mysql', true ) ) );
	}

	/**
	 * Flux Mail attaches the file; Flux Certificates' queue sends the text with the address.
	 *
	 * @param array<string,string> $m message().
	 * @return bool|null Null: no WhatsApp line.
	 */
	private static function whatsapp( array $m ): ?bool {
		if ( function_exists( 'flxi_send_message' ) && function_exists( 'flxi_get_channel_connection' ) && flxi_get_channel_connection( 'whatsapp' ) ) {
			$r = flxi_send_message( 'whatsapp', $m['phone'], $m['text'], array_filter( array( 'source' => 'flxpay_makbuz', 'media' => $m['file_url'], 'file_name' => '' !== $m['file_url'] ? $m['file_name'] : '' ) ) );
			return is_array( $r ) ? ! empty( $r['ok'] ) : (bool) $r;
		}
		if ( function_exists( 'flxs_enqueue' ) && function_exists( 'flxs_resolve_provider' ) && flxs_resolve_provider( 'whatsapp' ) ) {
			$r = flxs_enqueue( array( 'channel' => 'whatsapp', 'recipient' => $m['phone'], 'recipient_name' => $m['name'], 'body' => $m['text'], 'source' => 'flxpay_makbuz' ) );
			if ( ! is_wp_error( $r ) && function_exists( 'flxs_kick_queue' ) ) {
				flxs_kick_queue();
			}
			return ! is_wp_error( $r );
		}
		return null;
	}

	/** @param array<string,string> $m message(). */
	private static function email( array $m, string $kind ): bool {
		$files = '' !== $m['file'] ? array( $m['file_name'] => $m['file'] ) : array();
		if ( function_exists( 'flxi_send_email' ) ) {
			return (bool) flxi_send_email(
				array(
					'to'          => $m['email'],
					'template'    => 'doc' === $kind ? 'flx-payment/doc' : 'flx-payment/slip',
					'vars'        => array( 'ad' => $m['name'], 'belge' => $m['title'], 'makbuz_no' => $m['number'], 'link' => $m['url'] ),
					'attachments' => $files,
				)
			);
		}
		return wp_mail( $m['email'], $m['title'] . ' · ' . self::brand()['name'], $m['text'], array(), $files );
	}

	/** Filter flxi_email_types: both e-mails are edited in Flux Mail. */
	public static function email_types( $types ): array {
		$types = (array) $types;
		$one   = static fn( string $label, string $about, string $text ): array => array(
			'group'       => 'Flux Payment',
			'can_disable' => true,
			'label'       => $label,
			'description' => $about,
			'recipient'   => 'user',
			'vars'        => array(
				'ad'        => __( 'Ödeyenin adı', 'flx-payment' ),
				'belge'     => __( 'Belgenin adı', 'flx-payment' ),
				'makbuz_no' => __( 'Makbuz no', 'flx-payment' ),
				'link'      => __( 'Makbuz sayfası', 'flx-payment' ),
			),
			'sample'      => array( 'ad' => 'Ayşe Yılmaz', 'belge' => $label, 'makbuz_no' => 'MB-2026-00001', 'link' => home_url( '/' ) ),
			'defaults'    => array(
				'subject'     => '{belge} · {kurum}',
				'heading'     => '{belge}',
				'body'        => '<p>' . sprintf( /* translators: %s: name */ __( 'Sayın %s,', 'flx-payment' ), '{ad}' ) . '</p><p>' . $text . '</p>',
				'button_text' => __( 'Görüntüle', 'flx-payment' ),
				'button_url'  => '{link}',
				'sender'      => 'info',
				'enabled'     => 1,
			),
		);
		$types['flx-payment/slip'] = $one( __( 'Ödeme makbuzu', 'flx-payment' ), __( 'Ödeme onaylanınca makbuzun PDF\'iyle gider (Ödemeler › Makbuz).', 'flx-payment' ), __( 'Teşekkür ederiz. {makbuz_no} numaralı makbuzunuz ektedir.', 'flx-payment' ) );
		$types['flx-payment/doc']  = $one( __( 'Resmî belge', 'flx-payment' ), __( 'Ekip ödemeye resmî makbuz ya da fatura ekleyince gider.', 'flx-payment' ), __( 'Ödemenizin resmî belgesi ektedir.', 'flx-payment' ) );
		return $types;
	}

	/* ---------- For the payer ---------- */

	/**
	 * Address of a paid order's receipt; '' when it gets none.
	 */
	public static function order_url( WC_Order $order, string $what = '' ): string {
		if ( ! self::on() || ! $order->is_paid() ) {
			return '';
		}
		$s    = self::subject( 'order', $order->get_id() );
		$slip = $s && 'paid' === $s['state'] && self::wants( $s ) ? self::of( 'order', $order->get_id() ) : null;
		return ! $slip || ( 'doc' === $what && ! self::doc( $slip ) ) ? '' : self::url( $slip, $what );
	}

	/** My account › Orders: "Makbuz" next to "View". */
	public static function account_action( $actions, $order ): array {
		$actions = (array) $actions;
		$url     = $order instanceof WC_Order ? self::order_url( $order ) : '';
		if ( '' !== $url ) {
			$actions['flxpay_slip'] = array( 'url' => $url, 'name' => __( 'Makbuz', 'flx-payment' ) );
		}
		return $actions;
	}

	/** Thank-you page of a product order (Flux Donate has its own card for donations). */
	public static function thankyou( $order_id ): void {
		$order = wc_get_order( (int) $order_id );
		$s     = $order instanceof WC_Order && self::on() ? self::subject( 'order', $order->get_id() ) : null;
		$url   = $s && 'payment' === $s['kind'] ? self::order_url( $order ) : '';
		if ( '' !== $url ) {
			echo '<p class="flxpay-slip"><a class="button" href="' . esc_url( $url ) . '" target="_blank" rel="noopener">' . esc_html__( 'Ödeme makbuzu', 'flx-payment' ) . '</a></p>';
		}
	}

	/** /makbuz/{code}[.pdf|/belge] (wp_loaded; the caller looks at the address first). */
	public static function serve(): void {
		$path = (string) wp_parse_url( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- matched below
		$base = rtrim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
		$part = '';
		if ( isset( $_GET['flxpay_slip'] ) && is_string( $_GET['flxpay_slip'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			$code = sanitize_text_field( wp_unslash( $_GET['flxpay_slip'] ) ); // phpcs:ignore WordPress.Security.NonceVerification
			$part = isset( $_GET['part'] ) && in_array( $_GET['part'], array( 'pdf', 'doc' ), true ) ? $_GET['part'] : ''; // phpcs:ignore WordPress.Security
		} elseif ( preg_match( '~^' . preg_quote( $base, '~' ) . '/(?:[a-z]{2}(?:-[a-z]{2})?/)?(?:' . implode( '|', self::SLUGS ) . ')/([a-f0-9]{24})(\.pdf|/belge)?/?$~D', $path, $m ) ) {
			$code = $m[1];
			$part = array( '.pdf' => 'pdf', '/belge' => 'doc' )[ $m[2] ?? '' ] ?? '';
		} else {
			return;
		}
		if ( ! defined( 'DONOTCACHEPAGE' ) ) {
			define( 'DONOTCACHEPAGE', true );
		}
		nocache_headers();
		header( 'X-Robots-Tag: noindex, nofollow, noarchive' );
		header( 'Referrer-Policy: no-referrer' );
		$slip = preg_match( '/^[a-f0-9]{24}$/D', $code ) ? self::row( 'code = %s', $code ) : null;
		$s    = $slip ? self::subject( $slip['source'], (int) $slip['source_id'] ) : null;
		if ( ! $slip || ! $s ) {
			wp_die( esc_html__( 'Makbuz bulunamadı.', 'flx-payment' ), '', array( 'response' => 404 ) );
		}
		self::in_locale(
			$s,
			static function () use ( $slip, $part ) {
				self::answer( $slip, (array) self::subject( $slip['source'], (int) $slip['source_id'] ), $part );
			}
		);
		exit;
	}

	/**
	 * @param array<string,string> $slip Receipt.
	 * @param array<string,mixed>  $s    Its subject.
	 */
	private static function answer( array $slip, array $s, string $part ): void {
		if ( 'paid' !== $s['state'] ) {
			wp_die( esc_html( 'refunded' === $s['state'] ? __( 'Bu ödeme iade edildi.', 'flx-payment' ) : __( 'Makbuz, ödeme alınınca hazır olur.', 'flx-payment' ) ), '', array( 'response' => 'refunded' === $s['state'] ? 410 : 404 ) );
		}
		if ( 'doc' === $part ) {
			$doc = self::doc( $slip );
			if ( ! $doc ) {
				wp_die( esc_html__( 'Bu belge artık burada değil.', 'flx-payment' ), '', array( 'response' => 404 ) );
			}
			flx_send_file( $doc['path'], array( 'filename' => $doc['name'], 'type' => $doc['type'], 'inline' => true ) );
			return;
		}
		$data = self::data( $slip, $s );
		$file = 'pdf' === $part ? self::pdf( $slip, $data ) : '';
		if ( '' !== $file ) {
			flx_send_file( $file, array( 'filename' => self::filename( $data ), 'type' => 'application/pdf', 'inline' => ! isset( $_GET['indir'] ) ) ); // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		self::page( $data, self::pdf_ready() ? add_query_arg( 'indir', '1', self::url( $slip, 'pdf' ) ) : '', self::doc( $slip ) ? self::url( $slip, 'doc' ) : '' );
	}

	/** @param array<string,mixed> $data data(). */
	private static function page( array $data, string $pdf, string $doc ): void {
		header( 'Content-Type: text/html; charset=utf-8' );
		$own = locate_template( 'flx-payment/makbuz.php' );
		include '' !== $own ? $own : FLXPOS_DIR . 'templates/makbuz.php';
	}

	/** admin-post: what the receipt looks like with the saved settings. */
	public static function sample(): void {
		check_admin_referer( 'flxpay_slip_sample' );
		if ( ! FLXPOS_Admin::can_pos() ) {
			wp_die( esc_html__( 'Bunu yapmaya yetkiniz yok.', 'flx-payment' ), 403 );
		}
		$slip = array( 'id' => '0', 'number' => ltrim( self::settings()['prefix'] . '-', '-' ) . wp_date( 'Y' ) . '-00001', 'code' => str_repeat( '0', 24 ), 'source' => 'sample', 'source_id' => '0', 'doc' => '', 'doc_name' => '' );
		add_filter( 'flxpay_slip_subject', array( __CLASS__, 'sample_subject' ), 1, 2 );
		$data = self::data( $slip, (array) self::subject( 'sample', 0 ) );
		$pdf  = self::pdf( $slip, $data );
		nocache_headers();
		if ( '' !== $pdf ) {
			flx_send_file( $pdf, array( 'filename' => self::filename( $data ), 'type' => 'application/pdf', 'inline' => true ) );
		} else {
			self::page( $data, '', '' );
		}
		exit;
	}

	/** @return mixed */
	public static function sample_subject( $s, $source ) {
		return 'sample' !== $source ? $s : array(
			'state'    => 'paid',
			'donor'    => 'Ayşe Yılmaz',
			'date'     => flx_date( time() ),
			'method'   => __( 'Havale / EFT', 'flx-payment' ),
			'ref'      => '1024',
			'rows'     => array( array( 'title' => __( 'Örnek kalem', 'flx-payment' ), 'count' => 5, 'unit' => 150.0, 'amount' => 750.0, 'names' => array( 'Ayşe Yılmaz', 'Can Yılmaz' ) ) ),
			'total'    => 750.0,
			'currency' => flxpay_currency(),
		);
	}
}
