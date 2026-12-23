<?php
/**
 * `$s`: what a section's render.php works with. Every method that gives HTML gives it escaped; a template
 * prints it as it is and never touches the stored data. Reference: docs/flx-blocks/SECTIONS.md.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * View of a section, or of one item of a list in it.
 */
final class FLXBK_Section_View {

	/** Marks around a field name in the editor preview (private-use characters). */
	const MARK_OPEN  = "\u{E000}";
	const MARK_CLOSE = "\u{E001}";

	/** @var array<string,array<string,mixed>> */
	private $fields;

	/** @var array<string,mixed> */
	private $data;

	/** @var FLXBK_Section_Context */
	private $c;

	/** @var string */
	private $path;

	/** @var FLXBK_Section_View|null */
	private $parent;

	/** @var int */
	private $index;

	/**
	 * @param array<string,array<string,mixed>> $fields  Field schema.
	 * @param array<string,mixed>               $data    Clean data.
	 * @param FLXBK_Section_Context             $context Section.
	 * @param string                            $path    Path of an item ("items.2."), '' for the section.
	 * @param FLXBK_Section_View|null           $parent  View the item belongs to.
	 * @param int                               $index   Place in its list.
	 */
	public function __construct( array $fields, array $data, FLXBK_Section_Context $context, string $path = '', ?FLXBK_Section_View $parent = null, int $index = 0 ) {
		$this->fields = $fields;
		$this->data   = $data;
		$this->c      = $context;
		$this->path   = $path;
		$this->parent = $parent;
		$this->index  = $index;
	}

	/* ---------- The section ---------- */

	/** Look ("image", "split" …). */
	public function look(): string {
		return $this->c->look;
	}

	/** Is this the look? */
	public function is( string ...$looks ): bool {
		return in_array( $this->c->look, $looks, true );
	}

	/** Tone. */
	public function tone(): string {
		return $this->c->tone;
	}

	/** Place in its list, from 0. */
	public function index(): int {
		return $this->index;
	}

	/** Is this the editor's preview? */
	public function preview(): bool {
		return $this->c->preview;
	}

	/** An id no other element on the page has. */
	public function uid( string $name = '' ): string {
		return 'flx-' . $this->c->uid . '-' . ( '' !== $name ? sanitize_html_class( $name ) : (string) ++$this->c->counter );
	}

	/** Inner blocks (types with `inner`). */
	public function inner(): string {
		return $this->c->inner;
	}

	/* ---------- Values ---------- */

	/**
	 * A value for decisions, NOT escaped: compare it, never print it.
	 *
	 * @param string $key Field.
	 * @return mixed
	 */
	public function value( string $key ) {
		return $this->data[ $key ] ?? $this->fields[ $key ]['default'] ?? null;
	}

	/** Is a switch on? */
	public function on( string $key ): bool {
		return (bool) $this->value( $key );
	}

	/** Value of a choice, as a class-safe word. */
	public function choice( string $key ): string {
		$v = $this->value( $key );
		return is_scalar( $v ) ? sanitize_html_class( (string) $v ) : '';
	}

	/** A number. */
	public function number( string $key ): float {
		return (float) $this->value( $key );
	}

	/** Is at least one of the fields filled in (and usable: a link needs an address, a picture its file)? */
	public function has( string ...$keys ): bool {
		foreach ( $keys as $key ) {
			$v = $this->value( $key );
			switch ( $this->fields[ $key ]['type'] ?? '' ) {
				case 'link':
					$ok = '' !== $this->href( $key );
					break;
				case 'image':
					$ok = is_array( $v ) && wp_attachment_is_image( (int) $v['id'] );
					break;
				case 'icon':
					$ok = is_string( $v ) && FLXBK_Section_Icons::exists( $v );
					break;
				default:
					$ok = null !== $v && '' !== $v && array() !== $v && false !== $v;
			}
			if ( $ok ) {
				return true;
			}
		}
		return false;
	}

	/* ---------- Text ---------- */

