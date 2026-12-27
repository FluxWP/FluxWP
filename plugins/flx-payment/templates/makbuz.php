<?php
/**
 * Receipt page (FLXPAY_Slip). $data: FLXPAY_Slip::data(); $pdf, $doc: addresses of the PDF and the official document ('' = none).
 * A theme replaces it with flx-payment/makbuz.php.
 * A page of its own, without the theme: it opens fast on a phone and prints on one sheet.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

/**
 * @var array<string,mixed> $data
 * @var string              $pdf
 * @var string              $doc
 */
$brand = (array) $data['brand'];
$cur   = (string) $data['currency'];
$who   = (array) $data['signer'];
?><!doctype html>
<html lang="<?php echo esc_attr( str_replace( '_', '-', determine_locale() ) ); ?>"<?php echo is_rtl() ? ' dir="rtl"' : ''; ?>>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title><?php echo esc_html( $data['title'] . ' · ' . $brand['name'] ); ?></title>
<style>
:root{--d:<?php echo esc_html( $brand['color'] ); ?>;--a:<?php echo esc_html( $brand['accent'] ); ?>;--t:<?php echo esc_html( FLXPAY_Slip::shade( (string) $brand['accent'], 0.8 ) ); ?>;color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:#e9eee9;color:#14241b;font:16px/1.55 Montserrat,"Nunito Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.s{max-width:760px;margin:28px auto;background:#f7f9f4;border-radius:20px;overflow:hidden;box-shadow:0 10px 40px rgba(18,57,31,.12)}
.h{padding:40px 40px 84px;background:var(--d);color:#fff}
.h img{display:block;height:64px;max-width:260px;object-fit:contain;object-position:left}
.h .p{display:inline-block;padding:10px 16px;border-radius:14px;background:#fff}
.h .p img{height:52px}
.h b.o{font-size:22px}
.k{margin:34px 0 0;color:var(--a);font-size:14px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
.r{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px 24px}
.m{font-size:clamp(32px,8vw,44px);font-weight:700;line-height:1.2}
.n{color:rgba(255,255,255,.85);font-size:15px}
.n strong{display:block;color:#fff}
.c{margin:-44px 24px 0;padding:28px;background:#fff;border-radius:18px;box-shadow:0 6px 24px rgba(18,57,31,.1)}
dl{display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px 28px;margin:0 0 24px}
dt{color:#5b6b62;font-size:13px}
dd{margin:0;font-weight:600;overflow-wrap:anywhere}
dd small{display:block;color:#5b6b62;font-weight:400}
table{width:100%;border-collapse:collapse}
th{padding:0 0 10px;color:#5b6b62;font-size:13px;font-weight:600;text-align:start}
td{padding:14px 0;border-top:1px solid #dde6df;vertical-align:top}
th+th,td+td{padding-inline-start:14px;text-align:end;white-space:nowrap}
td small{display:block;margin-top:4px;color:#5b6b62;font-size:14px;overflow-wrap:anywhere}
.t{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 20px;margin-top:8px;padding:14px 18px;background:var(--t);border-radius:12px}
.t span{color:#3e4f45;font-size:14px}
.t strong{margin-inline-start:auto;font-size:24px;white-space:nowrap}
.a{display:flex;flex-wrap:wrap;gap:10px;margin:22px 0 0}
.a a,.a button{flex:1 1 180px;min-height:48px;padding:12px 18px;border:1px solid var(--d);border-radius:12px;background:#fff;color:var(--d);font:600 15px/1.4 inherit;font-family:inherit;text-align:center;text-decoration:none;cursor:pointer}
.a .y{background:var(--d);color:#fff}
.a :focus-visible{outline:3px solid var(--a);outline-offset:2px}
.f{padding:28px 40px 36px}
.f p{margin:0 0 22px}
.f .z{margin:16px 0 0;color:#5b6b62;font-size:13px}
@media (max-width:600px){.s{margin:0;border-radius:0}.h{padding:28px 20px 76px}.c{margin:-48px 12px 0;padding:20px 16px}.f{padding:24px 20px 32px}.u{display:none}}
@media print{body{background:#fff}.s{margin:0;max-width:none;border-radius:0;box-shadow:none}.a{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style>
</head>
<body>
<main class="s">
	<header class="h">
		<?php if ( '' !== $brand['logo'] ) : ?>
			<?php echo $brand['on_dark'] ? '' : '<span class="p">'; ?><img src="<?php echo esc_url( $brand['logo'] ); ?>" alt="<?php echo esc_attr( $brand['name'] ); ?>"><?php echo $brand['on_dark'] ? '' : '</span>'; ?>
		<?php else : ?>
			<b class="o"><?php echo esc_html( $brand['name'] ); ?></b>
		<?php endif; ?>
		<h1 class="k"><?php echo esc_html( $data['title'] ); ?></h1>
		<div class="r"><div class="m"><?php echo esc_html( flxpay_money( (float) $data['total'], $cur ) ); ?></div><div class="n"><strong><?php echo esc_html( $data['number'] ); ?></strong><?php echo esc_html( $data['date'] ); ?></div></div>
	</header>
	<section class="c">
		<dl>
			<div><dt><?php echo esc_html( $data['party'] ); ?></dt><dd><?php echo esc_html( '' !== $data['donor'] ? $data['donor'] : '—' ); ?><?php echo $data['under'] ? '<small>' . implode( '<br>', array_map( 'esc_html', $data['under'] ) ) . '</small>' : ''; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></dd></div>
			<?php if ( '' !== $data['method'] ) : ?>
			<div><dt><?php esc_html_e( 'Ödeme', 'flx-payment' ); ?></dt><dd><?php echo esc_html( $data['method'] ); ?></dd></div>
			<?php endif; ?>
			<div><dt><?php echo esc_html( $data['ref_label'] ); ?></dt><dd><?php echo esc_html( $data['ref'] ); ?></dd></div>
		</dl>
		<table>
			<thead><tr><th scope="col"><?php echo esc_html( $data['item'] ); ?></th><th scope="col"><?php esc_html_e( 'Adet', 'flx-payment' ); ?></th><th scope="col" class="u"><?php esc_html_e( 'Birim fiyat', 'flx-payment' ); ?></th><th scope="col"><?php esc_html_e( 'Tutar', 'flx-payment' ); ?></th></tr></thead>
			<tbody>
			<?php foreach ( $data['rows'] as $r ) : ?>
				<tr>
					<td><strong><?php echo esc_html( $r['title'] ); ?></strong><?php echo $r['names'] ? '<small>' . esc_html( sprintf( /* translators: %s: names */ __( 'Adına: %s', 'flx-payment' ), implode( ', ', $r['names'] ) ) ) . '</small>' : ''; ?></td>
					<td><?php echo $r['count'] > 0 ? esc_html( number_format_i18n( $r['count'] ) ) : ''; ?></td>
					<td class="u"><?php echo $r['count'] > 0 ? esc_html( flxpay_money( (float) $r['unit'], $cur ) ) : ''; ?></td>
					<td><strong><?php echo esc_html( flxpay_money( (float) $r['amount'], $cur ) ); ?></strong></td>
				</tr>
			<?php endforeach; ?>
			</tbody>
		</table>
		<div class="t"><?php echo '' !== $data['words'] ? '<span>' . esc_html( sprintf( /* translators: %s: the amount in words */ __( 'Yalnız %s', 'flx-payment' ), $data['words'] ) ) . '</span>' : ''; ?><strong><?php echo esc_html( flxpay_money( (float) $data['total'], $cur ) ); ?></strong></div>
		<nav class="a">
			<?php if ( '' !== $pdf ) : ?>
			<a class="y" href="<?php echo esc_url( $pdf ); ?>"><?php esc_html_e( 'PDF indir', 'flx-payment' ); ?></a>
			<?php else : ?>
			<button type="button" class="y" onclick="window.print()"><?php esc_html_e( 'Yazdır', 'flx-payment' ); ?></button>
			<?php endif; ?>
			<?php if ( '' !== $doc ) : ?>
			<a href="<?php echo esc_url( $doc ); ?>"><?php esc_html_e( 'Resmî belge', 'flx-payment' ); ?></a>
			<?php endif; ?>
		</nav>
	</section>
	<footer class="f">
		<p><?php echo nl2br( esc_html( $data['thanks'] ) ); ?></p>
		<strong><?php echo esc_html( (string) ( $who['name'] ?? '' ) ); ?></strong>
		<?php echo '' !== (string) ( $who['title'] ?? '' ) ? '<div>' . esc_html( $who['title'] ) . '</div>' : ''; ?>
		<div class="z"><?php echo nl2br( esc_html( $data['note'] ) ); ?></div>
	</footer>
</main>
</body>
</html>
