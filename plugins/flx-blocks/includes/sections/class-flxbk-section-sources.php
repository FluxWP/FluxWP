<?php
/**
 * Live data sections read: the organisation profile (Flux Setup), bank accounts (Flux Donate, WooCommerce,
 * profile), forms (Flux Forms), donation types (Flux Donate), posts and page addresses. Every source may be
 * missing: then the answer is empty and the section prints less.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Data sources.
 */
final class FLXBK_Section_Sources {

	/** Profile details that are for machines or for settings, not for visitors. */
	const PROFILE_HIDDEN = array( 'logo', 'logo_light', 'icon', 'colors', 'signature', 'social' );

	/* ---------- Organisation profile ---------- */

	/**
	 * Details a section may show: name in the profile => label. In the visitor's language.
	 *
	 * @return array<string,string>
	 */
	public static function profile_fields(): array {
		$own = array(
			'legal_name'      => __( 'Legal name', 'flx-blocks' ),
			'name'            => __( 'Name', 'flx-blocks' ),
			'tagline'         => __( 'Tagline', 'flx-blocks' ),
			'about'           => __( 'About', 'flx-blocks' ),
			'founded'         => __( 'Founded', 'flx-blocks' ),
			'registration_no' => __( 'Registration number', 'flx-blocks' ),
			'tax_office'      => __( 'Tax office', 'flx-blocks' ),
			'tax_no'          => __( 'Tax number', 'flx-blocks' ),
			'address'         => __( 'Address', 'flx-blocks' ),
			'phone'           => __( 'Phone', 'flx-blocks' ),
			'whatsapp'        => __( 'WhatsApp', 'flx-blocks' ),
			'email'           => __( 'Email', 'flx-blocks' ),
			'map_url'         => __( 'Map', 'flx-blocks' ),
			'bank_name'       => __( 'Bank', 'flx-blocks' ),
			'bank_holder'     => __( 'Account holder', 'flx-blocks' ),
			'iban'            => __( 'IBAN', 'flx-blocks' ),
		);
		$all = function_exists( 'flxk_profile_fields' ) ? flxk_profile_fields() : array();
		foreach ( is_array( $all ) ? $all : array() as $key => $label ) {
			if ( is_string( $key ) && is_string( $label ) && ! isset( $own[ $key ] ) && ! in_array( $key, self::PROFILE_HIDDEN, true ) ) {
				$own[ $key ] = $label; // Details a site added with flx_profile_fields.
			}
		}
		return $own;
	}

	/**
	 * A detail as plain text, NOT escaped; '' when it is not filled in. The administrator's e-mail address,
	 * which flx_profile() falls back to, is never given: this goes on public pages.
	 *
	 * @param string $name Name.
	 */
	public static function profile( string $name ): string {
		if ( ! function_exists( 'flx_profile' ) ) {
			return 'name' === $name ? get_bloginfo( 'name' ) : '';
		}
		$v = flx_profile( $name, '' );
		$v = is_scalar( $v ) ? trim( (string) $v ) : '';
		return '' === $v && 'name' === $name ? get_bloginfo( 'name' ) : $v;
	}

