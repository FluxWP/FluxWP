<?php
/**
 * Sections as plain, readable HTML: headings, paragraphs, pictures and links, no design. For everything that
 * reads a page's words: excerpts, feeds, search engines' descriptions, the chat bot, translation checks.
 *
 *     $html = apply_filters( 'flx_readable_content', $post->post_content, $post );
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Readable text of sections.
 */
final class FLXBK_Section_Text {

	/** Fields that name what follows them. */
	const HEADINGS = array( 'heading', 'title', 'question', 'name' );

	/**
	 * Filter: block markup → the same with every section opened up. Other blocks stay as they are.
	 *
	 * @param mixed $content Block markup.
	 * @param mixed $post    Post it belongs to.
	 * @return mixed
	 */
	public static function readable( $content, $post = null ) {
		if ( ! is_string( $content ) || ! str_contains( $content, 'wp:flx/section' ) ) {
			return $content;
		}
		$h1  = $post instanceof WP_Post ? FLXBK_Section_Outline::title_in_template( $post ) : true;
		$h1  = $h1 || FLXBK_Section_Outline::prints_h1( $content );
		$out = FLXBK_Section_Block::replace(
			$content,
			static function ( array $attrs ) use ( &$h1 ): string {
				$clean = FLXBK_Section_Sanitizer::attrs( $attrs );
				if ( null === $clean ) {
					return '';
				}
				$html = self::html( $clean, $h1 ? 2 : 1 );
				$h1   = $h1 || str_contains( $html, '<h1' );
				return $html . "\n";
			}
		);
		return str_replace( '<!-- /wp:flx/section -->', '', $out );
	}

	/**
	 * Filter flxseo_faq_items: the questions of the FAQ sections, for the page's FAQPage data.
	 *
	 * @param mixed $items Rows of ( question, answer ).
	 * @param mixed $post  Post.
	 * @return array<mixed>
	 */
	public static function questions( $items, $post = null ): array {
		$items = is_array( $items ) ? $items : array();
		if ( ! $post instanceof WP_Post || ! str_contains( $post->post_content, '"faq"' ) ) {
			return $items;
		}
		FLXBK_Section_Block::replace(
			$post->post_content,
			static function ( array $attrs, string $comment ) use ( &$items ): string {
				$clean = 'faq' === ( $attrs['type'] ?? '' ) ? FLXBK_Section_Sanitizer::attrs( $attrs ) : null;
				foreach ( $clean['data']['items'] ?? array() as $row ) {
					$plain    = static fn( string $html ): string => trim( (string) preg_replace( '/\s+/u', ' ', html_entity_decode( wp_strip_all_tags( str_replace( '<br>', ' ', $html ) ), ENT_QUOTES, 'UTF-8' ) ) );
					$question = $row['question'] ?? '';
					$answer   = $plain( $row['answer'] ?? '' );
					if ( '' !== $question && '' !== $answer ) {
						$items[] = array( $question, $answer );
					}
				}
				return $comment;
			}
		);
		return $items;
	}

	/**
	 * One section.
	 *
	 * @param array<string,mixed> $clean Clean attributes.
	 * @param int                 $level Level of its heading.
	 */
	public static function html( array $clean, int $level = 2 ): string {
		$type = FLXBK_Section_Registry::get( $clean['type'] );
		if ( null === $type ) {
			return '';
		}
		$html = self::fields( $type['fields'], $clean['data'], $level );
		if ( 'bank' === $clean['type'] ) {
			foreach ( FLXBK_Section_Sources::bank_accounts() as $a ) {
				$html .= '<p>' . esc_html( implode( ', ', array_filter( array( $a['bank'], $a['holder'], $a['iban_display'], $a['currency'] ), static fn( string $x ): bool => '' !== $x ) ) ) . '</p>';
			}
		}
		if ( 'events' === $clean['type'] ) {
			foreach ( FLXBK_Section_Sources::events( (string) ( $clean['data']['when'] ?? 'all' ), (int) ( $clean['data']['count'] ?? 3 ) ) as $e ) {
				$html .= '<p>' . esc_html( implode( ', ', array_filter( array( $e['name'], $e['date_words'], $e['time'], $e['place'], $e['past'] ? __( 'Past event', 'flx-blocks' ) : '' ), static fn( string $x ): bool => '' !== $x ) ) ) . '</p>';
			}
		}
		if ( 'pricing' === $clean['type'] && ! empty( $clean['data']['live'] ) ) {
			$items = $type['fields']['items'];
			$rows  = FLXBK_Section_Sources::prices( $items['fields'], (int) $items['max'], array( 'key' => $clean['key'], 'look' => $clean['look'] ) );
			if ( $rows ) { // The typed packages are not on the page.
				$html = self::fields( $type['fields'], array( 'items' => $rows ) + $clean['data'], $level );
			}
		}
		/** Filters the readable HTML of a section, e.g. to add what a live section shows. */
		return (string) apply_filters( 'flx_section_readable', $html, $clean );
	}

	/**
	 * Fields in order.
	 *
	 * @param array<string,array<string,mixed>> $fields Compact fields.
	 * @param array<string,mixed>               $data   Clean data.
	 * @param int                               $level  Heading level.
	 */
	private static function fields( array $fields, array $data, int $level ): string {
		$out   = '';
		$below = $level;
		foreach ( $fields as $key => $f ) {
			$v = $data[ $key ] ?? $f['default'] ?? null;
			if ( null === $v || '' === $v || array() === $v ) {
				continue;
			}
			switch ( $f['type'] ) {
				case 'text':
				case 'textarea':
				case 'rich':
					// A break stays a gap for readers that drop the tags.
					$html = 'rich' === $f['type'] ? str_replace( array( '<br><br>', '<br>' ), array( "</p>\n<p>", "<br>\n" ), (string) $v ) : nl2br( esc_html( (string) $v ), false );
					if ( 'text' === $f['type'] && in_array( $key, self::HEADINGS, true ) ) {
						$out  .= '<h' . $level . '>' . $html . '</h' . $level . '>';
						$below = min( 6, $level + 1 );
					} else {
						$out .= '<p>' . $html . '</p>';
					}
					break;
				case 'image':
					$src = wp_get_attachment_image_url( $v['id'], 'large' );
					if ( $src ) {
						$alt  = $v['alt'] ?? get_post_meta( $v['id'], '_wp_attachment_image_alt', true );
						$out .= '<img class="wp-image-' . (int) $v['id'] . '" src="' . esc_url( $src ) . '" alt="' . esc_attr( is_string( $alt ) ? $alt : '' ) . '">';
					}
					break;
				case 'link':
					$href = isset( $v['page'] ) ? FLXBK_Section_Sources::page_url( $v['page'] ) : FLXBK_Section_Sources::site_url( $v['url'] ?? '' );
					if ( '' !== $href && isset( $v['label'] ) ) {
						$out .= '<p><a href="' . esc_url( $href, FLXBK_Section_Sanitizer::PROTOCOLS ) . '">' . esc_html( $v['label'] ) . '</a></p>';
					}
					break;
				case 'profile':
					$labels = FLXBK_Section_Sources::profile_fields();
					foreach ( $v as $name ) {
						$value = FLXBK_Section_Sources::profile_html( $name );
						if ( '' !== $value ) {
							$out .= '<p>' . esc_html( $labels[ $name ] ?? $name ) . ': ' . $value . '</p>';
						}
					}
					break;
				case 'list':
					foreach ( $v as $row ) {
						$out .= self::fields( $f['fields'], $row, 1 === $below ? 2 : $below );
					}
					break;
			}
		}
		return $out;
	}
}
