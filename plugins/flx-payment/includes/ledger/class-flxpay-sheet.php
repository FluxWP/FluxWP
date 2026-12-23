<?php
/**
 * Simple spreadsheet files for Flux Payment screens (ledger accounts today, other lists later): one-sheet xlsx
 * writer (ZipArchive, bold frozen header, auto filter) and an xlsx / CSV reader. Taken from Flux Certificates
 * (writer) and Flux Donate's import (reader), so Flux Payment does not depend on either.
 *
 * @package FLX_POS
 */

defined( 'ABSPATH' ) || exit;

final class FLXPAY_Sheet {

	/** Empty temporary file. GraphQL runs outside wp-admin, where WordPress has not loaded wp_tempnam() yet. */
	public static function temp( string $name ): string {
		if ( ! function_exists( 'wp_tempnam' ) ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
		}
		return wp_tempnam( $name );
	}

	/**
	 * One-sheet xlsx. $head: [title, width, type?] type: date (UTC mysql) | int; the other cells are text.
	 *
	 * @return true|WP_Error
	 */
	public static function write( $file, $sheet, $head, $rows ) {
		if ( ! class_exists( 'ZipArchive' ) ) {
			return new WP_Error( 'flxpay_sheet', __( 'Sunucuda ZipArchive (PHP zip eklentisi) yok; Excel dosyası oluşturulamadı.', 'flx-payment' ) );
		}
		$x   = function ( $s ) {
			// XML'de geçersiz kontrol karakterlerini at.
			return htmlspecialchars( preg_replace( '/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', (string) $s ), ENT_QUOTES | ENT_XML1, 'UTF-8' );
		};
		$col = function ( $i ) {
			$s = '';
			for ( $i++; $i > 0; $i = intdiv( $i - 1, 26 ) ) {
				$s = chr( 65 + ( $i - 1 ) % 26 ) . $s;
			}
			return $s;
		};
		$tz   = wp_timezone();
		$last = $col( count( $head ) - 1 );

		$cols = '';
		foreach ( $head as $i => $h ) {
			$cols .= '<col min="' . ( $i + 1 ) . '" max="' . ( $i + 1 ) . '" width="' . (float) $h[1] . '" customWidth="1"/>';
		}
		$data = '<row r="1">';
		foreach ( $head as $i => $h ) {
			$data .= '<c r="' . $col( $i ) . '1" s="1" t="inlineStr"><is><t>' . $x( $h[0] ) . '</t></is></c>';
		}
		$data .= '</row>';
		foreach ( array_values( $rows ) as $r => $row ) {
			$n     = $r + 2;
			$data .= '<row r="' . $n . '">';
			foreach ( array_values( $row ) as $i => $v ) {
				$ref  = $col( $i ) . $n;
				$type = $head[ $i ][2] ?? '';
				if ( 'date' === $type && $v && '0000-00-00 00:00:00' !== $v ) {
					$d     = new DateTime( $v, new DateTimeZone( 'UTC' ) );
					$d->setTimezone( $tz );
					$data .= '<c r="' . $ref . '" s="2"><v>' . sprintf( '%.10F', ( $d->getTimestamp() + $d->getOffset() ) / 86400 + 25569 ) . '</v></c>';
				} elseif ( 'int' === $type ) {
					$data .= '<c r="' . $ref . '"><v>' . (int) $v . '</v></c>';
				} elseif ( '' !== (string) $v ) {
					$data .= '<c r="' . $ref . '" t="inlineStr"><is><t xml:space="preserve">' . $x( $v ) . '</t></is></c>';
				}
			}
			$data .= '</row>';
		}
		$end = count( $rows ) + 1;

		$parts = array(
			'[Content_Types].xml'        => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
			'_rels/.rels'                => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
			'xl/workbook.xml'            => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' . $x( mb_substr( str_replace( array( '\\', '/', '?', '*', '[', ']', ':' ), '', $sheet ), 0, 31 ) ) . '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' . $x( mb_substr( str_replace( array( '\\', '/', '?', '*', '[', ']', ':', "'" ), '', $sheet ), 0, 31 ) ) . '\'!$A$1:$' . $last . '$' . $end . '</definedName></definedNames></workbook>',
			'xl/_rels/workbook.xml.rels' => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
			'xl/styles.xml'              => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F0E8"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="22" applyNumberFormat="1"/></cellXfs></styleSheet>',
			'xl/worksheets/sheet1.xml'   => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:' . $last . $end . '"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' . $cols . '</cols><sheetData>' . $data . '</sheetData><autoFilter ref="A1:' . $last . $end . '"/></worksheet>',
		);
		$zip = new ZipArchive();
		if ( true !== $zip->open( $file, ZipArchive::CREATE | ZipArchive::OVERWRITE ) ) {
			return new WP_Error( 'flxpay_sheet', __( 'Excel dosyası oluşturulamadı.', 'flx-payment' ) );
		}
		foreach ( $parts as $path => $xml ) {
			$zip->addFromString( $path, $xml );
		}
		$zip->close();
		return true;
	}

