<?php
/**
 * What the block editor needs for sections: types with their forms, icons and the choices that come from
 * the site (forms, profile details, donation types, kinds of posts).
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Section editor data.
 */
final class FLXBK_Section_Editor {

	/**
	 * Everything the editor script asks for once.
	 *
	 * @return array<string,mixed>
	 */
	public static function data(): array {
		$labels = FLXBK_Section_Icons::group_labels();
		$icons  = array();
		foreach ( FLXBK_Section_Icons::groups() as $group => $list ) {
			$icons[] = array(
				'label' => $labels[ $group ] ?? $group,
				'icons' => $list,
			);
		}
		$types = array();
		foreach ( get_post_types( array( 'public' => true ), 'objects' ) as $type ) {
			if ( 'attachment' !== $type->name && is_post_type_viewable( $type ) ) {
				$tax     = get_taxonomy( FLXBK_Section_Sources::category_taxonomy( $type->name ) );
				$types[] = array(
					'value'    => $type->name,
					'label'    => $type->labels->name,
					'taxonomy' => $tax && $tax->show_in_rest ? ( $tax->rest_base ? $tax->rest_base : $tax->name ) : '',
				);
			}
		}
		return array(
			'types'         => FLXBK_Section_Service::types(),
			'icons'         => $icons,
			'postTypes'     => $types,
			'forms'         => self::choices( FLXBK_Section_Sources::forms() ),
			'profile'       => self::choices( FLXBK_Section_Sources::profile_fields() ),
			'donationTypes' => self::choices( FLXBK_Section_Sources::donation_type_choices() ),
		);
	}

	/**
	 * A map as a list, which keeps its order in JSON.
	 *
	 * @param array<int|string,string> $map Value => label.
	 * @return list<array{value:string,label:string}>
	 */
	private static function choices( array $map ): array {
		$out = array();
		foreach ( $map as $value => $label ) {
			$out[] = array(
				'value' => (string) $value,
				'label' => $label,
			);
		}
		return $out;
	}
}
