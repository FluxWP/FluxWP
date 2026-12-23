<?php
/**
 * Presets screen: the list with its waiting updates and patches, the preview in plain words, applying, undoing,
 * the organisation profile, the history, export / import and the MCP setting. The rules (what is new, changed by
 * hand, kept) live in the engine (engine.php, patches.php, export.php); this class only calls it and describes
 * its answer. Permission checks stay with the caller (flxk_cap()).
 *
 * Errors are WP_Error with `graphql_code` and, for input errors, the input `field`.
 *
 * @package FLX_Setup
 */

defined( 'ABSPATH' ) || exit;

/**
 * @phpstan-type PreviewColor array{name:string,value:string}
 * @phpstan-type PreviewValue array{kind:string,text:string,truncated:bool,colors:list<PreviewColor>,image:string}
 * @phpstan-type PreviewRow array{target:string,parent:string|null,what:string,detail:string,status:string,old:PreviewValue,new:PreviewValue,note:string,canPreview:bool}
 * @phpstan-type PresetMore array{pages:array<string,array{mode:string,id:int}>,site:bool,variant:string,base:string}
 * @phpstan-type PreviewGroup array{key:string,label:string,rows:list<PreviewRow>}
 * @phpstan-type PresetResult array{message:string,written:int,kept:int,remaining:int,restored:int,skipped:int,run:string,problems:list<string>,finished:bool,done:int,total:int}
 */
final class FLXK_Presets_Service {

	/** History rows per page. */
	public const HISTORY_PAGE = 20;

	/** Longest text of one preview value; the screen shows a few lines and opens the rest. */
	private const TEXT_MAX = 4000;

	/** What can be previewed and applied. */
	public const KINDS = array( 'preset', 'update', 'patch' );

	/** Seconds one request works on applying; the screen asks to go on until it is done. */
	private const BUDGET = 8.0;

	/** Kinds of history rows that have an undo record. */
	private const UNDOABLE = array( 'base', 'migration', 'sync', 'patch' );

	/** Option prefix → plugin folder, for grouping settings by plugin (the longest match wins). */
	private const OPTION_OWNERS = array(
		'flx_ayarlar'  => 'theme',
		'flx_odeme'    => 'theme',
		'flxa_'        => 'flx-admin',
		'flxads_'      => 'flx-ads',
		'flxai_'       => 'flx-ai',
		'flxan_'       => 'flx-analytics',
		'flxapp_'      => 'flx-app',
		'flxb_'        => 'flx-donate',
		'flxbk_'       => 'flx-blocks',
		'flxc_'        => 'flx-chat',
		'flxcb_'       => 'flx-chatbot',
		'flxcrm_'      => 'flx-crm',
		'flxf_'        => 'flx-forms',
		'flxg_'        => 'flx-tasks',
		'flxi_'        => 'flx-mail',
		'flxl_'        => 'flx-lang',
		'flxp_'        => 'flx-speed',
		'flxpos_'      => 'flx-payment',
		'flxq_'        => 'flx-qr-menu',
		'flxqb_'       => 'flx-qurban',
		'flxr_'        => 'flx-admin',
		'flxs_'        => 'flx-certificates',
		'flxseo'       => 'flx-seo',
		'flxsm_'       => 'flx-social',
		'flxst_'       => 'flx-studio',
		'flxu_'        => 'flx-setup',
		'flxwk_'       => 'flx-wiki',
		'flxy_'        => 'flx-backup',
		'flxz_'        => 'flx-zakat',
		'woocommerce_' => 'woocommerce',
	);

	/* ---------- List ---------- */

	/**
	 * Installed presets and the patches that wait for approval.
	 *
	 * @return array{presets:list<array<string,mixed>>,patches:list<array<string,mixed>>,unfinished:array<string,mixed>|null,siteFilled:bool}
	 */
	public static function overview(): array {
		$queue   = FLXK_Val::strings( get_option( 'flxk_install_queue', array() ) );
		$presets = array();
		foreach ( FLXK_Val::arr( flxk_presets( true ) ) as $id => $p ) {
			$presets[] = self::preset_row( (string) $id, FLXK_Val::arr( $p ), in_array( (string) $id, $queue, true ) );
		}
		$patches = array();
		foreach ( FLXK_Val::arr( flxk_pending_patches() ) as $id => $p ) {
			$p         = FLXK_Val::arr( $p );
			$note      = FLXK_Val::str( $p['note'] ?? '' );
			$patches[] = array(
				'id'     => (string) $id,
				'title'  => FLXK_Section_Patches_Service::handles( (string) $id ) ? FLXK_Section_Patches_Service::title( (string) $id ) : ( '' !== $note ? $note : (string) $id ),
				'source' => self::source_name( FLXK_Val::str( $p['source'] ?? '' ) ),
				'user'   => self::user_name( FLXK_Val::int( $p['user'] ?? 0 ) ),
				'client' => FLXK_Val::str( $p['key'] ?? '' ),
				'page'   => isset( $p['post_id'] ) ? get_the_title( FLXK_Val::int( $p['post_id'] ) ) : '',
				'at'     => self::when( FLXK_Val::str( $p['at'] ?? '' ) ),
			);
		}
		return array(
			'presets'    => $presets,
			'patches'    => $patches,
			'unfinished' => self::unfinished(),
			'siteFilled' => ! flxk_site_is_fresh(),
		);
	}

	/**
	 * The change that was interrupted, if any.
	 *
	 * @return array{run:string,title:string,done:int,total:int,at:string}|null
	 */
	private static function unfinished(): ?array {
		foreach ( FLXK_Val::arr( flxk_unfinished() ) as $run => $u ) {
			$u = FLXK_Val::arr( $u );
			return array(
				'run'   => $run,
				'title' => FLXK_Val::str( $u['title'] ?? '' ),
				'done'  => FLXK_Val::int( $u['done'] ?? 0 ),
				'total' => FLXK_Val::int( $u['done'] ?? 0 ) + FLXK_Val::int( $u['left'] ?? 0 ),
				'at'    => self::when( FLXK_Val::str( wp_date( 'Y-m-d H:i:s', FLXK_Val::int( $u['at'] ?? 0 ) ) ) ),
			);
		}
		return null;
	}

	/**
	 * @param array<string,mixed> $p Preset.
	 * @return array<string,mixed>
	 */
	private static function preset_row( string $id, array $p, bool $queued ): array {
		$error   = FLXK_Val::str( $p['error'] ?? '' );
		$state   = FLXK_Val::arr( flxk_state( $id ) );
		$applied = '' === $error && array() !== $state;
		$missing = '' === $error ? FLXK_Val::strings( flxk_requirements_missing( $p ) ) : array();
		$plugins = '' === $error ? FLXK_Val::strings( flxk_inactive_plugins( FLXK_Val::arr( $p['requires'] ?? array() ) ) ) : array();
		$updates = array();
		foreach ( $applied ? FLXK_Val::rows( flxk_pending_migrations( $id ) ) : array() as $m ) {
			$uid       = FLXK_Val::str( $m['id'] ?? '' );
			$title     = FLXK_Val::str( $m['title'] ?? '' );
			$updates[] = array(
				'id'          => $uid,
				'title'       => '' !== $title ? $title : $uid,
				'description' => FLXK_Val::str( $m['desc'] ?? '' ),
			);
		}
		$starts  = array();
		$chosen  = '' === $error && ! empty( $p['variants'] ) ? FLXK_Val::str( FLXK_Val::arr( flxk_get_preset( $id ) )['variant'] ?? '' ) : '';
		foreach ( '' === $error ? FLXK_Val::arr( $p['variants'] ?? array() ) : array() as $key => $v ) {
			$v        = FLXK_Val::arr( $v );
			$need     = FLXK_Val::strings( flxk_inactive_plugins( FLXK_Val::arr( FLXK_Val::arr( flxk_get_preset( $id, $key ) )['requires'] ?? array() ) ) );
			$starts[] = array(
				'id'             => $key,
				'name'           => FLXK_Val::str( $v['name'] ?? null, $key ),
				'description'    => FLXK_Val::str( $v['description'] ?? '' ),
				'missingPlugins' => current_user_can( 'install_plugins' ) ? $need : array(),
				'blocked'        => array() !== $need && ! current_user_can( 'install_plugins' ),
			);
		}
		$written = FLXK_Val::str( $state['content_ver'] ?? '' );
		return array(
			'variants'       => $starts,
			'variant'        => $chosen,
			'newContent'     => $applied && '' !== $written && $written !== FLXK_Val::str( $p['version'] ?? '' ),
			'id'             => $id,
			'name'           => FLXK_Val::str( $p['name'] ?? '', $id ),
			'description'    => FLXK_Val::str( $p['description'] ?? '' ),
			'version'        => FLXK_Val::str( $p['version'] ?? '' ),
			'error'          => $error,
			'applied'        => $applied,
			'appliedAt'      => $applied ? self::when( FLXK_Val::str( $state['applied_at'] ?? '' ), 'date' ) : '',
			'missing'        => $missing,
			'missingPlugins' => current_user_can( 'install_plugins' ) ? $plugins : array(),
			'queued'         => $queued && ! $applied,
			'updates'        => $updates,
		);
	}

	/* ---------- Preview ---------- */

