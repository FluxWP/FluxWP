<?php
/**
 * Ready pages: rows of sections with sample words, to start a page with. Used by "Ready page" in the editor
 * and by the pattern list of a new page.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Ready pages.
 */
final class FLXBK_Section_Pages {

	/**
	 * Pages: slug => title, icon and sections ( type, look, tone, changes to the type's sample ).
	 *
	 * @return array<string,array{title:string,icon:string,sections:list<array{type:string,look:string,tone:string,data?:array<string,mixed>}>}>
	 */
	public static function all(): array {
		$pages = array(
			'home'    => array(
				'title'    => __( 'Home page', 'flx-blocks' ),
				'icon'     => 'house',
				'sections' => array(
					self::row( 'hero', 'split', 'base' ),
					self::row( 'cards', 'image', 'soft' ),
					self::row( 'split', 'image', 'base' ),
					self::row( 'steps', 'row', 'soft' ),
					self::row( 'donate', 'cards', 'base' ),
					self::row( 'posts', 'featured', 'base', array( 'query' => array( 'type' => 'post', 'count' => 4, 'order' => 'newest' ) ) ),
					self::row( 'faq', 'boxed', 'soft' ),
					self::row( 'cta', 'band', 'primary' ),
				),
			),
			'about'   => array(
				'title'    => __( 'About us', 'flx-blocks' ),
				'icon'     => 'users',
				'sections' => array(
					self::row( 'page-head', 'band', 'soft' ),
					self::row( 'split', 'image', 'base' ),
					self::row( 'list', 'icon', 'soft' ),
					self::row( 'steps', 'timeline', 'base', self::history() ),
					self::row( 'people', 'cards', 'base' ),
					self::row( 'facts', 'table', 'soft' ),
				),
			),
			'contact' => array(
				'title'    => __( 'Contact', 'flx-blocks' ),
				'icon'     => 'phone',
				'sections' => array(
					self::row( 'page-head', 'plain', 'base', self::contact() ),
					self::row( 'contact', 'split', 'base', array( 'heading' => '' ) ),
					self::row( 'faq', 'plain', 'soft' ),
				),
			),
			'donate'  => array(
				'title'    => __( 'Donation page', 'flx-blocks' ),
				'icon'     => 'hand-heart',
				'sections' => array(
					self::row( 'page-head', 'band', 'soft', self::donate() ),
					self::row( 'donate', 'form', 'base' ),
					self::row( 'bank', 'card', 'soft' ),
					self::row( 'faq', 'plain', 'base' ),
				),
			),
			'legal'   => array(
				'title'    => __( 'Legal text', 'flx-blocks' ),
				'icon'     => 'scale',
				'sections' => array(
					self::row( 'page-head', 'plain', 'base', self::legal_head() ),
					self::row( 'text', 'legal', 'base', self::legal() ),
				),
			),
		);
		/** Filters the ready pages: slug => title, icon, sections ( type, look, tone, data ). */
		return (array) apply_filters( 'flx_section_pages', $pages );
	}

	/**
	 * One section of a page.
	 *
	 * @param string              $type Type.
	 * @param string              $look Look.
	 * @param string              $tone Tone.
	 * @param array<string,mixed> $data Changes to the sample; '' takes a field out.
	 * @return array{type:string,look:string,tone:string,data:array<string,mixed>}
	 */
	private static function row( string $type, string $look, string $tone, array $data = array() ): array {
		return compact( 'type', 'look', 'tone', 'data' );
	}

	/**
	 * Pages for the editor, with their block markup. A section whose type is not there, or whose plugin is
	 * missing, is left out.
	 *
	 * @return list<array{slug:string,title:string,icon:string,parts:list<string>,content:string}>
	 */
	public static function ready(): array {
		$out = array();
		foreach ( self::all() as $slug => $page ) {
			$parts   = array();
			$content = '';
			$keys    = array();
			foreach ( $page['sections'] as $row ) {
				$def = FLXBK_Section_Registry::definition( $row['type'] );
				if ( null === $def || '' !== $def['requires'] ) {
					continue;
				}
				$data = array_filter( array_merge( $def['example'], $row['data'] ?? array() ), static fn( $v ): bool => '' !== $v );
				$key  = $row['type'];
				$n    = $keys[ $key ] = ( $keys[ $key ] ?? 0 ) + 1;
				$parts[]  = $def['title'];
				$content .= FLXBK_Section_Block::comment(
					array(
						'type' => $row['type'],
						'look' => $row['look'],
						'tone' => $row['tone'],
						'data' => $data,
						'key'  => $n > 1 ? $key . '-' . $n : $key,
					)
				) . "\n\n";
			}
			if ( $parts ) {
				$out[] = array(
					'slug'    => (string) $slug,
					'title'   => (string) $page['title'],
					'icon'    => (string) $page['icon'],
					'parts'   => $parts,
					'content' => trim( $content ),
				);
			}
		}
		return $out;
	}

