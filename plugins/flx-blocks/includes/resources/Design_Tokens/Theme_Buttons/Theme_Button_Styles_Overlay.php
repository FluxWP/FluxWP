<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Design_Tokens\Theme_Buttons;

/**
 * The button styles the active theme offers this request, and a signature that changes when they do.
 *
 * Memoizes discovery so the baseline decorator and the cache-version service read the same list. The
 * signature is what lets a Customizer save or a theme switch — which bumps no store version — invalidate
 * every resolved and projected cache that depends on the presets.
 *
 * The signature is also remembered between requests. Every request asks for it (the boot pass compares it, API
 * calls included), and discovery on a block theme parses its theme.json, core's and the user's, which costs
 * about 10 ms; the list itself is only needed when a cache is rebuilt.
 *
 */
final class Theme_Button_Styles_Overlay {

	/**
	 * Remembered signatures, autoloaded: cache key => array( signature, valid until ).
	 *
	 *
	 * @var string
	 */
	private const SIGNATURES_OPTION = 'flxbk_theme_button_signatures';

	/**
	 * How many signatures are kept: one per language, for the panel and for the site.
	 *
	 *
	 * @var int
	 */
	private const MAX_SIGNATURES = 24;

	/**
	 * Where the styles are discovered.
	 *
	 *
	 * @var Discovery
	 */
	private Discovery $discovery;

	/**
	 * Per-request memo of the discovered styles. Null until first read.
	 *
	 *
	 * @var array<string, array{label: string, class: string, values: array<string, mixed>, tokens: array<string, mixed>}>|null
	 */
	private ?array $styles = null;

	/**
	 * Whether this request changed the theme's button data or previews a change, so nothing is remembered.
	 *
	 *
	 * @var bool
	 */
	private bool $changed = false;

	/**
	 *
	 * @param Discovery $discovery The theme button discovery.
	 */
	public function __construct( Discovery $discovery ) {
		$this->discovery = $discovery;
	}

	/**
	 * The discovered styles keyed by prefixed slug.
	 *
	 *
	 * @return array<string, array{label: string, class: string, values: array<string, mixed>, tokens: array<string, mixed>}>
	 */
	public function styles(): array {
		if ( $this->styles === null ) {
			$this->styles = $this->discovery->styles();
		}

		return $this->styles;
	}

	/**
	 * A short fingerprint of styles(): empty when the theme offers nothing, so a cache key that folds it in
	 * is unchanged in that case.
	 *
	 *
	 * @return string
	 */
	public function signature(): string {
		if ( $this->styles !== null || $this->changed || wp_is_development_mode( 'theme' ) ) {
			return $this->fingerprint( $this->styles() );
		}

		$key    = $this->signature_key();
		$stored = get_option( self::SIGNATURES_OPTION );
		$stored = is_array( $stored ) ? $stored : [];
		$known  = $stored[ $key ] ?? null;

		if ( is_array( $known ) && is_string( $known[0] ?? null ) && is_int( $known[1] ?? null ) && time() < $known[1] ) {
			return $known[0];
		}

		$signature = $this->fingerprint( $this->styles() );

		unset( $stored[ $key ] );
		$stored[ $key ] = [ $signature, time() + HOUR_IN_SECONDS ];
		update_option( self::SIGNATURES_OPTION, array_slice( $stored, - self::MAX_SIGNATURES, null, true ), true );

		return $signature;
	}

	/**
	 * Drop the per-request memo and the remembered signatures. Bound to the hooks that fire when the theme's
	 * button data changes or is previewed within a request; also used by tests.
	 *
	 *
	 * @return void
	 */
	public function flush(): void {
		$this->styles  = null;
		$this->changed = true;

		if ( ! is_customize_preview() && get_option( self::SIGNATURES_OPTION ) !== false ) {
			delete_option( self::SIGNATURES_OPTION );
		}
	}

	/**
	 * The fingerprint of a style list.
	 *
	 *
	 * @param array<string, array{label: string, class: string, values: array<string, mixed>, tokens: array<string, mixed>}> $styles The styles.
	 *
	 * @return string
	 */
	private function fingerprint( array $styles ): string {
		if ( $styles === [] ) {
			return '';
		}

		ksort( $styles );

		return md5( (string) wp_json_encode( $styles ) );
	}

	/**
	 * What discovery depends on, except for the changes flush() is bound to: the plugin, WordPress and the
	 * theme's files, the active plugins (they can register block styles or filter the list), the language of
	 * the labels, and whether this is the panel, where a different set of block styles can be registered.
	 *
	 *
	 * @return string
	 */
	private function signature_key(): string {
		$parts = [ FLXBK_VERSION, get_bloginfo( 'version' ), get_stylesheet(), get_template(), determine_locale(), is_admin() ? 'panel' : 'site' ];

		foreach ( array_unique( [ get_stylesheet_directory(), get_template_directory() ] ) as $dir ) {
			foreach ( [ 'style.css', 'theme.json' ] as $file ) {
				$parts[] = is_readable( $dir . '/' . $file ) ? (string) filemtime( $dir . '/' . $file ) : '';
			}
		}

		return md5( implode( '|', $parts ) . '|' . wp_json_encode( get_option( 'active_plugins' ) ) );
	}
}