	/** A text, escaped. A textarea keeps its line breaks. */
	public function text( string $key ): string {
		$v = $this->value( $key );
		if ( ! is_scalar( $v ) || '' === (string) $v ) {
			return '';
		}
		if ( 'rich' === ( $this->fields[ $key ]['type'] ?? '' ) ) {
			return $this->rich( $key );
		}
		$html = esc_html( (string) $v );
		return $this->mark( $key ) . ( 'textarea' === ( $this->fields[ $key ]['type'] ?? '' ) ? nl2br( $html, false ) : $html );
	}

	/** A rich text: strong, em, a, br. */
	public function rich( string $key ): string {
		$v = $this->value( $key );
		if ( ! is_scalar( $v ) || '' === (string) $v ) {
			return '';
		}
		return $this->mark( $key ) . $this->local_links( (string) $v ) /* Cleaned by the sanitizer just before drawing. */;
	}

	/**
	 * A long text as paragraphs: an empty line starts a new one, lines starting with "- " make a list. Works
	 * for a textarea and for a rich text (there an empty line is two <br>). With $tables, a paragraph whose
	 * lines all look like "| a | b |" is a table; its first line names the columns. The type styles
	 * `.flx-prose__table` itself.
	 *
	 * @param string $key    Field.
	 * @param bool   $tables Draw tables.
	 */
	public function prose( string $key, bool $tables = false ): string {
		$v = $this->value( $key );
		if ( ! is_scalar( $v ) || '' === (string) $v ) {
			return '';
		}
		$rich = 'rich' === ( $this->fields[ $key ]['type'] ?? '' );
		$v    = $rich ? $this->local_links( (string) preg_replace( '#\s*<br\s*/?>\s*#i', "\n", (string) $v ) ) : esc_html( (string) $v );
		$out  = '';
		$mark = $this->mark( $key );
		foreach ( preg_split( "/\n\s*\n/", $v ) ?: array() as $part ) {
			$lines = array_values( array_filter( array_map( 'trim', explode( "\n", $part ) ), static fn( string $l ): bool => '' !== $l ) );
			$items = array_filter( $lines, static fn( string $l ): bool => (bool) preg_match( '/^[-•*]\s+/u', $l ) );
			if ( $items && count( $items ) === count( $lines ) ) {
				$items = array_map( static fn( string $l ): string => $rich ? force_balance_tags( (string) preg_replace( '/^[-•*]\s+/u', '', $l ) ) : (string) preg_replace( '/^[-•*]\s+/u', '', $l ), $lines );
				$out  .= '<ul><li>' . $mark . implode( '</li><li>', $items ) . '</li></ul>';
			} elseif ( $tables && count( $lines ) > 1 && count( preg_grep( '/^\|.*\|.*\|$/u', $lines ) ?: array() ) === count( $lines ) ) {
				$out .= $this->prose_table( $lines, $mark );
			} elseif ( $lines ) {
				$html = implode( '<br>', $lines );
				$out .= '<p>' . $mark . ( $rich ? force_balance_tags( $html ) : $html ) . '</p>';
			} else {
				continue;
			}
			$mark = '';
		}
		return $out;
	}

	/**
	 * The lines "| a | b |" as a table that scrolls by itself on a narrow screen.
	 *
	 * @param string[] $lines Lines, already escaped; the first one names the columns.
	 * @param string   $mark  Mark of the field for the editor.
	 */
	private function prose_table( array $lines, string $mark ): string {
		$rows = array_map(
			// A "|" inside a tag (an address) does not end a cell.
			static fn( string $l ): array => array_map( static fn( string $c ): string => force_balance_tags( trim( $c ) ), preg_split( '/\|(?![^<>]*>)/', substr( $l, 1, -1 ) ) ?: array() ),
			$lines
		);
		$head = array_shift( $rows );
		$n    = count( $head );
		$name = $this->has( 'title' ) ? wp_strip_all_tags( (string) $this->value( 'title' ) ) : __( 'Table', 'flx-blocks' );
		$out  = '';
		foreach ( $rows as $row ) {
			$out .= '<tr><td>' . implode( '</td><td>', array_slice( array_pad( $row, $n, '' ), 0, $n ) ) . '</td></tr>';
		}
		return '<div class="flx-prose__table" role="region" tabindex="0" aria-label="' . esc_attr( $name ) . '"><table' . $this->attr( 'style', '--_n:' . $n ) . '><thead><tr><th scope="col">' . $mark . implode( '</th><th scope="col">', $head ) . '</th></tr></thead><tbody>' . $out . '</tbody></table></div>';
	}

