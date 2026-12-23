<?php
/**
 * What a section knows about itself while it is drawn. Shared by its view and the views of its items.
 *
 * @package flx-blocks
 */

defined( 'ABSPATH' ) || exit;

/**
 * Drawing context of one section.
 */
final class FLXBK_Section_Context {

	/** @var string Type. */
	public $type = '';

	/** @var string Look. */
	public $look = '';

	/** @var string Tone. */
	public $tone = '';

	/** @var string Name of the section on its page. */
	public $key = '';

	/** @var string Unique on the page; used in id attributes. */
	public $uid = '';

	/** @var string Identity on the page for the outline ('' outside a page). */
	public $id = '';

	/** @var int|null Heading level of the section, once asked. */
	public $level = null;

	/** @var int Level when the page is not being drawn. */
	public $fixed_level = 2;

	/** @var bool Editor canvas: mark which field each text comes from. */
	public $preview = false;

	/** @var string HTML of the inner blocks. */
	public $inner = '';

	/** @var bool The heading was printed with its id (the section can be labelled by it). */
	public $labelled = false;

	/** @var bool The section's first picture has been printed. */
	public $pictured = false;

	/** @var int Post the section is in. */
	public $post_id = 0;

	/** @var int Counter for ids inside the section. */
	public $counter = 0;

	/**
	 * Heading level of the section.
	 */
	public function level(): int {
		if ( null === $this->level ) {
			$this->level = '' === $this->id ? $this->fixed_level : FLXBK_Section_Outline::level( $this->id );
		}
		return $this->level;
	}
}
