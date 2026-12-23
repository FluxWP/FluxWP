<?php
/**
 * Sistem denetimi satırları (ortak `flx_system_checks` filtresi). Ucuz denetimler; dışarı istek yok.
 *
 * @flx-lazy flx_system_checks
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/helpers.php';

add_filter(
	'flx_system_checks',
	static function ( $checks ) {
		$checks = is_array( $checks ) ? $checks : array();
		$c      = static function ( $id, $label, $status, $message, $action = '' ) {
			return array(
				'id'           => 'flxpos.' . $id,
				'source'       => 'Flux POS',
				'group'        => 'Config',
				'label'        => $label,
				'status'       => $status,
				'message'      => $message,
				'action_url'   => '' !== $action ? $action : flxpos_admin_url( array( 'tab' => 'pos' ) ),
				'action_label' => __( 'POS hesapları', 'flx-payment' ),
			);
		};
		try {
			$acc = FLXPOS_Accounts::active();
			if ( ! $acc ) {
				$checks[] = $c( 'accounts', __( 'Sanal POS', 'flx-payment' ), 'warning', __( 'Etkin POS hesabı yok; kartla ödeme alınmıyor.', 'flx-payment' ) );
			} else {
				$test = array_filter( $acc, static fn( $a ) => ! empty( $a['test'] ) );
				if ( $test ) {
					/* translators: %s: hesap adları */
					$checks[] = $c( 'test', __( 'Sanal POS', 'flx-payment' ), 'warning', sprintf( __( 'Test modunda hesap var, gerçek para çekilmez: %s', 'flx-payment' ), implode( ', ', array_map( array( 'FLXPOS_Accounts', 'label' ), $test ) ) ) );
				} else {
					/* translators: %d: hesap sayısı */
					$checks[] = $c( 'accounts', __( 'Sanal POS', 'flx-payment' ), 'ok', sprintf( _n( '%d hesap canlı modda etkin.', '%d hesap canlı modda etkin.', count( $acc ), 'flx-payment' ), count( $acc ) ) );
				}
			}
			foreach ( $acc as $a ) {
				if ( 'stripe' !== $a['provider'] ) {
					continue;
				}
				if ( '' === (string) ( $a['creds']['webhook_secret'] ?? '' ) ) {
					/* translators: %s: hesap adı */
					$checks[] = $c( 'stripe_webhook_' . $a['id'], 'Stripe', 'warning', sprintf( __( '%s: webhook imza anahtarı yok. Ödeme dönüşü yine okunur, ama ödeyen dönmeden sayfayı kapatırsa sipariş bekler. Stripe panelinde bildirim adresini ekleyip whsec_… anahtarını girin.', 'flx-payment' ), FLXPOS_Accounts::label( $a ) ) );
				}
				if ( class_exists( 'WC_Stripe' ) || defined( 'WC_STRIPE_VERSION' ) ) {
					$checks[] = $c( 'stripe_official', 'Stripe', 'info', __( 'Resmi WooCommerce Stripe eklentisi de açık. Ödeyen iki kart yöntemi görmesin diye Flux POS › Yöntemler\'de tek kart yöntemini seçin.', 'flx-payment' ) );
				}
			}
			if ( ! is_ssl() && 0 !== strpos( home_url(), 'https://' ) ) {
				$checks[] = $c( 'ssl', 'HTTPS', 'error', __( 'Site HTTPS değil; bankalar dönüş adresine kart sonucu göndermez, kart formu güvensiz olur.', 'flx-payment' ) );
			}
			if ( ! function_exists( 'sodium_crypto_secretbox' ) && ! function_exists( 'openssl_encrypt' ) ) {
				$checks[] = $c( 'crypto', __( 'Anahtar şifreleme', 'flx-payment' ), 'error', __( 'PHP sodium ya da openssl yok; POS anahtarları şifrelenemiyor.', 'flx-payment' ) );
			}
			if ( ! defined( 'FLXPOS_KEY' ) ) {
				$checks[] = $c( 'key', __( 'Anahtar şifreleme', 'flx-payment' ), 'info', __( 'Anahtarlar WordPress tuzlarıyla şifreli. wp-config.php tuzları değişirse POS anahtarlarını yeniden girin.', 'flx-payment' ) );
			}
		} catch ( Throwable $e ) {
			/* translators: %s: hata */
			$checks[] = $c( 'broken', 'Flux POS', 'error', sprintf( __( 'Denetim çalışmadı: %s', 'flx-payment' ), $e->getMessage() ) );
		}
		return $checks;
	},
	12
);
