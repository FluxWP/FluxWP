<?php
/**
 * Content for the theme comparison site (wp eval-file). Neutral sample data, no external calls.
 * Prints the URL list for compare.mjs as JSON and stores it in the option flxt_theme_urls.
 *
 *   wp eval-file tools/tests/theme/seed.php [--brand]   with "brand": keep the preset's pages and menu, add only sample content
 */
defined( 'ABSPATH' ) || exit;
$brand = in_array( 'brand', $args ?? array(), true );
wp_set_current_user( 1 );
kses_remove_filters();
update_option( 'timezone_string', 'Europe/Istanbul' );
update_option( 'woocommerce_onboarding_profile', array( 'skipped' => true ) );
update_option( 'woocommerce_coming_soon', 'no' );
update_option( 'posts_per_page', 6 );
$when = strtotime( '2026-01-10 10:00:00' );

$page = static function ( $slug, $title, $body, $more = array() ) {
	$old = get_page_by_path( $slug );
	return wp_insert_post( wp_slash( array( 'ID' => $old ? $old->ID : 0, 'post_type' => 'page', 'post_status' => 'publish', 'post_name' => $slug, 'post_title' => $title, 'post_content' => $body, 'post_date' => '2026-01-05 10:00:00' ) + $more ) );
};
$image = static function ( $name, $w, $h, $rgb ) {
	$old = get_page_by_path( $name, OBJECT, 'attachment' );
	if ( $old ) {
		return $old->ID;
	}
	$im = imagecreatetruecolor( $w, $h );
	for ( $y = 0; $y < $h; $y++ ) {
		$k = 0.6 + 0.4 * $y / $h;
		imageline( $im, 0, $y, $w, $y, imagecolorallocate( $im, (int) ( $rgb[0] * $k ), (int) ( $rgb[1] * $k ), (int) ( $rgb[2] * $k ) ) );
	}
	ob_start();
	imagejpeg( $im, null, 80 );
	$up = wp_upload_bits( $name . '.jpg', null, ob_get_clean() );
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$id = wp_insert_attachment( array( 'post_title' => $name, 'post_name' => $name, 'post_mime_type' => 'image/jpeg', 'post_status' => 'inherit' ), $up['file'] );
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $up['file'] ) );
	return $id;
};
$img = array();
foreach ( array( array( 40, 120, 90 ), array( 190, 90, 40 ), array( 60, 80, 170 ), array( 150, 150, 60 ) ) as $i => $rgb ) {
	$img[] = $image( 'ornek-' . ( $i + 1 ), 1200, 800, $rgb );
}

// WooCommerce pages and products.
if ( class_exists( 'WC_Install' ) ) {
	WC_Install::create_pages();
	update_option( 'woocommerce_currency', 'TRY' );
	update_option( 'woocommerce_default_country', 'TR:TR34' );
	update_option( 'woocommerce_enable_myaccount_registration', 'yes' );
	update_option( 'woocommerce_cod_settings', array( 'enabled' => 'yes', 'title' => 'Kapıda ödeme', 'description' => 'Teslimatta ödeyin.' ) );
	update_option( 'woocommerce_bacs_settings', array( 'enabled' => 'yes', 'title' => 'Havale / EFT', 'description' => 'Hesabımıza aktarın.' ) );
	$cat = term_exists( 'Ev', 'product_cat' ) ?: wp_insert_term( 'Ev', 'product_cat' );
	foreach ( array( 'Kanvas çanta' => 450, 'Seramik kupa' => 220, 'Not defteri' => 160, 'Termos' => 640, 'Keten önlük' => 380, 'Ahşap kaşık' => 90 ) as $name => $price ) {
		$slug = sanitize_title( $name );
		$old  = get_page_by_path( $slug, OBJECT, 'product' );
		$p    = new WC_Product_Simple( $old ? $old->ID : 0 );
		$p->set_name( $name );
		$p->set_slug( $slug );
		$p->set_regular_price( (string) $price );
		if ( 'Termos' === $name ) {
			$p->set_sale_price( '520' );
		}
		$p->set_short_description( 'Dayanıklı ve sade. Günlük kullanım için.' );
		$p->set_description( '<p>Uzun açıklama. Özenle üretilir, kolay temizlenir.</p><ul><li>İlk özellik</li><li>İkinci özellik</li></ul>' );
		$p->set_image_id( $img[ $price % 4 ] );
		$p->set_gallery_image_ids( array( $img[0], $img[1] ) );
		$p->set_category_ids( array( (int) $cat['term_id'] ) );
		$p->set_weight( '0.4' );
		$p->set_date_created( '2026-01-08T10:00:00' );
		if ( 'Ahşap kaşık' === $name ) {
			$p->set_stock_status( 'outofstock' );
		}
		$p->save();
	}
	if ( ! get_page_by_path( 'tisort', OBJECT, 'product' ) ) {
		$a = new WC_Product_Attribute();
		$a->set_name( 'Beden' );
		$a->set_options( array( 'S', 'M', 'L' ) );
		$a->set_visible( true );
		$a->set_variation( true );
		$v = new WC_Product_Variable();
		$v->set_name( 'Tişört' );
		$v->set_slug( 'tisort' );
		$v->set_attributes( array( $a ) );
		$v->set_image_id( $img[2] );
		$v->set_date_created( '2026-01-08T10:00:00' );
		$pid = $v->save();
		foreach ( array( 'S', 'M', 'L' ) as $size ) {
			$c = new WC_Product_Variation();
			$c->set_parent_id( $pid );
			$c->set_attributes( array( 'beden' => $size ) );
			$c->set_regular_price( '300' );
			$c->save();
		}
		WC_Product_Variable::sync( $pid );
	}
}

