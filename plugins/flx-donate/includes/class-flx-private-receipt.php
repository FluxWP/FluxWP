<?php
/** Private WooCommerce receipts shared by Flux Donate and Flux Commerce. */
defined( 'ABSPATH' ) || exit;

if ( ! class_exists( 'FLX_Private_Receipt', false ) ) {
	final class FLX_Private_Receipt {
		/** Only enqueue on pages that render a receipt or the upload form. */
		public static function enqueue( $url, $version, $labels ) {
			if ( wp_script_is( 'flx-receipt-preview', 'enqueued' ) ) {
				return;
			}
			wp_enqueue_script( 'flx-receipt-preview', $url . 'assets/receipt-preview.js', array(), $version, true );
			wp_localize_script( 'flx-receipt-preview', 'flxReceiptPreview', $labels );
		}

		/** Null means this request is unrelated. Empty means an obsolete or rejected URL. */
		public static function browser_id( $route, $param, $legacy ) {
			if ( isset( $_GET[ $legacy ] ) ) {
				return '';
			}
			$path = wp_parse_url( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH );
			$base = wp_parse_url( home_url( $route ), PHP_URL_PATH );
			if ( is_string( $path ) && is_string( $base ) && '' !== $base && 0 === strpos( $path, $base ) ) {
				$id = substr( $path, strlen( $base ) );
			} elseif ( isset( $_GET[ $param ] ) ) {
				$id = $_GET[ $param ]; // phpcs:ignore WordPress.Security.NonceVerification
			} else {
				return null;
			}
			// Resolve the current user before inspecting the app token. App access goes through REST scope checks.
			if ( ! is_string( $id ) || ! in_array( $_SERVER['REQUEST_METHOD'] ?? '', array( 'GET', 'HEAD' ), true )
				|| ! is_user_logged_in() || ( function_exists( 'flxapp_current_token' ) && flxapp_current_token() ) ) {
				return '';
			}
			return $id;
		}

		public static function mimes() {
			return array(
				'jpg|jpeg|jpe' => 'image/jpeg',
				'png'          => 'image/png',
				'webp'         => 'image/webp',
				'heic'         => 'image/heic',
				'pdf'          => 'application/pdf',
			);
		}

		/** Bound to a specific file, not a position in the list or any user's session. */
		private static function locator( $scope, $oid, $record ) {
			if ( ! $oid || empty( $record['file'] ) || ! is_string( $record['file'] ) ) {
				return '';
			}
			$input = implode( '|', array( 'receipt', $scope, get_current_blog_id(), (int) $oid, $record['file'] ) );
			return hash_hmac( 'sha256', $input, wp_salt( 'auth' ) );
		}

		/** Index old and new receipts on first use. No order writes, public manifest or autoload. */
		public static function id( $scope, $oid, $record ) {
			$id = self::locator( $scope, $oid, $record );
			if ( $id ) {
				$key = $scope . '_rcpt_' . $id;
				if ( ! get_option( $key ) ) {
					add_option( $key, (int) $oid, '', false );
				}
			}
			return $id;
		}

		public static function forget( $scope, $oid, $record ) {
			$id = self::locator( $scope, $oid, $record );
			if ( $id ) {
				delete_option( $scope . '_rcpt_' . $id );
			}
		}

		/** The index locates an order only. The caller must check live access and match its current file. */
		public static function order_id( $scope, $id ) {
			if ( ! is_user_logged_in() || ! is_string( $id ) || ! preg_match( '/^[a-f0-9]{64}$/D', $id ) ) {
				return 0;
			}
			return (int) get_option( $scope . '_rcpt_' . $id );
		}

		public static function matches( $scope, $oid, $record, $id ) {
			return is_string( $id ) && '' !== $id && hash_equals( self::locator( $scope, $oid, $record ), $id );
		}

		/** Only regular files inside the private directory. Check file bytes before serving inline. */
		public static function file( $root, $oid, $record ) {
			$file = $record['file'] ?? '';
			// Allow the old order-prefixed names only for that order, as well as new random names.
			$pattern = '~^\d{4}/\d{2}/(?:' . (int) $oid . '-[a-zA-Z0-9]+|[a-f0-9]{48})\.(pdf|jpg|jpeg|jpe|png|webp|heic)$~D';
			if ( ! is_string( $file ) || ! preg_match( $pattern, $file, $m ) ) {
				return null;
			}
			$path = $root . '/' . $file;
			if ( realpath( $path ) !== $path || ! is_file( $path ) || ! is_readable( $path ) ) {
				return null;
			}
			$mime = wp_check_filetype( $file, self::mimes() )['type'];
			if ( ! $mime || $mime !== ( $record['type'] ?? '' ) ) {
				return null;
			}
			$valid = 'application/pdf' === $mime
				? '%PDF-' === file_get_contents( $path, false, null, 0, 5 ) // phpcs:ignore WordPress.WP.AlternativeFunctions
				: wp_get_image_mime( $path ) === $mime;
			return $valid ? array( 'path' => $path, 'type' => $mime, 'ext' => $m[1] ) : null;
		}

		/** Call only after checking the authenticated account against the current order. */
		public static function preview( $file ) {
			nocache_headers();
			flx_rest_nocache();
			header( 'X-Robots-Tag: noindex, nofollow, noarchive' );
			header( 'Referrer-Policy: no-referrer' );
			header( 'Cross-Origin-Resource-Policy: same-origin' );
			header( "Content-Security-Policy: frame-ancestors 'self'" );
			header( 'X-Frame-Options: SAMEORIGIN' );
			if ( ! $file || ! is_user_logged_in() ) {
				status_header( 404 );
				return;
			}
			$args = array(
				'inline'   => true,
				'filename' => 'receipt.' . $file['ext'],
				'type'     => $file['type'],
			);
			if ( ! flx_send_file( $file['path'], $args ) ) {
				status_header( 404 );
			}
		}
	}
}