	/**
	 * A heading with the right level: the section's own in the section, one lower in an item.
	 *
	 * @param string $key   Field.
	 * @param string $class Class.
	 * @param string $html  Content instead of the field's text (already escaped), e.g. a link.
	 * @param bool   $lead  An item that speaks for the whole section (the first slide): the section's level.
	 */
	public function heading( string $key = 'heading', string $class = '', string $html = '', bool $lead = false ): string {
		if ( ! $this->has( $key ) ) {
			return '';
		}
		$own = $lead || null === $this->parent;
		$tag = 'h' . ( $own ? $this->c->level() : $this->level( true ) );
		$id  = '';
		if ( $own && ! $this->c->labelled ) {
			$this->c->labelled = true;
			$id                = ' id="' . esc_attr( 'flx-h-' . $this->c->uid ) . '"';
		}
		return '<' . $tag . $id . ( '' !== $class ? ' class="' . esc_attr( $class ) . '"' : '' ) . '>' . ( '' !== $html ? $html : $this->text( $key ) ) . '</' . $tag . '>';
	}

	/** Level of headings below the section's own; its own level when the section has no heading. */
	public function sublevel(): int {
		return $this->has( 'heading' ) ? min( 6, $this->level( true ) + 1 ) : 2;
	}

	/**
	 * A heading below the section's own, from a field ("Heading of the form").
	 *
	 * @param string $key   Field.
	 * @param string $class Class.
	 */
	public function subheading( string $key, string $class = '' ): string {
		$tag = 'h' . $this->sublevel();
		return $this->has( $key ) ? '<' . $tag . ( '' !== $class ? ' class="' . esc_attr( $class ) . '"' : '' ) . '>' . $this->text( $key ) . '</' . $tag . '>' : '';
	}

	/**
	 * Small label, heading and introduction of the section. '' when all are empty.
	 *
	 * @param array{class?:string,heading?:string,after?:string} $args Extra class, class of the heading, HTML after the introduction.
	 */
	public function head( array $args = array() ): string {
		$out = '';
		if ( $this->has( 'eyebrow' ) ) {
			$out .= '<p class="flx-s__eyebrow">' . $this->text( 'eyebrow' ) . '</p>';
		}
		$out .= $this->heading( 'heading', trim( 'flx-s__title ' . ( $args['heading'] ?? '' ) ) );
		if ( $this->has( 'intro' ) ) {
			$out .= '<p class="flx-s__intro">' . $this->text( 'intro' ) . '</p>';
		}
		$out .= $args['after'] ?? '';
		if ( '' === $out ) {
			return '';
		}
		$class = 'flx-s__head' . ( 'center' === $this->value( 'align' ) ? ' is-center' : '' ) . ( empty( $args['class'] ) ? '' : ' ' . $args['class'] );
		return '<div class="' . esc_attr( $class ) . '">' . $out . '</div>';
	}

	/* ---------- Lists ---------- */

	/**
	 * Items of a list; each is a view like this one.
	 *
	 * @param string $key Field.
	 * @return list<FLXBK_Section_View>
	 */
	public function items( string $key = 'items' ): array {
		$rows = $this->value( $key );
		$out  = array();
		foreach ( is_array( $rows ) ? array_values( $rows ) : array() as $i => $row ) {
			if ( is_array( $row ) && $row ) {
				$out[] = new self( $this->fields[ $key ]['fields'] ?? array(), $row, $this->c, $this->path . $key . '.' . $i . '.', $this, $i );
			}
		}
		return $out;
	}

