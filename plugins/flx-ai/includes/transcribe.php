<?php
/**
 * Flux AI: sesten metne (sohbetteki mikrofon düğmesi).
 *
 * Tarayıcının SpeechRecognition'ı her ortamda yok (WebView, Firefox, Tauri); bu yüzden ses kaydı sunucuya gelir ve
 * ayarlı anahtarla yazıya çevrilir: OpenAI (key_openai) → Gemini (key_gemini) → OpenRouter (key_openrouter).
 * REST: POST flx-ai/v1/transcribe (multipart: file, lang) → { text }.
 *
 * @flx-lazy rest_api_init
 * @flx-lazy-order 20
 * @package FluxAI
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/helpers.php';

/** Ses dosyası kayıt sınırı (bayt). */
function flxai_stt_max_bytes() {
	return (int) apply_filters( 'flxai_stt_max_bytes', 12 * MB_IN_BYTES );
}

/** Kullanılabilir sağlayıcı: 'openai' | 'gemini' | 'openrouter' | ''. $prefer: anahtarı varsa önce bu. */
function flxai_stt_provider__lazy( $prefer = '' ) {
	$all = array( 'openai' => 'key_openai', 'gemini' => 'key_gemini', 'openrouter' => 'key_openrouter' );
	if ( isset( $all[ $prefer ] ) ) {
		$all = array( $prefer => $all[ $prefer ] ) + $all;
	}
	foreach ( $all as $p => $k ) {
		if ( '' !== trim( (string) flxai_setting( $k ) ) ) {
			return $p;
		}
	}
	return '';
}

/**
 * Sesi yazıya çevirir.
 *
 * @param string $path Ses dosyası (wav, webm, mp4/m4a, ogg, mp3).
 * @param string $mime MIME türü.
 * @param string $lang BCP-47 (tr-TR) ya da boş.
 * @return string|WP_Error
 */
function flxai_transcribe( $path, $mime, $lang = '' ) {
	$prov = flxai_stt_provider();
	if ( '' === $prov ) {
		return new WP_Error( 'flxai_stt_key', __( 'Speech to text needs an OpenAI, Gemini or OpenRouter key (Flux AI & MCP › Settings).', 'flx-ai' ), array( 'status' => 400 ) );
	}
	$raw = file_get_contents( $path ); // phpcs:ignore
	if ( false === $raw || '' === $raw ) {
		return new WP_Error( 'flxai_stt_empty', __( 'No audio was received.', 'flx-ai' ), array( 'status' => 400 ) );
	}
	$mime = strtolower( trim( explode( ';', (string) $mime )[0] ) );
	$ext  = flxai_stt_ext( $mime );
	if ( '' === $ext ) {
		return new WP_Error( 'flxai_stt_type', __( 'This audio format is not supported.', 'flx-ai' ), array( 'status' => 415 ) );
	}
	$out = flxai_stt_send( $prov, $raw, $ext, $mime, strtolower( substr( (string) $lang, 0, 2 ) ) );
	return is_wp_error( $out ) ? $out : trim( (string) $out );
}

/** MIME türü → dosya uzantısı ('' = desteklenmiyor). */
function flxai_stt_ext( $mime ) {
	return array(
		'audio/wav'   => 'wav',
		'audio/x-wav' => 'wav',
		'audio/webm'  => 'webm',
		'video/webm'  => 'webm',
		'audio/mp4'   => 'm4a',
		'video/mp4'   => 'm4a',
		'audio/ogg'   => 'ogg',
		'audio/mpeg'  => 'mp3',
	)[ $mime ] ?? '';
}

/** Sağlayıcının ses modeli. */
function flxai_stt_model__lazy( $prov ) {
	$d = array(
		'openai'     => 'gpt-4o-mini-transcribe',
		'gemini'     => 'gemini-2.5-flash',
		'openrouter' => 'google/gemini-2.5-flash',
	);
	return (string) apply_filters( 'flxai_stt_model', $d[ $prov ] ?? '', $prov );
}

/** Dakika başına yaklaşık USD; sağlayıcı gerçek tutarı bildirmiyorsa kayda bu yazılır. */
function flxai_stt_price__lazy( $prov, $model ) {
	return max( 0, (float) apply_filters( 'flxai_stt_price', 0.003, $prov, $model ) );
}

