<?php
/**
 * Flux Payment GraphQL: Payments › Receipt, the settings of FLXPAY_Slip. Loaded on flx_gql_register after ledger.php.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

flx_gql_type(
	'FlxPaymentSlipSettings',
	array(
		'description' => __( 'Settings of the receipt ("makbuz") made for paid payments.', 'flx-payment' ),
		'fields'      => flxpay_gql_fields(
			array(
				'on'          => array( 'Boolean!', __( 'Receipts are made and sent.', 'flx-payment' ) ),
				'orders'      => array( 'Boolean!', __( 'Product orders get one too, not only donations.', 'flx-payment' ) ),
				'donations'   => array( 'Boolean!', __( 'Flux Donate is active, so the choice above makes sense.', 'flx-payment' ) ),
				'whatsapp'    => array( 'Boolean!', __( 'Goes out by WhatsApp.', 'flx-payment' ) ),
				'email'       => array( 'Boolean!', __( 'Goes out by e-mail.', 'flx-payment' ) ),
				'prefix'      => array( 'String!', __( 'Letters before the number.', 'flx-payment' ) ),
				'color'       => array( 'String!', __( 'Header colour; empty uses the site\'s dark colour.', 'flx-payment' ) ),
				'colorHolder' => array( 'String!', __( 'Header colour in use.', 'flx-payment' ) ),
				'accent'      => array( 'String!', __( 'Second colour; empty uses the site\'s accent colour.', 'flx-payment' ) ),
				'accentHolder' => array( 'String!', __( 'Second colour in use.', 'flx-payment' ) ),
				'signer'      => array( 'String!', __( 'Name at the bottom; empty uses the organisation.', 'flx-payment' ) ),
				'signerTitle' => array( 'String!', __( 'Title under the name.', 'flx-payment' ) ),
				'thanks'      => array( 'String!', __( 'Thank-you text; empty uses the default.', 'flx-payment' ) ),
				'note'        => array( 'String!', __( 'Small text at the bottom; empty uses the default.', 'flx-payment' ) ),
				'noteHolder'  => array( 'String!', __( 'Default of the small text.', 'flx-payment' ) ),
				'orgName'     => array( 'String!', __( 'Organisation name on the receipt.', 'flx-payment' ) ),
				'pdf'         => array( 'Boolean!', __( 'The site can make the PDF (Flux Certificates is active).', 'flx-payment' ) ),
				'sampleUrl'   => array( 'String!', __( 'Sample receipt with the saved settings (signed link).', 'flx-payment' ) ),
			)
		),
	)
);

/** @return array<string,mixed> */
function flxpay_gql_slip(): array {
	$s = FLXPAY_Slip::settings();
	$b = FLXPAY_Slip::brand();
	return array(
		'on'          => $s['on'],
		'orders'      => $s['orders'],
		'donations'   => defined( 'FLXB_VERSION' ),
		'whatsapp'    => in_array( 'whatsapp', $s['channels'], true ),
		'email'       => in_array( 'email', $s['channels'], true ),
		'prefix'      => $s['prefix'],
		'color'       => $s['color'],
		'colorHolder' => $b['color'],
		'accent'      => $s['accent'],
		'accentHolder' => $b['accent'],
		'signer'      => $s['signer'],
		'signerTitle' => $s['signer_title'],
		'thanks'      => $s['thanks'],
		'note'        => $s['note'],
		'noteHolder'  => FLXPAY_Slip::default_note(),
		'orgName'     => $b['name'],
		'pdf'         => FLXPAY_Slip::pdf_ready(),
		'sampleUrl'   => add_query_arg( array( 'action' => 'flxpay_slip_sample', '_wpnonce' => wp_create_nonce( 'flxpay_slip_sample' ) ), admin_url( 'admin-post.php' ) ),
	);
}

flx_gql_query(
	'flxPaymentSlip',
	array(
		'type'        => 'FlxPaymentSlipSettings!',
		'description' => __( 'Settings of the receipt.', 'flx-payment' ),
		'cap'         => static fn(): bool => (bool) FLXPOS_Admin::can_pos(),
		'resolve'     => static fn(): array => flxpay_gql_slip(),
	)
);

flx_gql_mutation(
	'flxPaymentSlipSave',
	array(
		'description' => __( 'Changes the settings of the receipt. Fields left out stay as they are.', 'flx-payment' ),
		'cap'         => static fn(): bool => (bool) FLXPOS_Admin::can_pos(),
		'input'       => array(
			'on'          => array( 'type' => 'Boolean', 'description' => __( 'Receipts are made and sent.', 'flx-payment' ) ),
			'orders'      => array( 'type' => 'Boolean', 'description' => __( 'Product orders get one too, not only donations.', 'flx-payment' ) ),
			'whatsapp'    => array( 'type' => 'Boolean', 'description' => __( 'Goes out by WhatsApp.', 'flx-payment' ) ),
			'email'       => array( 'type' => 'Boolean', 'description' => __( 'Goes out by e-mail.', 'flx-payment' ) ),
			'prefix'      => array( 'type' => 'String', 'description' => __( 'Letters before the number.', 'flx-payment' ) ),
			'color'       => array( 'type' => 'String', 'description' => __( 'Header colour; empty uses the site\'s dark colour.', 'flx-payment' ) ),
			'accent'      => array( 'type' => 'String', 'description' => __( 'Second colour; empty uses the site\'s accent colour.', 'flx-payment' ) ),
			'signer'      => array( 'type' => 'String', 'description' => __( 'Name at the bottom; empty uses the organisation.', 'flx-payment' ) ),
			'signerTitle' => array( 'type' => 'String', 'description' => __( 'Title under the name.', 'flx-payment' ) ),
			'thanks'      => array( 'type' => 'String', 'description' => __( 'Thank-you text; empty uses the default.', 'flx-payment' ) ),
			'note'        => array( 'type' => 'String', 'description' => __( 'Small text at the bottom; empty uses the default.', 'flx-payment' ) ),
		),
		'output'      => array(
			'settings' => array(
				'type'        => 'FlxPaymentSlipSettings!',
				'description' => __( 'Settings after the change.', 'flx-payment' ),
				'resolve'     => static fn(): array => flxpay_gql_slip(),
			),
		),
		'resolve'     => static function ( array $input ): array {
			$in = array();
			foreach ( array( 'on' => 'on', 'orders' => 'orders' ) as $g => $k ) {
				if ( isset( $input[ $g ] ) ) {
					$in[ $k ] = (bool) $input[ $g ];
				}
			}
			foreach ( array( 'prefix' => 'prefix', 'color' => 'color', 'accent' => 'accent', 'signer' => 'signer', 'signerTitle' => 'signer_title', 'thanks' => 'thanks', 'note' => 'note' ) as $g => $k ) {
				if ( isset( $input[ $g ] ) ) {
					$in[ $k ] = flx_gql_str( $input[ $g ] );
				}
			}
			$ways = FLXPAY_Slip::settings()['channels'];
			foreach ( array( 'whatsapp', 'email' ) as $c ) {
				if ( isset( $input[ $c ] ) ) {
					$ways = $input[ $c ] ? array_merge( $ways, array( $c ) ) : array_diff( $ways, array( $c ) );
				}
			}
			$in['channels'] = $ways;
			FLXPAY_Slip::save_settings( $in );
			return array();
		},
	)
);
