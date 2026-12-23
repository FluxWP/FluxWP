<?php declare( strict_types=1 );

namespace FluxWP\Blocks\Design_Tokens;

defined( 'ABSPATH' ) || exit;

/**
 * The action and option names other parts listen to. They have a file of their own so that listening
 * does not load the class that sends the action.
 *
 */
final class Signals {

	/**
	 * Fired after any write to the token table.
	 *
	 *
	 * @var string
	 */
	public const TOKENS_CHANGED = 'flxbk_design_tokens_changed';

	/**
	 * Fired after a save overwrites a library's existing document.
	 *
	 *
	 * @var string
	 */
	public const TOKENS_SUPERSEDED = 'flxbk_design_tokens_superseded';

	/**
	 * Fired after a library's row is deleted.
	 *
	 *
	 * @var string
	 */
	public const TOKENS_DELETED = 'flxbk_design_tokens_deleted';

	/**
	 * Fired after another library becomes the active one.
	 *
	 *
	 * @var string
	 */
	public const LIBRARY_CHANGED = 'flxbk_design_tokens_active_library_changed';

	/**
	 * The theme's palette option.
	 *
	 *
	 * @var string
	 */
	public const PALETTE_OPTION = 'flxbk_global_palette';
}
