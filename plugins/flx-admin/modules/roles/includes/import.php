<?php
/**
 * Users in Excel (1.10.0): download the users as an Excel file, download an empty template, and add or update many
 * users from an Excel (.xlsx) or CSV file.
 *
 * The Users screen talks to four REST routes (flx-roles/v1):
 *  - GET  users/export          the filtered users as .xlsx (base64 in JSON, so it also works in the FluxWP app)
 *  - GET  users/template        empty template with a Help sheet (columns, roles, organizations)
 *  - POST users/import/preview  file (or token of an earlier upload) + options: reads the file, matches every row to a
 *                               user, checks conflicts and returns the plan; nothing is written
 *  - POST users/import/apply    token + offset: writes the planned rows in small steps (a shared host stops a long request)
 *
 * Matching an existing user: ID column, then e-mail, then WhatsApp number, then username. A row whose e-mail, number
 * or IBAN belongs to someone else is an error. Organizations match by name, ignoring case and Turkish letters
 * (Dernek = dernek = DERNEK, İş = is); an unknown name is created. An IBAN may belong to one user only. Empty cells
 * of an existing user's row leave the saved value as it is.
 *
 * @flx-lazy rest_api_init
 * @package flx-roles
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/people.php';
require_once __DIR__ . '/phone.php';

const FLXR_XL_MAX   = 5000;
const FLXR_XL_STEP  = 40;
const FLXR_XL_BYTES = 10485760;

add_action( 'rest_api_init', 'flxr_xl_register' );

function flxr_xl_register(): void {
	$ns = 'flx-roles/v1';
	register_rest_route(
		$ns,
		'/users/export',
		array(
			'methods'             => 'GET',
			'callback'            => 'flxr_xl_rest_export',
			'permission_callback' => 'flxr_xl_can_export',
		)
	);
	register_rest_route(
		$ns,
		'/users/template',
		array(
			'methods'             => 'GET',
			'callback'            => 'flxr_xl_rest_template',
			'permission_callback' => 'flxr_xl_can_import',
		)
	);
	register_rest_route(
		$ns,
		'/users/import/preview',
		array(
			'methods'             => 'POST',
			'callback'            => 'flxr_xl_rest_preview',
			'permission_callback' => 'flxr_xl_can_import',
		)
	);
	register_rest_route(
		$ns,
		'/users/import/apply',
		array(
			'methods'             => 'POST',
			'callback'            => 'flxr_xl_rest_apply',
			'permission_callback' => 'flxr_xl_can_import',
		)
	);
}

function flxr_xl_can_export(): bool {
	return current_user_can( 'manage_options' ) && current_user_can( 'list_users' );
}

function flxr_xl_can_import(): bool {
	return current_user_can( 'manage_options' ) && current_user_can( 'promote_users' ) && current_user_can( 'create_users' );
}

/* ------------------------------------------------------------------ columns */

/**
 * Columns: key => [ title, width, aliases (any language; matched without case, spaces and Turkish letters), kind ].
 * kind: '' (in the file both ways), 'out' (written only), 'in' (read only).
 *
 * @return array<string,array{0:string,1:int,2:list<string>,3:string}>
 */
function flxr_xl_cols(): array {
	return array(
		'id'         => array( 'ID', 8, array( 'id', 'user id', 'kullanici id', 'kullanici no' ), '' ),
		'name'       => array( __( 'Full name', 'flx-roles' ), 24, array( 'full name', 'name', 'ad soyad', 'adi soyadi', 'isim', 'isim soyisim', 'ad soyadi' ), 'in' ),
		'first_name' => array( __( 'First name', 'flx-roles' ), 16, array( 'first name', 'given name', 'ad', 'adi' ), '' ),
		'last_name'  => array( __( 'Last name', 'flx-roles' ), 16, array( 'last name', 'surname', 'family name', 'soyad', 'soyadi' ), '' ),
		'email'      => array( __( 'E-mail', 'flx-roles' ), 28, array( 'email', 'e mail', 'e posta', 'eposta', 'mail' ), '' ),
		'phone'      => array( __( 'WhatsApp number', 'flx-roles' ), 18, array( 'whatsapp', 'whatsapp number', 'whatsapp numarasi', 'phone', 'telefon', 'tel', 'gsm', 'cep', 'cep telefonu', 'numara', 'mobile' ), '' ),
		'login'      => array( __( 'Username', 'flx-roles' ), 18, array( 'username', 'login', 'user name', 'kullanici adi' ), '' ),
		'role'       => array( __( 'Role', 'flx-roles' ), 20, array( 'role', 'rol', 'yetki' ), '' ),
		'org'        => array( __( 'Organization', 'flx-roles' ), 26, array( 'organization', 'organisation', 'org', 'kurum', 'kurulus', 'dernek' ), '' ),
		'iban'       => array( 'IBAN', 32, array( 'iban', 'iban no' ), '' ),
		'holder'     => array( __( 'Account holder', 'flx-roles' ), 24, array( 'account holder', 'iban holder', 'hesap sahibi', 'hesap sahibi adi' ), '' ),
		'registered' => array( __( 'Registered', 'flx-roles' ), 14, array( 'registered', 'kayit tarihi', 'kayit' ), 'out' ),
	);
}

/** Lower case without Turkish letters, accents and extra spaces: İş Ortağı = is ortagi. */
function flxr_fold( $s ): string {
	$s = strtr(
		(string) $s,
		array(
			'İ' => 'i',
			'I' => 'i',
			'ı' => 'i',
			'Ş' => 's',
			'ş' => 's',
			'Ğ' => 'g',
			'ğ' => 'g',
			'Ü' => 'u',
			'ü' => 'u',
			'Ö' => 'o',
			'ö' => 'o',
			'Ç' => 'c',
			'ç' => 'c',
		)
	);
	$s = remove_accents( mb_strtolower( $s, 'UTF-8' ) );
	return trim( (string) preg_replace( '/\s+/u', ' ', $s ) );
}

/** Header comparison key: letters and digits only. */
function flxr_xl_key( $s ): string {
	return (string) preg_replace( '/[^a-z0-9]/', '', flxr_fold( $s ) );
}

