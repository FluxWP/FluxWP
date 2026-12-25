// Tarayıcıyla uçtan uca giriş denemesi; sağlayıcılar yereldir (tests/fake-provider.php mu-plugin olarak bağlı olmalı).
//
//   node plugins/flx-login/tests/browser-test.mjs http://127.0.0.1:8201 [ekran görüntüsü klasörü]
//
// Ortam: WP="…/wp.sh giris" (wp-cli komutu), MAIL=http://127.0.0.1:8209 (Mailpit; yoksa kodlu giriş atlanır).
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const [base = 'http://127.0.0.1:8201', shots = ''] = process.argv.slice(2);
const WP = (process.env.WP ?? 'wp').split(' ');
const MAIL = process.env.MAIL ?? '';
const wp = (...a) => execFileSync(WP[0], [...WP.slice(1), ...a], { encoding: 'utf8' }).trim();
let pass = 0;
let fail = 0;
const ok = (cond, name, got) => {
  cond ? pass++ : fail++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond || got === undefined ? '' : ' → ' + JSON.stringify(got)}`);
};
const settings = (s = {}) =>
  wp('option', 'update', 'flxlg_settings', JSON.stringify({ google_on: 1, google_client_id: '123456789012-test0abc.apps.googleusercontent.com', apple_on: 1, apple_client_id: 'com.ornek.web', code_on: 1, ...s }), '--format=json');
const clean = () => {
  wp('eval', 'global $wpdb; $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE \'\\\\_flx\\\\_rl\\\\_%\'"); require_once ABSPATH."wp-admin/includes/user.php"; foreach(["yeni.google@gmail.com","yeni.apple@gmail.com","kod@gmail.com"] as $e){ $u=get_user_by("email",$e); if($u) wp_delete_user($u->ID); } $wpdb->query("TRUNCATE ".FLXLG_Identities::table());');
};

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = (o = {}) => browser.newContext({ locale: 'tr-TR', viewport: { width: 1280, height: 900 }, ...o });
const user = async (c) => (await c.cookies(base)).find((k) => k.name.startsWith('wordpress_logged_in_'))?.value.split('%7C')[0] ?? '';
const snap = async (p, name) => shots && (await p.screenshot({ path: `${shots}/${name}.png`, fullPage: true }));
const pick = async (p, who) => {
  await p.waitForURL(/fake-idp/);
  await p.click('#' + who);
  await p.waitForLoadState();
};

settings();
wp('option', 'delete', 'flxlg_fake');
wp('option', 'delete', 'flxlg_secrets');
clean();

console.log('Google, gizli anahtar yok (id_token + form_post)');
let c = await ctx();
let p = await c.newPage();
await p.goto(base + '/wp-login.php');
await snap(p, 'wp-login');
ok(await p.locator('#loginform').evaluate((f) => f.lastElementChild?.classList.contains('flxlg')), 'düğmeler giriş formunun altında');
await p.click('.flxlg-btn.is-google');
await pick(p, 'yeni');
ok(p.url().includes('action=flxlg_finish'), 'yeni kişi: onay sayfası', p.url());
await snap(p, 'onay');
ok((await user(c)) === '', 'onaydan önce oturum yok');
await p.check('[name=flxlg_consent]');
await p.click('button[type=submit]');
await p.waitForLoadState();
const first = await user(c);
ok(first !== '', 'onaydan sonra oturum açık', p.url());

c = await ctx();
p = await c.newPage();
let sent;
p.on('request', (r) => r.method() === 'POST' && r.url().includes('/flx-login/') && (sent = { url: r.url(), body: r.postData() }));
await p.goto(base + '/wp-login.php?redirect_to=' + encodeURIComponent(base + '/shop/'));
await p.click('.flxlg-btn.is-google');
await pick(p, 'yeni');
ok((await user(c)) === first && p.url().startsWith(base + '/shop'), 'ikinci girişte doğrudan aynı hesap, istenen sayfa', p.url());
const again = await c.request.post(sent.url, { headers: { 'content-type': 'application/x-www-form-urlencoded' }, data: sent.body });
ok(again.url().includes('flxlg_error'), 'aynı dönüş ikinci kez gönderilince reddedilir (yeniden oynatma)', again.url());

console.log('Tarayıcıya bağlılık');
const a = await ctx();
const pa = await a.newPage();
await pa.goto(base + '/wp-login.php');
await pa.click('.flxlg-btn.is-google');
await pa.waitForURL(/fake-idp/);
const stolen = pa.url();
const b = await ctx();
const pb = await b.newPage();
await pb.goto(stolen);
await pick(pb, 'yeni');
ok((await user(b)) === '' && /tarayıcı|browser/.test(await pb.locator('#login_error').innerText()), 'başka tarayıcıda başlatılan istek tamamlanmaz');
await snap(pb, 'hata');
await pick(pa, 'yeni');
ok((await user(a)) === first, 'asıl tarayıcı etkilenmez');

console.log('Mevcut hesaplar');
c = await ctx();
p = await c.newPage();
await p.goto(base + '/wp-login.php');
await p.click('.flxlg-btn.is-google');
await pick(p, 'iptal');
ok((await user(c)) === '' && (await p.locator('#login_error').count()) === 1, 'vazgeçince giriş ekranına döner');
await p.click('.flxlg-btn.is-google');
await pick(p, 'gmail');
ok((await user(c)) !== '', 'Gmail adresi eşleşen üye: doğrudan bağlanır ve girer', p.url());
c = await ctx();
p = await c.newPage();
await p.goto(base + '/wp-login.php');
await p.click('.flxlg-btn.is-google');
await pick(p, 'sirket');
ok(p.url().includes('flxlg_finish') && (await p.locator('#flxlg_pwd').count()) === 1, 'şirket adresi: parola istenir', p.url());
await p.fill('#flxlg_pwd', 'yanlis');
await p.click('button[type=submit]');
ok((await p.locator('#login_error').innerText()).length > 3 && (await user(c)) === '', 'yanlış parola');
await snap(p, 'parola');
await p.fill('#flxlg_pwd', 'Uye-Parola-1');
await p.click('button[type=submit]');
await p.waitForLoadState();
ok((await user(c)) !== '', 'doğru parola: bağlanır ve girer', p.url());
c = await ctx();
p = await c.newPage();
await p.goto(base + '/wp-login.php');
await p.click('.flxlg-btn.is-google');
await pick(p, 'yonetici');
ok((await user(c)) === '' && (await p.locator('#flxlg_pwd').count()) === 1, 'yönetici adresi kendiliğinden bağlanmaz');

console.log('Google, gizli anahtarla (kod + PKCE)');
wp('eval', 'flxlg_secret_set("google_secret","GOCSPX-sahte-anahtar");');
c = await ctx();
p = await c.newPage();
await p.goto(base + '/wp-login.php');
await p.click('.flxlg-btn.is-google');
await p.waitForURL(/fake-idp/);
ok(/response_type=code/.test(p.url()) && /code_challenge=/.test(p.url()), 'kod akışı');
await pick(p, 'yeni');
ok((await user(c)) === first, 'kodla giriş', p.url());
wp('option', 'delete', 'flxlg_secrets');

console.log('Apple (form_post) ve filtrelenmiş dönüş adresi');
wp('option', 'update', 'flxlg_fake', '{"apple_uri":"/apple-return.php"}', '--format=json');
c = await ctx();
p = await c.newPage();
await p.goto(base + '/wp-login.php');
await p.click('.flxlg-btn.is-apple');
await p.waitForURL(/fake-idp/);
ok(p.url().includes('apple-return.php'), 'dönüş adresi filtreden');
await pick(p, 'yeni');
ok((await p.locator('.flxlg-who').innerText()).includes('Deniz'), 'Apple: ad ve e-posta onay sayfasında');
await p.check('[name=flxlg_consent]');
await p.click('button[type=submit]');
await p.waitForLoadState();
ok((await user(c)) !== '', 'Apple ile yeni hesap', p.url());
const foreign = await c.request.post(base + '/apple-return.php', { form: { state: 'baska-uygulamanin-istegi', id_token: 'x' }, maxRedirects: 0 });
ok(!(foreign.headers().location ?? '').includes('flxlg'), 'bu adrese gelen başka istekler sitenin kendi sayfasına kalır', foreign.status());
wp('option', 'delete', 'flxlg_fake');

console.log('Bağlı hesaplar (WooCommerce)');
await p.goto(base + '/my-account/edit-account/');
await p.locator('.flxlg-wc').scrollIntoViewIfNeeded();
await snap(p, 'bagli-hesaplar');
ok((await p.locator('.flxlg-links__hint').count()) === 1, 'tek giriş yolu kaldırılamaz');
await p.click('.flxlg-links__btn');
await pick(p, 'yeni');
ok((await p.locator('.flxlg-links li small').first().innerText()).includes('yeni.google@gmail.com') === false && p.url().includes('flxlg_error'), 'başka üyeliğe bağlı Google buraya bağlanmaz', p.url());
await p.click('.flxlg-links__btn');
await pick(p, 'yonetici');
ok(p.url().includes('flxlg_done=linked') && (await p.locator('.flxlg-ok').count()) === 1, 'giriş yapmış kişi Google bağlar', p.url());
await p.locator('.flxlg-links__btn').first().click();
await p.waitForLoadState();
ok(p.url().includes('flxlg_done=unlinked'), 'bağlantı kaldırılır', p.url());
const forged = await c.request.get(base + '/flx-login/apple/unlink/?_wpnonce=uydurma');
ok(forged.url().includes('flxlg_error'), 'nonce olmadan bağlantı kaldırılamaz');

console.log('WooCommerce giriş sayfası');
c = await ctx();
p = await c.newPage();
await p.goto(base + '/my-account/');
await snap(p, 'hesabim');
ok((await p.locator('form.woocommerce-form-login .flxlg').count()) === 1 && (await p.locator('form.woocommerce-form-register .flxlg').count()) === 1, 'iki formda da birer düğme grubu');
await p.locator('form.woocommerce-form-login .flxlg-btn.is-google').click();
await pick(p, 'iptal');
ok(p.url().startsWith(base + '/my-account') && (await p.locator('.flxlg-error').count()) === 1, 'hata aynı sayfada bir kez gösterilir', p.url());

if (MAIL) {
  console.log('E-posta kodu');
  const since = Date.now() - 2000; // Posta kutusu ortaktır: başkasının iletisine dokunma, yalnız yenisine bak.
  await p.goto(base + '/wp-login.php');
  await p.click('.flxlg-btn.is-email');
  await p.fill('#flxlg_email', 'kod@gmail.com');
  await p.click('button[type=submit]');
  await p.waitForSelector('#flxlg_code');
  await snap(p, 'kod');
  let code = '';
  for (let i = 0; i < 20 && !code; i++) {
    const m = (await (await fetch(MAIL + '/api/v1/search?query=to:kod@gmail.com')).json()).messages?.find((x) => Date.parse(x.Created) >= since);
    if (m) code = /\b(\d{6})\b/.exec((await (await fetch(MAIL + '/api/v1/message/' + m.ID)).json()).Text)?.[1] ?? '';
    if (!code) await new Promise((r) => setTimeout(r, 300));
  }
  ok(code !== '', 'kod e-postayla geldi');
  await p.fill('#flxlg_code', code);
  await p.click('button[type=submit]');
  await p.waitForLoadState();
  await p.check('[name=flxlg_consent]');
  await p.click('button[type=submit]');
  await p.waitForLoadState();
  ok((await user(c)) !== '', 'kodla yeni hesap açılır ve girilir', p.url());
}

clean();
await browser.close();
console.log(`\n${pass} geçti, ${fail} kaldı`);
process.exit(fail ? 1 : 0);