	/**
	 * Rows of a new xlsx file as a string (for a download sent through GraphQL as base64).
	 *
	 * @return string|WP_Error
	 */
	public static function bytes( $sheet, $head, $rows ) {
		$file = self::temp( 'flxpay-sheet.xlsx' );
		$res  = self::write( $file, $sheet, $head, $rows );
		if ( is_wp_error( $res ) ) {
			wp_delete_file( $file );
			return $res;
		}
		$s = (string) file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		wp_delete_file( $file );
		return $s;
	}

	/**
	 * Rows of the first sheet of an uploaded file (xlsx or CSV), from its bytes.
	 *
	 * @return array<int,array<int,string>>|WP_Error
	 */
	public static function read_bytes( $bytes, $name ) {
		$ext  = strtolower( pathinfo( (string) $name, PATHINFO_EXTENSION ) );
		if ( ! in_array( $ext, array( 'xlsx', 'csv', 'txt', 'tsv' ), true ) ) {
			return new WP_Error( 'flxpay_sheet', __( 'Yalnız .xlsx ya da .csv dosyası.', 'flx-payment' ) );
		}
		$file = self::temp( 'flxpay-sheet.' . $ext );
		file_put_contents( $file, (string) $bytes ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$res = 'xlsx' === $ext ? self::read_xlsx( $file, 5000 ) : self::read_csv( $file, 5000 );
		wp_delete_file( $file );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		$first = reset( $res );
		return is_array( $first ) ? array_values( $first ) : array();
	}

	public static function read_xlsx( $path, $max_rows = 20000 ) {
		if ( ! class_exists( 'ZipArchive' ) ) {
			return new WP_Error( 'flxpay_sheet', __( 'Sunucuda zip eklentisi yok; dosyayı CSV olarak kaydedip onu yükleyin.', 'flx-payment' ) );
		}
		$zip = new ZipArchive();
		if ( true !== $zip->open( $path ) ) {
			return new WP_Error( 'flxpay_sheet', __( 'Dosya açılamadı. Excel (.xlsx) ya da CSV yükleyin.', 'flx-payment' ) );
		}
		$prev   = libxml_use_internal_errors( true );
		$xml    = function ( $name ) use ( $zip ) {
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
		$sheets = array();
		$wb     = $xml( 'xl/workbook.xml' );
		$rels   = $xml( 'xl/_rels/workbook.xml.rels' );
		$target = array();
		if ( $rels ) {
			foreach ( $rels->Relationship as $r ) {
				$target[ (string) $r['Id'] ] = ltrim( preg_replace( '#^/?xl/#', '', (string) $r['Target'] ), '/' );
			}
		}
		if ( $wb ) {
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
			foreach ( $x->sheetData->row as $row ) {
				$cells = array();
				foreach ( $row->c as $c ) {
					$col = self::col( preg_replace( '/\d+/', '', (string) $c['r'] ) );
					$t   = (string) $c['t'];
					if ( 's' === $t ) {
						$v = $shared[ (int) $c->v ] ?? '';
					} elseif ( 'inlineStr' === $t ) {
						$v = (string) $c->is->t;
					} else {
						$v = isset( $c->v ) ? (string) $c->v : '';
					}
					$cells[ $col ] = $v;
				}
				if ( ! $cells || '' === trim( implode( '', $cells ) ) ) {
					continue;
				}
				$line = array_fill( 0, max( array_keys( $cells ) ) + 1, '' );
				foreach ( $cells as $i => $v ) {
					$line[ $i ] = $v;
				}
				$rows[] = $line;
				if ( count( $rows ) >= $max_rows ) {
					break;
				}
			}
			$out[ $name ] = $rows;
		}
		libxml_use_internal_errors( $prev );
		$zip->close();
		return $out ? $out : new WP_Error( 'flxpay_sheet', __( 'Dosyada okunacak sayfa bulunamadı.', 'flx-payment' ) );
	}

	/** "AB" → 27 (0 based). */
	private static function col( $letters ) {
		$n = 0;
		foreach ( str_split( strtoupper( (string) $letters ) ) as $ch ) {
			$n = $n * 26 + ( ord( $ch ) - 64 );
		}
		return max( 0, $n - 1 );
	}

	public static function read_csv( $path, $max_rows = 20000 ) {
		$raw = (string) file_get_contents( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$raw = preg_replace( '/^\xEF\xBB\xBF/', '', $raw );
		if ( ! mb_check_encoding( $raw, 'UTF-8' ) ) {
			$raw = mb_convert_encoding( $raw, 'UTF-8', 'Windows-1254' );
		}
		$first = (string) strtok( $raw, "\n" );
		$delim = substr_count( $first, ';' ) > substr_count( $first, ',' ) ? ';' : ( substr_count( $first, "\t" ) > substr_count( $first, ',' ) ? "\t" : ',' );
		$rows  = array();
		$fh    = fopen( 'php://temp', 'r+' ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		fwrite( $fh, $raw ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		rewind( $fh );
		while ( ( $r = fgetcsv( $fh, 0, $delim ) ) !== false && count( $rows ) < $max_rows ) { // phpcs:ignore WordPress.CodeAnalysis.AssignmentInCondition
			if ( '' !== trim( implode( '', $r ) ) ) {
				$rows[] = $r;
			}
		}
		fclose( $fh ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		return array( 'CSV' => $rows );
	}

}
