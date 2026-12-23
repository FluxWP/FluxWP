<?php
/**
 * Mailbox: received and sent email, drafts (AI drafts too) and layouts. The Mailbox screen (GraphQL), REST and
 * the AI tools use this class. The IMAP work stays in includes/mailbox/.
 *
 * @package flx-mail
 */

defined( 'ABSPATH' ) || exit;

require_once dirname( __DIR__ ) . '/mailbox/ai.php';
require_once dirname( __DIR__ ) . '/mailbox/compose.php';
require_once dirname( __DIR__ ) . '/mailbox/layouts.php';
require_once dirname( __DIR__ ) . '/mailbox/rest.php';
require_once dirname( __DIR__ ) . '/mailbox/store.php';
require_once dirname( __DIR__ ) . '/mailbox/sync.php';

/**
 * Flux Mail mailbox.
 *
 * @phpstan-type FlxiMailboxStatus array{enabled: bool, unread: int, review: int, drafts: int, lastSyncAt: int, error: string|null, more: bool, ai: bool, address: string}
 * @phpstan-type FlxiMailboxRow array{databaseId: int, folder: string, imported: bool, from: string, fromName: string, fromEmail: string, to: string, subject: string, snippet: string, at: string, date: string, read: bool, starred: bool, system: bool, replied: bool, files: int}
 * @phpstan-type FlxiMailboxFile array{name: string, size: string, type: string, url: string}
 * @phpstan-type FlxiMailboxDetail array{message: FlxiMailboxRow, cc: string, replyTo: string, html: string, files: list<FlxiMailboxFile>, thread: list<FlxiMailboxRow>, logUrl: string|null}
 * @phpstan-type FlxiDraftNode array{databaseId: int, replyToId: int, mode: string, to: string, cc: string, subject: string, body: string, layout: string, status: string, statusLabel: string, ai: bool, note: string|null, error: string|null, at: string, date: string}
 * @phpstan-type FlxiLayoutNode array{id: string, name: string, description: string, base: string, builtin: bool, partnerName: string, partnerLogo: string, partnerUrl: string, accent: string, heading: string, subject: string, body: string}
 */
class FLXI_Mailbox_Service {

	/** Messages marked in one request at most. */
	private const MARK_MAX = 100;

	/** @return FlxiMailboxStatus */
	public static function status(): array {
		$st   = flxi_arr( flxi_mailbox_state() );
		$more = false;
		foreach ( flxi_arr( $st['folders'] ?? array() ) as $folder ) {
			$more = $more || ! empty( flxi_arr( $folder )['backfill'] );
		}
		$error = flxi_str( $st['error'] ?? '' );
		return array(
			'enabled'    => (bool) flxi_mailbox_enabled(),
			'unread'     => flxi_int( flxi_mailbox_unread_count() ),
			'review'     => flxi_int( flxi_drafts_count( 'review' ) ),
			'drafts'     => flxi_int( flxi_drafts_count( 'draft' ) ) + flxi_int( flxi_drafts_count( 'failed' ) ),
			'lastSyncAt' => flxi_int( $st['last_ok'] ?? 0 ),
			'error'      => '' !== $error ? $error : null,
			'more'       => $more,
			'ai'         => (bool) flxi_mailbox_ai_ready(),
			'address'    => flxi_str( flxi_setting( 'from_email' ) ),
		);
	}

	/* ------------------------------------------------------------------ */
	/* Messages                                                            */
	/* ------------------------------------------------------------------ */

	/**
	 * Received or sent email, newest first.
	 *
	 * @param array{folder: string, search: string, system: bool, unread: bool} $filter Filter.
	 * @return array{items: list<FlxiMailboxRow>, total: int}
	 */
	public static function page( array $filter, int $offset, int $limit ): array {
		$r = flxi_arr( flxi_mailbox_query( array_merge( $filter, array( 'offset' => $offset, 'limit' => $limit ) ) ) );
		return array(
			'items' => array_map( array( self::class, 'row' ), flxi_rows( $r['rows'] ?? array() ) ),
			'total' => flxi_int( $r['total'] ?? 0 ),
		);
	}