	/**
	 * What applying would do, grouped the way people think about a site. Writes nothing.
	 *
	 * @param string $kind   One of KINDS.
	 * @param string $id     Preset id, or the patch id for a patch.
	 * @param string $update Update (migration) id for kind "update".
	 * @param string $mode   apply | fill (kind "preset" only).
	 * @param bool   $same   Also list the values that are already the same.
	 * @param array<string,mixed> $more pages, site, variant (kind "preset").
	 * @return array{title:string,mode:string,counts:array{add:int,change:int,manual:int,keep:int,same:int},warnings:list<string>,groups:list<PreviewGroup>,pages:list<array<string,mixed>>,sitePages:list<array<string,mixed>>,details:list<array{label:string,value:string,source:string}>,base:string}|WP_Error
	 */
	public static function preview( string $kind, string $id, string $update = '', string $mode = 'apply', bool $same = false, array $more = array() ) {
		$mode = 'fill' === $mode && 'preset' === $kind ? 'fill' : 'apply';
		$more = self::more( $more );
		$gone = 'preset' === $kind ? self::gone( $more['pages'] ) : null;
		if ( null !== $gone ) {
			return $gone;
		}
		if ( 'patch' === $kind && FLXK_Section_Patches_Service::handles( $id ) ) {
			return self::section_patch( $id );
		}
		$src = self::source( $kind, $id, $update, $more['variant'], $more['site'] );
		if ( $src instanceof WP_Error ) {
			return $src;
		}
		if ( $more['site'] ) {
			$src['view']['_site'] = array_map( static fn( array $d ): string => $d['source'], FLXK_Site_Service::details() );
		}
		$choices = 'preset' === $kind ? FLXK_Site_Service::choices( $id, $src['data'], $more['pages'] ) : array();
		$plan    = FLXK_Val::arr( flxk_plan( $src['owner'], $src['data'], array( 'mode' => $mode, 'pages' => self::page_modes( $choices ), 'whole' => 'preset' === $kind ) ) );
		$counts  = array_fill_keys( array( 'add', 'change', 'manual', 'keep', 'same' ), 0 );
		$groups  = array();
		$ops     = FLXK_Val::rows( $plan['ops'] ?? array() );
		$parents = array();
		foreach ( $ops as $op ) {
			$t = FLXK_Val::str( $op['target'] ?? '' );
			if ( str_contains( $t, '#' ) && ( $same || 'same' !== ( $op['status'] ?? '' ) ) ) {
				$parents[ explode( '#', $t )[0] ] = true;
			}
		}
		foreach ( $ops as $op ) {
			$status = FLXK_Val::str( $op['status'] ?? '' );
			if ( ! isset( $counts[ $status ] ) || ! empty( $op['tied'] ) ) {
				continue; // "tied": comes with the home page setting, which is one row.
			}
			++$counts[ $status ];
			if ( 'same' === $status && ! $same && ! isset( $parents[ FLXK_Val::str( $op['target'] ?? '' ) ] ) ) {
				continue;
			}
			list( $order, $key, $label ) = self::group( $op );
			$groups[ $key ]            ??= array(
				'order' => $order,
				'label' => $label,
				'rows'  => array(),
			);
			$groups[ $key ]['rows'][] = self::row( $op, $src['view'], $kind );
		}
		uasort( $groups, static fn( array $a, array $b ): int => array( $a['order'], $a['label'] ) <=> array( $b['order'], $b['label'] ) );
		$out = array();
		foreach ( $groups as $key => $g ) {
			$out[] = array(
				'key'   => (string) $key,
				'label' => $g['label'],
				'rows'  => $g['rows'],
			);
		}
		return array(
			'title'    => $src['title'],
			'mode'     => $mode,
			'counts'   => array(
				'add'    => $counts['add'],
				'change' => $counts['change'],
				'manual' => $counts['manual'],
				'keep'   => $counts['keep'],
				'same'   => $counts['same'],
			),
			'warnings'  => FLXK_Val::strings( $plan['warnings'] ?? array() ),
			'groups'    => $out,
			'pages'     => $choices,
			'sitePages' => $choices ? FLXK_Site_Service::choosable() : array(),
			'details'   => 'preset' === $kind ? self::own_details() : array(),
			'base'      => '',
		);
	}

	/**
	 * Extra choices of the screen, checked.
	 *
	 * @param array<string,mixed> $more Input.
	 * @return PresetMore
	 */
	private static function more( array $more ): array {
		$pages = array();
		foreach ( FLXK_Val::arr( $more['pages'] ?? array() ) as $key => $c ) {
			$c    = FLXK_Val::arr( $c );
			$mode = FLXK_Val::str( $c['mode'] ?? '' );
			if ( in_array( $mode, FLXK_Sections_Service::MODES, true ) ) {
				$pages[ $key ] = array( 'mode' => $mode, 'id' => max( 0, FLXK_Val::int( $c['id'] ?? 0 ) ) );
			}
		}
		return array(
			'pages'   => $pages,
			'site'    => FLXK_Val::bool( $more['site'] ?? false ),
			'variant' => FLXK_Val::str( $more['variant'] ?? '' ),
			'base'    => FLXK_Val::str( $more['base'] ?? '' ),
		);
	}

	/**
	 * A chosen page that is gone: the preset must not go somewhere else without a word.
	 *
	 * @param array<int|string,array{mode:string,id:int}> $pages Choices.
	 */
	private static function gone( array $pages ): ?WP_Error {
		foreach ( $pages as $c ) {
			if ( $c['id'] && in_array( $c['mode'], array( 'append', 'replace' ), true ) && ( 'page' !== get_post_type( $c['id'] ) || 'trash' === get_post_status( $c['id'] ) ) ) {
				return self::error( 'page', __( 'A page you chose is no longer on the site. Choose another one.', 'flx-setup' ), 'INVALID_INPUT', 'pages' );
			}
		}
		return null;
	}

	/**
	 * Choices as the engine takes them.
	 *
	 * @param list<array{key:string,title:string,purpose:string,mode:string,pageId:int,page:string,reason:string}> $choices Choices.
	 * @return array<string,array{mode:string,id:int}>
	 */
	private static function page_modes( array $choices ): array {
		$out = array();
		foreach ( $choices as $c ) {
			$out[ $c['key'] ] = array( 'mode' => $c['mode'], 'id' => 'new' === $c['mode'] ? 0 : $c['pageId'] );
		}
		return $out;
	}

	/**
	 * Where every page goes: what was asked, else what the preview says.
	 *
	 * @param PresetMore $more Choices.
	 * @return array<string,array{mode:string,id:int}>
	 */
	private static function pages_of( string $id, array $more ): array {
		$src = self::source( 'preset', $id, '', $more['variant'], $more['site'] );
		return $src instanceof WP_Error ? array() : self::page_modes( FLXK_Site_Service::choices( $id, $src['data'], $more['pages'] ) );
	}

	/**
	 * Details of the organisation that stand on the site while the profile is empty there.
	 *
	 * @return list<array{label:string,value:string,source:string}>
	 */
	private static function own_details(): array {
		$out = array();
		foreach ( FLXK_Site_Service::details() as $path => $d ) {
			$out[] = array(
				'label'  => self::profile_label( $path ),
				'value'  => is_int( $d['value'] ) ? basename( FLXK_Val::str( wp_get_attachment_url( $d['value'] ) ) ) : $d['value'],
				'source' => $d['source'],
			);
		}
		return $out;
	}

	/**
	 * Preview of a waiting change of sections: the page, below it what changes.
	 *
	 * @return array{title:string,mode:string,counts:array{add:int,change:int,manual:int,keep:int,same:int},warnings:list<string>,groups:list<PreviewGroup>,pages:list<array<string,mixed>>,sitePages:list<array<string,mixed>>,details:list<array{label:string,value:string,source:string}>,base:string}|WP_Error
	 */
	private static function section_patch( string $id ) {
		$p = FLXK_Section_Patches_Service::preview( $id );
		if ( $p instanceof WP_Error ) {
			return $p;
		}
		$counts = array( 'add' => 0, 'change' => 0, 'manual' => 0, 'keep' => 0, 'same' => 0 );
		$page   = array_filter( $p['rows'], static fn( array $r ): bool => 'same' !== $r['status'] ) ? 'change' : 'same';
		$rows   = array(
			array(
				'target'     => $p['target'],
				'parent'     => null,
				'what'       => $p['page'],
				'detail'     => __( 'Page', 'flx-setup' ) . ' · /' . $p['slug'] . '/',
				'status'     => $page,
				'old'        => self::text( '' ),
				'new'        => self::text( '' ),
				'note'       => '',
				'canPreview' => true,
			),
		);
		$counts[ $page ] += $p['rows'] ? 1 : 0;
		foreach ( $p['rows'] as $r ) {
			if ( isset( $counts[ $r['status'] ] ) ) {
				++$counts[ $r['status'] ];
			}
			$rows[] = array(
				'target'     => $r['target'],
				'parent'     => $p['target'],
				'what'       => $r['what'],
				'detail'     => $r['detail'],
				'status'     => $r['status'],
				'old'        => self::text( $r['old'] ),
				'new'        => self::text( $r['new'] ),
				'note'       => '',
				'canPreview' => false,
			);
		}
		return array(
			'title'     => $p['title'],
			'mode'      => 'apply',
			'counts'    => $counts,
			'warnings'  => $p['warnings'],
			'groups'    => $p['rows'] ? array( array( 'key' => 'pages', 'label' => __( 'Pages', 'flx-setup' ), 'rows' => $rows ) ) : array(),
			'pages'     => array(),
			'sitePages' => array(),
			'details'   => array(),
			'base'      => $p['base'],
		);
	}

