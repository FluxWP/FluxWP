<?php
/** Remove ancillary data from the public copy, retaining colour profiles and animation. */
defined( 'ABSPATH' ) || exit;

final class FLX_Asset_Image {
	public static function clean( $path, $ext ) {
		$data = file_get_contents( $path );
		if ( false === $data ) {
			return null;
		}
		if ( 'svg' === $ext ) {
			return preg_replace( '~<!--.*?-->|<metadata\b[^>]*>.*?</metadata\s*>~is', '', $data );
		}
		if ( 'png' === $ext || 'webp' === $ext ) {
			return self::chunks( $data, 'png' === $ext );
		}
		if ( 'jpg' === $ext || 'jpeg' === $ext ) {
			// A rotated JPEG needs its orientation applied before discarding the EXIF tag.
			$tags = function_exists( 'exif_read_data' ) ? @exif_read_data( $path, 'IFD0' ) : false;
			if ( ( $tags['Orientation'] ?? 1 ) <= 1 ) {
				return self::jpeg( $data );
			}
		} elseif ( ! preg_match( '/Exif|exif|XMP|xmpmeta|\x21\xfe/', $data ) ) {
			return $data;
		}
		if ( ! class_exists( 'Imagick' ) ) {
			return null;
		}
		try {
			$img = new Imagick( $path );
			foreach ( $img as $frame ) {
				if ( method_exists( $frame, 'autoOrient' ) ) {
					$frame->autoOrient();
				}
				$frame->stripImage();
			}
			return $img->getImagesBlob();
		} catch ( Throwable $error ) {
			return null;
		}
	}

	/** JPEG APP1 (EXIF/XMP), APP13 (IPTC) and COM markers before the scan. */
	private static function jpeg( $data ) {
		$out = substr( $data, 0, 2 );
		$len = strlen( $data );
		for ( $i = 2; $i + 4 <= $len && "\xff" === $data[ $i ]; $i += $size ) {
			$marker = ord( $data[ $i + 1 ] );
			if ( 0xda === $marker ) {
				break;
			}
			$size = 2 + unpack( 'n', substr( $data, $i + 2, 2 ) )[1];
			if ( $size < 4 || $i + $size > $len ) {
				return null;
			}
			if ( ! in_array( $marker, array( 0xe1, 0xed, 0xfe ), true ) ) {
				$out .= substr( $data, $i, $size );
			}
		}
		return $out . substr( $data, $i );
	}

	/** Copy compressed image data verbatim. WebP also records EXIF and XMP in its flags. */
	private static function chunks( $data, $png ) {
		$i   = $png ? 8 : 12;
		$len = strlen( $data );
		$out = substr( $data, 0, $i );
		while ( $i + 8 <= $len ) {
			$type = substr( $data, $i + ( $png ? 4 : 0 ), 4 );
			$size = unpack( $png ? 'N' : 'V', substr( $data, $i + ( $png ? 0 : 4 ), 4 ) )[1];
			$size += $png ? 12 : 8 + ( $size % 2 );
			if ( $i + $size > $len ) {
				return null;
			}
			if ( ! $png && 'VP8X' === $type && $size > 8 ) {
				$data[ $i + 8 ] = chr( ord( $data[ $i + 8 ] ) & ~0x0c );
			}
			if ( ! in_array( $type, array( 'EXIF', 'XMP ', 'eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME' ), true ) ) {
				$out .= substr( $data, $i, $size );
			}
			$i += $size;
		}
		return $png ? $out : substr_replace( $out, pack( 'V', strlen( $out ) - 8 ), 4, 4 );
	}
}