	/**
	 * One email with its body and conversation. Reading it here does not mark it as read.
	 *
	 * @return FlxiMailboxDetail|null
	 */
	public static function message( int $id ): ?array {
		$m = flxi_arr( flxi_mailbox_get( $id ) );
		if ( ! $m ) {
			return null;
		}
		list( $html, $files ) = self::content( $m );
		$thread = array();
		$key    = flxi_str( $m['thread_key'] ?? '' );
		if ( '' !== $key ) {
			$rows   = flxi_arr( flxi_mailbox_query( array( 'folder' => 'all', 'thread' => $key, 'system' => 1, 'limit' => 30 ) ) );
			$thread = array_map( array( self::class, 'row' ), flxi_rows( $rows['rows'] ?? array() ) );
		}
		return array(
			'message' => self::row( $m ),
			'cc'      => flxi_str( $m['cc_list'] ?? '' ),
			'replyTo' => flxi_str( $m['reply_to'] ?? '' ),
			'html'    => $html,
			'files'   => $files,
			'thread'  => count( $thread ) > 1 ? $thread : array(),
			'logUrl'  => flxi_int( $m['log_id'] ?? 0 ) ? flxi_str( flxi_admin_url( 'flxi-kayitlar', array( 's' => rawurlencode( flxi_str( $m['subject'] ?? '' ) ) ) ) ) : null,
		);
	}

	/**
	 * Body HTML with inline images pointing to the attachment address, and the files to offer.
	 *
	 * @param array<string,mixed> $m Mail row.
	 * @return array{0: string, 1: list<FlxiMailboxFile>}
	 */
	public static function content( array $m ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$html = flxi_str( $m['body_html'] ?? '' );
		$log  = flxi_int( $m['log_id'] ?? 0 );
		if ( '' === $html && $log ) {
			$html = flxi_str( $wpdb->get_var( $wpdb->prepare( 'SELECT body FROM ' . flxi_table( 'log' ) . ' WHERE id = %d', $log ) ) ); // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
			if ( '' === $html ) {
				$html = '<p style="font-family:sans-serif;color:#667">' . esc_html__( 'Content was not stored (Settings › Log › content logging is off).', 'flx-mail' ) . '</p>';
			}
		}
		if ( '' === $html ) {
			$html = '<div style="font-family:sans-serif;font-size:14px;line-height:1.6;white-space:pre-wrap">' . make_clickable( esc_html( flxi_str( $m['body_text'] ?? '' ) ) ) . '</div>';
		}
		$nonce = wp_create_nonce( 'wp_rest' );
		$files = array();
		foreach ( flxi_rows( $m['attachments'] ?? array() ) as $a ) {
			$url = add_query_arg(
				array( 'section' => rawurlencode( flxi_str( $a['section'] ?? '' ) ), '_wpnonce' => $nonce ),
				rest_url( 'flxi/v1/mailbox/item/' . flxi_int( $m['id'] ?? 0 ) . '/attachment' )
			);
			$cid = flxi_str( $a['cid'] ?? '' );
			if ( '' !== $cid ) {
				$html = str_ireplace( 'cid:' . $cid, esc_url( $url . '&inline=1' ), $html );
			}
			if ( empty( $a['inline'] ) ) {
				$files[] = array(
					'name' => flxi_str( $a['name'] ?? '' ),
					'size' => (string) size_format( flxi_int( $a['size'] ?? 0 ) ),
					'type' => flxi_str( $a['type'] ?? '' ),
					'url'  => $url,
				);
			}
		}
		return array( $html, $files );
	}

	/**
	 * Marks messages; the IMAP server hears it at the next sync.
	 *
	 * @param list<int> $ids   Message ids.
	 * @param string    $field is_read or is_starred.
	 * @return int|WP_Error Number of messages changed.
	 */
	public static function mark( array $ids, string $field, bool $value ) {
		$ids = array_slice( array_values( array_unique( $ids ) ), 0, self::MARK_MAX );
		if ( ! in_array( $field, array( 'is_read', 'is_starred' ), true ) || ! $ids ) {
			return new WP_Error( 'flxi_bad', __( 'The action could not be completed.', 'flx-mail' ), array( 'status' => 400, 'field' => 'ids' ) );
		}
		$n = 0;
		foreach ( $ids as $id ) {
			$n += flxi_mailbox_mark( $id, $field, $value ) ? 1 : 0;
		}
		return $n ? $n : self::missing();
	}