	/**
	 * Class for a grid: the chosen number of columns, or one that leaves no lonely last item.
	 *
	 * @param int    $count Number of items.
	 * @param int    $max   Most columns.
	 * @param string $key   Choice field with "auto", 1, 2, 3 or 4.
	 */
	public function grid( int $count, int $max = 4, string $key = 'columns' ): string {
		$cols = (int) $this->value( $key );
		if ( $cols < 1 ) {
			$cols = min( $max, max( 1, $count ) );
			if ( $count > $max ) {
				$cols = $max;
				while ( $cols > 2 && 1 === $count % $cols ) {
					--$cols;
				}
			}
		}
		return 'flx-grid flx-c' . min( $max, $cols );
	}

	/* ---------- Pictures and icons ---------- */

	/**
	 * A picture of the media library in a box with a fixed shape, so nothing moves while it loads.
	 *
	 * @param string                                                                $key  Field.
	 * @param array{sizes?:string,ratio?:string,class?:string,size?:string,main?:bool} $args sizes: how wide it is shown;
	 *        ratio: "4/3" ('' = the picture's own); class: of the box; size: largest file; main: may load first.
	 */
	public function image( string $key = 'image', array $args = array() ): string {
		$v = $this->value( $key );
		$ratio = $args['ratio'] ?? '';
		$style = preg_match( '#^\d+(\.\d+)?/\d+(\.\d+)?$#', $ratio ) ? ' style="aspect-ratio:' . $ratio . '"' : '';
		$class = esc_attr( trim( 'flx-media ' . ( $args['class'] ?? '' ) ) );
		if ( ! is_array( $v ) || ! wp_attachment_is_image( (int) $v['id'] ) ) {
			// Visitors see no box; in the editor there is one to click on.
			return $this->c->preview && isset( $this->fields[ $key ] ) ? '<div class="' . $class . ' flx-media--none" data-flx-f="' . esc_attr( $this->path . $key ) . '"' . $style . '>' . FLXBK_Section_Icons::svg( 'image' ) . '</div>' : '';
		}
		$attr = array(
			'class'    => 'flx-media__img',
			'sizes'    => $args['sizes'] ?? '(max-width: 600px) 100vw, 50vw',
			'loading'  => 'lazy',
			'decoding' => 'async',
		);
		$main = $args['main'] ?? ! $this->c->pictured;
		if ( $main && ! $this->c->pictured && '' !== $this->c->id && FLXBK_Section_Outline::has_priority( $this->c->id ) ) {
			$attr['loading']       = 'eager';
			$attr['fetchpriority'] = 'high';
		}
		$this->c->pictured = true;
		if ( isset( $v['alt'] ) ) {
			$attr['alt'] = $v['alt'];
		}
		if ( isset( $v['focal'] ) ) {
			$attr['style'] = 'object-position:' . round( 100 * $v['focal']['x'], 1 ) . '% ' . round( 100 * $v['focal']['y'], 1 ) . '%';
		}
		if ( $this->c->preview ) {
			$attr['data-flx-f'] = $this->path . $key;
		}
		$img = wp_get_attachment_image( (int) $v['id'], $args['size'] ?? 'large', false, $attr );
		return '' === $img ? '' : '<div class="' . $class . '"' . $style . '>' . $img . '</div>';
	}

	/**
	 * An icon: a field's, or one by name with svg().
	 *
	 * @param string $key   Field.
	 * @param string $class Class.
	 */
	public function icon( string $key = 'icon', string $class = '' ): string {
		$v    = $this->value( $key );
		$html = is_string( $v ) ? FLXBK_Section_Icons::svg( $v, $class ) : '';
		return $this->c->preview && '' !== $html ? str_replace( '<svg ', '<svg data-flx-f="' . esc_attr( $this->path . $key ) . '" ', $html ) : $html;
	}

	/** An icon by its name. */
	public function svg( string $name, string $class = '' ): string {
		return FLXBK_Section_Icons::svg( $name, $class );
	}