	/**
	 * A detail as HTML.
	 *
	 * @param string $name Name.
	 */
	public static function profile_html( string $name ): string {
		$v = self::profile( $name );
		if ( '' === $v || in_array( $name, self::PROFILE_HIDDEN, true ) ) {
			return '';
		}
		switch ( $name ) {
			case 'phone':
				return '<a href="' . esc_url( 'tel:' . preg_replace( '/[^\d+]/', '', $v ), array( 'tel' ) ) . '"><bdi dir="ltr">' . esc_html( $v ) . '</bdi></a>';
			case 'whatsapp':
				return '<a href="' . esc_url( self::whatsapp_url( $v ) ) . '" target="_blank" rel="noopener"><bdi dir="ltr">' . esc_html( $v ) . '</bdi></a>';
			case 'email':
				$mail = sanitize_email( $v );
				if ( '' === $mail ) {
					return '';
				}
				$at = (int) strpos( $mail, '@' ); // In a narrow column the address breaks before the "@", not in a word.
				return '<a href="' . esc_url( 'mailto:' . $mail, array( 'mailto' ) ) . '"><bdi dir="ltr">' . antispambot( substr( $mail, 0, $at ) ) . '<wbr>' . antispambot( substr( $mail, $at ) ) . '</bdi></a>';
			case 'map_url':
				return '<a href="' . esc_url( $v ) . '" target="_blank" rel="noopener">' . esc_html__( 'Open the map', 'flx-blocks' ) . '</a>';
			case 'iban':
				return '<bdi dir="ltr">' . esc_html( self::iban_display( $v ) ) . '</bdi>';
			case 'address':
			case 'about':
				return nl2br( esc_html( $v ), false );
		}
		return esc_html( $v );
	}

	/**
	 * WhatsApp chat address of a number.
	 *
	 * @param string $number Number, or a wa.me address.
	 */
	public static function whatsapp_url( string $number ): string {
		return str_starts_with( $number, 'http' ) ? $number : 'https://wa.me/' . ltrim( (string) preg_replace( '/\D/', '', $number ), '0' );
	}

	/**
	 * Social accounts of the organisation: network => address.
	 *
	 * @return array<string,string>
	 */
	public static function social(): array {
		$list = function_exists( 'flx_profile' ) ? flx_profile( 'social', array() ) : array();
		$out  = array();
		foreach ( is_array( $list ) ? $list : array() as $name => $url ) {
			if ( is_string( $name ) && is_string( $url ) && '' !== esc_url_raw( $url, array( 'https', 'http' ) ) ) {
				$out[ sanitize_key( $name ) ] = $url;
			}
		}
		return $out;
	}

	/* ---------- Bank accounts ---------- */

	/**
	 * Accounts for bank transfers: the donation gateway's, WooCommerce's and the theme's (Flux Donate knows
	 * them all), else WooCommerce's own list, else the profile. The same IBAN is given once.
	 *
	 * @return list<array{holder:string,bank:string,iban:string,iban_display:string,currency:string,bic:string}>
	 */
	public static function bank_accounts(): array {
		$rows = array();
		if ( function_exists( 'flxb_bank_account' ) && function_exists( 'flxb_bank_accounts' ) ) {
			$rows   = array_values( (array) flxb_bank_accounts() );
			$first  = flxb_bank_account();
			$rows   = is_array( $first ) ? array_merge( array( $first ), $rows ) : $rows;
		}
		foreach ( (array) get_option( 'woocommerce_bacs_accounts', array() ) as $a ) {
			if ( is_array( $a ) ) {
				$rows[] = array(
					'holder' => $a['account_name'] ?? '',
					'bank'   => $a['bank_name'] ?? '',
					'iban'   => $a['iban'] ?? '',
					'bic'    => $a['bic'] ?? '',
				);
			}
		}
		$rows[] = array(
			'holder' => self::profile( 'bank_holder' ),
			'bank'   => self::profile( 'bank_name' ),
			'iban'   => self::profile( 'iban' ),
		);
		/** Filters the bank accounts a `bank` section shows: rows with holder, bank, iban, currency, bic. */
		$rows = (array) apply_filters( 'flx_section_bank_accounts', $rows );
		$out  = array();
		foreach ( $rows as $a ) {
			$get  = static fn( string $k ): string => is_array( $a ) && isset( $a[ $k ] ) && is_scalar( $a[ $k ] ) ? trim( (string) $a[ $k ] ) : '';
			$iban = strtoupper( (string) preg_replace( '/[^A-Za-z0-9]/', '', $get( 'iban' ) ) );
			if ( strlen( $iban ) < 8 ) {
				continue;
			}
			$row = array(
				'holder'       => '' !== $get( 'holder' ) ? $get( 'holder' ) : $get( 'name' ),
				'bank'         => $get( 'bank' ),
				'iban'         => $iban,
				'iban_display' => self::iban_display( $iban ),
				'currency'     => strtoupper( substr( $get( 'currency' ), 0, 3 ) ),
				'bic'          => $get( 'bic' ),
			);
			// The same account from another source fills in what is missing.
			$out[ $iban ] = isset( $out[ $iban ] ) ? array_filter( $out[ $iban ], static fn( string $x ): bool => '' !== $x ) + $row : $row;
		}
		return array_values( $out );
	}