	/**
	 * A link that shows a page of a preview on the real site.
	 *
	 * @param array<string,mixed> $more     pages, site, variant.
	 * @param list<string>        $selected Rows that are chosen.
	 * @param list<string>        $force    Kept rows that are chosen.
	 * @return array{after:string,before:string}|WP_Error
	 */
	public static function preview_link( string $kind, string $id, string $update, string $mode, array $more, array $selected, array $force, string $target, bool $frame ) {
		$more = self::more( $more );
		$gone = 'preset' === $kind ? self::gone( $more['pages'] ) : null;
		if ( null !== $gone ) {
			return $gone;
		}
		$opts = array(
			'mode'  => 'fill' === $mode && 'preset' === $kind ? 'fill' : 'apply',
			'pages' => 'preset' === $kind ? self::pages_of( $id, $more ) : array(),
			'force' => $force,
			'only'  => array_values( array_unique( array_merge( $selected, $force ) ) ),
		);
		return FLXK_Preview_Service::link( $kind, $id, $update, $opts, array( 'site' => $more['site'], 'variant' => $more['variant'] ), $target, $frame );
	}

	/** Where a change came from. */
	private static function source_name( string $source ): string {
		return '' === $source || 'panel' === $source ? __( 'Admin', 'flx-setup' ) : strtoupper( $source );
	}