	/**
	 * Registers the pages as patterns: WordPress offers them when somebody starts a new page.
	 */
	public static function patterns(): void {
		register_block_pattern_category( 'flx-pages', array( 'label' => __( 'FluxWP ready pages', 'flx-blocks' ) ) );
		foreach ( self::ready() as $page ) {
			register_block_pattern(
				'flx-blocks/page-' . $page['slug'],
				array(
					'title'         => $page['title'],
					'description'   => implode( ', ', $page['parts'] ),
					'categories'    => array( 'flx-pages' ),
					'blockTypes'    => array( 'core/post-content' ),
					'postTypes'     => array( 'page' ),
					'viewportWidth' => 1360,
					'content'       => $page['content'],
				)
			);
		}
	}

	/* ---------- Words that differ from the samples ---------- */

	/** @return array<string,mixed> */
	private static function history(): array {
		$rows = array(
			array( '2011', __( 'Seven neighbours and one kitchen', 'flx-blocks' ), __( 'The first meals were cooked at home and carried by hand.', 'flx-blocks' ) ),
			array( '2016', __( 'An association with members', 'flx-blocks' ), __( 'We were registered, opened our office and published our first yearly report.', 'flx-blocks' ) ),
			array( '2021', __( 'The mobile clinic sets off', 'flx-blocks' ), __( 'A doctor and a nurse started visiting villages without a health centre.', 'flx-blocks' ) ),
		);
		return array(
			'heading' => __( 'How we came here', 'flx-blocks' ),
			'intro'   => '',
			'link'    => '',
			'items'   => array_map(
				static fn( array $r ): array => array(
					'label' => $r[0],
					'title' => $r[1],
					'text'  => $r[2],
				),
				$rows
			),
		);
	}

	/** @return array<string,mixed> */
	private static function contact(): array {
		return array(
			'heading' => __( 'Contact', 'flx-blocks' ),
			'intro'   => __( 'Call, write or come by. We answer messages within one working day.', 'flx-blocks' ),
		);
	}

	/** @return array<string,mixed> */
	private static function donate(): array {
		return array(
			'heading' => __( 'Donate', 'flx-blocks' ),
			'intro'   => __( 'Choose a purpose and an amount. You get your receipt by e-mail straight away.', 'flx-blocks' ),
		);
	}

	/** @return array<string,mixed> */
	private static function legal_head(): array {
		return array(
			'heading' => __( 'Privacy notice', 'flx-blocks' ),
			'intro'   => __( 'Which details we keep, why, for how long, and what you can ask of us.', 'flx-blocks' ),
		);
	}

	/** @return array<string,mixed> */
	private static function legal(): array {
		$parts = array(
			array( __( 'Who is responsible', 'flx-blocks' ), __( 'Write the name, address and e-mail of the organisation here.', 'flx-blocks' ) ),
			array( __( 'What we collect', 'flx-blocks' ), __( 'List the details each form asks for, and why it needs them.', 'flx-blocks' ) ),
			array( __( 'How long we keep it', 'flx-blocks' ), __( 'Say how long you keep each kind of detail, and which law asks for it.', 'flx-blocks' ) ),
			array( __( 'Your rights', 'flx-blocks' ), __( 'Explain how somebody can see, correct or delete their details.', 'flx-blocks' ) ),
		);
		return array(
			'heading' => '',
			'eyebrow' => '',
			'intro'   => '',
			'items'   => array_map(
				static fn( array $p ): array => array(
					'title' => $p[0],
					'body'  => $p[1],
				),
				$parts
			),
		);
	}
}