/**
 * Bellekteki sesi başka bir eklenti adına yazıya çevirir: Bağlı sistemler anahtarı, harcama sınırı ve kullanım kaydı
 * flxai_chat() ile aynıdır. Ses ve metin hiçbir yere yazılmaz.
 *
 * @param string $raw  Ses verisi (wav, webm, m4a, ogg, mp3).
 * @param string $mime MIME türü.
 * @param array  $opts source, purpose, user_id, timeout (varsayılan 60), private (flxai_chat ile aynı),
 *                     seconds (süre, tutar tahmini için), lang (tr-TR), provider (anahtarı varsa önce bu), max_tokens (varsayılan 2048).
 * @return array|WP_Error text, _usage{provider, model, seconds, cost, est, ms}, _log_id
 */
function flxai_transcribe_audio__lazy( $raw, $mime, array $opts = array() ) {
	$source = sanitize_key( (string) ( $opts['source'] ?? '' ) );
	$source = '' !== $source ? $source : 'unknown';
	$row    = array(
		'source'  => $source,
		'purpose' => (string) ( $opts['purpose'] ?? 'voice' ),
		'user_id' => (int) ( $opts['user_id'] ?? get_current_user_id() ),
	);
	if ( ! flxai_source_enabled( $source ) ) {
		flxai_log( $row + array( 'ok' => 0, 'error' => 'off' ) );
		/* translators: %s: plugin name */
		return new WP_Error( 'flxai_source_off', sprintf( __( 'AI is off for %s (Flux AI & MCP › Connected systems).', 'flx-ai' ), flxai_source_label( $source ) ) );
	}
	$prov = flxai_stt_provider( (string) ( $opts['provider'] ?? '' ) );
	if ( '' === $prov ) {
		return new WP_Error( 'flxai_stt_key', __( 'Speech to text needs an OpenAI, Gemini or OpenRouter key (Flux AI & MCP › Settings).', 'flx-ai' ), array( 'status' => 400 ) );
	}
	$mime = strtolower( trim( explode( ';', (string) $mime )[0] ) );
	$ext  = flxai_stt_ext( $mime );
	if ( '' === $ext || '' === (string) $raw || strlen( $raw ) > flxai_stt_max_bytes() ) {
		return new WP_Error( 'flxai_stt_type', __( 'This audio format is not supported.', 'flx-ai' ), array( 'status' => 415 ) );
	}
	$ok = flxai_budget_check( $opts );
	if ( is_wp_error( $ok ) ) {
		flxai_log( $row + array( 'ok' => 0, 'error' => 'limit' ) );
		return $ok;
	}
	$model = flxai_stt_model( $prov );
	$cost  = null;
	$t0    = microtime( true );
	$text  = flxai_stt_send( $prov, (string) $raw, $ext, $mime, strtolower( substr( (string) ( $opts['lang'] ?? '' ), 0, 2 ) ), $opts + array( 'max_tokens' => 2048 ), $cost );
	$ms    = (int) round( ( microtime( true ) - $t0 ) * 1000 );
	$fail  = is_wp_error( $text );
	$est   = null === $cost;
	$secs  = max( 0, (float) ( $opts['seconds'] ?? 0 ) );
	$cost  = $fail ? 0.0 : ( $est ? ceil( $secs ) / 60 * flxai_stt_price( $prov, $model ) : (float) $cost );
	$id    = flxai_log(
		$row + array(
			'provider' => $prov,
			'model'    => $model,
			'cost'     => $cost,
			'est'      => $est && ! $fail ? 1 : 0,
			'ms'       => $ms,
			'ok'       => $fail ? 0 : 1,
			'error'    => $fail ? flxai_log_error( $text, $opts ) : '',
		)
	);
	if ( $fail ) {
		return $text;
	}
	return array(
		'text'    => trim( (string) $text ),
		'_usage'  => array( 'provider' => $prov, 'model' => $model, 'seconds' => $secs, 'cost' => $cost, 'est' => $est, 'ms' => $ms ),
		'_log_id' => $id,
	);
}