	/**
	 * A video. A file plays in the page; YouTube and Vimeo load only after a click (nothing is sent to them
	 * before), and without scripts it is a link to the video.
	 *
	 * @param string $key    Field.
	 * @param string $poster Picture field shown before it plays.
	 * @param string $label  Words for the play button (not escaped).
	 */
	public function video( string $key = 'video', string $poster = 'image', string $label = '' ): string {
		$v = $this->value( $key );
		if ( ! is_array( $v ) ) {
			return '';
		}
		$mark = $this->c->preview ? ' data-flx-f="' . esc_attr( $this->path . $key ) . '"' : '';
		if ( isset( $v['id'] ) ) {
			$url = wp_attachment_is( 'video', (int) $v['id'] ) ? wp_get_attachment_url( (int) $v['id'] ) : '';
			if ( ! $url ) {
				return '';
			}
			$p     = $this->value( $poster );
			$image = is_array( $p ) && isset( $p['id'] ) ? wp_get_attachment_image_url( (int) $p['id'], 'large' ) : '';
			return '<div class="flx-media flx-vid"' . $mark . ' style="aspect-ratio:16/9"><video controls playsinline preload="' . ( $image ? 'none' : 'metadata' ) . '"' . ( $image ? ' poster="' . esc_url( $image ) . '"' : '' ) . ' src="' . esc_url( $url ) . '"></video></div>';
		}
		$source = FLXBK_Section_Sanitizer::video_source( (string) ( $v['url'] ?? '' ) );
		if ( null === $source ) {
			return '';
		}
		FLXBK_Section_Assets::script( 'video' );
		$label = '' !== $label ? $label : __( 'Play the video', 'flx-blocks' );
		$image = $this->image(
			$poster,
			array(
				'ratio' => '16/9',
				'sizes' => '(max-width: 900px) 100vw, 720px',
			)
		);
		return '<a class="flx-vid" href="' . esc_url( (string) $v['url'] ) . '" target="_blank" rel="noopener" data-flx-video="' . esc_url( $source['embed'] ) . '" aria-label="' . esc_attr( $label ) . '"' . $mark . '>'
			. ( '' !== $image ? $image : '<div class="flx-media" style="aspect-ratio:16/9"></div>' )
			. '<span class="flx-vid__play">' . FLXBK_Section_Icons::svg( 'play' ) . '</span></a>';
	}

	/* ---------- Links ---------- */

	/**
	 * A link with its words; '' without an address or words.
	 *
	 * @param string                                           $key   Field.
	 * @param string                                           $class Class ("flx-btn", "flx-more" …).
	 * @param array{icon?:string,label?:string,describe?:string} $args  icon after the words; words when the field has
	 *        none; describe: more words for screen readers (all not escaped).
	 */
	public function link( string $key = 'link', string $class = '', array $args = array() ): string {
		$href  = $this->href( $key );
		$v     = $this->value( $key );
		$label = is_array( $v ) && isset( $v['label'] ) ? (string) $v['label'] : ( $args['label'] ?? '' );
		if ( '' === $href || '' === $label ) {
			return '';
		}
		$more = '';
		if ( ! empty( $args['describe'] ) ) {
			$more .= '<span class="screen-reader-text"> ' . esc_html( $args['describe'] ) . '</span>';
		}
		if ( $this->new_tab( $key ) ) {
			$more .= '<span class="screen-reader-text"> ' . esc_html__( '(opens in a new tab)', 'flx-blocks' ) . '</span>';
		}
		return '<a' . ( '' !== $class ? ' class="' . esc_attr( str_contains( $class, 'flx-btn' ) ? $class . ' wp-element-button' : $class ) . '"' : '' ) . $this->link_attrs( $key ) . '>'
			. $this->mark( $key ) . esc_html( $label ) . $more . ( empty( $args['icon'] ) ? '' : FLXBK_Section_Icons::svg( $args['icon'] ) ) . '</a>';
	}

	/**
	 * href, target and rel of a link, for an <a> the template writes itself. '' without an address.
	 *
	 * @param string $key Field.
	 */
	public function link_attrs( string $key = 'link' ): string {
		$href = $this->href( $key );
		if ( '' === $href ) {
			return '';
		}
		return ' href="' . esc_url( $href, FLXBK_Section_Sanitizer::PROTOCOLS ) . '"' . ( $this->new_tab( $key ) ? ' target="_blank" rel="noopener"' : '' )
			. ( $this->c->preview ? ' data-flx-f="' . esc_attr( $this->path . $key ) . '"' : '' );
	}

