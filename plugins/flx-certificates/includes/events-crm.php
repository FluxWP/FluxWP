<?php
/**
 * What Flux CRM › Events prints for certificates: the location QR box on the event form and the site section under
 * the list (events-shared.php hooks them). Without Flux CRM the React Events page of this package has its own.
 *
 * @flx-lazy admin_post_flxs_site_save
 * @package flx-certificates
 */

defined( 'ABSPATH' ) || exit;

add_action( 'admin_post_flxs_site_save', 'flxs_handle_site_save' );

function flxs_handle_site_save() {
	check_admin_referer( 'flxs_site_save' );
	if ( ! flxs_can_manage() ) {
		wp_die( esc_html__( 'You are not allowed to do this.', 'flx-certificates' ) );
	}
	flxs_site_save( wp_unslash( $_POST ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- flxs_site_save cleans every field
	flxs_redirect( 'flxs-etkinlikler', array( 'flxs_msg' => __( 'Site settings saved.', 'flx-certificates' ) ) );
}

/** Site section of the events, as a form (Flux CRM › Events). */
function flxs_site_settings_form__lazy() {
	?>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" class="flxs-card flxs-form" style="max-width:860px">
		<?php wp_nonce_field( 'flxs_site_save' ); ?>
		<input type="hidden" name="action" value="flxs_site_save">
		<h2 class="flxs-card__title"><?php esc_html_e( 'On the site', 'flx-certificates' ); ?></h2>
		<label class="flxs-check"><input type="checkbox" name="home_section" value="1" <?php checked( (int) flxs_site_opt( 'home_section' ) ); ?>> <?php esc_html_e( 'Show the open events on the home page', 'flx-certificates' ); ?> <small class="flxs-muted"><?php esc_html_e( '(right below the numbers strip)', 'flx-certificates' ); ?></small></label>
		<div class="flxs-grid">
			<label class="flxs-field"><span><?php esc_html_e( 'Section title', 'flx-certificates' ); ?></span><input type="text" name="title" value="<?php echo esc_attr( flxs_site_opt( 'title' ) ); ?>"></label>
			<label class="flxs-field"><span><?php esc_html_e( 'Address of the donate button', 'flx-certificates' ); ?></span><input type="text" name="donate_url" value="<?php echo esc_attr( flxs_site_opt( 'donate_url' ) ); ?>" placeholder="/bagis/"></label>
		</div>
		<label class="flxs-field"><span><?php esc_html_e( 'Section description', 'flx-certificates' ); ?></span><input type="text" name="subtitle" value="<?php echo esc_attr( flxs_site_opt( 'subtitle' ) ); ?>"></label>
		<label class="flxs-field" style="max-width:320px"><span><?php esc_html_e( 'Number added to the total sapling counter', 'flx-certificates' ); ?></span><input type="number" min="0" name="site_base" value="<?php echo (int) flxs_site_opt( 'site_base' ) ? (int) flxs_site_opt( 'site_base' ) : ''; ?>" placeholder="125000"><small class="flxs-muted"><?php echo flxs_code_text( __( '`[flxs_fidan_sayaci]` = this number + the saplings of all events.', 'flx-certificates' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped inside ?></small></label>
		<p class="description"><?php echo flxs_code_text( __( 'Shortcodes: `[flxs_etkinlikler]` section, `[flxs_etkinlikler arsiv="1"]` with the archive, `[flxs_etkinlik id="3"]` panel of one event, `[flxs_fidan_sayaci etkinlik="3"]` number.', 'flx-certificates' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped inside ?></p>
		<p><button class="button button-primary"><?php esc_html_e( 'Save', 'flx-certificates' ); ?></button></p>
	</form>
	<?php
}

/** Escaped text with its `code` parts marked up. */
function flxs_code_text( $text ) {
	return preg_replace( '/`([^`]+)`/', '<code>$1</code>', esc_html( $text ) );
}

/** QR code (SVG markup) of an address; '' when the barcode library is missing. */
function flxs_event_location_qr_svg( $link ) {
	if ( ! class_exists( 'TCPDF2DBarcode' ) && function_exists( 'flxs_load_tcpdf' ) ) {
		flxs_load_tcpdf();
	}
	if ( ! class_exists( 'TCPDF2DBarcode' ) ) {
		return '';
	}
	$bc = new TCPDF2DBarcode( $link, 'QRCODE,M' );
	return (string) preg_replace( '/^<\?xml[^>]*>\s*(<!DOCTYPE[^>]*>\s*)?/i', '', (string) $bc->getBarcodeSVGcode( 6, 6, 'black' ) );
}

/** Tracked location link of an event with its QR code and visits (Flux CRM event form). */
function flxs_event_location_qr_box__lazy( $e ) {
	if ( ! (int) $e['id'] ) {
		return;
	}
	$e += array( 'loc_hits_qr' => 0, 'loc_hits_web' => 0 );
	$link = flxs_event_location_link( $e, 'qr' );
	$svg  = flxs_event_location_qr_svg( $link );
	$has = '' !== flxs_event_map_target( $e );
	?>
	<div class="flxs-locqr">
		<?php if ( $svg ) : ?>
			<a class="flxs-locqr__img" href="<?php echo esc_attr( 'data:image/svg+xml;base64,' . base64_encode( $svg ) ); ?>" download="<?php echo esc_attr( 'konum-qr-' . (int) $e['id'] . '.svg' ); ?>" title="<?php esc_attr_e( 'Download QR (SVG)', 'flx-certificates' ); ?>"><?php echo $svg; // phpcs:ignore WordPress.Security.EscapeOutput -- TCPDF output ?></a>
		<?php endif; ?>
		<div>
			<strong><?php esc_html_e( 'Location link for QR codes', 'flx-certificates' ); ?></strong>
			<p class="description"><?php esc_html_e( 'Put this link (or the QR) on posters and covers instead of the map link. Visitors land on your site first, the visit is counted, then they are sent to the map. You can change the map later without reprinting.', 'flx-certificates' ); ?></p>
			<p><code><?php echo esc_html( $link ); ?></code></p>
			<p class="flxs-muted">
				<?php
				/* translators: 1: visits from the QR code, 2: clicks on the site */
				echo esc_html( sprintf( __( 'Opened %1$s times via QR, %2$s times from the site.', 'flx-certificates' ), flxs_n( (int) $e['loc_hits_qr'] ), flxs_n( (int) $e['loc_hits_web'] ) ) );
				if ( ! $has ) {
					echo ' ' . esc_html__( 'No map yet: the link opens the event page until a location is entered.', 'flx-certificates' );
				}
				?>
			</p>
		</div>
	</div>
	<?php
}