	/** An IBAN in groups of four. */
	public static function iban_display( string $iban ): string {
		return trim( chunk_split( strtoupper( (string) preg_replace( '/[^A-Za-z0-9]/', '', $iban ) ), 4, ' ' ) );
	}

	/* ---------- Forms ---------- */

	/**
	 * Forms of Flux Forms for the editor: ID => name.
	 *
	 * @return array<int,string>
	 */
	public static function forms(): array {
		if ( ! class_exists( 'FLXF_Admin_Service' ) ) {
			return array();
		}
		$out = array();
		foreach ( FLXF_Admin_Service::form_options() as $row ) {
			if ( $row['databaseId'] > 0 ) {
				$out[ $row['databaseId'] ] = $row['title'];
			}
		}
		return $out;
	}

	/**
	 * A form, drawn by Flux Forms. Its own block leaves out the form's title and the steps of a form with one step:
	 * the section has a heading already.
	 *
	 * @param int $id Form.
	 */
	public static function form( int $id ): string {
		if ( $id < 1 || ! shortcode_exists( 'EMS_Form_Builder' ) ) {
			return '';
		}
		if ( WP_Block_Type_Registry::get_instance()->is_registered( 'flxf/form' ) ) {
			return trim( do_blocks( '<!-- wp:flxf/form {"formId":' . $id . '} /-->' ) );
		}
		return trim( do_shortcode( '[EMS_Form_Builder id=' . $id . ']' ) );
	}

	/* ---------- Donations ---------- */

	/**
	 * Donation types that take gifts now (Flux Donate), in the visitor's language.
	 *
	 * @param list<string> $slugs    Only these; empty = all that are open.
	 * @param bool         $progress Raised amounts too (reads the gifts).
	 * @return list<array<string,mixed>>
	 */
	public static function donation_types( array $slugs = array(), bool $progress = false ): array {
		if ( ! function_exists( 'flxb_get_types' ) ) {
			return array();
		}
		// Flux Donate reads these two one after the other; they are not loaded with every page.
		wp_prime_option_caches( array( 'flxb_categories', 'flxb_settings' ) );
		$rows = flxb_get_types(
			array(
				'status'   => 'open',
				'slugs'    => $slugs,
				'progress' => $progress,
			)
		);
		if ( $slugs ) {
			$order = array_flip( $slugs );
			usort( $rows, static fn( $a, $b ): int => ( $order[ $a['slug'] ] ?? 99 ) <=> ( $order[ $b['slug'] ] ?? 99 ) );
		}
		return array_values( $rows );
	}

	/**
	 * Donation types for the editor: slug => title.
	 *
	 * @return array<string,string>
	 */
	public static function donation_type_choices(): array {
		$out = array();
		foreach ( function_exists( 'flxb_get_types' ) ? flxb_get_types( array( 'progress' => false ) ) : array() as $t ) {
			$out[ (string) $t['slug'] ] = (string) $t['title'];
		}
		return $out;
	}

	/**
	 * An amount in words of the site.
	 *
	 * @param float  $amount   Amount.
	 * @param string $currency Currency code.
	 */
	public static function money( float $amount, string $currency ): string {
		return function_exists( 'flxb_money' ) ? flxb_money( $amount, $currency ) : trim( number_format_i18n( $amount ) . ' ' . $currency );
	}

