<?php
/**
 * Flux Login testleri (tests/suite.inc). Temiz bir test sitesinde çalışır; kullanıcı ekler ve siler, dışarı istek açmaz.
 *
 *   wp eval-file wp-content/plugins/flx-login/tests/login-test.php
 *
 * Paket .inc dosyasındadır: PHPStan testteki taklitleri gerçeklerinin yerine saymasın.
 *
 * @package FLX_Login
 */

defined( 'ABSPATH' ) || exit( 1 );

require __DIR__ . '/suite.inc';