/** Column key => accepted header keys. */
function flxr_xl_aliases(): array {
	$out = array();
	foreach ( flxr_xl_cols() as $k => $c ) {
		$list = array_merge( array( $c[0] ), $c[2] );
		$out[ $k ] = array_values( array_unique( array_filter( array_map( 'flxr_xl_key', $list ) ) ) );
	}
	return $out;
}

/* ------------------------------------------------------------------ xlsx writer */

/**
 * One or more sheets to .xlsx bytes. Sheet: name, head list<[title,width]>, rows list<list<string|int>>, optional note.
 * Header is bold and frozen, the first sheet gets the filter.
 *
 * @param list<array<string,mixed>> $sheets Sheets.
 * @return string|WP_Error
 */
function flxr_xl_write( array $sheets ) {
	if ( ! class_exists( 'ZipArchive' ) ) {
		return new WP_Error( 'flxr_zip', __( 'The server has no ZipArchive (PHP zip extension); the Excel file could not be created.', 'flx-roles' ), array( 'status' => 500 ) );
	}
	$x   = static function ( $s ): string {
		return htmlspecialchars( (string) preg_replace( '/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', (string) $s ), ENT_QUOTES | ENT_XML1, 'UTF-8' );
	};
	$col = static function ( int $i ): string {
		$s = '';
		for ( $i++; $i > 0; $i = intdiv( $i - 1, 26 ) ) {
			$s = chr( 65 + ( $i - 1 ) % 26 ) . $s;
		}
		return $s;
	};
	$names = array();
	$files = array();
	$ct    = '';
	$wb    = '';
	$rels  = '';
	foreach ( $sheets as $si => $sh ) {
		$n      = $si + 1;
		$name   = mb_substr( trim( (string) preg_replace( '#[\\\\/?*\[\]:\']#u', ' ', (string) $sh['name'] ) ), 0, 31 );
		$name   = '' !== $name ? $name : 'Sheet' . $n;
		$names[] = $name;
		$head   = (array) $sh['head'];
		$rows   = array_values( (array) $sh['rows'] );
		$last   = $col( max( 0, count( $head ) - 1 ) );
		$end    = count( $rows ) + 1;
		$cols   = '';
		foreach ( $head as $i => $h ) {
			$cols .= '<col min="' . ( $i + 1 ) . '" max="' . ( $i + 1 ) . '" width="' . (float) $h[1] . '" customWidth="1"/>';
		}
		$data = '<row r="1">';
		foreach ( $head as $i => $h ) {
			$data .= '<c r="' . $col( $i ) . '1" s="1" t="inlineStr"><is><t>' . $x( $h[0] ) . '</t></is></c>';
		}
		$data .= '</row>';
		foreach ( $rows as $r => $row ) {
			$rn    = $r + 2;
			$data .= '<row r="' . $rn . '">';
			foreach ( array_values( (array) $row ) as $i => $v ) {
				$ref = $col( $i ) . $rn;
				if ( is_int( $v ) ) {
					$data .= '<c r="' . $ref . '"><v>' . $v . '</v></c>';
				} elseif ( '' !== (string) $v ) {
					$data .= '<c r="' . $ref . '" t="inlineStr"><is><t xml:space="preserve">' . $x( $v ) . '</t></is></c>';
				}
			}
			$data .= '</row>';
		}
		$filter = ! empty( $sh['filter'] ) && $head ? '<autoFilter ref="A1:' . $last . $end . '"/>' : '';
		$files[ 'xl/worksheets/sheet' . $n . '.xml' ] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:' . $last . $end . '"/><sheetViews><sheetView workbookViewId="0"' . ( 0 === $si ? ' tabSelected="1"' : '' ) . '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' . $cols . '</cols><sheetData>' . $data . '</sheetData>' . $filter . '</worksheet>';
		$ct   .= '<Override PartName="/xl/worksheets/sheet' . $n . '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
		$wb   .= '<sheet name="' . $x( $name ) . '" sheetId="' . $n . '" r:id="rId' . $n . '"/>';
		$rels .= '<Relationship Id="rId' . $n . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' . $n . '.xml"/>';
	}
	$sn     = count( $names ) + 1;
	$files['[Content_Types].xml']        = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' . $ct . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
	$files['_rels/.rels']                = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
	$files['xl/workbook.xml']            = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' . $wb . '</sheets></workbook>';
	$files['xl/_rels/workbook.xml.rels'] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' . $rels . '<Relationship Id="rId' . $sn . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
	$files['xl/styles.xml']              = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F0E8"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>';

	require_once ABSPATH . 'wp-admin/includes/file.php'; // wp_tempnam(): only the panel's own pages load it.
	$tmp = wp_tempnam( 'flxr-users.xlsx' );
	$zip = new ZipArchive();
	if ( true !== $zip->open( $tmp, ZipArchive::OVERWRITE ) ) {
		wp_delete_file( $tmp );
		return new WP_Error( 'flxr_zip', __( 'The Excel file could not be created.', 'flx-roles' ), array( 'status' => 500 ) );
	}
	foreach ( $files as $path => $xml ) {
		$zip->addFromString( $path, $xml );
	}
	$zip->close();
	$bin = (string) file_get_contents( $tmp ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	wp_delete_file( $tmp );
	return $bin;
}

/* ------------------------------------------------------------------ file readers */

/** "AB" → 27 (0 based). */
function flxr_xl_colnum( string $letters ): int {
	$n = 0;
	foreach ( str_split( strtoupper( $letters ) ) as $ch ) {
		$n = $n * 26 + ( ord( $ch ) - 64 );
	}
	return max( 0, $n - 1 );
}

/**
 * .xlsx → sheets (name => rows of cells by sheet row number). Hidden sheets are left out.
 *
 * @return array<string,array<int,list<string>>>|WP_Error
 */
function flxr_xl_read_xlsx( string $path ) {
	if ( ! class_exists( 'ZipArchive' ) ) {
		return new WP_Error( 'flxr_import', __( 'The server has no zip extension; save the file as CSV and upload that.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	$zip = new ZipArchive();
	if ( true !== $zip->open( $path ) ) {
		return new WP_Error( 'flxr_import', __( 'The file could not be opened. Upload Excel (.xlsx) or CSV.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	$size = 0;
	for ( $i = 0; $i < $zip->numFiles; $i++ ) {
		$st    = $zip->statIndex( $i );
		$size += is_array( $st ) ? (int) $st['size'] : 0;
	}
	if ( $size > 150 * 1048576 ) {
		$zip->close();
		return new WP_Error( 'flxr_import', __( 'The file is too large to read.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	$prev   = libxml_use_internal_errors( true );
	$xml    = static function ( string $name ) use ( $zip ) {
		$s = $zip->getFromName( $name );
		return false === $s ? null : simplexml_load_string( $s, 'SimpleXMLElement', LIBXML_NONET | LIBXML_COMPACT );
	};
	$shared = array();
	$ss     = $xml( 'xl/sharedStrings.xml' );
	if ( $ss ) {
		foreach ( $ss->si as $si ) {
			if ( isset( $si->t ) ) {
				$shared[] = (string) $si->t;
			} else {
				$t = '';
				foreach ( $si->r as $r ) {
					$t .= (string) $r->t;
				}
				$shared[] = $t;
			}
		}
	}
	$target = array();
	$rels   = $xml( 'xl/_rels/workbook.xml.rels' );
	if ( $rels ) {
		foreach ( $rels->Relationship as $r ) {
			$target[ (string) $r['Id'] ] = ltrim( (string) preg_replace( '#^/?xl/#', '', (string) $r['Target'] ), '/' );
		}
	}
	$sheets = array();
	$wb     = $xml( 'xl/workbook.xml' );
	if ( $wb && isset( $wb->sheets ) ) {
		foreach ( $wb->sheets->sheet as $sh ) {
			$rid = (string) $sh->attributes( 'http://schemas.openxmlformats.org/officeDocument/2006/relationships' )['id'];
			if ( isset( $target[ $rid ] ) && 'hidden' !== (string) $sh['state'] ) {
				$sheets[ (string) $sh['name'] ] = 'xl/' . $target[ $rid ];
			}
		}
	}
	$out = array();
	foreach ( $sheets as $name => $file ) {
		$x = $xml( $file );
		if ( ! $x || ! isset( $x->sheetData ) ) {
			continue;
		}
		$rows = array();
		$line = 0;
		foreach ( $x->sheetData->row as $row ) {
			$line  = (int) $row['r'] > 0 ? (int) $row['r'] : $line + 1;
			$cells = array();
			foreach ( $row->c as $c ) {
				$ci = flxr_xl_colnum( (string) preg_replace( '/\d+/', '', (string) $c['r'] ) );
				$t  = (string) $c['t'];
				if ( 's' === $t ) {
					$v = $shared[ (int) $c->v ] ?? '';
				} elseif ( 'inlineStr' === $t ) {
					$v = '';
					if ( isset( $c->is->t ) ) {
						$v = (string) $c->is->t;
					} else {
						foreach ( $c->is->r as $r ) {
							$v .= (string) $r->t;
						}
					}
				} else {
					$v = isset( $c->v ) ? (string) $c->v : '';
				}
				$cells[ $ci ] = $v;
			}
			if ( ! $cells ) {
				continue;
			}
			$full = array_fill( 0, max( array_keys( $cells ) ) + 1, '' );
			foreach ( $cells as $i => $v ) {
				$full[ $i ] = $v;
			}
			// Keep the sheet row number: the rows are listed by it in the preview.
			$rows[ $line ] = $full;
			if ( count( $rows ) > FLXR_XL_MAX + 50 ) {
				break;
			}
		}
		$out[ $name ] = $rows;
	}
	libxml_use_internal_errors( $prev );
	$zip->close();
	return $out ? $out : new WP_Error( 'flxr_import', __( 'No sheet to read was found in the file.', 'flx-roles' ), array( 'status' => 400 ) );
}

/**
 * CSV (comma, semicolon or tab; UTF-8 or Windows-1254).
 *
 * @return array<string,array<int,list<string>>>
 */
function flxr_xl_read_csv( string $path ): array {
	$raw = (string) file_get_contents( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	$raw = (string) preg_replace( '/^\xEF\xBB\xBF/', '', $raw );
	if ( ! mb_check_encoding( $raw, 'UTF-8' ) ) {
		$raw = mb_convert_encoding( $raw, 'UTF-8', 'Windows-1254' );
	}
	$first = (string) strtok( $raw, "\n" );
	$delim = substr_count( $first, ';' ) > substr_count( $first, ',' ) ? ';' : ( substr_count( $first, "\t" ) > substr_count( $first, ',' ) ? "\t" : ',' );
	$rows  = array();
	$fh    = fopen( 'php://temp', 'r+' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	if ( false === $fh ) {
		return array( 'CSV' => array() );
	}
	fwrite( $fh, $raw ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	rewind( $fh );
	$n = 0;
	while ( ( $r = fgetcsv( $fh, 0, $delim ) ) !== false && $n < FLXR_XL_MAX + 50 ) { // phpcs:ignore WordPress.CodeAnalysis.AssignmentInCondition
		++$n;
		if ( '' !== trim( implode( '', array_map( 'strval', $r ) ) ) ) {
			$rows[ $n ] = array_map( 'strval', $r );
		}
	}
	fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	return array( 'CSV' => $rows );
}

/**
 * Finds the title row (first rows) and turns the rows below into column key => text.
 *
 * @param array<int,list<string>> $rows Sheet rows by sheet row number.
 * @return array{rows: list<array{n:int,c:array<string,string>}>, cols: list<string>, ignored: list<string>}|WP_Error
 */
function flxr_xl_table( array $rows ) {
	$alias  = flxr_xl_aliases();
	$lookup = array();
	foreach ( $alias as $k => $list ) {
		foreach ( $list as $a ) {
			$lookup[ $a ] = $k;
		}
	}
	$head = 0;
	$map  = array();
	$seen = 0;
	foreach ( $rows as $n => $cells ) {
		if ( ++$seen > 10 ) {
			break;
		}
		$m = array();
		foreach ( $cells as $i => $v ) {
			$k = $lookup[ flxr_xl_key( $v ) ] ?? '';
			if ( '' !== $k && ! in_array( $k, $m, true ) ) {
				$m[ $i ] = $k;
			}
		}
		if ( count( $m ) >= 2 ) {
			$head = (int) $n;
			$map  = $m;
			break;
		}
	}
	if ( ! $head ) {
		return new WP_Error( 'flxr_import', __( 'The column titles were not found. Start from the template: the first row holds titles such as First name, E-mail, WhatsApp number, Role.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	if ( ! array_intersect( $map, array( 'id', 'name', 'first_name', 'last_name', 'email', 'phone', 'login' ) ) ) {
		return new WP_Error( 'flxr_import', __( 'The file needs at least a name, e-mail or WhatsApp number column.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	$ignored = array();
	foreach ( (array) $rows[ $head ] as $i => $v ) {
		if ( '' !== trim( (string) $v ) && ! isset( $map[ $i ] ) ) {
			$ignored[] = trim( (string) $v );
		}
	}
	$out = array();
	foreach ( $rows as $n => $cells ) {
		if ( $n <= $head ) {
			continue;
		}
		$c = array();
		foreach ( $map as $i => $k ) {
			$c[ $k ] = trim( (string) ( $cells[ $i ] ?? '' ) );
		}
		if ( '' === implode( '', $c ) ) {
			continue;
		}
		$out[] = array(
			'n' => (int) $n,
			'c' => $c,
		);
	}
	if ( ! $out ) {
		return new WP_Error( 'flxr_import', __( 'There are no rows below the titles.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	if ( count( $out ) > FLXR_XL_MAX ) {
		/* translators: %d: row limit */
		return new WP_Error( 'flxr_import', sprintf( __( 'The file has more than %d rows. Split it into smaller files.', 'flx-roles' ), FLXR_XL_MAX ), array( 'status' => 400 ) );
	}
	return array(
		'rows'    => $out,
		'cols'    => array_values( $map ),
		'ignored' => array_slice( $ignored, 0, 10 ),
	);
}

/** A number stored in a numeric cell ("9.05301234567E11") back to its digits. */
function flxr_xl_plain_number( string $v ): string {
	$v = trim( $v );
	if ( preg_match( '/^\d+(?:\.\d+)?[eE][+-]?\d+$/', $v ) ) {
		return sprintf( '%.0f', (float) $v );
	}
	if ( preg_match( '/^\d+\.0+$/', $v ) ) {
		return (string) preg_replace( '/\.0+$/', '', $v );
	}
	return $v;
}

/* ------------------------------------------------------------------ analysis */

/**
 * Plans every row: new / update / same / skip / error. Writes nothing.
 *
 * @param list<array{n:int,c:array<string,string>}> $table Rows.
 * @param array<string,mixed>                       $opt   default_role (role key for new users without a role), update (bool).
 * @return array{items: list<array<string,mixed>>, counts: array<string,int>, orgs_new: list<string>, notes: list<string>}
 */
function flxr_xl_analyze( array $table, array $opt ): array {
	global $wpdb;
	$default_role = (string) ( $opt['default_role'] ?? '' );
	$update       = ! array_key_exists( 'update', $opt ) || ! empty( $opt['update'] );
	$country      = flx_phone_country();

	$roles = array();
	foreach ( FLXR_Roles_Service::user_roles() as $r ) {
		foreach ( array( $r->key, $r->label ) as $name ) {
			$roles[ flxr_fold( $name ) ] = $r;
		}
	}
	$orgs_on  = flxr_orgs_on();
	$org_fold = array();
	foreach ( flxr_orgs() as $id => $name ) {
		$org_fold[ flxr_fold( $name ) ] = (int) $id;
	}
	$org_make = $orgs_on && has_filter( 'flxr_org_create' );

	$ibans  = array();
	$phones = array();
	// phpcs:disable WordPress.DB.DirectDatabaseQuery
	foreach ( (array) $wpdb->get_results( "SELECT user_id, meta_value FROM {$wpdb->usermeta} WHERE meta_key = 'flx_iban' AND meta_value <> ''" ) as $r ) {
		$ibans[ flxr_iban_clean( $r->meta_value ) ][] = (int) $r->user_id;
	}
	foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT user_id, meta_value FROM {$wpdb->usermeta} WHERE meta_key = %s AND meta_value <> ''", FLXR_PHONE_KEY ) ) as $r ) {
		$phones[ (string) $r->meta_value ][] = (int) $r->user_id;
	}
	// phpcs:enable WordPress.DB.DirectDatabaseQuery

	$who = static function ( int $id ): string {
		$u = get_userdata( $id );
		return $u instanceof WP_User ? $u->display_name : '#' . $id;
	};

	$items    = array();
	$counts   = array(
		'new'    => 0,
		'update' => 0,
		'same'   => 0,
		'skip'   => 0,
		'error'  => 0,
	);
	$orgs_new = array();
	$notes    = array();
	$seen     = array();
	$org_note = false;

	foreach ( $table as $row ) {
		$n    = (int) $row['n'];
		$c    = $row['c'];
		$errs = array();
		$ch   = array();

		// Name.
		$first = sanitize_text_field( $c['first_name'] ?? '' );
		$last  = sanitize_text_field( $c['last_name'] ?? '' );
		if ( '' === $first . $last && '' !== trim( $c['name'] ?? '' ) ) {
			$parts = preg_split( '/\s+/u', sanitize_text_field( $c['name'] ), -1, PREG_SPLIT_NO_EMPTY );
			$parts = is_array( $parts ) ? $parts : array();
			if ( count( $parts ) > 1 ) {
				$last  = (string) array_pop( $parts );
				$first = implode( ' ', $parts );
			} else {
				$first = (string) ( $parts[0] ?? '' );
			}
		}
		// E-mail.
		$email_raw = trim( $c['email'] ?? '' );
		$email     = strtolower( sanitize_email( $email_raw ) );
		if ( '' !== $email_raw && ! is_email( $email ) ) {
			$errs[] = __( 'The e-mail address is not valid.', 'flx-roles' );
			$email  = '';
		}
		// Phone: the country code of the site's language when the number has none.
		$phone_raw = flxr_xl_plain_number( $c['phone'] ?? '' );
		$e164      = '';
		if ( '' !== $phone_raw ) {
			$e164 = (string) flx_phone_normalize( $phone_raw, $country );
			if ( '' === $e164 ) {
				$errs[] = __( 'The phone number is not valid.', 'flx-roles' );
			}
		}
		$pkey  = ltrim( $e164, '+' );
		$login = trim( $c['login'] ?? '' );

		// Who is it?
		$u   = null;
		$by  = '';
		$cid = flxr_xl_plain_number( $c['id'] ?? '' );
		$cid = '0' === $cid ? '' : $cid;
		if ( '' !== $cid ) {
			$u = ctype_digit( $cid ) ? get_userdata( (int) $cid ) : false;
			if ( ! $u instanceof WP_User ) {
				$errs[] = __( 'No user has this ID.', 'flx-roles' );
				$u      = null;
			} else {
				$by = 'id';
			}
		}
		if ( ! $u && '' !== $email ) {
			$f = get_user_by( 'email', $email );
			if ( $f instanceof WP_User ) {
				$u  = $f;
				$by = 'email';
			}
		}
		if ( ! $u && '' !== $pkey && ! empty( $phones[ $pkey ] ) ) {
			if ( 1 === count( array_unique( $phones[ $pkey ] ) ) ) {
				$f = get_userdata( (int) $phones[ $pkey ][0] );
				if ( $f instanceof WP_User ) {
					$u  = $f;
					$by = 'phone';
				}
			} else {
				$errs[] = __( 'Several users have this number.', 'flx-roles' );
			}
		}
		if ( ! $u && '' !== $login ) {
			$f = get_user_by( 'login', $login );
			if ( $f instanceof WP_User ) {
				$u  = $f;
				$by = 'login';
			}
		}
		$uid = $u instanceof WP_User ? (int) $u->ID : 0;

		// Conflicts with other users.
		if ( '' !== $email ) {
			$o = get_user_by( 'email', $email );
			if ( $o instanceof WP_User && (int) $o->ID !== $uid ) {
				/* translators: %s: user name */
				$errs[] = sprintf( __( 'This e-mail belongs to another user: %s.', 'flx-roles' ), $o->display_name );
			}
		}
		if ( '' !== $pkey && ! empty( $phones[ $pkey ] ) ) {
			foreach ( array_unique( $phones[ $pkey ] ) as $oid ) {
				if ( (int) $oid !== $uid ) {
					/* translators: %s: user name */
					$errs[] = sprintf( __( 'This number belongs to another user: %s.', 'flx-roles' ), $who( (int) $oid ) );
					break;
				}
			}
		}
		if ( ! $uid && '' !== $login && ( ! validate_username( $login ) || sanitize_user( $login, true ) !== $login ) ) {
			$errs[] = __( 'The username may only contain letters, numbers and . _ - @', 'flx-roles' );
		}

		// Role.
		$role_raw = trim( $c['role'] ?? '' );
		$role     = '';
		$role_lbl = '';
		$locked   = $u instanceof WP_User && ( user_can( $u, 'manage_options' ) || get_current_user_id() === $uid );
		if ( '' !== $role_raw ) {
			$r = $roles[ flxr_fold( $role_raw ) ] ?? null;
			if ( ! $r ) {
				/* translators: %s: role text in the file */
				$errs[] = sprintf( __( 'Unknown role: %s.', 'flx-roles' ), $role_raw );
			} elseif ( ! $r->assignable ) {
				/* translators: %s: role name */
				$errs[] = sprintf( __( 'You may not give the role %s.', 'flx-roles' ), $r->label );
			} else {
				$role     = $r->key;
				$role_lbl = $r->label;
			}
		}
		if ( $uid && $locked ) {
			$role     = '';
			$role_lbl = '';
		} elseif ( ! $uid && '' === $role && '' === $role_raw ) {
			$r = '' !== $default_role ? ( $roles[ flxr_fold( $default_role ) ] ?? null ) : null;
			if ( $r && $r->assignable ) {
				$role     = $r->key;
				$role_lbl = $r->label;
			} else {
				$errs[] = __( 'Choose a role.', 'flx-roles' );
			}
		}

		// Organization.
		$org_raw = trim( preg_replace( '/\s+/u', ' ', sanitize_text_field( $c['org'] ?? '' ) ) ?? '' );
		$org_id  = 0;
		$org_new = '';
		if ( '' !== $org_raw ) {
			if ( ! $orgs_on ) {
				$org_note = true;
			} elseif ( isset( $org_fold[ flxr_fold( $org_raw ) ] ) ) {
				$org_id = $org_fold[ flxr_fold( $org_raw ) ];
			} elseif ( $org_make ) {
				$org_new = $org_raw;
				if ( ! isset( $orgs_new[ flxr_fold( $org_raw ) ] ) ) {
					$orgs_new[ flxr_fold( $org_raw ) ] = $org_raw;
				}
			} else {
				$errs[] = __( 'Unknown organization.', 'flx-roles' );
			}
		}

		// IBAN.
		$iban   = flxr_iban_clean( $c['iban'] ?? '' );
		$holder = sanitize_text_field( $c['holder'] ?? '' );
		if ( '' !== $iban ) {
			if ( ! flxr_iban_valid( $iban ) ) {
				$errs[] = __( 'The IBAN is not valid; check the digits.', 'flx-roles' );
			} else {
				foreach ( array_unique( $ibans[ $iban ] ?? array() ) as $oid ) {
					if ( (int) $oid !== $uid ) {
						/* translators: %s: user name */
						$errs[] = sprintf( __( 'This IBAN belongs to another user: %s.', 'flx-roles' ), $who( (int) $oid ) );
						break;
					}
				}
			}
		}

		// The same person / e-mail / number / IBAN twice in the file.
		$keys = array();
		if ( $uid ) {
			$keys['u'] = (string) $uid;
		}
		if ( '' !== $email ) {
			$keys['e'] = $email;
		}
		if ( '' !== $pkey ) {
			$keys['p'] = $pkey;
		}
		if ( '' !== $iban ) {
			$keys['i'] = $iban;
		}
		if ( ! $uid && '' !== $login ) {
			$keys['l'] = $login;
		}
		foreach ( $keys as $kind => $val ) {
			$sk = $kind . ':' . $val;
			if ( isset( $seen[ $sk ] ) ) {
				/* translators: %d: row number */
				$errs[] = sprintf( __( 'Same user, e-mail, number, username or IBAN as row %d.', 'flx-roles' ), $seen[ $sk ] );
				break;
			}
		}
		if ( ! $errs ) {
			foreach ( $keys as $kind => $val ) {
				$seen[ $kind . ':' . $val ] = $n;
			}
		}

		// New user needs a name and a way to reach them.
		if ( ! $uid ) {
			if ( '' === trim( $first . $last ) ) {
				$errs[] = __( 'Enter a name.', 'flx-roles' );
			}
			if ( '' === $email && '' === $e164 ) {
				$errs[] = __( 'Enter a WhatsApp number or an e-mail address.', 'flx-roles' );
			}
		}

		// What changes for an existing user.
		if ( $u instanceof WP_User ) {
			if ( ( '' !== $first && $first !== (string) $u->first_name ) || ( '' !== $last && $last !== (string) $u->last_name ) ) {
				$ch[] = __( 'Name', 'flx-roles' );
			}
			if ( '' !== $email && strtolower( (string) $u->user_email ) !== $email ) {
				$ch[] = __( 'E-mail', 'flx-roles' );
			}
			if ( '' !== $pkey && flxr_normalize_phone( flxr_user_phone( $uid ) ) !== flxr_normalize_phone( $e164 ) ) {
				$ch[] = __( 'WhatsApp number', 'flx-roles' );
			}
			if ( '' !== $role && ! in_array( $role, (array) $u->roles, true ) ) {
				$ch[] = __( 'Role', 'flx-roles' );
			}
			if ( ( $org_id && flxr_user_org( $uid ) !== $org_id ) || '' !== $org_new ) {
				$ch[] = __( 'Organization', 'flx-roles' );
			}
			$bank = flxr_user_bank( $uid );
			if ( '' !== $iban && $bank['iban'] !== $iban ) {
				$ch[] = 'IBAN';
			}
			if ( '' !== $holder && $bank['holder'] !== $holder ) {
				$ch[] = __( 'Account holder', 'flx-roles' );
			}
		}

		if ( $errs ) {
			$status = 'error';
		} elseif ( ! $uid ) {
			$status = 'new';
		} elseif ( ! $update ) {
			$status = 'skip';
		} else {
			$status = $ch ? 'update' : 'same';
		}
		++$counts[ $status ];

		$show_name = trim( $first . ' ' . $last );
		if ( '' === $show_name && $u instanceof WP_User ) {
			$show_name = $u->display_name;
		}
		$items[] = array(
			'n'       => $n,
			'status'  => $status,
			'userId'  => $uid,
			'by'      => $by,
			'name'    => $show_name,
			'email'   => '' !== $email ? $email : ( $u instanceof WP_User ? (string) $u->user_email : '' ),
			'phone'   => '' !== $e164 ? $e164 : ( $uid ? flxr_user_phone( $uid ) : '' ),
			'role'    => $role_lbl,
			'org'     => '' !== $org_new ? $org_new : ( $org_id ? (string) ( flxr_orgs()[ $org_id ] ?? '' ) : '' ),
			'orgNew'  => '' !== $org_new,
			'iban'    => $iban,
			'changes' => $ch,
			'errors'  => $errs,
			// Kept on the server for the write step.
			'in'      => array(
				'first'  => $first,
				'last'   => $last,
				'email'  => $email,
				'phone'  => $e164,
				'login'  => $login,
				'role'   => $role,
				'org'    => $org_id,
				'orgNew' => $org_new,
				'iban'   => $iban,
				'holder' => $holder,
			),
		);
	}
	if ( $org_note ) {
		$notes[] = __( 'No package gives organizations on this site, so the Organization column is ignored.', 'flx-roles' );
	}
	return array(
		'items'    => $items,
		'counts'   => $counts,
		'orgs_new' => array_values( $orgs_new ),
		'notes'    => $notes,
	);
}

/* ------------------------------------------------------------------ writing */

/**
 * Writes one planned row.
 *
 * @param array<string,mixed> $it     Item from flxr_xl_analyze().
 * @param bool                $notify New users get WordPress's "set your password" e-mail.
 * @return FLXR_Member|WP_Error
 */
function flxr_xl_write_row( array $it, bool $notify ) {
	$in  = (array) $it['in'];
	$uid = (int) $it['userId'];
	$u   = $uid ? get_userdata( $uid ) : false;
	if ( $uid && ! $u instanceof WP_User ) {
		return new WP_Error( 'flxr_import', __( 'The user was deleted in the meantime.', 'flx-roles' ) );
	}

	// An organization named in the file but not on the site yet: add it (the name may have been added meanwhile).
	$org = (int) $in['org'];
	if ( '' !== (string) $in['orgNew'] ) {
		$found = 0;
		foreach ( flxr_orgs() as $id => $name ) {
			if ( flxr_fold( $name ) === flxr_fold( (string) $in['orgNew'] ) ) {
				$found = (int) $id;
			}
		}
		if ( ! $found ) {
			$o = FLXR_Roles_Service::create_org( (string) $in['orgNew'] );
			if ( $o instanceof WP_Error ) {
				return $o;
			}
			$found = $o->id;
		}
		$org = $found;
	}

	if ( $u instanceof WP_User ) {
		$bank   = flxr_user_bank( $uid );
		$first  = '' !== $in['first'] || '' !== $in['last'] ? (string) $in['first'] : (string) $u->first_name;
		$last   = '' !== $in['first'] || '' !== $in['last'] ? (string) $in['last'] : (string) $u->last_name;
		$data   = array(
			'id'         => $uid,
			'firstName'  => '' !== trim( $first . $last ) ? $first : $u->display_name,
			'lastName'   => $last,
			'email'      => '' !== $in['email'] ? $in['email'] : (string) $u->user_email,
			'phone'      => '' !== $in['phone'] ? $in['phone'] : flxr_user_phone( $uid ),
			'role'       => '' !== $in['role'] ? $in['role'] : (string) ( array_values( (array) $u->roles )[0] ?? '' ),
			'org'        => $org ? $org : flxr_user_org( $uid ),
			'iban'       => '' !== $in['iban'] ? $in['iban'] : $bank['iban'],
			'ibanHolder' => '' !== $in['holder'] ? $in['holder'] : ( '' !== $in['iban'] && $in['iban'] !== $bank['iban'] ? '' : $bank['holder'] ),
		);
		return FLXR_Roles_Service::save_person( $data );
	}
	return FLXR_Roles_Service::save_person(
		array(
			'firstName'  => $in['first'],
			'lastName'   => $in['last'],
			'email'      => $in['email'],
			'phone'      => $in['phone'],
			'login'      => $in['login'],
			'role'       => $in['role'],
			'org'        => $org,
			'iban'       => $in['iban'],
			'ibanHolder' => $in['holder'],
			'notify'     => $notify,
		)
	);
}

/* ------------------------------------------------------------------ REST */

function flxr_xl_send( string $filename, string $bin, int $count ): array {
	return array(
		'filename' => $filename,
		'data'     => base64_encode( $bin ), // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions
		'count'    => $count,
	);
}

/** Every user (the filters of the Users screen) in the same columns the import reads. */
function flxr_xl_rest_export( WP_REST_Request $req ) {
	$search  = sanitize_text_field( (string) $req->get_param( 'search' ) );
	$role    = sanitize_key( (string) $req->get_param( 'role' ) );
	$org     = (int) $req->get_param( 'org' );
	$orderby = sanitize_key( (string) $req->get_param( 'orderby' ) );
	$order   = (string) $req->get_param( 'order' );
	$labels  = array();
	foreach ( FLXR_Roles_Service::user_roles() as $r ) {
		$labels[ $r->key ] = $r->label;
	}
	$cols = array_filter( flxr_xl_cols(), static fn( $c ) => 'in' !== $c[3] );
	$head = array();
	foreach ( $cols as $c ) {
		$head[] = array( $c[0], $c[1] );
	}
	$rows = array();
	$off  = 0;
	do {
		$page = FLXR_Roles_Service::people( $search, $org, $role, $off, 500, true, '' !== $orderby ? $orderby : 'name', $order );
		foreach ( $page['items'] as $m ) {
			$vals = array(
				'id'         => $m->user_id,
				'first_name' => $m->first_name,
				'last_name'  => $m->last_name,
				'email'      => $m->email,
				'phone'      => '' !== $m->phone ? '+' . ltrim( $m->phone, '+' ) : '',
				'login'      => $m->login,
				'role'       => $labels[ $m->wp_role ] ?? $m->wp_role,
				'org'        => $m->org_name,
				'iban'       => '' !== $m->iban ? flxr_iban_display( $m->iban ) : '',
				'holder'     => $m->iban_holder,
				'registered' => substr( $m->registered, 0, 10 ),
			);
			$line = array();
			foreach ( array_keys( $cols ) as $k ) {
				$line[] = $vals[ $k ] ?? '';
			}
			$rows[] = $line;
		}
		$off += 500;
	} while ( count( $page['items'] ) === 500 && count( $rows ) < 20000 );
	$bin = flxr_xl_write(
		array(
			array(
				'name'   => __( 'Users', 'flx-roles' ),
				'head'   => $head,
				'rows'   => $rows,
				'filter' => true,
			),
		)
	);
	if ( $bin instanceof WP_Error ) {
		return $bin;
	}
	return flxr_xl_send( 'users-' . gmdate( 'Y-m-d' ) . '.xlsx', $bin, count( $rows ) );
}

/** Empty template: the title row, and a Help sheet with the rules, the roles and the organizations. */
function flxr_xl_rest_template() {
	$cols = array_filter( flxr_xl_cols(), static fn( $c ) => 'out' !== $c[3] && 'in' !== $c[3] );
	$head = array();
	foreach ( $cols as $c ) {
		$head[] = array( $c[0], $c[1] );
	}
	$help = array(
		array( __( 'One row per user: fill the rows below the titles on the first sheet.', 'flx-roles' ), '' ),
		array( __( 'ID: leave empty for a new user. A user downloaded from the site keeps the ID, so the row updates that user.', 'flx-roles' ), '' ),
		array( __( 'An existing user is found by ID, then e-mail, then WhatsApp number, then username. Empty cells of an existing user are left as they are.', 'flx-roles' ), '' ),
		array( __( 'A new user needs a name and a WhatsApp number or an e-mail address. The username is made from the e-mail or number when empty.', 'flx-roles' ), '' ),
		array( __( 'WhatsApp number: with the country code (+90 530 123 45 67). Without it the country of the site\'s language is used.', 'flx-roles' ), '' ),
		array( __( 'Role: a name from the list on this sheet. Empty = the role chosen in the import window.', 'flx-roles' ), '' ),
		array( __( 'Organization: matched by name, ignoring capital letters and Turkish letters. A name the site does not have yet is added.', 'flx-roles' ), '' ),
		array( __( 'IBAN: every IBAN can belong to one user only.', 'flx-roles' ), '' ),
	);
	$help   = array_map( static fn( $r ) => array( $r[0] ), $help );
	$help[] = array( '' );
	$help[] = array( __( 'Roles you can give', 'flx-roles' ) );
	foreach ( FLXR_Roles_Service::user_roles() as $r ) {
		if ( $r->assignable ) {
			$help[] = array( $r->label );
		}
	}
	if ( flxr_orgs_on() ) {
		$help[] = array( '' );
		$help[] = array( __( 'Organizations on the site', 'flx-roles' ) );
		foreach ( flxr_orgs() as $name ) {
			$help[] = array( $name );
		}
	}
	$bin = flxr_xl_write(
		array(
			array(
				'name' => __( 'Users', 'flx-roles' ),
				'head' => $head,
				'rows' => array(),
			),
			array(
				'name' => __( 'Help', 'flx-roles' ),
				'head' => array( array( __( 'How to fill the template', 'flx-roles' ), 110 ) ),
				'rows' => $help,
			),
		)
	);
	if ( $bin instanceof WP_Error ) {
		return $bin;
	}
	return flxr_xl_send( 'users-template.xlsx', $bin, 0 );
}

function flxr_xl_store_key( string $token ): string {
	return 'flxr_imp_' . get_current_user_id() . '_' . preg_replace( '/[^A-Za-z0-9]/', '', $token );
}

/** @param array<string,mixed> $plan Plan from flxr_xl_analyze() with the table and options. */
function flxr_xl_plan_out( string $token, array $plan, array $head ): array {
	$items = array();
	foreach ( $plan['items'] as $it ) {
		unset( $it['in'] );
		$items[] = $it;
	}
	return array(
		'token'   => $token,
		'counts'  => $plan['counts'],
		'items'   => $items,
		'orgsNew' => $plan['orgs_new'],
		'notes'   => array_merge( $plan['notes'], ! empty( $head['ignored'] ) ? array( sprintf( /* translators: %s: column titles */ __( 'Columns that are not used: %s', 'flx-roles' ), implode( ', ', $head['ignored'] ) ) ) : array() ),
		'total'   => count( $items ),
		'step'    => FLXR_XL_STEP,
	);
}

function flxr_xl_rest_preview( WP_REST_Request $req ) {
	$opt = array(
		'default_role' => sanitize_key( (string) $req->get_param( 'defaultRole' ) ),
		'update'       => '0' !== (string) $req->get_param( 'update' ),
	);
	$token = preg_replace( '/[^A-Za-z0-9]/', '', (string) $req->get_param( 'token' ) );
	$head  = array();
	$table = null;
	if ( '' !== $token ) {
		$saved = get_transient( flxr_xl_store_key( $token ) );
		if ( is_array( $saved ) && isset( $saved['table'] ) ) {
			$table = $saved['table'];
			$head  = (array) ( $saved['head'] ?? array() );
		}
		if ( null === $table ) {
			return new WP_Error( 'flxr_import', __( 'The upload expired. Choose the file again.', 'flx-roles' ), array( 'status' => 400 ) );
		}
	} else {
		$files = $req->get_file_params();
		$f     = $files['file'] ?? null;
		if ( ! is_array( $f ) || ! empty( $f['error'] ) || empty( $f['tmp_name'] ) ) {
			return new WP_Error( 'flxr_import', __( 'Choose an Excel (.xlsx) or CSV file.', 'flx-roles' ), array( 'status' => 400 ) );
		}
		if ( (int) $f['size'] > FLXR_XL_BYTES ) {
			return new WP_Error( 'flxr_import', __( 'The file is too large (10 MB at most).', 'flx-roles' ), array( 'status' => 400 ) );
		}
		$ext    = strtolower( pathinfo( (string) $f['name'], PATHINFO_EXTENSION ) );
		$sheets = in_array( $ext, array( 'csv', 'txt', 'tsv' ), true ) ? flxr_xl_read_csv( (string) $f['tmp_name'] ) : ( 'xlsx' === $ext ? flxr_xl_read_xlsx( (string) $f['tmp_name'] ) : new WP_Error( 'flxr_import', __( 'Upload Excel (.xlsx) or CSV. Older .xls files: save them as .xlsx first.', 'flx-roles' ), array( 'status' => 400 ) ) );
		if ( $sheets instanceof WP_Error ) {
			return $sheets;
		}
		$last = null;
		foreach ( $sheets as $rows ) {
			$t = flxr_xl_table( $rows );
			if ( $t instanceof WP_Error ) {
				$last = $last ?? $t;
				continue;
			}
			$table = $t['rows'];
			$head  = $t;
			unset( $head['rows'] );
			break;
		}
		if ( null === $table ) {
			return $last instanceof WP_Error ? $last : new WP_Error( 'flxr_import', __( 'No sheet to read was found in the file.', 'flx-roles' ), array( 'status' => 400 ) );
		}
		$token = wp_generate_password( 16, false );
	}
	$plan = flxr_xl_analyze( $table, $opt );
	set_transient(
		flxr_xl_store_key( $token ),
		array(
			'table' => $table,
			'head'  => $head,
			'plan'  => $plan,
			'opt'   => $opt,
			'done'  => array(
				'created' => 0,
				'updated' => 0,
				'failed'  => array(),
			),
		),
		HOUR_IN_SECONDS
	);
	return flxr_xl_plan_out( $token, $plan, $head );
}

/** Writes the next rows of the plan (FLXR_XL_STEP at a time); the screen calls it until `done`. */
function flxr_xl_rest_apply( WP_REST_Request $req ) {
	$token = preg_replace( '/[^A-Za-z0-9]/', '', (string) $req->get_param( 'token' ) );
	$key   = flxr_xl_store_key( $token );
	$saved = '' !== $token ? get_transient( $key ) : false;
	if ( ! is_array( $saved ) || empty( $saved['plan'] ) ) {
		return new WP_Error( 'flxr_import', __( 'The upload expired. Choose the file again.', 'flx-roles' ), array( 'status' => 400 ) );
	}
	if ( function_exists( 'wp_raise_memory_limit' ) ) {
		wp_raise_memory_limit( 'admin' );
	}
	$notify = '1' === (string) $req->get_param( 'notify' );
	$offset = max( 0, (int) $req->get_param( 'offset' ) );
	$items  = (array) $saved['plan']['items'];
	$done   = (array) $saved['done'];
	$end    = min( count( $items ), $offset + FLXR_XL_STEP );
	for ( $i = $offset; $i < $end; $i++ ) {
		$it = $items[ $i ];
		if ( ! in_array( $it['status'], array( 'new', 'update' ), true ) ) {
			continue;
		}
		$r = flxr_xl_write_row( $it, $notify );
		if ( $r instanceof WP_Error ) {
			if ( count( $done['failed'] ) < 200 ) {
				$done['failed'][] = array(
					'n'    => (int) $it['n'],
					'name' => (string) $it['name'],
					'msg'  => $r->get_error_message(),
				);
			}
			continue;
		}
		if ( 'new' === $it['status'] ) {
			++$done['created'];
		} else {
			++$done['updated'];
		}
	}
	$finished = $end >= count( $items );
	if ( $finished ) {
		delete_transient( $key );
		FLXR_Roles_Service::users_changed();
	} else {
		$saved['done'] = $done;
		set_transient( $key, $saved, HOUR_IN_SECONDS );
	}
	return array(
		'done'    => $finished,
		'next'    => $end,
		'total'   => count( $items ),
		'created' => (int) $done['created'],
		'updated' => (int) $done['updated'],
		'failed'  => array_values( (array) $done['failed'] ),
	);
}
