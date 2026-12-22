<?php
/**
 * Icon set of the sections (sections/_icons.php, generated from Lucide).
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Icons.
 */
final class FLXBK_Section_Icons {

	/** @var array<string,array<string,string>>|null Group => ( name => SVG content ). */
	private static $groups = null;

	/** Icons that point in the reading direction; they turn round in right-to-left pages. */
	const FLIP = array( 'arrow-right', 'arrow-left', 'chevron-right', 'chevron-left', 'arrow-up-right', 'external-link', 'send' );

	/**
	 * Every icon, by group.
	 *
	 * @return array<string,array<string,string>>
	 */
	public static function groups(): array {
		if ( null === self::$groups ) {
			/** Filters the icons of the sections: group => ( name => SVG content for a 24 x 24 box ). */
			self::$groups = (array) apply_filters( 'flx_section_icons', require FLXBK_PATH . 'sections/_icons.php' );
		}
		return self::$groups;
	}

	/**
	 * Names of the groups, for the editor.
	 *
	 * @return array<string,string>
	 */
	public static function group_labels(): array {
		return array(
			'people'  => __( 'People and care', 'flx-blocks' ),
			'places'  => __( 'Places', 'flx-blocks' ),
			'life'    => __( 'Life and nature', 'flx-blocks' ),
			'money'   => __( 'Money and work', 'flx-blocks' ),
			'contact' => __( 'Contact and time', 'flx-blocks' ),
			'things'  => __( 'Things', 'flx-blocks' ),
			'signs'   => __( 'Signs', 'flx-blocks' ),
		);
	}

	/**
	 * Is there an icon with this name?
	 *
	 * @param string $name Name.
	 */
	public static function exists( string $name ): bool {
		return '' !== self::body( $name );
	}

	/**
	 * An icon as inline SVG; "" when there is none. Always decoration: the words beside it say the same.
	 *
	 * @param string $name  Name.
	 * @param string $class Extra classes.
	 */
	public static function svg( string $name, string $class = '' ): string {
		$body = self::body( $name );
		if ( '' === $body ) {
			return '';
		}
		$class = trim( 'flx-ic ' . $class . ( in_array( $name, self::FLIP, true ) ? ' flx-ic--flip' : '' ) );
		return '<svg class="' . esc_attr( $class ) . '" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' . $body . '</svg>';
	}

	/**
	 * SVG content of an icon.
	 *
	 * @param string $name Name.
	 */
	private static function body( string $name ): string {
		foreach ( self::groups() as $icons ) {
			if ( isset( $icons[ $name ] ) ) {
				return (string) $icons[ $name ];
			}
		}
		return '';
	}
}