	/**
	 * Address of a link, NOT escaped. A page that is not public (any more) gives ''.
	 *
	 * @param string $key Field.
	 */
	public function href( string $key = 'link' ): string {
		$v = $this->value( $key );
		if ( ! is_array( $v ) ) {
			return '';
		}
		return isset( $v['page'] ) ? FLXBK_Section_Sources::page_url( (int) $v['page'] ) : FLXBK_Section_Sources::site_url( (string) ( $v['url'] ?? '' ) );
	}

	/** Does the link open a new tab? */
	private function new_tab( string $key ): bool {
		$v = $this->value( $key );
		return is_array( $v ) && ! empty( $v['newTab'] );
	}

	/**
	 * The section's buttons in one row: the first is solid, the second outlined.
	 *
	 * @param string $list Name of a list of `link` fields called "link", or
	 * @param string ...$keys link fields.
	 */
	public function buttons( string $list, string ...$keys ): string {
		$out = '';
		$n   = 0;
		if ( 'list' === ( $this->fields[ $list ]['type'] ?? '' ) ) {
			foreach ( $this->items( $list ) as $item ) {
				$html = $item->link( 'link', $n ? 'flx-btn flx-btn--ghost' : 'flx-btn' );
				$n   += '' === $html ? 0 : 1;
				$out .= $html;
			}
		} else {
			foreach ( array_merge( array( $list ), $keys ) as $key ) {
				$html = $this->link( $key, $n ? 'flx-btn flx-btn--ghost' : 'flx-btn' );
				$n   += '' === $html ? 0 : 1;
				$out .= $html;
			}
		}
		return '' === $out ? '' : '<div class="flx-btns">' . $out . '</div>';
	}

	/* ---------- Data of the site ---------- */

	/**
	 * A detail of the organisation profile, ready to print (a phone is a tel: link …).
	 *
	 * @param string $name Name in the profile ("phone", "address" …).
	 */
	public function profile( string $name ): string {
		return FLXBK_Section_Sources::profile_html( $name );
	}

	/**
	 * A detail of the organisation as plain text, NOT escaped.
	 *
	 * @param string $name Name in the profile.
	 */
	public function detail( string $name ): string {
		return FLXBK_Section_Sources::profile( $name );
	}

	/**
	 * A map of a place that loads after a click; before that nothing is sent to the map service. Without
	 * scripts it is a link to the map.
	 *
	 * @param string $key Field with an address; empty: the organisation's address.
	 */
	public function map( string $key = 'place' ): string {
		$place = $this->has( $key ) ? (string) $this->value( $key ) : (string) preg_replace( '/\s+/', ' ', $this->detail( 'address' ) );
		if ( '' === $place ) {
			return '';
		}
		FLXBK_Section_Assets::script( 'video' );
		$q = rawurlencode( $place );
		return '<div class="flx-vid flx-map">' . FLXBK_Section_Icons::svg( 'map-pin' ) . '<p>' . ( $this->has( $key ) ? $this->text( $key ) : esc_html( $place ) ) . '</p>'
			. '<a class="flx-btn wp-element-button" href="' . esc_url( 'https://www.google.com/maps/search/?api=1&query=' . $q ) . '" target="_blank" rel="noopener" data-flx-video="' . esc_url( 'https://www.google.com/maps?q=' . $q . '&output=embed' ) . '" data-title="' . esc_attr( $place ) . '">' . esc_html__( 'Show the map', 'flx-blocks' ) . '</a>'
			. '<small>' . esc_html__( 'The map is loaded from Google when you click.', 'flx-blocks' ) . '</small></div>';
	}

	/**
	 * Details of the organisation the section shows, the empty ones left out: name, label (not escaped), html,
	 * and the plain value for a copy button.
	 *
	 * @param string $key Field of type `profile`.
	 * @return list<array{name:string,label:string,html:string,value:string}>
	 */
	public function facts( string $key = 'fields' ): array {
		$labels = FLXBK_Section_Sources::profile_fields();
		$names  = $this->value( $key );
		$out    = array();
		foreach ( is_array( $names ) ? $names : array() as $name ) {
			$html = is_string( $name ) ? $this->profile( $name ) : '';
			if ( '' !== $html ) {
				$out[] = array(
					'name'  => $name,
					'label' => $labels[ $name ] ?? $name,
					'html'  => $html,
					'value' => FLXBK_Section_Sources::profile( $name ),
				);
			}
		}
		return $out;
	}