// Posts.
$news = term_exists( 'Haberler', 'category' ) ?: wp_insert_term( 'Haberler', 'category', array( 'description' => 'Bizden haberler.' ) );
$para = 'Bu bir örnek metindir. Sayfanın yazı boyu, satır aralığı ve boşlukları bu metinle karşılaştırılır; içeriğin kendisi önemli değildir.';
$rich = "<!-- wp:paragraph -->\n<p>$para <a href=\"/\">Bağlantı</a>, <strong>kalın</strong>, <em>eğik</em>, <code>kod</code>.</p>\n<!-- /wp:paragraph -->\n\n"
	. "<!-- wp:heading -->\n<h2 class=\"wp-block-heading\">İkinci düzey başlık</h2>\n<!-- /wp:heading -->\n\n"
	. "<!-- wp:list -->\n<ul class=\"wp-block-list\"><!-- wp:list-item -->\n<li>Birinci madde</li>\n<!-- /wp:list-item --><!-- wp:list-item -->\n<li>İkinci madde</li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->\n\n"
	. "<!-- wp:heading {\"level\":3} -->\n<h3 class=\"wp-block-heading\">Üçüncü düzey başlık</h3>\n<!-- /wp:heading -->\n\n"
	. "<!-- wp:quote -->\n<blockquote class=\"wp-block-quote\"><!-- wp:paragraph -->\n<p>$para</p>\n<!-- /wp:paragraph --><cite>Kaynak</cite></blockquote>\n<!-- /wp:quote -->\n\n"
	. "<!-- wp:table -->\n<figure class=\"wp-block-table\"><table class=\"has-fixed-layout\"><thead><tr><th>Ad</th><th>Değer</th></tr></thead><tbody><tr><td>Bir</td><td>10</td></tr><tr><td>İki</td><td>20</td></tr></tbody></table><figcaption class=\"wp-element-caption\">Tablo</figcaption></figure>\n<!-- /wp:table -->\n\n"
	. "<!-- wp:image {\"id\":{$img[0]},\"sizeSlug\":\"large\"} -->\n<figure class=\"wp-block-image size-large\"><img src=\"" . wp_get_attachment_image_url( $img[0], 'large' ) . "\" alt=\"Örnek\" class=\"wp-image-{$img[0]}\"/><figcaption class=\"wp-element-caption\">Görsel açıklaması</figcaption></figure>\n<!-- /wp:image -->\n\n"
	. "<!-- wp:details -->\n<details class=\"wp-block-details\"><summary>Açılır soru</summary><!-- wp:paragraph -->\n<p>$para</p>\n<!-- /wp:paragraph --></details>\n<!-- /wp:details -->\n\n"
	. "<!-- wp:pullquote -->\n<figure class=\"wp-block-pullquote\"><blockquote><p>Öne çıkan söz</p></blockquote></figure>\n<!-- /wp:pullquote -->\n\n"
	. "<!-- wp:separator -->\n<hr class=\"wp-block-separator has-alpha-channel-opacity\"/>\n<!-- /wp:separator -->\n\n"
	. "<!-- wp:buttons -->\n<div class=\"wp-block-buttons\"><!-- wp:button -->\n<div class=\"wp-block-button\"><a class=\"wp-block-button__link wp-element-button\" href=\"/\">Düğme</a></div>\n<!-- /wp:button --><!-- wp:button {\"className\":\"is-style-outline\"} -->\n<div class=\"wp-block-button is-style-outline\"><a class=\"wp-block-button__link wp-element-button\" href=\"/\">Çizgili</a></div>\n<!-- /wp:button --></div>\n<!-- /wp:buttons -->";