	/**
	 * Address where a donation type is given to: the chosen page, else Flux Donate's own; '' when there is none.
	 *
	 * @param string $slug   Type.
	 * @param string $page   Address of the page chosen in the section, or ''.
	 * @param string $option Option of the type.
	 */
	public static function donate_url( string $slug, string $page = '', string $option = '' ): string {
		if ( '' === $page ) {
			return function_exists( 'flxb_wc_active' ) && flxb_wc_active() ? (string) flxb_donate_url( $slug, $option ) : '';
		}
		$args = array( 'sekme' => $slug );
		if ( '' !== $option ) {
			$args['flxb_opt'] = $option;
		}
		return add_query_arg( array_map( 'rawurlencode', $args ), $page );
	}

	/**
	 * Donation form: the donation options of the shop, else a form of Flux Forms (the chosen one, else the one
	 * a donation type is linked to). '' when the site has neither.
	 *
	 * @param list<string> $slugs Donation types.
	 * @param int          $form  Chosen form.
	 */
	public static function donation_form( array $slugs, int $form = 0 ): string {
		if ( $form < 1 && shortcode_exists( 'flx_bagis_secenekleri' ) ) {
			$html = trim( do_shortcode( '[flx_bagis_secenekleri tur="' . esc_attr( implode( ',', array_map( 'sanitize_title', $slugs ) ) ) . '"]' ) );
			if ( '' !== $html ) {
				return $html;
			}
		}
		if ( $form < 1 ) {
			foreach ( self::donation_types( $slugs ) as $t ) {
				$form = is_numeric( $t['form_id'] ?? null ) ? (int) $t['form_id'] : 0;
				if ( $form > 0 ) {
					break;
				}
			}
		}
		return self::form( $form );
	}

	/* ---------- Posts and addresses ---------- */

	/**
	 * Path to a page: ( title, address ), the home page first. Titles are not escaped.
	 *
	 * @param int $id Page or post.
	 * @return list<array{0:string,1:string}>
	 */
	public static function crumbs( int $id ): array {
		$post = $id > 0 ? get_post( $id ) : null;
		$rows = array( array( __( 'Home', 'flx-blocks' ), home_url( '/' ) ) );
		if ( ! $post instanceof WP_Post || (int) get_option( 'page_on_front' ) === $post->ID ) {
			return $rows;
		}
		$above = array_reverse( get_post_ancestors( $post ) );
		if ( 'post' === $post->post_type && get_option( 'page_for_posts' ) ) {
			$above = array( (int) get_option( 'page_for_posts' ) );
		} elseif ( 'page' !== $post->post_type && get_post_type_archive_link( $post->post_type ) ) {
			$type   = get_post_type_object( $post->post_type );
			$rows[] = array( $type ? (string) $type->labels->name : $post->post_type, (string) get_post_type_archive_link( $post->post_type ) );
		}
		foreach ( $above as $parent ) {
			$url = self::page_url( (int) $parent );
			if ( '' !== $url ) {
				$rows[] = array( self::plain_title( (int) $parent ), $url );
			}
		}
		$rows[] = array( self::plain_title( $post->ID ), (string) get_permalink( $post ) );
		/** Filters the path a page head shows: rows of ( title, address ). */
		return array_values( (array) apply_filters( 'flx_section_crumbs', $rows, $post ) );
	}

	/** Title of a post without HTML and entities. */
	public static function plain_title( int $id ): string {
		return html_entity_decode( wp_strip_all_tags( get_the_title( $id ) ), ENT_QUOTES, 'UTF-8' );
	}