	/**
	 * A button that copies a value.
	 *
	 * @param string $value Value.
	 * @param string $what  What it is ("IBAN"), for screen readers.
	 */
	public function copy( string $value, string $what ): string {
		if ( '' === $value ) {
			return '';
		}
		FLXBK_Section_Assets::script( 'copy' );
		return '<button type="button" class="flx-cp" data-flx-copy="' . esc_attr( $value ) . '" data-flx-done="' . esc_attr__( 'Copied', 'flx-blocks' ) . '">' . FLXBK_Section_Icons::svg( 'copy' )
			. '<span aria-live="polite">' . esc_html__( 'Copy', 'flx-blocks' ) . '</span><span class="screen-reader-text"> ' . esc_html( $what ) . '</span></button>';
	}

	/**
	 * Accounts for bank transfers. Not escaped.
	 *
	 * @return list<array{holder:string,bank:string,iban:string,iban_display:string,currency:string,bic:string}>
	 */
	public function accounts(): array {
		return FLXBK_Section_Sources::bank_accounts();
	}

	/**
	 * Events, the next one first. Not escaped.
	 *
	 * @param string $when  "all", "upcoming" or "past".
	 * @param int    $count Most events.
	 * @return list<array{name:string,date:string,time:string,date_words:string,day:string,month:string,away:string,url:string,image_id:int,summary:string,place:string,place_url:string,goal:int,done:int,unit:string,past:bool}>
	 */
	public function events( string $when = 'all', int $count = 3 ): array {
		return FLXBK_Section_Sources::events( $when, $count );
	}

	/**
	 * Packages of the price list the site keeps elsewhere, as items of the list; the typed ones when there are none.
	 *
	 * @param string $key Field of type `list`.
	 * @return list<FLXBK_Section_View>
	 */
	public function prices( string $key = 'items' ): array {
		$fields = $this->fields[ $key ]['fields'] ?? array();
		$live   = FLXBK_Section_Sources::prices(
			$fields,
			(int) ( $this->fields[ $key ]['max'] ?? 4 ),
			array(
				'key'  => $this->c->key,
				'look' => $this->c->look,
			)
		);
		if ( ! $live ) {
			return $this->items( $key );
		}
		$c          = clone $this->c;
		$c->preview = false; // These words are not in a field of the editor.
		$out        = array();
		foreach ( $live as $i => $row ) {
			$out[] = new self( $fields, $row, $c, '', $this, $i );
		}
		return $out;
	}

	/**
	 * Donation types that take gifts now. Not escaped; the shape is flxb_get_type()'s.
	 *
	 * @param list<string> $slugs    Only these, in this order; empty = all.
	 * @param bool         $progress Raised amounts too.
	 * @return list<array<string,mixed>>
	 */
	public function donations( array $slugs = array(), bool $progress = false ): array {
		return FLXBK_Section_Sources::donation_types( $slugs, $progress );
	}

	/**
	 * Donation form of the site; '' when there is none.
	 *
	 * @param list<string> $slugs Donation types.
	 * @param string       $key   Field with a chosen form.
	 */
	public function donation_form( array $slugs, string $key = 'form' ): string {
		return FLXBK_Section_Sources::donation_form( $slugs, (int) $this->value( $key ) );
	}

	/**
	 * Address where a donation type is given to, NOT escaped.
	 *
	 * @param string $slug Type.
	 * @param string $page Address of the chosen page, or ''.
	 */
	public function donate_url( string $slug, string $page = '' ): string {
		return FLXBK_Section_Sources::donate_url( $slug, $page );
	}

	/** An amount with its currency, not escaped. */
	public function money( float $amount, string $currency ): string {
		return FLXBK_Section_Sources::money( $amount, $currency );
	}

	/** First category of a post, not escaped. */
	public function category( WP_Post $post ): string {
		$terms = get_the_terms( $post, FLXBK_Section_Sources::category_taxonomy( $post->post_type ) );
		return is_array( $terms ) && isset( $terms[0] ) ? html_entity_decode( $terms[0]->name, ENT_QUOTES, 'UTF-8' ) : '';
	}