$video = "<!-- wp:embed {\"url\":\"https://www.youtube.com/watch?v=aaaaaaaaaaa\",\"type\":\"video\",\"providerNameSlug\":\"youtube\",\"responsive\":true} -->\n<figure class=\"wp-block-embed is-type-video is-provider-youtube wp-block-embed-youtube\"><div class=\"wp-block-embed__wrapper\">\nhttps://www.youtube.com/watch?v=aaaaaaaaaaa\n</div></figure>\n<!-- /wp:embed -->";
for ( $i = 1; $i <= 8; $i++ ) {
	$slug = 'ornek-yazi-' . $i;
	$old  = get_page_by_path( $slug, OBJECT, 'post' );
	$id   = wp_insert_post(
		wp_slash(
			array(
				'ID'            => $old ? $old->ID : 0,
				'post_status'   => 'publish',
				'post_name'     => $slug,
				'post_title'    => 'Örnek yazı ' . $i . ( 0 === $i % 3 ? ': biraz daha uzun bir başlıkla iki satıra taşan haber' : '' ),
				'post_content'  => 1 === $i ? $rich . "\n\n" . $video : "<!-- wp:paragraph -->\n<p>$para</p>\n<!-- /wp:paragraph -->",
				'post_excerpt'  => 'Kısa özet: ' . $para,
				'post_date'     => gmdate( 'Y-m-d H:i:s', $when - $i * DAY_IN_SECONDS ),
				'post_category' => array( (int) $news['term_id'] ),
				'tags_input'    => array( 'örnek', 'deneme' ),
				'comment_status' => 'open',
			)
		)
	);
	if ( 5 !== $i ) {
		set_post_thumbnail( $id, $img[ $i % 4 ] );
	}
	if ( 1 === $i && ! get_comments( array( 'post_id' => $id, 'count' => true ) ) ) {
		$c = wp_insert_comment( array( 'comment_post_ID' => $id, 'comment_author' => 'Okur', 'comment_author_email' => 'okur@example.com', 'comment_content' => 'Güzel yazı.', 'comment_approved' => 1, 'comment_date' => '2026-01-11 10:00:00' ) );
		wp_insert_comment( array( 'comment_post_ID' => $id, 'comment_parent' => $c, 'user_id' => 1, 'comment_author' => 'admin', 'comment_author_email' => 'test@example.com', 'comment_content' => 'Teşekkürler.', 'comment_approved' => 1, 'comment_date' => '2026-01-11 11:00:00' ) );
	}
}

// Member with two orders.
$member = get_user_by( 'login', 'uye' );
$uid    = $member ? $member->ID : wp_insert_user( array( 'user_login' => 'uye', 'user_pass' => 'uye', 'user_email' => 'uye@example.com', 'display_name' => 'Örnek Üye', 'first_name' => 'Örnek', 'last_name' => 'Üye', 'role' => class_exists( 'WooCommerce' ) ? 'customer' : 'subscriber' ) );
if ( class_exists( 'WooCommerce' ) && ! wc_get_orders( array( 'customer' => $uid, 'limit' => 1 ) ) ) {
	$adr = array( 'first_name' => 'Örnek', 'last_name' => 'Üye', 'address_1' => 'Örnek Sokak 1', 'city' => 'Kadıköy', 'state' => 'TR34', 'postcode' => '34000', 'country' => 'TR', 'email' => 'uye@example.com', 'phone' => '+90 555 000 00 00' );
	foreach ( $adr as $k => $v ) {
		update_user_meta( $uid, 'billing_' . $k, $v );
		update_user_meta( $uid, 'shipping_' . $k, $v );
	}
	foreach ( array( 'completed', 'pending' ) as $st ) {
		$o = wc_create_order( array( 'customer_id' => $uid ) );
		$o->add_product( wc_get_product( get_page_by_path( 'termos', OBJECT, 'product' ) ), 2 );
		$o->set_address( $adr, 'billing' );
		$o->set_address( $adr, 'shipping' );
		$o->set_payment_method( 'bacs' );
		$o->set_date_created( '2026-01-12T10:00:00' );
		$o->calculate_totals();
		$o->set_status( $st );
		$o->save();
		if ( 'pending' === $st ) {
			update_option( 'flxt_pay_url', wp_make_link_relative( $o->get_checkout_payment_url() ) );
			update_option( 'flxt_done_url', wp_make_link_relative( $o->get_checkout_order_received_url() ) );
			update_option( 'flxt_view_url', wp_make_link_relative( $o->get_view_order_url() ) );
		}
	}
}