	/**
	 * Posts of a live list, with their pictures and categories read at once.
	 *
	 * @param array<string,mixed> $q       Clean query value.
	 * @param int                 $exclude Post to leave out (the page itself).
	 * @return list<WP_Post>
	 */
	public static function posts( array $q, int $exclude = 0 ): array {
		$type = (string) ( $q['type'] ?? 'post' );
		if ( ! is_post_type_viewable( $type ) || 'attachment' === $type ) {
			return array();
		}
		$order = FLXBK_Section_Sanitizer::ORDERS[ $q['order'] ?? 'newest' ] ?? FLXBK_Section_Sanitizer::ORDERS['newest'];
		$args  = array(
			'post_type'           => $type,
			'post_status'         => 'publish',
			'posts_per_page'      => (int) ( $q['count'] ?? 3 ),
			'orderby'             => $order[0],
			'order'               => $order[1],
			'ignore_sticky_posts' => true,
			'no_found_rows'       => true,
			'has_password'        => false,
		);
		if ( $exclude > 0 ) {
			$args['post__not_in'] = array( $exclude ); // phpcs:ignore WordPressVIPMinimum.Performance.WPQueryParams.PostNotIn_post__not_in
		}
		$taxonomy = self::category_taxonomy( $type );
		if ( ! empty( $q['category'] ) && '' !== $taxonomy ) {
			$args['tax_query'] = array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_tax_query
				array(
					'taxonomy' => $taxonomy,
					'terms'    => $q['category'],
				),
			);
		}
		/** Filters the WP_Query arguments of a live list. */
		$query = new WP_Query( (array) apply_filters( 'flx_section_query_args', $args, $q ) );
		$posts = array_values( array_filter( $query->posts, static fn( $p ): bool => $p instanceof WP_Post ) );
		update_post_thumbnail_cache( $query );
		return $posts;
	}

	/** Taxonomy that sorts a post type into categories; '' when none does. */
	public static function category_taxonomy( string $type ): string {
		foreach ( get_object_taxonomies( $type, 'objects' ) as $tax ) {
			if ( $tax->hierarchical && $tax->public ) {
				return $tax->name;
			}
		}
		return '';
	}

	/**
	 * Address of a page in the visitor's language; '' when visitors cannot open it.
	 *
	 * @param int $id Page or post.
	 */
	public static function page_url( int $id ): string {
		if ( $id < 1 ) {
			return '';
		}
		if ( function_exists( 'flxl_get_translation' ) && function_exists( 'flxl_current_language' ) && ! is_admin() ) {
			$tr = (int) flxl_get_translation( $id, flxl_current_language(), true );
			$id = $tr > 0 ? $tr : $id;
		}
		if ( 'publish' !== get_post_status( $id ) ) {
			return '';
		}
		return (string) get_permalink( $id );
	}

	/**
	 * An address; a path of this site follows the visitor's language and the folder WordPress is in.
	 *
	 * @param string $url Address.
	 */
	public static function site_url( string $url ): string {
		if ( ! str_starts_with( $url, '/' ) || str_starts_with( $url, '//' ) ) {
			return $url;
		}
		if ( function_exists( 'flx_i18n_url' ) ) {
			$url = (string) flx_i18n_url( $url );
		}
		$base = rtrim( (string) wp_parse_url( home_url(), PHP_URL_PATH ), '/' );
		return '' !== $base && str_starts_with( $url, '/' ) && $url !== $base && ! str_starts_with( $url, $base . '/' ) ? $base . $url : $url;
	}

	/**
	 * Reads the pictures and linked pages of a whole page at once, so its sections do not ask one by one.
	 *
	 * @param string $content Block markup.
	 */
	public static function prime( string $content ): void {
		static $done = array();
		$key = md5( $content );
		if ( isset( $done[ $key ] ) || ! str_contains( $content, '<!-- wp:flx/section' ) ) {
			return;
		}
		$done[ $key ] = true;
		if ( preg_match_all( '/"(?:id|page)":(\d{1,12})[,}]/', $content, $m ) ) {
			_prime_post_caches( array_slice( array_values( array_unique( array_map( 'intval', $m[1] ) ) ), 0, 300 ), false, true );
		}
	}
}