	/**
	 * The document behind a preview: title, owner of the plan, the preset / update / patch itself and what
	 * its references are looked up in ("@media:logo" of an update may be a picture of the preset it belongs to).
	 *
	 * @param string $variant Start of the preset; '' = the one that fits.
	 * @param bool   $site    Details of the site instead of the ones of the preset, where the profile is empty.
	 * @return array{title:string,owner:string,data:array<string,mixed>,view:array<string,mixed>}|WP_Error
	 */
	public static function source( string $kind, string $id, string $update, string $variant = '', bool $site = false ) {
		if ( 'patch' === $kind ) {
			$patch = FLXK_Val::arr( FLXK_Val::arr( flxk_patches() )[ $id ] ?? null );
			if ( ! $patch ) {
				return self::error( 'patch', __( 'Patch not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
			}
			$note = FLXK_Val::str( $patch['note'] ?? '' );
			return array(
				'title' => '' !== $note ? $note : __( 'Patch', 'flx-setup' ),
				'owner' => FLXK_SITE,
				'data'  => FLXK_Val::arr( $patch['data'] ?? array() ),
				'view'  => FLXK_Val::arr( $patch['data'] ?? array() ),
			);
		}
		$p = FLXK_Val::arr( flxk_get_preset( $id, $variant ) );
		if ( ! $p ) {
			return self::error( 'preset', __( 'Preset not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		$name = FLXK_Val::str( $p['name'] ?? '', $id );
		if ( 'update' !== $kind ) {
			return array(
				'title' => $name,
				'owner' => $id,
				'data'  => FLXK_Val::arr( flxk_with_site_details( FLXK_Val::arr( flxk_base_of( $p ) ), $site ? self::site_values() : array() ) ),
				'view'  => $p,
			);
		}
		$m = FLXK_Val::arr( flxk_migration( $id, $update ) );
		if ( ! $m ) {
			return self::error( 'migration', __( 'Migration not found.', 'flx-setup' ), 'NOT_FOUND', 'update' );
		}
		return array(
			'title' => $name . ' · ' . FLXK_Val::str( $m['title'] ?? '', $update ),
			'owner' => $id,
			'data'  => $m,
			'view'  => array(
				'dir'     => $p['dir'] ?? '',
				'media'   => FLXK_Val::arr( $m['media'] ?? array() ) + FLXK_Val::arr( $p['media'] ?? array() ),
				'content' => array_merge( FLXK_Val::rows( $m['content'] ?? array() ), FLXK_Val::rows( $p['content'] ?? array() ) ),
			),
		);
	}

	/**
	 * Own details as the engine takes them.
	 *
	 * @return array<string,string|int>
	 */
	private static function site_values(): array {
		return array_map( static fn( array $d ) => $d['value'], FLXK_Site_Service::details() );
	}

	/**
	 * Group of a target: [ order, key, label ].
	 *
	 * @param array<string,mixed> $op Plan entry.
	 * @return array{int,string,string}
	 */
	private static function group( array $op ): array {
		$target = FLXK_Val::str( $op['target'] ?? '' );
		switch ( FLXK_Val::str( $op['section'] ?? '' ) ) {
			case 'profile':
				if ( str_starts_with( $target, 'profile:colors' ) ) {
					return array( 60, 'colors', __( 'Colours and type', 'flx-setup' ) );
				}
				return array( 10, 'profile', __( 'Organisation details', 'flx-setup' ) );
			case 'media':
				return array( 20, 'media', __( 'Images and files', 'flx-setup' ) );
			case 'wp':
				return array( 80, 'wp', __( 'WordPress settings', 'flx-setup' ) );
			case 'settings':
				$option = FLXK_Val::str( $op['option'] ?? '' );
				$owner  = self::option_owner( $option );
				if ( 'theme' === $owner ) {
					return array( 90, 'settings:theme', __( 'Theme settings', 'flx-setup' ) );
				}
				/* translators: %s: plugin name */
				return array( 100, 'settings:' . ( '' !== $owner ? $owner : $option ), sprintf( __( '%s settings', 'flx-setup' ), self::owner_name( $owner, $option ) ) );
		}
		$type = FLXK_Val::str( $op['type'] ?? '' );
		switch ( $type ) {
			case 'page':
				return array( 30, 'pages', __( 'Pages', 'flx-setup' ) );
			case 'navigation':
				return array( 40, 'menus', __( 'Menus', 'flx-setup' ) );
			case 'template':
			case 'part':
				$area = FLXK_Val::str( FLXK_Val::arr( $op['new'] ?? array() )['area'] ?? '' );
				if ( in_array( $area, array( 'header', 'footer' ), true ) ) {
					return array( 50, 'areas', __( 'Header and footer', 'flx-setup' ) );
				}
				return array( 55, 'templates', __( 'Page layouts', 'flx-setup' ) );
			case 'styles':
				return array( 60, 'colors', __( 'Colours and type', 'flx-setup' ) );
		}
		return array( 70, 'content', __( 'Posts and other content', 'flx-setup' ) );
	}

	/**
	 * One preview row in plain words. `target` is the engine's key and stays untouched: the screen sends it back.
	 * A target with "#" is a part of another target ("content:page:home#intro") and carries it as parent.
	 *
	 * @param array<string,mixed> $op   Plan entry.
	 * @param array<string,mixed> $data The preset, update or patch.
	 * @param string              $kind One of KINDS.
	 * @return PreviewRow
	 */
	private static function row( array $op, array $data, string $kind ): array {
		$target  = FLXK_Val::str( $op['target'] ?? '' );
		$section = FLXK_Val::str( $op['section'] ?? '' );
		$hash    = strpos( $target, '#' );
		$base    = false === $hash ? $target : substr( $target, 0, $hash );
		$rest    = (string) substr( $base, (int) strpos( $base, ':' ) + 1 );
		$old     = $op['old'] ?? null;
		$new     = $op['new'] ?? null;
		$detail  = '';
		switch ( $section ) {
			case 'profile':
				$what    = self::profile_label( $rest );
				$is_img  = in_array( $rest, array( 'logo', 'logo_light', 'icon' ), true );
				$old_val = self::value( $old, $is_img ? 'image' : '', $data );
				$new_val = self::value( $new, $is_img ? 'image' : '', $data );
				break;
			case 'media':
				$def     = $op['def'] ?? null;
				$title   = is_array( $def ) ? FLXK_Val::str( $def['title'] ?? '' ) : '';
				$what    = '' !== $title ? $title : $rest;
				$id      = preg_match( '/^id:(\d+)$/', FLXK_Val::str( $old ), $m ) ? (int) $m[1] : 0;
				$old_val = $id ? self::attachment( $id ) : self::text( '' );
				$new_val = self::preset_file( is_array( $def ) ? $def : array( 'file' => $def ), FLXK_Val::str( $data['dir'] ?? '' ) );
				break;
			case 'content':
				$type    = FLXK_Val::str( $op['type'] ?? '' );
				if ( isset( $op['part'] ) ) {
					$what    = '';
					$detail  = self::part_detail( $op );
					$old_val = self::text( self::named( FLXK_Val::str( $old ), $data ) );
					$new_val = self::text( self::named( FLXK_Val::str( $new ), $data ) );
					break;
				}
				$new_arr = FLXK_Val::arr( $new );
				$what    = FLXK_Val::str( $new_arr['title'] ?? ( $new_arr['name'] ?? '' ) );
				$what    = '' !== $what ? $what : FLXK_Val::str( $op['key'] ?? '' );
				$detail  = FLXK_Val::str( $op['label'] ?? $type );
				if ( 'styles' === $type ) {
					$what   = __( 'Colour palette, fonts and block styles', 'flx-setup' );
					$detail = '';
				} elseif ( in_array( $type, array( 'template', 'part' ), true ) ) {
					$what = self::template_label( $what );
				} elseif ( ! empty( $new_arr['slug'] ) ) {
					$detail .= ' · /' . FLXK_Val::str( $new_arr['slug'] ) . '/';
				}
				$old_val = FLXK_Val::int( $op['id'] ?? 0 ) ? self::content( $type, FLXK_Val::arr( $old ) ) : self::text( '' );
				$new_val = self::content( $type, $new_arr );
				if ( ! empty( $op['page'] ) ) {
					$detail .= self::place_detail( FLXK_Val::str( $op['place'] ?? '' ) );
				} elseif ( 'navigation' === $type && 'add' === ( $op['status'] ?? '' ) && flxk_site_has_menu() ) {
					$detail .= ' · ' . __( 'shown in place of the menu you have now; yours is not deleted', 'flx-setup' );
				} elseif ( $old_val === $new_val && 'same' !== FLXK_Val::str( $op['status'] ?? '' ) ) {
					$detail = trim( $detail . ' · ' . __( 'The text is the same; the layout or other details differ.', 'flx-setup' ), ' ·' );
				}
				break;
			case 'wp':
				$what    = self::wp_label( $rest );
				$detail  = 'page_on_front' === $rest ? __( 'With the layout of the home page. Your home page changes only when this is selected.', 'flx-setup' ) : '';
				$hint    = self::wp_hint( $rest );
				$old_val = self::value( $old, $hint, $data );
				$new_val = self::value( $new, $hint, $data );
				if ( 'show_on_front' === $rest ) {
					$names   = array(
						'page'  => __( 'A page', 'flx-setup' ),
						'posts' => __( 'Latest posts', 'flx-setup' ),
					);
					$old_val = self::text( $names[ $old_val['text'] ] ?? $old_val['text'] );
					$new_val = self::text( $names[ $new_val['text'] ] ?? $new_val['text'] );
				}
				break;
			default:
				list( $what, $detail, $hint ) = self::setting_label( FLXK_Val::str( $op['option'] ?? '' ), FLXK_Val::str( $op['path'] ?? '' ) );
				if ( '#' === $new ) { // The engine's answer for the address of something that does not exist yet.
					$raw = flxk_path_get( FLXK_Val::arr( $data['settings'] ?? array() )[ FLXK_Val::str( $op['option'] ?? '' ) ] ?? array(), FLXK_Val::str( $op['path'] ?? '' ) );
					$new = is_string( $raw ) && preg_match( '/^\{?(?:url|id):(@[a-z_]+:[^}]+)\}?$/', $raw, $m ) ? $m[1] : $new;
				}
				$secret                       = flxk_path_is_secret( FLXK_Val::str( $op['path'] ?? '' ) );
				$old_val                      = $secret ? self::text( null === $old || '' === $old ? '' : '••••' ) : self::value( $old, $hint, $data );
				$new_val                      = $secret ? self::text( '••••' ) : self::value( $new, $hint, $data );
		}
		if ( false !== $hash ) {
			$part = FLXK_Val::str( $op['part_label'] ?? '' );
			$what = '' !== $part ? $part : self::humanize( substr( $target, $hash + 1 ) );
		}
		$note = '';
		if ( ! empty( $op['conflict'] ) ) {
			$other = FLXK_Val::str( flxk_preset_label( FLXK_Val::str( $op['conflict'] ) ) );
			/* translators: %s: preset name */
			$note = 'patch' === $kind ? sprintf( __( 'Value of the %s preset. Once applied, that preset\'s updates will not overwrite it.', 'flx-setup' ), $other )
				/* translators: %s: preset name */
				: sprintf( __( 'Conflict: %s also writes this value; the last one applied wins.', 'flx-setup' ), $other );
		}
		$own = FLXK_Val::arr( $data['_site'] ?? array() );
		if ( 'profile' === $section && isset( $own[ $rest ] ) ) {
			/* translators: %s: where it was found, e.g. "site name" */
			$detail = sprintf( __( 'From your site: %s', 'flx-setup' ), FLXK_Val::str( $own[ $rest ] ) );
		}
		return array(
			'target'     => $target,
			'parent'     => false === $hash ? null : $base,
			'what'       => $what,
			'detail'     => $detail,
			'status'     => FLXK_Val::str( $op['status'] ?? '' ),
			'old'        => $old_val,
			'new'        => $new_val,
			'note'       => $note,
			'canPreview' => false === $hash && 'content' === $section && in_array( $op['type'] ?? '', array( 'page', 'post' ), true ) && 'skip' !== ( $op['place'] ?? '' ),
		);
	}

	/**
	 * Second line of a section.
	 *
	 * @param array<string,mixed> $op Plan entry.
	 */
	private static function part_detail( array $op ): string {
		if ( ! empty( $op['gone'] ) && 'manual' === ( $op['status'] ?? '' ) ) {
			return __( 'You deleted this section; it does not come back by itself.', 'flx-setup' );
		}
		if ( ! empty( $op['removed'] ) ) {
			return __( 'The preset no longer has this section.', 'flx-setup' );
		}
		return isset( $op['leaf'] ) ? __( 'You changed this text or setting yourself.', 'flx-setup' ) : '';
	}

	/** Where a page of a preset goes, for its second line. */
	private static function place_detail( string $place ): string {
		$words = array(
			'new'     => __( 'new page', 'flx-setup' ),
			'append'  => __( 'added below what is on your page', 'flx-setup' ),
			'replace' => __( 'replaces the content of your page; the old one stays in its revisions', 'flx-setup' ),
			'skip'    => __( 'your own page stays as it is', 'flx-setup' ),
			'gone'    => __( 'you deleted this page; it is not made again', 'flx-setup' ),
			'manual'  => __( 'you changed this page yourself', 'flx-setup' ),
		);
		return isset( $words[ $place ] ) ? ' · ' . $words[ $place ] : '';
	}

	/* ---------- Values ---------- */

	/**
	 * References inside a text ("@page:contact") by the name of what they point to.
	 *
	 * @param array<string,mixed> $data The preset, update or patch.
	 */
	private static function named( string $text, array $data ): string {
		return (string) preg_replace_callback(
			'/@[a-z_]+:[A-Za-z0-9_\-\/]+/',
			static fn( array $m ): string => self::value( $m[0], '', $data )['text'],
			$text
		);
	}

	/**
	 * A stored value as the screen shows it.
	 *
	 * @param mixed               $v    Value.
	 * @param string              $hint image | page | bool | '' (guess).
	 * @param array<string,mixed> $data The preset, update or patch (its "media" and "content").
	 * @return PreviewValue
	 */
	private static function value( $v, string $hint, array $data ): array {
		if ( null === $v || '' === $v || array() === $v || FLXK_ABSENT === $v ) {
			return self::text( '' );
		}
		if ( is_array( $v ) ) {
			return self::structure( $v );
		}
		if ( is_bool( $v ) || ( 'bool' === $hint && is_scalar( $v ) ) ) {
			$off = in_array( $v, array( false, 0, '0', 'off', 'no', 'false' ), true );
			return self::text( $off ? __( 'Off', 'flx-setup' ) : __( 'On', 'flx-setup' ), 'bool' );
		}
		$s = FLXK_Val::str( $v );
		if ( preg_match( '/^@media:(.+)$/', $s, $m ) ) {
			$def = FLXK_Val::arr( $data['media'] ?? array() )[ $m[1] ] ?? null;
			return null === $def ? self::text( $m[1] ) : self::preset_file( is_array( $def ) ? $def : array( 'file' => $def ), FLXK_Val::str( $data['dir'] ?? '' ) );
		}
		if ( preg_match( '/^@([a-z_]+):(.+)$/', $s, $m ) ) {
			foreach ( FLXK_Val::rows( $data['content'] ?? array() ) as $item ) {
				if ( $m[1] === ( $item['type'] ?? '' ) && $m[2] === FLXK_Val::str( $item['key'] ?? '' ) ) {
					$title = FLXK_Val::str( $item['title'] ?? ( $item['name'] ?? '' ) );
					return self::text( '' !== $title ? $title : $m[2] );
				}
			}
			return self::text( $m[2] );
		}
		if ( 'image' === $hint && ctype_digit( $s ) ) {
			return (int) $s ? self::attachment( (int) $s ) : self::text( '' );
		}
		if ( 'page' === $hint && ctype_digit( $s ) ) {
			$title = (int) $s ? get_the_title( (int) $s ) : '';
			return self::text( '' !== $title ? $title : ( (int) $s ? '#' . $s : '' ) );
		}
		if ( preg_match( '/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i', $s ) ) {
			return array( 'kind' => 'color' ) + self::text( $s );
		}
		if ( preg_match( '#^https?://[^\s]+\.(?:png|jpe?g|gif|webp|svg|avif)(?:\?.*)?$#i', $s ) ) {
			return array( 'kind' => 'image', 'image' => esc_url_raw( $s ) ) + self::text( basename( (string) wp_parse_url( $s, PHP_URL_PATH ) ) );
		}
		return self::text( $s );
	}

	/**
	 * A list or an object: colours as swatches, short lists as text, the rest as indented JSON. Secrets inside are dropped.
	 *
	 * @param array<mixed> $v Value.
	 * @return PreviewValue
	 */
	private static function structure( array $v ): array {
		$v      = (array) flxk_strip_secrets( $v );
		$colors = self::colors( $v );
		if ( $colors && count( $colors ) === count( $v ) ) {
			return array( 'kind' => 'colors', 'colors' => $colors ) + self::text( '' );
		}
		$plain = array_filter( $v, static fn( $x ): bool => is_scalar( $x ) && ! is_bool( $x ) && strlen( (string) $x ) <= 60 );
		if ( array_is_list( $v ) && count( $plain ) === count( $v ) ) {
			return self::text( implode( ', ', FLXK_Val::strings( $v ) ) );
		}
		return self::text( self::json( $v ), 'code' );
	}

	/**
	 * Plain content of a page, menu, template, product…: what a visitor would read, not block markup.
	 *
	 * @param array<string,mixed> $d The importer's normalised record.
	 * @return PreviewValue
	 */
	private static function content( string $type, array $d ): array {
		if ( 'styles' === $type ) {
			$palette = self::palette( $d );
			return array( 'kind' => $palette ? 'colors' : 'code', 'colors' => $palette ) + self::text( self::json( FLXK_Val::arr( flxk_strip_secrets( $d ) ) ), 'code' );
		}
		$title = FLXK_Val::str( $d['title'] ?? ( $d['name'] ?? '' ) );
		$body  = '';
		foreach ( array( 'content', 'body', 'short', 'description', 'text' ) as $k ) {
			if ( isset( $d[ $k ] ) && is_string( $d[ $k ] ) && '' !== $d[ $k ] ) {
				$body = $d[ $k ];
				break;
			}
		}
		if ( 'navigation' === $type ) {
			preg_match_all( '/<!-- wp:navigation-(?:link|submenu) (\{.*?\}) \/?-->/s', $body, $m );
			$labels = array();
			foreach ( $m[1] as $json ) {
				$labels[] = FLXK_Val::str( FLXK_Val::arr( json_decode( $json, true ) )['label'] ?? '' );
			}
			$body = implode( ' · ', array_filter( $labels ) );
		} elseif ( '' !== $body ) {
			$body = self::expand_patterns( $body );
			$body = (string) preg_replace( array( '/<!--.*?-->/s', '#<(style|script)\b.*?</\1>#is' ), ' ', $body );
			$body = (string) preg_replace( '#</(?:p|h[1-6]|li|div|figure|section|tr|blockquote)>|<br\s*/?>#i', "\n", $body );
			$body = html_entity_decode( wp_strip_all_tags( $body ), ENT_QUOTES, 'UTF-8' );
			$body = trim( (string) preg_replace( array( '/[ \t]+/', '/\s*\n\s*/' ), array( ' ', "\n" ), $body ) );
			if ( '' === $body ) { // Only blocks that draw themselves: their texts are in the block settings.
				$body = self::block_texts( parse_blocks( self::expand_patterns( FLXK_Val::str( $d['content'] ?? '' ) ) ) );
			}
		}
		if ( '' === $title && '' === $body ) {
			return self::text( self::json( FLXK_Val::arr( flxk_strip_secrets( $d ) ) ), 'code' );
		}
		$out = self::text( trim( $title . "\n" . $body ) );
		$img = FLXK_Val::int( $d['image'] ?? 0 );
		if ( $img ) {
			$out['image'] = self::attachment( $img )['image'];
		}
		return $out;
	}

	/** Pattern references → the pattern itself, when the theme or plugin that brings it is active. */
	private static function expand_patterns( string $html ): string {
		$registry = WP_Block_Patterns_Registry::get_instance();
		for ( $i = 0; $i < 3 && str_contains( $html, '<!-- wp:pattern ' ); $i++ ) { // A pattern may hold patterns.
			$html = (string) preg_replace_callback(
				'/<!-- wp:pattern (\{.*?\}) \/-->/s',
				static function ( array $m ) use ( $registry ): string {
					$slug = FLXK_Val::str( FLXK_Val::arr( json_decode( $m[1], true ) )['slug'] ?? '' );
					return $registry->is_registered( $slug ) ? FLXK_Val::str( FLXK_Val::arr( $registry->get_registered( $slug ) )['content'] ?? '' ) : '';
				},
				$html
			);
		}
		return $html;
	}

	/**
	 * Texts in the settings of dynamic blocks (titles, labels, paragraphs), one per line.
	 *
	 * @param array<mixed> $blocks Parsed blocks.
	 */
	private static function block_texts( array $blocks ): string {
		$out = array();
		foreach ( FLXK_Val::rows( $blocks ) as $b ) {
			$attrs = FLXK_Val::arr( $b['attrs'] ?? array() );
			array_walk_recursive(
				$attrs,
				static function ( $v, $k ) use ( &$out ): void {
					$v = is_string( $v ) ? trim( wp_strip_all_tags( $v ) ) : '';
					if ( '' !== $v && ! flxk_is_secret_key( $k ) && preg_match( '/\p{L}.*[\s\p{Lu}]/u', $v ) && ! preg_match( '#^(?:https?:|/|var:|\#|@)#', $v ) ) {
						$out[] = $v;
					}
				}
			);
			$inner = self::block_texts( FLXK_Val::rows( $b['innerBlocks'] ?? array() ) );
			if ( '' !== $inner ) {
				$out[] = $inner;
			}
		}
		return implode( "\n", $out );
	}

	/**
	 * Colours of a theme.json document, by name.
	 *
	 * @param array<string,mixed> $d Styles.
	 * @return list<PreviewColor>
	 */
	private static function palette( array $d ): array {
		$list = FLXK_Val::arr( FLXK_Val::arr( FLXK_Val::arr( $d['settings'] ?? array() )['color'] ?? array() )['palette'] ?? array() );
		if ( isset( $list['theme'] ) || isset( $list['custom'] ) ) {
			$list = array_merge( FLXK_Val::rows( $list['theme'] ?? array() ), FLXK_Val::rows( $list['custom'] ?? array() ) );
		}
		$out = array();
		foreach ( FLXK_Val::rows( $list ) as $row ) {
			$c = FLXK_Val::str( $row['color'] ?? '' );
			if ( preg_match( '/^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.,%\s\/]+\))$/i', $c ) ) {
				$out[] = array(
					'name'  => FLXK_Val::str( $row['name'] ?? ( $row['slug'] ?? '' ) ),
					'value' => $c,
				);
			}
		}
		return array_slice( $out, 0, 40 );
	}

	/**
	 * Entries of an object that are plain colours.
	 *
	 * @param array<mixed> $v Value.
	 * @return list<PreviewColor>
	 */
	private static function colors( array $v ): array {
		$out = array();
		foreach ( $v as $k => $x ) {
			if ( is_string( $x ) && preg_match( '/^#[0-9a-f]{3,8}$/i', $x ) ) {
				$out[] = array(
					'name'  => (string) $k,
					'value' => $x,
				);
			}
		}
		return $out;
	}

	/**
	 * @return PreviewValue
	 */
	private static function text( string $s, string $kind = 'text' ): array {
		$cut = mb_strlen( $s ) > self::TEXT_MAX;
		return array(
			'kind'      => '' === $s ? 'empty' : $kind,
			'text'      => $cut ? mb_substr( $s, 0, self::TEXT_MAX ) . '…' : $s,
			'truncated' => $cut,
			'colors'    => array(),
			'image'     => '',
		);
	}

	/**
	 * A picture of the media library.
	 *
	 * @return PreviewValue
	 */
	private static function attachment( int $id ): array {
		$url = FLXK_Val::str( wp_get_attachment_image_url( $id, 'medium' ) );
		$url = '' !== $url ? $url : FLXK_Val::str( wp_get_attachment_url( $id ) );
		if ( '' === $url ) {
			return self::text( '#' . $id );
		}
		return array( 'kind' => 'image', 'image' => $url ) + self::text( basename( (string) wp_parse_url( $url, PHP_URL_PATH ) ) );
	}

	/**
	 * Address of a file of a preset; '' when it has none.
	 *
	 * @param array<mixed> $def "file" or "url".
	 */
	public static function file_url( array $def, string $dir ): string {
		return self::preset_file( $def, $dir )['image'];
	}

	/**
	 * A file of the preset: a picture when the preset folder is inside wp-content, else its name.
	 *
	 * @param array<mixed> $def "file" or "url".
	 * @return PreviewValue
	 */
	private static function preset_file( array $def, string $dir ): array {
		$url  = FLXK_Val::str( $def['url'] ?? '' );
		$file = FLXK_Val::str( $def['file'] ?? '' );
		$name = basename( '' !== $file ? $file : (string) wp_parse_url( $url, PHP_URL_PATH ) );
		if ( '' !== $file && '' !== $dir ) {
			$root = wp_normalize_path( WP_CONTENT_DIR );
			$path = wp_normalize_path( $dir . ltrim( $file, '/' ) );
			$url  = str_starts_with( $path, $root . '/' ) && flxk_safe_path( $dir, $file ) ? content_url( implode( '/', array_map( 'rawurlencode', explode( '/', substr( $path, strlen( $root ) + 1 ) ) ) ) ) : '';
		}
		if ( '' === $url || ! preg_match( '/\.(?:png|jpe?g|gif|webp|svg|avif)$/i', $name ) ) {
			return self::text( $name );
		}
		return array( 'kind' => 'image', 'image' => esc_url_raw( $url ) ) + self::text( $name );
	}

	/**
	 * @param array<mixed> $v Value.
	 */
	private static function json( array $v ): string {
		$out = wp_json_encode( $v, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES );
		return is_string( $out ) ? $out : '';
	}

	/* ---------- Labels ---------- */

	/** "colors.primary" → "Colours: primary". */
	private static function profile_label( string $path ): string {
		$parts  = explode( '.', $path, 2 );
		$fields = FLXK_Val::arr( flxk_profile_fields() );
		$label  = FLXK_Val::str( $fields[ $parts[0] ] ?? '' );
		$label  = '' !== $label ? self::without_hint( $label ) : self::humanize( $parts[0] );
		if ( ! isset( $parts[1] ) ) {
			return $label;
		}
		return 'colors' === $parts[0] ? self::humanize( $parts[1] ) : $label . ': ' . self::humanize( $parts[1] );
	}

	/** "Logo (media ID)" → "Logo": the screen has a picker, nobody types an id. */
	private static function without_hint( string $label ): string {
		return trim( (string) preg_replace( '/\s*[(（][^)）]*[)）]\s*$/u', '', $label ) );
	}

	private static function wp_label( string $option ): string {
		$map = array(
			'blogname'                    => __( 'Site name', 'flx-setup' ),
			'blogdescription'             => __( 'Tagline', 'flx-setup' ),
			'show_on_front'               => __( 'What the home page shows', 'flx-setup' ),
			'page_on_front'               => __( 'Home page', 'flx-setup' ),
			'page_for_posts'              => __( 'Blog page', 'flx-setup' ),
			'posts_per_page'              => __( 'Posts per page', 'flx-setup' ),
			'permalink_structure'         => __( 'Address format', 'flx-setup' ),
			'WPLANG'                      => __( 'Site language', 'flx-setup' ),
			'timezone_string'             => __( 'Time zone', 'flx-setup' ),
			'date_format'                 => __( 'Date format', 'flx-setup' ),
			'time_format'                 => __( 'Time format', 'flx-setup' ),
			'start_of_week'               => __( 'First day of the week', 'flx-setup' ),
			'site_icon'                   => __( 'Site icon', 'flx-setup' ),
			'wp_page_for_privacy_policy'  => __( 'Privacy policy page', 'flx-setup' ),
			'woocommerce_currency'        => __( 'WooCommerce: currency', 'flx-setup' ),
			'woocommerce_terms_page_id'   => __( 'WooCommerce: terms page', 'flx-setup' ),
		);
		if ( isset( $map[ $option ] ) ) {
			return $map[ $option ];
		}
		return str_starts_with( $option, 'woocommerce_' ) ? 'WooCommerce: ' . lcfirst( self::humanize( substr( $option, 12 ) ) ) : self::humanize( $option );
	}

	private static function wp_hint( string $option ): string {
		if ( 'site_icon' === $option ) {
			return 'image';
		}
		return in_array( $option, array( 'page_on_front', 'page_for_posts', 'wp_page_for_privacy_policy' ), true ) || str_ends_with( $option, '_page_id' ) ? 'page' : '';
	}

	/**
	 * Name, help text and value hint of a plugin setting, from the settings schema when the plugin has one.
	 *
	 * @return array{string,string,string}
	 */
	private static function setting_label( string $option, string $path ): array {
		$fields = FLXK_Val::arr( FLXK_Val::arr( FLXK_Val::arr( flxk_settings_schema() )[ $option ] ?? array() )['fields'] ?? array() );
		$def    = FLXK_Val::arr( $fields[ $path ] ?? null );
		$label  = FLXK_Val::str( $def['label'] ?? '' );
		$parts  = array_map( array( self::class, 'segment' ), explode( '.', $path ) );
		if ( '' === $label ) {
			$label = implode( ' › ', $parts );
		}
		$hints = array(
			'bool'  => 'bool',
			'page'  => 'page',
			'media' => 'image',
			'image' => 'image',
		);
		return array( $label, FLXK_Val::str( $def['desc'] ?? '' ), $hints[ FLXK_Val::str( $def['type'] ?? '' ) ] ?? '' );
	}

	/** One step of a settings path in plain words: "0" → "#1", "primary" → "Primary colour", "org_name" → "Org name". */
	private static function segment( string $key ): string {
		$words = array(
			'accent'        => __( 'Accent colour', 'flx-setup' ),
			'active'        => __( 'Active', 'flx-setup' ),
			'brand'         => __( 'Brand', 'flx-setup' ),
			'currency'      => __( 'Currency', 'flx-setup' ),
			'currencies'    => __( 'Currencies', 'flx-setup' ),
			'dark'          => __( 'Dark', 'flx-setup' ),
			'default'       => __( 'Default', 'flx-setup' ),
			'description'   => __( 'Description', 'flx-setup' ),
			'email'         => __( 'Email', 'flx-setup' ),
			'features'      => __( 'Features', 'flx-setup' ),
			'home_desc'     => __( 'Home page description', 'flx-setup' ),
			'home_title'    => __( 'Home page title', 'flx-setup' ),
			'languages'     => __( 'Languages', 'flx-setup' ),
			'light'         => __( 'Light', 'flx-setup' ),
			'name'          => __( 'Name', 'flx-setup' ),
			'og_image'      => __( 'Share image', 'flx-setup' ),
			'org_name'      => __( 'Organisation name', 'flx-setup' ),
			'org_type'      => __( 'Organisation type', 'flx-setup' ),
			'primary'       => __( 'Primary colour', 'flx-setup' ),
			'primary_color' => __( 'Primary colour', 'flx-setup' ),
			'site_name'     => __( 'Site name', 'flx-setup' ),
			'text'          => __( 'Text', 'flx-setup' ),
			'texts'         => __( 'Texts', 'flx-setup' ),
			'theme'         => __( 'Theme', 'flx-setup' ),
			'title'         => __( 'Title', 'flx-setup' ),
			'version'       => __( 'Version', 'flx-setup' ),
		);
		return $words[ $key ] ?? ( ctype_digit( $key ) ? '#' . ( (int) $key + 1 ) : self::humanize( $key ) );
	}

	/** Template and part names of the theme in plain words. */
	private static function template_label( string $slug ): string {
		$names = array(
			'header'     => __( 'Header', 'flx-setup' ),
			'footer'     => __( 'Footer', 'flx-setup' ),
			'front-page' => __( 'Home page', 'flx-setup' ),
			'home'       => __( 'Blog page', 'flx-setup' ),
		);
		return $names[ strtolower( $slug ) ] ?? self::humanize( $slug );
	}

	/** "org_name" → "Org name". */
	private static function humanize( string $key ): string {
		$s = trim( (string) preg_replace( '/[_\-\s]+/', ' ', $key ) );
		return '' === $s ? $key : mb_strtoupper( mb_substr( $s, 0, 1 ) ) . mb_substr( $s, 1 );
	}

	/** Plugin folder an option belongs to ("theme" for the FluxWP theme, '' when unknown). */
	private static function option_owner( string $option ): string {
		$best = '';
		foreach ( self::OPTION_OWNERS as $prefix => $slug ) {
			if ( str_starts_with( $option, $prefix ) && strlen( $prefix ) > strlen( $best ) ) {
				$best = $prefix;
			}
		}
		return '' === $best ? '' : self::OPTION_OWNERS[ $best ];
	}

	private static function owner_name( string $slug, string $option ): string {
		/** @var array<string,string>|null $names */
		static $names = null;
		if ( null === $names ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
			$names = array();
			foreach ( get_plugins() as $file => $head ) {
				$names[ dirname( (string) $file ) ] = FLXK_Val::str( $head['Name'] ?? '' );
			}
		}
		if ( '' !== $slug && ! empty( $names[ $slug ] ) ) {
			return $names[ $slug ];
		}
		$label = FLXK_Val::str( FLXK_Val::arr( FLXK_Val::arr( flxk_settings_schema() )[ $option ] ?? array() )['label'] ?? '' );
		if ( '' !== $label ) {
			return $label;
		}
		return str_starts_with( $slug, 'flx-' ) ? 'Flux ' . ucwords( str_replace( '-', ' ', substr( $slug, 4 ) ) ) : self::humanize( '' !== $slug ? $slug : $option );
	}

	private static function user_name( int $id ): string {
		$u = $id ? get_userdata( $id ) : false;
		return $u ? $u->display_name : '';
	}

	/** A stored site-time date in the user's language. */
	private static function when( string $local, string $format = 'datetime' ): string {
		return '' === $local ? '' : FLXK_Val::str( flx_date( get_gmt_from_date( $local ), $format ) );
	}

	/* ---------- Actions ---------- */

	/**
	 * Applies the selected rows of a preset, an update or a patch.
	 *
	 * @param string       $kind     One of KINDS.
	 * @param string       $id       Preset id, or the patch id for a patch.
	 * @param string       $update   Update id for kind "update".
	 * @param string       $mode     apply | fill (kind "preset" only).
	 * @param list<string> $selected Targets to write.
	 * @param list<string> $force    Protected targets (changed by hand, kept) to write as well.
	 * @param array<string,mixed> $more pages, site, variant (kind "preset"), base (kind "patch").
	 * @return PresetResult|WP_Error
	 */
	public static function apply( string $kind, string $id, string $update, string $mode, array $selected, array $force, array $more = array() ) {
		@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		$only = array_values( array_unique( array_merge( $selected, $force ) ) );
		$more = self::more( $more );
		$gone = 'preset' === $kind ? self::gone( $more['pages'] ) : null;
		if ( null !== $gone ) {
			return $gone;
		}
		$opts = array(
			'mode'   => 'apply',
			'force'  => $force,
			'only'   => $only,
			'base'   => $more['base'],
			'budget' => self::BUDGET,
		);
		ob_start(); // A plugin that prints while its option is saved must not break the answer.
		switch ( $kind ) {
			case 'preset':
				$res = flxk_apply_preset(
					$id,
					'fill' === $mode ? 'fill' : 'apply',
					$force,
					$only,
					array(
						'pages'   => self::pages_of( $id, $more ),
						'variant' => $more['variant'],
						'site'    => $more['site'] ? self::site_values() : array(),
						'budget'  => self::BUDGET,
					)
				);
				if ( ! is_wp_error( $res ) ) {
					$left = array_diff( FLXK_Val::strings( get_option( 'flxk_install_queue', array() ) ), array( $id ) );
					update_option( 'flxk_install_queue', array_values( $left ), false );
				}
				break;
			case 'update':
				$res = flxk_apply_migration( $id, $update, $opts );
				break;
			case 'patch':
				$res = isset( FLXK_Val::arr( flxk_patches() )[ $id ] ) ? flxk_patch_apply( $id, 'panel', '', $opts ) : self::error( 'patch', __( 'Patch not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
				break;
			default:
				$res = self::error( 'kind', __( 'Unknown action.', 'flx-setup' ), 'INVALID_INPUT', 'kind' );
		}
		ob_end_clean();
		return self::result( $res );
	}

	/**
	 * Goes on with a change that needs more than one request, or that was interrupted.
	 *
	 * @return PresetResult|WP_Error
	 */
	public static function proceed( string $run ) {
		@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		ob_start();
		$res = flxk_run_continue( $run, self::BUDGET );
		ob_end_clean();
		return self::result( $res );
	}

	/**
	 * Marks an update as skipped.
	 *
	 * @return true|WP_Error
	 */
	public static function skip( string $id, string $update ) {
		if ( ! in_array( $update, array_column( FLXK_Val::rows( flxk_pending_migrations( $id ) ), 'id' ), true ) ) {
			return self::error( 'migration', __( 'Migration not found.', 'flx-setup' ), 'NOT_FOUND', 'update' );
		}
		flxk_skip_migration( $id, $update );
		return true;
	}

	/**
	 * Takes a preset back: values it wrote return, values changed by hand stay, pages it made go to the trash.
	 *
	 * @return PresetResult|WP_Error
	 */
	public static function remove( string $id ) {
		if ( ! flxk_state( $id ) ) {
			return self::error( 'preset', __( 'Preset not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		ob_start();
		$res = flxk_remove_preset( $id );
		ob_end_clean();
		return self::result( $res );
	}

	/**
	 * Undoes one applied change.
	 *
	 * @return PresetResult|WP_Error
	 */
	public static function revert( string $run ) {
		@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		ob_start();
		$res = flxk_revert_run( $run );
		ob_end_clean();
		return self::result( $res );
	}

	/**
	 * Installs and activates the plugins a preset needs (what is left after the screen ran the package steps).
	 *
	 * @param string $variant Start of the preset; '' = the one that fits.
	 * @return list<array{ok:bool,text:string}>|WP_Error
	 */
	public static function requirements( string $id, string $variant = '' ) {
		$p = FLXK_Val::arr( flxk_get_preset( $id, $variant ) );
		if ( ! $p ) {
			return self::error( 'preset', __( 'Preset not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		@set_time_limit( 300 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		ob_start();
		$out = FLXK_Val::arr( flxk_install_plugins( FLXK_Val::strings( flxk_inactive_plugins( FLXK_Val::arr( $p['requires'] ?? array() ) ) ) ) );
		ob_end_clean();
		$lines = array();
		$bad   = array();
		foreach ( FLXK_Val::rows( $out['lines'] ?? array() ) as $l ) {
			$line    = array(
				'ok'   => FLXK_Val::bool( $l['ok'] ?? false ),
				'text' => FLXK_Val::str( $l['text'] ?? '' ),
			);
			$lines[] = $line;
			if ( ! $line['ok'] ) {
				$bad[] = $line['text'];
			}
		}
		if ( empty( $out['ok'] ) ) {
			return self::error( 'requirements', $bad ? implode( ' ', $bad ) : __( 'The missing plugins could not be installed. Install them from FluxWP Panel › Packages.', 'flx-setup' ), 'CONFLICT', '' );
		}
		return $lines;
	}

	/**
	 * Rejects a waiting patch.
	 *
	 * @return true|WP_Error
	 */
	public static function patch_reject( string $id ) {
		if ( ! isset( FLXK_Val::arr( flxk_patches() )[ $id ] ) ) {
			return self::error( 'patch', __( 'Patch not found.', 'flx-setup' ), 'NOT_FOUND', 'id' );
		}
		return flxk_patch_reject( $id ) ? true : self::error( 'patch', __( 'This patch has already been processed.', 'flx-setup' ), 'CONFLICT', 'id' );
	}

	/**
	 * Engine answer → what the screen says.
	 *
	 * @param mixed $res Result or WP_Error of the engine.
	 * @return PresetResult|WP_Error
	 */
	private static function result( $res ) {
		if ( $res instanceof WP_Error ) {
			$codes = array(
				'selection' => array( 'INVALID_INPUT', 'selected' ),
				'preset'    => array( 'NOT_FOUND', 'id' ),
				'migration' => array( 'NOT_FOUND', 'update' ),
				'run'       => array( 'NOT_FOUND', 'run' ),
				'patch'     => array( 'CONFLICT', 'id' ),
				'busy'       => array( 'CONFLICT', '' ),
				'requirements' => array( 'CONFLICT', '' ),
				'unfinished' => array( 'CONFLICT', '' ),
			);
			$data  = FLXK_Val::arr( $res->get_error_data() );
			if ( ! isset( $data['graphql_code'] ) ) {
				list( $code, $field ) = $codes[ (string) $res->get_error_code() ] ?? array( 'INVALID_INPUT', '' );
				return self::error( (string) $res->get_error_code(), $res->get_error_message(), $code, $field );
			}
			return $res;
		}
		$r      = FLXK_Val::arr( $res );
		$counts = FLXK_Val::arr( $r['counts'] ?? array() );
		$out    = array(
			'message'   => __( 'Done.', 'flx-setup' ),
			'written'   => FLXK_Val::int( $r['written'] ?? 0 ),
			'kept'      => FLXK_Val::int( $counts['manual'] ?? 0 ),
			'remaining' => FLXK_Val::int( $r['remaining'] ?? 0 ),
			'restored'  => FLXK_Val::int( $r['restored'] ?? 0 ),
			'skipped'   => is_array( $r['skipped'] ?? null ) ? count( $r['skipped'] ) : 0,
			'run'       => FLXK_Val::str( $r['run'] ?? '' ),
			'problems'  => FLXK_Val::strings( $r['errors'] ?? array() ),
			'finished'  => ! isset( $r['finished'] ) || FLXK_Val::bool( $r['finished'] ),
			'done'      => FLXK_Val::int( $r['done'] ?? 0 ),
			'total'     => FLXK_Val::int( $r['total'] ?? 0 ),
		);
		if ( ! $out['finished'] ) {
			/* translators: 1: steps done, 2: all steps */
			$out['message'] = sprintf( __( 'Step %1$d of %2$d is done.', 'flx-setup' ), $out['done'], $out['total'] );
		} elseif ( isset( $r['written'] ) ) {
			/* translators: %d: number of changes */
			$out['message'] = sprintf( __( 'Applied: %d changes.', 'flx-setup' ), $out['written'] );
			if ( $out['kept'] ) {
				/* translators: %d: number of values */
				$out['message'] .= ' ' . sprintf( __( '%d manually changed values were kept.', 'flx-setup' ), $out['kept'] );
			}
		} elseif ( isset( $r['restored'] ) ) {
			/* translators: 1: number restored, 2: number skipped */
			$out['message'] = sprintf( __( 'Undone: %1$d. Left untouched because they changed later: %2$d.', 'flx-setup' ), $out['restored'], $out['skipped'] );
		}
		return $out;
	}

	/* ---------- Organisation profile ---------- */

	/**
	 * The profile as form fields.
	 *
	 * @return list<array{key:string,label:string,kind:string,value:string,items:list<array{key:string,value:string}>,image:string}>
	 */
	public static function profile(): array {
		$all = FLXK_Val::arr( flxk_profile_all() );
		$out = array();
		foreach ( FLXK_Val::arr( flxk_profile_fields() ) as $key => $label ) {
			$kind  = self::field_kind( $key );
			$v     = $all[ $key ] ?? '';
			$items = array();
			foreach ( in_array( $kind, array( 'colors', 'links' ), true ) ? FLXK_Val::arr( $v ) : array() as $k => $x ) {
				if ( is_scalar( $x ) ) {
					$items[] = array(
						'key'   => (string) $k,
						'value' => (string) $x,
					);
				}
			}
			$label = FLXK_Val::str( $label );
			$out[] = array(
				'key'   => $key,
				'label' => 'image' === $kind ? self::without_hint( $label ) : $label,
				'kind'  => $kind,
				'value' => FLXK_Val::str( $v ),
				'items' => $items,
				'image' => 'image' === $kind && FLXK_Val::int( $v ) ? self::attachment( FLXK_Val::int( $v ) )['image'] : '',
			);
		}
		return $out;
	}

	private static function field_kind( string $key ): string {
		$kinds = array(
			'colors'     => 'colors',
			'social'     => 'links',
			'logo'       => 'image',
			'logo_light' => 'image',
			'icon'       => 'image',
			'about'      => 'textarea',
			'address'    => 'textarea',
		);
		return $kinds[ $key ] ?? 'text';
	}

	/**
	 * Saves the profile fields that were sent. A field that did not change keeps its stored value and type (a preset
	 * compares them), and entries this form does not know are left alone.
	 *
	 * @param list<array{key:string,value:string|null,items:list<array{key:string,value:string}>|null}> $fields Changed fields.
	 * @return true|WP_Error
	 */
	public static function save_profile( array $fields ) {
		$cur   = FLXK_Val::arr( flxk_profile_all() );
		$known = FLXK_Val::arr( flxk_profile_fields() );
		foreach ( $fields as $f ) {
			$key = $f['key'];
			if ( ! isset( $known[ $key ] ) ) {
				return self::error( 'profile', __( 'Unknown field.', 'flx-setup' ), 'INVALID_INPUT', $key );
			}
			$kind = self::field_kind( $key );
			if ( 'colors' === $kind || 'links' === $kind ) {
				$old = FLXK_Val::arr( $cur[ $key ] ?? array() );
				$map = array_filter( $old, static fn( $x ): bool => ! is_scalar( $x ) );
				foreach ( $f['items'] ?? array() as $item ) {
					$name  = sanitize_key( $item['key'] );
					$value = trim( $item['value'] );
					if ( '' === $name || '' === $value ) {
						continue;
					}
					if ( FLXK_Val::str( $old[ $name ] ?? '' ) === $value ) {
						$map[ $name ] = $old[ $name ];
						continue;
					}
					$clean = FLXK_Val::str( 'colors' === $kind ? sanitize_hex_color( $value ) : esc_url_raw( $value ) );
					if ( '' === $clean ) {
						/* translators: %s: name of the colour or network */
						$message = 'colors' === $kind ? __( '%s: write the colour as #RRGGBB.', 'flx-setup' ) : __( '%s: this is not a valid address.', 'flx-setup' );
						return self::error( 'profile', sprintf( $message, $item['key'] ), 'INVALID_INPUT', $key );
					}
					$map[ $name ] = $clean;
				}
				$cur[ $key ] = $map;
				continue;
			}
			$value = $f['value'] ?? '';
			if ( FLXK_Val::str( $cur[ $key ] ?? '' ) === $value ) {
				continue;
			}
			if ( 'image' === $kind ) {
				$id = absint( $value );
				if ( $id && 'attachment' !== get_post_type( $id ) ) {
					return self::error( 'profile', __( 'Choose an image from the media library.', 'flx-setup' ), 'INVALID_INPUT', $key );
				}
				$cur[ $key ] = $id;
			} else {
				$cur[ $key ] = 'textarea' === $kind ? sanitize_textarea_field( $value ) : sanitize_text_field( $value );
			}
		}
		update_option( 'flx_profile', $cur );
		flxk_log(
			array(
				'preset' => FLXK_SITE,
				'kind'   => 'profile',
				'title'  => __( 'Organisation profile edited in the admin', 'flx-setup' ),
			)
		);
		return true;
	}

	/* ---------- History ---------- */

	/**
	 * A page of the history, newest first.
	 *
	 * @return array{rows:list<array<string,mixed>>,total:int,page:int,pages:int}
	 */
	public static function history( int $page ): array {
		$all   = FLXK_Val::rows( flxk_history() );
		$pages = max( 1, (int) ceil( count( $all ) / self::HISTORY_PAGE ) );
		$page  = min( max( 1, $page ), $pages );
		$rows  = array();
		foreach ( array_slice( $all, ( $page - 1 ) * self::HISTORY_PAGE, self::HISTORY_PAGE ) as $e ) {
			$kind   = FLXK_Val::str( $e['kind'] ?? '' );
			$run    = FLXK_Val::str( $e['run'] ?? '' );
			$counts = array();
			foreach ( FLXK_Val::arr( $e['counts'] ?? array() ) as $status => $n ) {
				$counts[] = array(
					'status' => $status,
					'label'  => 'restored' === $status ? __( 'Restored', 'flx-setup' ) : FLXK_Val::str( flxk_status_label( $status, true ) ),
					'count'  => FLXK_Val::int( $n ),
				);
			}
			$rows[] = array(
				'at'      => self::when( FLXK_Val::str( $e['at'] ?? '' ) ),
				'kind'    => $kind,
				'action'  => self::kind_label( $kind ),
				'title'   => FLXK_Val::str( $e['title'] ?? '' ),
				'preset'  => FLXK_Val::str( flxk_preset_label( FLXK_Val::str( $e['preset'] ?? '' ) ) ),
				'source'  => self::source_name( FLXK_Val::str( $e['source'] ?? '', 'panel' ) ),
				'user'    => self::user_name( FLXK_Val::int( $e['user'] ?? 0 ) ),
				'counts'  => $counts,
				'run'     => $run,
				'canUndo' => '' !== $run && in_array( $kind, self::UNDOABLE, true ) && null !== flxk_run( $run ),
			);
		}
		return array(
			'rows'  => $rows,
			'total' => count( $all ),
			'page'  => $page,
			'pages' => $pages,
		);
	}

	private static function kind_label( string $kind ): string {
		$kinds = array(
			'base'      => __( 'Preset', 'flx-setup' ),
			'migration' => __( 'Update', 'flx-setup' ),
			'sync'      => __( 'Sync', 'flx-setup' ),
			'patch'     => __( 'Patch', 'flx-setup' ),
			'revert'    => __( 'Undo', 'flx-setup' ),
			'remove'    => __( 'Removal', 'flx-setup' ),
			'skip'      => __( 'Skipped', 'flx-setup' ),
			'profile'   => __( 'Profile', 'flx-setup' ),
		);
		return $kinds[ $kind ] ?? $kind;
	}

	/* ---------- Export, import, MCP ---------- */

	/**
	 * Parts an export can hold: key => label. Pages are a separate choice (off by default).
	 *
	 * @return array<string,string>
	 */
	public static function export_sections(): array {
		return array(
			'profile'  => __( 'Organisation profile', 'flx-setup' ),
			'wp'       => __( 'WordPress settings', 'flx-setup' ),
			'settings' => __( 'Plugin settings', 'flx-setup' ),
			'theme'    => __( 'Styles, templates and parts', 'flx-setup' ),
			'content'  => __( 'Menus', 'flx-setup' ),
			'media'    => __( 'Logo and site icon', 'flx-setup' ),
		);
	}

	/** Signed download address of this user; the screen adds sections[] and pages. */
	public static function export_url(): string {
		return add_query_arg(
			array(
				'action'   => 'flxk_export',
				'_wpnonce' => wp_create_nonce( 'flxk_export' ),
			),
			admin_url( 'admin-post.php' )
		);
	}

	/**
	 * Export parts, the signed download address and the MCP setting.
	 *
	 * @return array{sections:list<array{key:string,label:string}>,exportUrl:string,mcpDirect:bool}
	 */
	public static function tools(): array {
		$sections = array();
		foreach ( self::export_sections() as $key => $label ) {
			$sections[] = array(
				'key'   => $key,
				'label' => $label,
			);
		}
		return array(
			'sections'  => $sections,
			'exportUrl' => self::export_url(),
			'mcpDirect' => FLXK_Val::bool( FLXK_Val::arr( flxk_settings() )['mcp_direct'] ?? 0 ),
		);
	}

	/**
	 * Stores a preset from JSON (uploads/flx-setup/<id>/preset.json). It is not applied.
	 *
	 * @return array{id:string,message:string}|WP_Error
	 */
	public static function import( string $raw ) {
		$data = flxk_load_json( $raw );
		if ( ! $data instanceof WP_Error && str_contains( $raw, '"$file"' ) ) {
			$data = new WP_Error( 'file', __( 'An imported preset cannot contain "$file" references; write bodies inline or install the preset as a plugin.', 'flx-setup' ) );
		}
		if ( ! $data instanceof WP_Error ) {
			$ok   = flxk_validate( FLXK_Val::arr( $data ) );
			$data = $ok instanceof WP_Error ? $ok : $data;
		}
		if ( $data instanceof WP_Error ) {
			return self::error( 'import', $data->get_error_message(), 'INVALID_INPUT', 'json' );
		}
		$data = FLXK_Val::arr( $data );
		$id   = FLXK_Val::str( $data['id'] ?? '' ); // flxk_validate() allows a-z, 0-9, - and _ only.
		$root = FLXK_Val::str( flxk_upload_dir() );
		$dir  = $root . $id . '/';
		wp_mkdir_p( $dir );
		if ( false === file_put_contents( $dir . 'preset.json', self::json( $data ) ) ) { // phpcs:ignore WordPress.WP.AlternativeFunctions
			return self::error( 'import', __( 'The preset could not be saved: the uploads folder is not writable.', 'flx-setup' ), 'CONFLICT', '' );
		}
		if ( ! file_exists( $root . 'index.php' ) ) {
			file_put_contents( $root . 'index.php', "<?php\n// Silence is golden.\n" ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
		flx_private_dir( $root );
		return array(
			'id'      => $id,
			/* translators: %s: preset name */
			'message' => sprintf( __( '"%s" imported. You can preview and apply it.', 'flx-setup' ), FLXK_Val::str( $data['name'] ?? '', $id ) ),
		);
	}

	/** Whether outside MCP clients may apply patches without approval. */
	public static function save_settings( bool $mcp_direct ): void {
		update_option( 'flxk_settings', array( 'mcp_direct' => $mcp_direct ? 1 : 0 ) + FLXK_Val::arr( get_option( 'flxk_settings', array() ) ), false );
	}

	private static function error( string $code, string $message, string $graphql_code, string $field ): WP_Error {
		$data = array( 'graphql_code' => $graphql_code );
		if ( '' !== $field ) {
			$data['field'] = $field;
		}
		return new WP_Error( $code, $message, $data );
	}
}
