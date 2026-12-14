<?php
/**
 * Dekont yükleme (Havale/EFT). Müşteri (üye ya da misafir) sipariş anahtarıyla yükler: teşekkür sayfası,
 * Hesabım › sipariş ve e-postadaki bağlantı. Dosyalar uploads/flxcm-dekont/ altında, doğrudan erişime
 * kapalıdır. Yalnız oturum açmış sipariş sahibi ve yetkili personel açabilir.
 * REST: POST flx-commerce/v1/receipt (order, key, dekont). Flux Donate'in dekont katmanından genelleştirildi.
 *
 * @package FLX_Commerce
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/class-flx-private-receipt.php';

final class FLXCM_Receipts {

	const MAX = 5;

	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
		add_action( 'wp_loaded', array( __CLASS__, 'form_post' ), 26 );
		add_action( 'init', array( __CLASS__, 'serve' ), 5 );
		add_action( 'woocommerce_before_delete_order', array( __CLASS__, 'forget' ) );
	}

	private static function enqueue_preview() {
		FLX_Private_Receipt::enqueue(
			FLXCM_URL,
			FLXCM_VERSION,
			array(
				'title' => __( 'Receipt', 'flx-commerce' ),
				'close' => __( 'Close' ),
				'error' => __( 'Something went wrong. Please try again.', 'flx-commerce' ),
			)
		);
	}

	public static function mimes() {
		return FLX_Private_Receipt::mimes();
	}

	public static function dir() {
		$up  = wp_upload_dir( null, false );
		$dir = trailingslashit( $up['basedir'] ) . 'flxcm-dekont';
		flx_private_dir( $dir );
		if ( ! file_exists( $dir . '/index.php' ) ) {
			@file_put_contents( $dir . '/index.php', "<?php\n// Silence is golden.\n" ); // phpcs:ignore
		}
		return $dir;
	}

	public static function of( WC_Order $order ) {
		$r = $order->get_meta( '_flxcm_receipts' );
		return is_array( $r ) ? array_values( $r ) : array();
	}

	public static function can_read( WC_Order $order ) {
		$user = get_current_user_id();
		return $user && $order->get_id() && ! $order->has_status( 'trash' )
			&& ( $user === (int) $order->get_customer_id( 'edit' ) || current_user_can( 'edit_shop_orders' ) );
	}

	public static function url( WC_Order $order, $index, $admin = false ) {
		if ( ! self::can_read( $order ) ) {
			return '';
		}
		if ( did_action( 'admin_enqueue_scripts' ) || did_action( 'wp_enqueue_scripts' ) ) {
			self::enqueue_preview();
		}
		$id = FLX_Private_Receipt::id( 'flxcm', $order->get_id(), self::of( $order )[ $index ] ?? null );
		if ( ! $id ) {
			return '';
		}
		return get_option( 'permalink_structure' )
			? home_url( '/private/commerce-receipts/' . $id )
			: add_query_arg( 'flxcm_receipt', $id, home_url( '/' ) );
	}

	public static function forget( $order_id ) {
		$order = wc_get_order( $order_id );
		if ( $order instanceof WC_Order ) {
			foreach ( self::of( $order ) as $record ) {
				FLX_Private_Receipt::forget( 'flxcm', $order->get_id(), $record );
			}
		}
	}

	/**
	 * Dekontu kaydeder.
	 *
	 * @param array $file $_FILES öğesi.
	 * @return array|WP_Error
	 */
	public static function store( WC_Order $order, array $file ) {
		if ( ! FLXCM_Bank::awaiting( $order ) ) {
			return new WP_Error( 'flxcm_state', __( 'No receipt is expected for this order.', 'flx-commerce' ), array( 'status' => 409 ) );
		}
		$list = self::of( $order );
		if ( count( $list ) >= self::MAX ) {
			return new WP_Error( 'flxcm_limit', __( 'At most 5 receipts can be uploaded for an order.', 'flx-commerce' ), array( 'status' => 429 ) );
		}
		if ( empty( $file['tmp_name'] ) || ! empty( $file['error'] ) || ! is_uploaded_file( $file['tmp_name'] ) ) {
			$big = isset( $file['error'] ) && in_array( (int) $file['error'], array( UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE ), true );
			return new WP_Error( 'flxcm_file', $big ? __( 'The file is too large.', 'flx-commerce' ) : __( 'The file could not be uploaded. Please try again.', 'flx-commerce' ), array( 'status' => 400 ) );
		}
		$max = max( 1, (int) flxcm_setting( 'receipt_max_mb' ) ) * MB_IN_BYTES;
		if ( (int) $file['size'] > $max ) {
			/* translators: %s: largest size in MB */
			return new WP_Error( 'flxcm_size', sprintf( __( 'The file can be at most %s MB.', 'flx-commerce' ), number_format_i18n( $max / MB_IN_BYTES ) ), array( 'status' => 413 ) );
		}
		$check = wp_check_filetype_and_ext( $file['tmp_name'], $file['name'], self::mimes() );
		if ( empty( $check['ext'] ) || empty( $check['type'] ) ) {
			return new WP_Error( 'flxcm_type', __( 'Only PDF, JPG, PNG, WEBP or HEIC files can be uploaded.', 'flx-commerce' ), array( 'status' => 415 ) );
		}
		$dir = self::dir();
		$sub = gmdate( 'Y/m' );
		wp_mkdir_p( $dir . '/' . $sub );
		$name = bin2hex( random_bytes( 24 ) ) . '.' . $check['ext'];
		$dest = $dir . '/' . $sub . '/' . $name;
		if ( ! @move_uploaded_file( $file['tmp_name'], $dest ) ) { // phpcs:ignore
			return new WP_Error( 'flxcm_move', __( 'The file could not be saved.', 'flx-commerce' ), array( 'status' => 500 ) );
		}
		@chmod( $dest, 0640 ); // phpcs:ignore
		$orig   = sanitize_file_name( wp_basename( (string) $file['name'] ) );
		$rec    = array(
			'file' => $sub . '/' . $name,
			'name' => '' !== $orig ? $orig : $name,
			'type' => $check['type'],
			'size' => (int) $file['size'],
			'at'   => time(),
			'by'   => get_current_user_id(),
		);
		$list[] = $rec;
		$order->update_meta_data( '_flxcm_receipts', $list );
		$order->save();
		/* translators: 1: file name, 2: size */
		$order->add_order_note( sprintf( __( 'The customer uploaded a receipt: %1$s (%2$s). Check the payment and confirm it.', 'flx-commerce' ), $rec['name'], size_format( $rec['size'] ) ) );
		do_action( 'flxcm_receipt_uploaded', $order, $rec );
		return $rec;
	}

	/** Yükleme kutusu (JavaScript ile REST, olmadan düz form). */
	public static function uploader( WC_Order $order ) {
		if ( self::can_read( $order ) ) {
			self::enqueue_preview();
		}
		$list = self::of( $order );
		$full = count( $list ) >= self::MAX;
		$max  = (int) flxcm_setting( 'receipt_max_mb' );
		ob_start();
		?>
<div class="flxcm-upload" data-flxcm-upload data-order="<?php echo esc_attr( $order->get_id() ); ?>" data-key="<?php echo esc_attr( $order->get_order_key() ); ?>">
	<ul class="flxcm-files" data-flxcm-files<?php echo $list ? '' : ' hidden'; ?>>
		<?php foreach ( self::can_read( $order ) ? $list : array() as $i => $r ) : ?>
		<li><?php echo flxcm_icon( 'file', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput ?><a href="<?php echo esc_url( self::url( $order, $i ) ); ?>"><?php echo esc_html( __( 'Receipt', 'flx-commerce' ) . ' ' . ( $i + 1 ) ); ?></a>
			<small><?php echo esc_html( flxcm_date( (int) $r['at'], 'datetime' ) ); ?></small></li>
		<?php endforeach; ?>
	</ul>
	<p class="flxcm-note flxcm-note--ok" data-flxcm-ok<?php echo $list ? '' : ' hidden'; ?>><?php echo flxcm_icon( 'check', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput ?><span><?php esc_html_e( 'We have your receipt. We will let you know once the payment is confirmed.', 'flx-commerce' ); ?></span></p>
	<?php if ( ! $full ) : ?>
	<form class="flxcm-drop" method="post" enctype="multipart/form-data" action="">
		<input type="hidden" name="flxcm_action" value="receipt">
		<input type="hidden" name="order" value="<?php echo esc_attr( $order->get_id() ); ?>">
		<input type="hidden" name="key" value="<?php echo esc_attr( $order->get_order_key() ); ?>">
		<label class="flxcm-drop__zone">
			<input type="file" name="dekont" accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,application/pdf,image/*" required data-flxcm-file>
			<span class="flxcm-drop__icon"><?php echo flxcm_icon( 'upload', 20 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></span>
			<span class="flxcm-drop__text"><strong data-flxcm-pick><?php echo $list ? esc_html__( 'Add another receipt', 'flx-commerce' ) : esc_html__( 'Choose a receipt or drop it here', 'flx-commerce' ); ?></strong>
			<small><?php /* translators: %s: MB */ echo esc_html( sprintf( __( 'PDF, JPG or PNG · up to %s MB', 'flx-commerce' ), number_format_i18n( $max ) ) ); ?></small></span>
		</label>
		<button type="submit" class="flxcm-btn" data-flxcm-send><?php echo flxcm_icon( 'upload', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput ?><span><?php esc_html_e( 'Send receipt', 'flx-commerce' ); ?></span></button>
		<p class="flxcm-note flxcm-note--err" data-flxcm-err hidden role="alert"></p>
	</form>
	<?php endif; ?>
</div>
		<?php
		return (string) ob_get_clean();
	}

	public static function order_by_key( $order_id, $key ) {
		$order = wc_get_order( absint( $order_id ) );
		if ( ! $order || ! is_string( $key ) || '' === $key || ! hash_equals( $order->get_order_key(), $key ) ) {
			return null;
		}
		return $order;
	}

	public static function routes() {
		register_rest_route(
			'flx-commerce/v1',
			'/receipt',
			array(
				'methods'             => 'POST',
				'permission_callback' => '__return_true', // Sipariş anahtarı yetkidir (önbellekli sayfalarda da çalışır).
				'callback'            => array( __CLASS__, 'rest_upload' ),
			)
		);
	}

	public static function rest_upload( WP_REST_Request $r ) {
		$order = self::order_by_key( $r->get_param( 'order' ), (string) $r->get_param( 'key' ) );
		if ( ! $order ) {
			return new WP_Error( 'flxcm_order', __( 'Order not found.', 'flx-commerce' ), array( 'status' => 404 ) );
		}
		$files = $r->get_file_params();
		if ( empty( $files['dekont'] ) ) {
			return new WP_Error( 'flxcm_file', __( 'Please choose a file.', 'flx-commerce' ), array( 'status' => 400 ) );
		}
		$rec = self::store( $order, $files['dekont'] );
		if ( is_wp_error( $rec ) ) {
			return $rec;
		}
		$list = self::of( $order );
		return array(
			'ok'    => true,
			'name'  => __( 'Receipt', 'flx-commerce' ) . ' ' . count( $list ),
			'url'   => self::url( $order, count( $list ) - 1 ),
			'date'  => flx_date( time(), 'datetime' ),
			'count' => count( $list ),
			'full'  => count( $list ) >= self::MAX,
		);
	}

	public static function form_post() {
		if ( empty( $_POST['flxcm_action'] ) || 'receipt' !== $_POST['flxcm_action'] || is_admin() ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		$order = self::order_by_key( $_POST['order'] ?? 0, (string) wp_unslash( $_POST['key'] ?? '' ) ); // phpcs:ignore
		if ( ! $order || empty( $_FILES['dekont'] ) ) {
			return;
		}
		$rec = self::store( $order, $_FILES['dekont'] ); // phpcs:ignore
		if ( is_wp_error( $rec ) ) {
			wc_add_notice( $rec->get_error_message(), 'error' );
			return;
		}
		wc_add_notice( __( 'We have your receipt. Thank you!', 'flx-commerce' ) );
		wp_safe_redirect( wp_get_referer() ? wp_get_referer() : $order->get_checkout_order_received_url() );
		exit;
	}

	/** Never trust an index hit alone. Re-check the current owner, permissions and order metadata. */
	private static function resolve( $id ) {
		$oid   = FLX_Private_Receipt::order_id( 'flxcm', $id );
		$order = $oid ? wc_get_order( $oid ) : null;
		if ( ! $order instanceof WC_Order || ! self::can_read( $order ) ) {
			return null;
		}
		foreach ( self::of( $order ) as $record ) {
			if ( FLX_Private_Receipt::matches( 'flxcm', $oid, $record, $id ) ) {
				return FLX_Private_Receipt::file( self::dir(), $oid, $record );
			}
		}
		return null;
	}

	/** Browser sessions only. Order keys, nonces and signed links from older versions never grant read access. */
	public static function serve() {
		$id = FLX_Private_Receipt::browser_id( '/private/commerce-receipts/', 'flxcm_receipt', 'flxcm_dekont' );
		if ( null !== $id ) {
			FLX_Private_Receipt::preview( self::resolve( $id ) );
			exit;
		}
	}
}