	/**
	 * Fetches new mail for up to 20 seconds.
	 *
	 * @return array{added: int, more: bool, error: string|null}
	 */
	public static function sync(): array {
		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 60 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		}
		$r     = flxi_arr( flxi_mailbox_sync( 20 ) );
		$error = flxi_str( $r['error'] ?? '' );
		return array( 'added' => flxi_int( $r['new'] ?? 0 ), 'more' => ! empty( $r['more'] ), 'error' => '' !== $error ? $error : null );
	}

	/**
	 * @param array<string,mixed> $r Mail row.
	 * @return FlxiMailboxRow
	 */
	private static function row( array $r ): array {
		$list = $r['attachments'] ?? array();
		$list = flxi_rows( is_string( $list ) ? json_decode( $list, true ) : $list );
		$at   = flxi_str( $r['mail_date'] ?? '' );
		$name = flxi_str( $r['from_name'] ?? '' );
		$mail = flxi_str( $r['from_email'] ?? '' );
		$subj = flxi_str( $r['subject'] ?? '' );
		return array(
			'databaseId' => flxi_int( $r['id'] ?? 0 ),
			'folder'     => 'sent' === ( $r['folder'] ?? '' ) ? 'sent' : 'inbox',
			'imported'   => 'imap' === ( $r['source'] ?? '' ),
			'from'       => '' !== $name ? $name : $mail,
			'fromName'   => $name,
			'fromEmail'  => $mail,
			'to'         => flxi_str( $r['to_list'] ?? '' ),
			'subject'    => '' !== $subj ? $subj : __( '(no subject)', 'flx-mail' ),
			'snippet'    => flxi_str( $r['snippet'] ?? '' ),
			'at'         => $at,
			'date'       => flxi_str( flxi_mailbox_date( $at ) ),
			'read'       => (bool) flxi_int( $r['is_read'] ?? 0 ),
			'starred'    => (bool) flxi_int( $r['is_starred'] ?? 0 ),
			'system'     => (bool) flxi_int( $r['is_system'] ?? 0 ),
			'replied'    => (bool) flxi_int( $r['replied'] ?? 0 ),
			'files'      => count( array_filter( $list, static fn( array $a ): bool => empty( $a['inline'] ) ) ),
		);
	}

	private static function missing(): WP_Error {
		return new WP_Error( 'flxi_404', __( 'Email not found.', 'flx-mail' ), array( 'status' => 404 ) );
	}

	/* ------------------------------------------------------------------ */
	/* Drafts                                                              */
	/* ------------------------------------------------------------------ */

	/**
	 * Drafts, last changed first.
	 *
	 * @param string $status review, sent, failed, draft (failed ones too) or '' for everything not sent.
	 * @return array{items: list<FlxiDraftNode>, total: int}
	 */
	public static function drafts( string $status, int $offset, int $limit ): array {
		/** @var wpdb $wpdb */
		global $wpdb;
		$t  = flxi_table( 'drafts' );
		$in = array(
			'review' => "'review'",
			'sent'   => "'sent'",
			'failed' => "'failed'",
			'draft'  => "'draft','failed'",
		)[ $status ] ?? "'draft','review','failed'";
		$rows = flxi_rows( $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $t WHERE status IN ($in) ORDER BY updated_at DESC, id DESC LIMIT %d OFFSET %d", $limit, $offset ), ARRAY_A ) ); // phpcs:ignore WordPress.DB.PreparedSQL -- @phpstan-ignore argument.type
		return array(
			'items' => array_map( array( self::class, 'draft_node' ), $rows ),
			'total' => flxi_int( $wpdb->get_var( "SELECT COUNT(*) FROM $t WHERE status IN ($in)" ) ), // phpcs:ignore WordPress.DB
		);
	}

	/** @return FlxiDraftNode|null */
	public static function draft( int $id ): ?array {
		$d = flxi_arr( flxi_draft_get( $id ) );
		return $d ? self::draft_node( $d ) : null;
	}

	/**
	 * The email a draft answers.
	 *
	 * @return array{databaseId: int, subject: string, from: string}|null
	 */
	public static function draft_origin( int $mail_id ): ?array {
		$m = $mail_id ? flxi_arr( flxi_mailbox_get( $mail_id ) ) : array();
		if ( ! $m ) {
			return null;
		}
		$name = flxi_str( $m['from_name'] ?? '' );
		return array(
			'databaseId' => $mail_id,
			'subject'    => flxi_str( $m['subject'] ?? '' ),
			'from'       => '' !== $name ? $name : flxi_str( $m['from_email'] ?? '' ),
		);
	}

	/**
	 * A new empty or filled draft.
	 *
	 * @param array<string,string> $fields to_list, cc_list, subject, body, layout.
	 * @return FlxiDraftNode|WP_Error
	 */
	public static function draft_create( array $fields ) {
		$id = flxi_int( flxi_draft_save( array_merge( array( 'layout' => 'kurumsal' ), $fields, array( 'mode' => 'new', 'status' => 'draft' ) ) ) );
		return self::saved( $id );
	}

	/**
	 * Saves a draft that was not sent. A failed one becomes a draft again; an AI draft waits for approval until it is sent.
	 *
	 * @param array<string,string> $fields to_list, cc_list, subject, body, layout.
	 * @return FlxiDraftNode|WP_Error
	 */
	public static function draft_save( int $id, array $fields ) {
		$cur = flxi_arr( flxi_draft_get( $id ) );
		if ( ! $cur || 'sent' === ( $cur['status'] ?? '' ) ) {
			return new WP_Error( 'flxi_404', __( 'Draft not found or already sent.', 'flx-mail' ), array( 'status' => 404 ) );
		}
		if ( 'failed' === ( $cur['status'] ?? '' ) ) {
			$fields['status'] = 'draft';
			$fields['error']  = '';
		}
		flxi_draft_save( $fields, $id );
		return self::saved( $id );
	}

	public static function draft_delete( int $id ): void {
		flxi_draft_delete( $id );
	}

	/**
	 * Saves the fields and sends. One draft is sent once, however often it is asked.
	 *
	 * @param array<string,string> $fields to_list, cc_list, subject, body, layout.
	 * @return int|WP_Error Id of the sent email.
	 */
	public static function draft_send( int $id, array $fields = array() ) {
		$cur = flxi_arr( flxi_draft_get( $id ) );
		if ( ! $cur ) {
			return new WP_Error( 'flxi_404', __( 'Draft not found.', 'flx-mail' ), array( 'status' => 404 ) );
		}
		if ( 'sent' === ( $cur['status'] ?? '' ) ) {
			return new WP_Error( 'flxi_sent', __( 'This draft was already sent.', 'flx-mail' ), array( 'status' => 409 ) );
		}
		if ( $fields ) {
			flxi_draft_save( $fields, $id );
		}
		$r = flxi_arr( flxi_draft_send( $id ) );
		if ( empty( $r['ok'] ) ) {
			$error = flxi_str( $r['error'] ?? '' );
			return new WP_Error( 'flxi_send', '' !== $error ? $error : __( 'Could not send.', 'flx-mail' ), array( 'status' => empty( $r['busy'] ) ? 400 : 409, 'field' => flxi_str( $r['field'] ?? '' ) ) );
		}
		return flxi_int( $r['mail_id'] ?? 0 );
	}

	/**
	 * Starts an answer or a forward. Nothing is sent.
	 *
	 * @param string $mode reply, replyall or forward.
	 * @return FlxiDraftNode|WP_Error
	 */
	public static function reply( int $mail_id, string $mode ) {
		$id = flxi_int( flxi_mailbox_start_reply( $mail_id, in_array( $mode, array( 'reply', 'replyall', 'forward' ), true ) ? $mode : 'reply' ) );
		return $id ? self::saved( $id ) : self::missing();
	}

	/**
	 * Answers and sends in one step (the app).
	 *
	 * @return int|WP_Error Id of the sent email.
	 */
	public static function send_reply( int $mail_id, string $body ) {
		$body = trim( $body );
		if ( '' === $body ) {
			return new WP_Error( 'flxi_body', __( 'The reply cannot be empty.', 'flx-mail' ), array( 'status' => 400, 'field' => 'body' ) );
		}
		$id = flxi_int( flxi_mailbox_start_reply( $mail_id, 'reply', array( 'body' => wp_kses_post( $body ) ) ) );
		return $id ? self::draft_send( $id ) : self::missing();
	}

	/**
	 * The email as it will be sent, or a layout that is not saved yet.
	 *
	 * @param array<string,string>      $fields      subject, body, layout.
	 * @param array<string,string>|null $layout_data Unsaved layout (flxi_layout_save keys).
	 */
	public static function preview( array $fields, int $reply_to_id = 0, string $mode = 'new', ?array $layout_data = null ): string {
		$d   = array_merge( $fields, array( 'reply_to_id' => $reply_to_id, 'mode' => $mode ) );
		$add = null;
		if ( $layout_data ) {
			$add = static function ( $all ) use ( $layout_data ): array {
				$all             = is_array( $all ) ? $all : array();
				$all['lpreview'] = $layout_data;
				return $all;
			};
			add_filter( 'option_flxi_layouts', $add );
			add_filter( 'default_option_flxi_layouts', $add );
			$d['layout'] = 'lpreview';
			$d['body']   = '' !== flxi_str( $d['body'] ?? '' ) ? flxi_str( $d['body'] ?? '' ) : wp_kses_post( $layout_data['body'] ?? '' );
			$d['subject'] = '' !== flxi_str( $d['subject'] ?? '' ) ? flxi_str( $d['subject'] ?? '' ) : ( $layout_data['subject'] ?? '' );
		}
		$html = flxi_str( flxi_draft_html( $d ) );
		if ( $add ) {
			remove_filter( 'option_flxi_layouts', $add );
			remove_filter( 'default_option_flxi_layouts', $add );
		}
		return $html;
	}

	/**
	 * Lets the AI write: an answer to an email, a new email, or a better version of a draft. Nothing is sent.
	 *
	 * @param array<string,string> $fields What the open draft holds now (to_list, subject, body, layout).
	 * @return FlxiDraftNode|WP_Error
	 */
	public static function ai( string $instruction, int $draft_id = 0, int $mail_id = 0, string $mode = 'reply', array $fields = array() ) {
		if ( function_exists( 'set_time_limit' ) ) {
			@set_time_limit( 60 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors
		}
		$instruction = sanitize_textarea_field( $instruction );
		if ( $draft_id ) {
			$cur = flxi_arr( flxi_draft_get( $draft_id ) );
			if ( ! $cur || 'sent' === ( $cur['status'] ?? '' ) ) {
				return new WP_Error( 'flxi_404', __( 'Draft not found or already sent.', 'flx-mail' ), array( 'status' => 404 ) );
			}
			$body    = $fields['body'] ?? flxi_str( $cur['body'] ?? '' );
			$subject = $fields['subject'] ?? flxi_str( $cur['subject'] ?? '' );
			$reply   = flxi_int( $cur['reply_to_id'] ?? 0 );
			$w       = flxi_mailbox_ai_write(
				array(
					'mail_id'     => $reply,
					'instruction' => $instruction,
					'current'     => '' !== trim( wp_strip_all_tags( $body ) ) ? $body : '',
					'subject'     => $subject,
					'to'          => $fields['to_list'] ?? flxi_str( $cur['to_list'] ?? '' ),
				)
			);
			if ( is_wp_error( $w ) ) {
				return self::ai_error( $w );
			}
			$w   = flxi_arr( $w );
			$upd = array_merge( $fields, array( 'body' => flxi_str( $w['body'] ?? '' ), 'origin' => 'ai' ) );
			if ( ! $reply && '' === trim( $subject ) && '' !== flxi_str( $w['subject'] ?? '' ) ) {
				$upd['subject'] = flxi_str( $w['subject'] ?? '' );
			}
			flxi_draft_save( $upd, $draft_id );
			return self::saved( $draft_id );
		}
		if ( $mail_id ) {
			$id = flxi_mailbox_ai_reply_draft( $mail_id, $instruction, 'replyall' === $mode ? 'replyall' : 'reply' );
			if ( ! is_wp_error( $id ) && ! $id ) {
				return self::missing();
			}
		} else {
			$to = $fields['to_list'] ?? '';
			$w  = flxi_mailbox_ai_write( array( 'instruction' => $instruction, 'to' => $to ) );
			$id = $w;
			if ( ! is_wp_error( $w ) ) {
				$w  = flxi_arr( $w );
				$id = flxi_draft_save(
					array(
						'mode'    => 'new',
						'to_list' => $to,
						'subject' => flxi_str( $w['subject'] ?? '' ),
						'body'    => flxi_str( $w['body'] ?? '' ),
						'layout'  => $fields['layout'] ?? 'kurumsal',
						'status'  => 'review',
						'origin'  => 'ai',
						'note'    => mb_substr( $instruction, 0, 500 ),
					)
				);
			}
		}
		return is_wp_error( $id ) ? self::ai_error( $id ) : self::saved( flxi_int( $id ) );
	}

	private static function ai_error( WP_Error $e ): WP_Error {
		return new WP_Error( 'flxi_ai', $e->get_error_message(), array( 'status' => 400, 'field' => 'instruction' ) );
	}

	/** @return FlxiDraftNode|WP_Error */
	private static function saved( int $id ) {
		$d = $id ? self::draft( $id ) : null;
		return $d ?? new WP_Error( 'flxi_db', __( 'The action could not be completed.', 'flx-mail' ), array( 'status' => 500 ) );
	}

	/**
	 * @param array<string,mixed> $d Draft row.
	 * @return FlxiDraftNode
	 */
	private static function draft_node( array $d ): array {
		$status = flxi_str( $d['status'] ?? '' );
		$note   = flxi_str( $d['note'] ?? '' );
		$error  = flxi_str( $d['error'] ?? '' );
		$at     = flxi_str( $d['updated_at'] ?? '' );
		return array(
			'databaseId'  => flxi_int( $d['id'] ?? 0 ),
			'replyToId'   => flxi_int( $d['reply_to_id'] ?? 0 ),
			'mode'        => flxi_str( $d['mode'] ?? '' ),
			'to'          => flxi_str( $d['to_list'] ?? '' ),
			'cc'          => flxi_str( $d['cc_list'] ?? '' ),
			'subject'     => flxi_str( $d['subject'] ?? '' ),
			'body'        => flxi_str( $d['body'] ?? '' ),
			'layout'      => flxi_str( $d['layout'] ?? '' ),
			'status'      => $status,
			'statusLabel' => flxi_str( flxi_arr( flxi_draft_statuses() )[ $status ] ?? $status ),
			'ai'          => 'ai' === ( $d['origin'] ?? '' ),
			'note'        => '' !== $note ? $note : null,
			'error'       => '' !== $error ? $error : null,
			'at'          => $at,
			'date'        => flxi_str( flxi_mailbox_date( $at ) ),
		);
	}

	/* ------------------------------------------------------------------ */
	/* Layouts                                                             */
	/* ------------------------------------------------------------------ */

	/**
	 * Built-in and own layouts.
	 *
	 * @return array{items: list<FlxiLayoutNode>, total: int}
	 */
	public static function layouts( int $offset, int $limit ): array {
		$out = array();
		foreach ( flxi_arr( flxi_layouts() ) as $id => $l ) {
			$out[] = self::layout_node( $id, flxi_arr( $l ) );
		}
		return array( 'items' => array_slice( $out, $offset, $limit ), 'total' => count( $out ) );
	}

	/**
	 * Adds a layout, or changes one. The built-in ones cannot be changed.
	 *
	 * @param array<string,string> $data flxi_layout_save keys.
	 * @return FlxiLayoutNode|WP_Error
	 */
	public static function layout_save( string $id, array $data ) {
		if ( '' !== $id && ! isset( flxi_arr( flxi_custom_layouts() )[ $id ] ) ) {
			return new WP_Error( 'flxi_404', __( 'Layout not found.', 'flx-mail' ), array( 'status' => 404, 'field' => 'id' ) );
		}
		$id = flxi_str( flxi_layout_save( $data, $id ) );
		return self::layout_node( $id, flxi_arr( flxi_arr( flxi_layouts() )[ $id ] ?? array() ) );
	}

	public static function layout_delete( string $id ): void {
		flxi_layout_delete( $id );
	}

	/**
	 * @param array<string,mixed> $l Layout.
	 * @return FlxiLayoutNode
	 */
	private static function layout_node( string $id, array $l ): array {
		return array(
			'id'          => $id,
			'name'        => flxi_str( $l['name'] ?? '' ),
			'description' => flxi_str( $l['desc'] ?? '' ),
			'base'        => 'sade' === ( $l['base'] ?? '' ) ? 'sade' : 'kurumsal',
			'builtin'     => ! empty( $l['builtin'] ),
			'partnerName' => flxi_str( $l['partner_name'] ?? '' ),
			'partnerLogo' => flxi_str( $l['partner_logo'] ?? '' ),
			'partnerUrl'  => flxi_str( $l['partner_url'] ?? '' ),
			'accent'      => flxi_str( $l['accent'] ?? '' ),
			'heading'     => flxi_str( $l['heading'] ?? '' ),
			'subject'     => flxi_str( $l['subject'] ?? '' ),
			'body'        => flxi_str( $l['body'] ?? '' ),
		);
	}
}