/** @return string|WP_Error Metin. $cost: sağlayıcının bildirdiği USD (bildirmediyse null kalır). */
function flxai_stt_send( $prov, $raw, $ext, $mime, $lang, array $o = array(), &$cost = null ) {
	if ( 'openai' === $prov ) {
		return flxai_stt_openai( $raw, $ext, $mime, $lang, $o );
	}
	return 'gemini' === $prov ? flxai_stt_gemini( $raw, $mime, $lang, $o ) : flxai_stt_openrouter( $raw, $ext, $lang, $o, $cost );
}

function flxai_stt_openai( $raw, $ext, $mime, $lang, array $o = array() ) {
	$key   = trim( (string) flxai_setting( 'key_openai' ) );
	$model = flxai_stt_model( 'openai' );
	$b     = wp_generate_password( 24, false );
	$body  = '';
	$field = function ( $n, $v ) use ( &$body, $b ) {
		$body .= "--$b\r\nContent-Disposition: form-data; name=\"$n\"\r\n\r\n$v\r\n";
	};
	$field( 'model', $model );
	$field( 'response_format', 'json' );
	if ( '' !== $lang ) {
		$field( 'language', $lang );
	}
	$body .= "--$b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"audio.$ext\"\r\nContent-Type: $mime\r\n\r\n$raw\r\n--$b--\r\n";
	$r     = wp_remote_post(
		(string) apply_filters( 'flxai_openai_base', 'https://api.openai.com/v1' ) . '/audio/transcriptions',
		array(
			'timeout' => (int) ( $o['timeout'] ?? 60 ),
			'headers' => array(
				'Authorization' => 'Bearer ' . $key,
				'Content-Type'  => 'multipart/form-data; boundary=' . $b,
			),
			'body'    => $body,
		) + flxai_private_args( $o )
	);
	return flxai_stt_result( $r, 'text' );
}

function flxai_stt_gemini( $raw, $mime, $lang, array $o = array() ) {
	$key   = trim( (string) flxai_setting( 'key_gemini' ) );
	$model = flxai_stt_model( 'gemini' );
	$r     = wp_remote_post(
		untrailingslashit( (string) apply_filters( 'flxai_gemini_base', 'https://generativelanguage.googleapis.com/v1beta' ) ) . '/models/' . rawurlencode( $model ) . ':generateContent',
		array(
			'timeout' => (int) ( $o['timeout'] ?? 60 ),
			'headers' => array( 'x-goog-api-key' => $key, 'Content-Type' => 'application/json' ),
			'body'    => wp_json_encode(
				array(
					'contents' => array(
						array(
							'parts' => array(
								array( 'text' => flxai_stt_prompt( $lang ) ),
								array( 'inline_data' => array( 'mime_type' => $mime, 'data' => base64_encode( $raw ) ) ), // phpcs:ignore
							),
						),
					),
				) + ( ! empty( $o['max_tokens'] ) ? array( 'generationConfig' => array( 'maxOutputTokens' => (int) $o['max_tokens'] ) ) : array() )
			),
		) + flxai_private_args( $o )
	);
	if ( is_wp_error( $r ) ) {
		return flxai_stt_result( $r, '' );
	}
	$j = json_decode( (string) wp_remote_retrieve_body( $r ), true );
	if ( (int) wp_remote_retrieve_response_code( $r ) >= 300 ) {
		return flxai_stt_result( $r, '' );
	}
	return (string) ( $j['candidates'][0]['content']['parts'][0]['text'] ?? '' );
}