// Pages that use the theme's own classes (what the front-end CSS was written for).
$grp    = static fn( $cls, $inner, $attr = '' ) => '<!-- wp:group {"className":"' . $cls . '"' . $attr . '} -->' . "\n<div class=\"wp-block-group $cls\">$inner</div>\n<!-- /wp:group -->\n";
$p      = static fn( $text, $cls = '' ) => '<!-- wp:paragraph' . ( $cls ? ' {"className":"' . $cls . '"}' : '' ) . " -->\n<p" . ( $cls ? " class=\"$cls\"" : '' ) . ">$text</p>\n<!-- /wp:paragraph -->\n";
$h      = static fn( $text, $l = 2, $cls = '' ) => '<!-- wp:heading {"level":' . $l . ( $cls ? ',"className":"' . $cls . '"' : '' ) . "} -->\n<h$l class=\"wp-block-heading" . ( $cls ? " $cls" : '' ) . "\">$text</h$l>\n<!-- /wp:heading -->\n";
$html   = static fn( $x ) => "<!-- wp:html -->\n$x\n<!-- /wp:html -->\n";
$classes = file( __DIR__ . '/fixtures/classes-0.10.txt', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES );
$kitchen = $p( 'Üst başlık', 'flx-eyebrow' ) . $h( 'Bölüm başlığı' ) . $p( 'Tümünü gör', 'flx-link-arrow' ) . $p( 'Etiket', 'flx-pill' ) . $p( 'El yazısı', 'flx-hand' );
foreach ( array( 'leaf', 'sprout', 'tree', 'users', 'heart', 'calendar', 'recycle', 'cap', 'wind', 'pin', 'city', 'water', 'mail' ) as $ic ) {
	$kitchen .= $p( 'Simge ' . $ic, 'is-style-icon-' . $ic );
}
$page( 'bilesenler', 'Bileşenler', $kitchen );
// One element per theme class, twice nested: catches rules that no template uses.
$all = '';
$skip = '/^flx-(?:cookie|modal|auth|search|soon|header|hs|mnav|player|reveal)|^flx-video$/';
foreach ( $classes as $c ) {
	if ( ! preg_match( $skip, $c ) ) {
		$all .= '<div class="' . $c . '"><h3>' . $c . '</h3><p>Metin <a href="/">bağlantı</a> <strong>kalın</strong></p><ul><li>Bir</li><li>İki</li></ul><span>Yazı</span></div>';
	}
}
foreach ( array_chunk( explode( '<div class="', $all ), 60 ) as $i => $part ) {
	$page( 'siniflar-' . ( $i + 1 ), 'Sınıflar ' . ( $i + 1 ), $html( implode( '<div class="', 0 === $i ? $part : array_merge( array( '' ), $part ) ) ) );
	$class_pages[] = '/siniflar-' . ( $i + 1 ) . '/';
}
$page( 'kaydirma', 'Kaydırıcı', $grp( 'flx-slider', $grp( 'flx-quote', $p( 'Birinci söz' ) ) . $grp( 'flx-quote', $p( 'İkinci söz' ) ) ) );
$page( 'video', 'Video', $video . $html( '<div class="flx-videolar"><div class="flx-video"></div></div>' ) );
$page( 'yazi-duzeni', 'Yazı düzeni', $rich );
$page( 'cerez-politikasi', 'Çerez Politikası', $h( 'Amaç' ) . $p( $para ) . $rich . $p( '<a href="#cerez-tercihleri">Çerez tercihleri</a>' ) );
if ( ! $brand ) {
	$page( 'hakkimizda', 'Hakkımızda', $rich );
	$page( 'iletisim', 'İletişim', $p( $para ) );
	$home = $page( 'ana-sayfa', 'Ana Sayfa', '' );
	$blog = $page( 'blog', 'Haberler', '' );
	update_option( 'show_on_front', 'page' );
	update_option( 'page_on_front', $home );
	update_option( 'page_for_posts', $blog );
	$link = static fn( $l, $u ) => '<!-- wp:navigation-link {"label":"' . $l . '","url":"' . $u . '","kind":"custom"} /-->';
	$menu = $link( 'Ana Sayfa', '/' ) . '<!-- wp:navigation-submenu {"label":"Kurumsal","url":"/hakkimizda/","kind":"custom"} -->' . $link( 'Hakkımızda', '/hakkimizda/' ) . $link( 'Yazı düzeni', '/yazi-duzeni/' ) . '<!-- /wp:navigation-submenu -->' . $link( 'Mağaza', '#wc-shop' ) . $link( 'Haberler', '/blog/' ) . $link( 'İletişim', '/iletisim/' );
	$nav  = get_posts( array( 'post_type' => 'wp_navigation', 'numberposts' => 1 ) );
	wp_insert_post( wp_slash( array( 'ID' => $nav ? $nav[0]->ID : 0, 'post_type' => 'wp_navigation', 'post_status' => 'publish', 'post_title' => 'Menü', 'post_content' => $menu ) ) );
	if ( function_exists( 'flx_ayar_defaults' ) ) {
		update_option( 'flx_ayarlar', array( 'cookie_enabled' => 1, 'cookie_page' => get_page_by_path( 'cerez-politikasi' )->ID ) + (array) get_option( 'flx_ayarlar', array() ) );
	}
}