	/**
	 * Path to the page: links to the pages above it, then its own title. '' on the front page.
	 */
	public function crumbs(): string {
		$rows = FLXBK_Section_Sources::crumbs( $this->c->post_id );
		if ( count( $rows ) < 2 ) {
			return '';
		}
		$out  = '';
		$last = count( $rows ) - 1;
		foreach ( $rows as $i => $row ) {
			$out .= '<li>' . ( $i === $last ? '<span aria-current="page">' . esc_html( $row[0] ) . '</span>' : '<a href="' . esc_url( $row[1] ) . '">' . esc_html( $row[0] ) . '</a>' . FLXBK_Section_Icons::svg( 'chevron-right' ) ) . '</li>';
		}
		return '<nav class="flx-crumbs" aria-label="' . esc_attr__( 'Path', 'flx-blocks' ) . '"><ol>' . $out . '</ol></nav>';
	}

	/**
	 * Posts of a live list.
	 *
	 * @param string $key Field.
	 * @return list<WP_Post>
	 */
	public function posts( string $key = 'query' ): array {
		$v = $this->value( $key );
		return FLXBK_Section_Sources::posts( is_array( $v ) ? $v : array(), $this->c->post_id );
	}

	/** A form of Flux Forms; '' when there is none. */
	public function form( string $key = 'form' ): string {
		return FLXBK_Section_Sources::form( (int) $this->value( $key ) );
	}

	/**
	 * Classes of a box for something another plugin draws. On a strong ground the box takes the colours of the
	 * base tone, because a form brings dark words for a light page.
	 */
	public function paper(): string {
		if ( in_array( $this->c->tone, array( 'base', 'soft' ), true ) ) {
			return 'flx-box';
		}
		FLXBK_Section_Assets::tone( 'base' );
		return 'flx-box flx-tone-base';
	}

	/* ---------- Attributes ---------- */

	/**
	 * An attribute; '' when the value is empty.
	 *
	 * @param string           $name  Name.
	 * @param string|int|float $value Value, not escaped.
	 */
	public function attr( string $name, $value ): string {
		if ( '' === (string) $value || ! preg_match( '/^[a-z][a-z0-9-]*$/', $name ) || str_starts_with( $name, 'on' ) ) {
			return '';
		}
		return ' ' . $name . '="' . ( in_array( $name, array( 'href', 'src', 'poster', 'action' ), true ) ? esc_url( (string) $value, FLXBK_Section_Sanitizer::PROTOCOLS ) : esc_attr( (string) $value ) ) . '"';
	}

	/** Loads a shared script of the sections: "copy" or "video". */
	public function script( string $name ): void {
		FLXBK_Section_Assets::script( $name );
	}

	/**
	 * Heading level here. An item is one level below the nearest heading above it.
	 *
	 * @param bool $has This view prints a heading.
	 */
	public function level( bool $has = false ): int {
		if ( null === $this->parent ) {
			return $has ? $this->c->level() : 2;
		}
		for ( $v = $this->parent; null !== $v; $v = $v->parent ) {
			foreach ( array( 'heading', 'title' ) as $key ) {
				if ( isset( $v->fields[ $key ] ) && $v->has( $key ) ) {
					return min( 6, $v->level( true ) + 1 );
				}
			}
		}
		return 2;
	}

	/** Field mark for the editor. */
	private function mark( string $key ): string {
		return $this->c->preview ? self::MARK_OPEN . $this->path . $key . self::MARK_CLOSE : '';
	}

	/** Links in a rich text that point into the site follow the visitor's language. */
	private function local_links( string $html ): string {
		if ( ! str_contains( $html, 'href="/' ) ) {
			return $html;
		}
		return (string) preg_replace_callback(
			'/href="(\/[^"]*)"/',
			static fn( array $m ): string => 'href="' . esc_url( FLXBK_Section_Sources::site_url( html_entity_decode( $m[1], ENT_QUOTES, 'UTF-8' ) ) ) . '"',
			$html
		);
	}
}