function flxai_stt_openrouter( $raw, $ext, $lang, array $o = array(), &$cost = null ) {
	$key   = trim( (string) flxai_setting( 'key_openrouter' ) );
	$model = flxai_stt_model( 'openrouter' );
	$more  = array( 'usage' => array( 'include' => true ) ) + ( ! empty( $o['max_tokens'] ) ? array( 'max_tokens' => (int) $o['max_tokens'] ) : array() );
	$head  = array( 'Authorization' => 'Bearer ' . $key, 'Content-Type' => 'application/json', 'HTTP-Referer' => home_url( '/' ), 'X-Title' => get_bloginfo( 'name' ) . ' · Flux AI' );
	if ( ! empty( $o['private'] ) ) {
		unset( $head['HTTP-Referer'], $head['X-Title'] );
		$more['provider'] = array( 'data_collection' => 'deny' );
	}
	// OpenRouter yalnız wav/mp3/ogg/m4a... kabul eder; webm gelirse tarayıcı zaten wav'a çevirmiş olmalı.
	$fmt = 'm4a' === $ext ? 'm4a' : $ext;
	$r   = wp_remote_post(
		flxai_openrouter_base() . '/chat/completions',
		array(
			'timeout' => (int) ( $o['timeout'] ?? 60 ),
			'headers' => $head,
			'body'    => wp_json_encode(
				array(
					'model'    => $model,
					'messages' => array(
						array(
							'role'    => 'user',
							'content' => array(
								array( 'type' => 'text', 'text' => flxai_stt_prompt( $lang ) ),
								array( 'type' => 'input_audio', 'input_audio' => array( 'data' => base64_encode( $raw ), 'format' => $fmt ) ), // phpcs:ignore
							),
						),
					),
				) + $more
			),
		) + flxai_private_args( $o )
	);
	if ( is_wp_error( $r ) || (int) wp_remote_retrieve_response_code( $r ) >= 300 ) {
		return flxai_stt_result( $r, '' );
	}
	$j = json_decode( (string) wp_remote_retrieve_body( $r ), true );
	if ( is_numeric( $j['usage']['cost'] ?? null ) ) {
		$cost = (float) $j['usage']['cost'];
	}
	return (string) ( $j['choices'][0]['message']['content'] ?? '' );
}

function flxai_stt_prompt( $lang ) {
	return 'Transcribe this audio verbatim' . ( '' !== $lang ? ' (language: ' . $lang . ')' : '' ) . '. Output only the spoken text, with natural punctuation, no commentary. If there is no speech, output nothing.';
}

/** HTTP cevabından metin ya da hata. $field: JSON alanı ('' = yalnız hata denetimi). */
function flxai_stt_result( $r, $field ) {
	if ( is_wp_error( $r ) ) {
		/* translators: %s: error */
		return new WP_Error( 'flxai_http', sprintf( __( 'Could not reach the AI service: %s', 'flx-ai' ), $r->get_error_message() ), array( 'status' => 502 ) );
	}
	$code = (int) wp_remote_retrieve_response_code( $r );
	$j    = json_decode( (string) wp_remote_retrieve_body( $r ), true );
	if ( $code >= 300 ) {
		$m = is_array( $j ) ? (string) ( $j['error']['message'] ?? ( is_string( $j['error'] ?? null ) ? $j['error'] : '' ) ) : '';
		/* translators: 1: HTTP code, 2: message */
		return new WP_Error( 'flxai_stt', sprintf( __( 'Speech to text failed (%1$d): %2$s', 'flx-ai' ), $code, '' !== $m ? $m : 'error' ), array( 'status' => 502, 'http' => $code ) );
	}
	return is_array( $j ) ? (string) ( $j[ $field ] ?? '' ) : '';
}

add_action(
	'rest_api_init',
	function () {
		register_rest_route(
			'flx-ai/v1',
			'/transcribe',
			array(
				'methods'             => 'POST',
				'permission_callback' => function () {
					return is_user_logged_in() && flxai_can_chat();
				},
				'callback'            => function ( WP_REST_Request $req ) {
					$f = $req->get_file_params();
					if ( empty( $f['file']['tmp_name'] ) || ! empty( $f['file']['error'] ) ) {
						return new WP_Error( 'flxai_stt_empty', __( 'No audio was received.', 'flx-ai' ), array( 'status' => 400 ) );
					}
					if ( (int) $f['file']['size'] > flxai_stt_max_bytes() ) {
						return new WP_Error( 'flxai_stt_big', __( 'The recording is too long.', 'flx-ai' ), array( 'status' => 413 ) );
					}
					$t = flxai_transcribe( (string) $f['file']['tmp_name'], (string) ( $f['file']['type'] ?? '' ), (string) $req->get_param( 'lang' ) );
					return is_wp_error( $t ) ? $t : array( 'text' => $t );
				},
			)
		);
	}
);