$rel  = static fn( $id ) => $id && $id > 0 ? wp_make_link_relative( get_permalink( $id ) ) : '';
$urls = array(
	'home'       => '/',
	'news'       => get_option( 'page_for_posts' ) ? $rel( (int) get_option( 'page_for_posts' ) ) : '',
	'category'   => wp_make_link_relative( get_category_link( (int) $news['term_id'] ) ),
	'post'       => '/ornek-yazi-1/',
	'post-plain' => '/ornek-yazi-5/',
	'page'       => '/yazi-duzeni/',
	'legal'      => '/cerez-politikasi/',
	'parts'      => '/bilesenler/',
	'slider'     => '/kaydirma/',
	'video'      => '/video/',
	'search'     => '/?s=ornek',
	'search-none' => '/?s=yokboylebirsey',
	'404'        => '/boyle-bir-sayfa-yok/',
);
foreach ( $class_pages as $i => $u ) {
	$urls[ 'classes-' . ( $i + 1 ) ] = $u;
}
if ( class_exists( 'WooCommerce' ) ) {
	$account = $rel( wc_get_page_id( 'myaccount' ) );
	$urls   += array(
		'shop'          => $rel( wc_get_page_id( 'shop' ) ),
		'product'       => $rel( get_page_by_path( 'termos', OBJECT, 'product' )->ID ),
		'product-var'   => $rel( get_page_by_path( 'tisort', OBJECT, 'product' )->ID ),
		'cart-empty'    => $rel( wc_get_page_id( 'cart' ) ),
		'cart'          => $rel( wc_get_page_id( 'cart' ) ) . '#dolu',
		'checkout'      => $rel( wc_get_page_id( 'checkout' ) ) . '#dolu',
		'account'       => $account,
		'account-lost'  => $account . 'lost-password/',
		'orders'        => $account . 'orders/#uye',
		'order'         => get_option( 'flxt_view_url' ) . '#uye',
		'addresses'     => $account . 'edit-address/#uye',
		'address-edit'  => $account . 'edit-address/billing/#uye',
		'account-edit'  => $account . 'edit-account/#uye',
		'order-pay'     => get_option( 'flxt_pay_url' ) . '#uye',
		'order-done'    => get_option( 'flxt_done_url' ) . '#uye',
	);
}
if ( ! $brand ) {
	$urls['about'] = '/hakkimizda/';
} else {
	foreach ( get_pages( array( 'number' => 60 ) ) as $pg ) {
		if ( ! in_array( $rel( $pg->ID ), array_map( static fn( $u ) => strtok( $u, '#' ), $urls ), true ) ) {
			$urls[ 'p-' . $pg->post_name ] = $rel( $pg->ID );
		}
	}
}
$urls = array_filter( $urls );
update_option( 'flxt_theme_urls', $urls );
flush_rewrite_rules();
echo wp_json_encode( $urls, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT ), "\n";
