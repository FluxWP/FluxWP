/* Flux Mail – yönetim ekranları */
( function () {
	'use strict';
	/* Yalnız http(s) veya site içi adres; sonuç sabit bir önekle başlar (javascript:, data: vb. düşer). */
	var flxiSafeUrl = function (u) {
		u = String(u == null ? '' : u).trim();
		var l = u.toLowerCase();
		if (!(l.indexOf('https://') === 0 || l.indexOf('http://') === 0 || (u.charAt(0) === '/' && u.charAt(1) !== '/' && u.charAt(1) !== '\\'))) return '';
		// Normalised with encodeURI: quotes, spaces and angle brackets are escaped as well.
		try { return encodeURI(decodeURI(u)); } catch (e) { return ''; }
	};

	var C = window.FLXI || { rest: '', nonce: '', i18n: {} };
	var T = C.i18n || {};
	var $ = function ( s, r ) { return ( r || document ).querySelector( s ); };
	var $$ = function ( s, r ) { return Array.prototype.slice.call( ( r || document ).querySelectorAll( s ) ); };
	var fmt = function ( s, v ) { return String( s || '' ).replace( '%s', v ); };

	function api( path, data, method ) {
		return fetch( C.rest + path, {
			method: method || 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': C.nonce },
			body: method === 'GET' ? undefined : JSON.stringify( data || {} )
		} ).then( function ( r ) {
			return r.json().then( function ( j ) {
				if ( ! r.ok ) {
					throw new Error( ( j && j.message ) || r.statusText );
				}
				return j;
			} );
		} );
	}

	function status( el, text, kind ) {
		if ( ! el ) {
			return;
		}
		el.textContent = text || '';
		el.className = 'flxi-status' + ( kind ? ' is-' + kind : '' );
	}

	function debounce( fn, ms ) {
		var t;
		return function () {
			clearTimeout( t );
			t = setTimeout( fn, ms );
		};
	}

	/* ---------------- Önizleme (iframe) ---------------- */

	function Preview( root, collect ) {
		var frame = $( '[data-preview-frame]', root );
		var subj = $( '[data-preview-subject]', root );
		if ( ! frame ) {
			return null;
		}
		var wrap = frame.parentNode;
		var dark = false;
		var html = '';
		var subject = '';
		var seq = 0;

		function paint() {
			var out = html;
			if ( dark ) {
				// E-postanın koyu mod kurallarını her zaman uygula
				out = out.replace( /@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, '@media all' );
			}
			var doc = frame.contentDocument;
			if ( ! doc ) {
				frame.srcdoc = out;
				return;
			}
			var y = doc.scrollingElement ? doc.scrollingElement.scrollTop : 0;
			doc.open();
			doc.write( out );
			doc.close();
			fit();
			if ( y && doc.scrollingElement ) {
				doc.scrollingElement.scrollTop = y;
			}
		}

		function fit() {
			var doc = frame.contentDocument;
			if ( ! doc || ! doc.documentElement ) {
				return;
			}
			var h = Math.max( 420, doc.documentElement.scrollHeight );
			frame.style.height = h + 'px';
			// Görseller yüklendikçe yeniden ölç
			$$( 'img', doc ).forEach( function ( im ) {
				if ( ! im.complete ) {
					im.addEventListener( 'load', function () {
						frame.style.height = Math.max( 420, doc.documentElement.scrollHeight ) + 'px';
					} );
				}
			} );
		}

		function load() {
			var my = ++seq;
			root.classList.add( 'is-loading' );
			api( 'preview', collect() ).then( function ( r ) {
				if ( my !== seq ) {
					return;
				}
				html = r.html || '';
				subject = r.subject || '';
				if ( subj ) {
					subj.textContent = r.subject || '—';
				}
				paint();
			} ).catch( function ( e ) {
				if ( subj ) {
					subj.textContent = T.error + ': ' + e.message;
				}
			} ).then( function () {
				root.classList.remove( 'is-loading' );
			} );
		}

		$$( '[data-device]', root ).forEach( function ( b ) {
			b.addEventListener( 'click', function () {
				var d = b.getAttribute( 'data-device' );
				if ( d === 'dark' ) {
					dark = ! dark;
					b.classList.toggle( 'is-active', dark );
					b.setAttribute( 'aria-pressed', dark ? 'true' : 'false' );
					wrap.classList.toggle( 'is-dark', dark );
					paint();
					return;
				}
				$$( '[data-device="desktop"],[data-device="mobile"]', root ).forEach( function ( o ) {
					var on = o === b;
					o.classList.toggle( 'is-active', on );
					o.setAttribute( 'aria-pressed', on ? 'true' : 'false' );
				} );
				wrap.classList.toggle( 'is-mobile', d === 'mobile' );
				setTimeout( fit, 60 );
			} );
		} );

		var seg = $( '.flxi-seg', root );
		if ( seg && $( '[data-device]', seg ) ) {
			var pdfBtn = document.createElement( 'button' );
			pdfBtn.type = 'button';
			pdfBtn.className = 'button flxi-pdf-btn';
			pdfBtn.innerHTML = '<span class="dashicons dashicons-pdf" aria-hidden="true"></span>';
			pdfBtn.appendChild( document.createTextNode( T.pdf || 'PDF' ) );
			seg.parentNode.insertBefore( pdfBtn, seg.nextSibling );
			pdfBtn.addEventListener( 'click', function () {
				if ( ! html ) {
					return;
				}
				var out = dark ? html.replace( /@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, '@media all' ) : html;
				if ( ! C.pdf ) {
					printHtml( out, subject );
					return;
				}
				pdfBtn.disabled = true;
				pdfBtn.lastChild.textContent = T.pdfWait;
				var data = collect();
				data.dark = dark;
				api( 'preview-pdf', data ).then( function ( r ) {
					var bin = atob( r.data );
					var bytes = new Uint8Array( bin.length );
					for ( var i = 0; i < bin.length; i++ ) {
						bytes[ i ] = bin.charCodeAt( i );
					}
					var url = URL.createObjectURL( new Blob( [ bytes ], { type: 'application/pdf' } ) );
					var a = document.createElement( 'a' );
					a.href = url;
					a.download = r.name || 'e-posta.pdf';
					document.body.appendChild( a );
					a.click();
					a.remove();
					setTimeout( function () { URL.revokeObjectURL( url ); }, 4000 );
				} ).catch( function () {
					// Sunucudaki çevirici çalışmazsa tarayıcının "PDF olarak kaydet"i.
					printHtml( out, subject );
				} ).then( function () {
					pdfBtn.disabled = false;
					pdfBtn.lastChild.textContent = T.pdf;
				} );
			} );
		}

		return { load: load, later: debounce( load, 450 ) };
	}

	/** HTML'i görünmez bir çerçevede yazdırır; tarayıcıda "PDF olarak kaydet" seçilir. */
	function printHtml( html, title ) {
		var f = document.createElement( 'iframe' );
		f.setAttribute( 'aria-hidden', 'true' );
		f.style.cssText = 'position:fixed;right:0;bottom:0;width:820px;height:10px;border:0;opacity:0;pointer-events:none';
		document.body.appendChild( f );
		var d = f.contentDocument;
		var t = String( title || '' ).replace( /[<>&]/g, '' );
		var head = '<title>' + t + '</title><style>@page{margin:0}html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>';
		d.open();
		d.write( /<head[^>]*>/i.test( html ) ? html.replace( /<head([^>]*)>/i, '<head$1>' + head ) : head + html );
		d.close();
		var go = function () {
			f.contentWindow.focus();
			f.contentWindow.print();
			setTimeout( function () { f.remove(); }, 60000 );
		};
		var imgs = $$( 'img', d ).filter( function ( im ) { return ! im.complete; } );
		var left = imgs.length;
		if ( ! left ) {
			setTimeout( go, 150 );
			return;
		}
		var done = function () {
			if ( --left === 0 ) {
				go();
			}
		};
		imgs.forEach( function ( im ) {
			im.addEventListener( 'load', done );
			im.addEventListener( 'error', done );
		} );
		setTimeout( function () { if ( left > 0 ) { left = 1; done(); } }, 4000 );
	}

	/* İçerik editörü (TinyMCE ya da metin sekmesi) */
	function editorContent() {
		if ( window.tinymce ) {
			var ed = window.tinymce.get( 'flxi_body' );
			if ( ed && ! ed.isHidden() ) {
				return ed.getContent();
			}
		}
		var ta = document.getElementById( 'flxi_body' );
		return ta ? ta.value : '';
	}

	function onEditorChange( cb ) {
		var ta = document.getElementById( 'flxi_body' );
		if ( ta ) {
			ta.addEventListener( 'input', cb );
		}
		var hook = function ( ed ) {
			if ( ed && ed.id === 'flxi_body' ) {
				ed.on( 'input change keyup NodeChange', cb );
			}
		};
		if ( window.tinymce ) {
			var ed = window.tinymce.get( 'flxi_body' );
			if ( ed ) {
				hook( ed );
			} else {
				window.tinymce.on( 'AddEditor', function ( e ) {
					hook( e.editor );
				} );
			}
		}
		if ( window.jQuery ) {
			window.jQuery( document ).on( 'tinymce-editor-init', function ( ev, ed ) {
				hook( ed );
			} );
		}
	}

	function formFields( form ) {
		var out = {};
		$$( '[data-preview]', form ).forEach( function ( el ) {
			if ( ! el.name ) {
				return;
			}
			out[ el.name ] = el.type === 'checkbox' ? ( el.checked ? 1 : 0 ) : el.value;
		} );
		out.body = editorContent();
		return out;
	}

	/* Değişken çipleri: son odaklanan alana ekle */
	function setupChips( form, after ) {
		var last = null;
		$$( '[data-insert-target]', form ).forEach( function ( el ) {
			el.addEventListener( 'focus', function () {
				last = el;
			} );
		} );
		var mce = false;
		if ( window.jQuery ) {
			window.jQuery( document ).on( 'tinymce-editor-init', function ( ev, ed ) {
				if ( ed.id === 'flxi_body' ) {
					ed.on( 'focus', function () {
						last = null;
						mce = true;
					} );
				}
			} );
		}
		var ta = document.getElementById( 'flxi_body' );
		if ( ta ) {
			ta.addEventListener( 'focus', function () {
				last = ta;
				mce = false;
			} );
		}
		$$( '[data-var]', form ).forEach( function ( chip ) {
			chip.addEventListener( 'mousedown', function ( e ) {
				e.preventDefault(); // odağı kaybetme
			} );
			chip.addEventListener( 'click', function () {
				var v = chip.getAttribute( 'data-var' );
				var ed = window.tinymce && window.tinymce.get( 'flxi_body' );
				if ( ! last && ed && ! ed.isHidden() ) {
					ed.focus();
					ed.insertContent( v );
				} else {
					var t = last || ta;
					if ( ! t ) {
						return;
					}
					var s = t.selectionStart || t.value.length;
					var e2 = t.selectionEnd || s;
					t.value = t.value.slice( 0, s ) + v + t.value.slice( e2 );
					t.focus();
					t.setSelectionRange( s + v.length, s + v.length );
					t.dispatchEvent( new Event( 'input', { bubbles: true } ) );
				}
				chip.classList.add( 'is-flash' );
				setTimeout( function () {
					chip.classList.remove( 'is-flash' );
				}, 500 );
				if ( after ) {
					after();
				}
			} );
		} );
		return mce;
	}

	/* ---------------- Şablon düzenleyici ---------------- */

	var editor = $( '#flxi-editor' );
	if ( editor ) {
		var key = editor.getAttribute( 'data-key' );
		var pv = Preview( editor, function () {
			return { key: key, fields: formFields( editor ) };
		} );
		if ( pv ) {
			$$( '[data-preview]', editor ).forEach( function ( el ) {
				el.addEventListener( 'input', pv.later );
				el.addEventListener( 'change', pv.later );
			} );
			onEditorChange( pv.later );
			setupChips( editor, pv.later );
			pv.load();
		}
		var testBtn = $( '[data-test-template]', editor );
		if ( testBtn ) {
			testBtn.addEventListener( 'click', function () {
				var st = $( '.flxi-status', editor );
				status( st, T.sending );
				testBtn.disabled = true;
				// Önce kaydetmeden, kaydedilmemiş içerikle denemek için önizleme filtresi kullanılmaz;
				// test, kayıtlı içerikle gider.
				api( 'test-email', { key: key } ).then( function ( r ) {
					status( st, r.ok ? fmt( T.sentTo, r.to ) : T.failed + ( r.error ? ': ' + r.error : '' ), r.ok ? 'ok' : 'err' );
				} ).catch( function ( e ) {
					status( st, T.failed + ': ' + e.message, 'err' );
				} ).then( function () {
					testBtn.disabled = false;
				} );
			} );
		}
	}

	/* ---------------- Şablon listesi ---------------- */

	$$( '[data-autosubmit]' ).forEach( function ( el ) {
		el.addEventListener( 'change', function () {
			var row = el.closest( '.flxi-row' );
			if ( row ) {
				row.classList.toggle( 'is-off', ! el.checked );
				row.classList.add( 'is-saving' );
			}
			var f = el.form;
			f.submit();
		} );
	} );

	var search = $( '#flxi-tpl-search' );
	if ( search ) {
		search.addEventListener( 'input', function () {
			var q = search.value.trim().toLocaleLowerCase( 'tr' );
			$$( '[data-group]' ).forEach( function ( g ) {
				var any = false;
				$$( '[data-search]', g ).forEach( function ( r ) {
					var hit = ! q || r.getAttribute( 'data-search' ).indexOf( q ) !== -1;
					r.hidden = ! hit;
					any = any || hit;
				} );
				g.hidden = ! any;
			} );
		} );
	}

	/* ---------------- Gönder ---------------- */

	var send = $( '#flxi-send' );
	if ( send ) {
		var channel = function () {
			var c = $( 'input[name="channel"]:checked', send );
			return c ? c.value : 'email';
		};
		var spv = Preview( $( '.flxi-preview' ) || document.body, function () {
			var f = formFields( send );
			return { key: '', fields: f };
		} );
		var applyChannel = function () {
			var ch = channel();
			$$( '[data-for-channel]' ).forEach( function ( el ) {
				var list = el.getAttribute( 'data-for-channel' ).split( ' ' );
				el.hidden = list.indexOf( ch ) === -1;
			} );
			$$( '[data-channel-seg] label' ).forEach( function ( l ) {
				var i = $( 'input', l );
				l.classList.toggle( 'is-active', !! ( i && i.checked ) );
			} );
			var tf = $( '[data-test-free]', send );
			if ( tf ) {
				tf.hidden = ch !== 'email';
			}
			if ( msgpv ) {
				msgpv();
			}
			countRecipients();
		};
		var countEl = $( '[data-recipient-count]', send );
		var countRecipients = debounce( function () {
			if ( ! countEl ) {
				return;
			}
			var sources = $$( 'input[name="sources[]"]:checked', send ).map( function ( i ) {
				return i.value;
			} );
			var manual = ( $( 'textarea[name="manual"]', send ) || {} ).value || '';
			if ( ! sources.length && ! manual.trim() ) {
				countEl.textContent = '';
				paintWhy();
				lastRecipients = null;
				if ( msgpv ) {
					msgpv();
				}
				return;
			}
			countEl.textContent = T.checking;
			api( 'recipients', { sources: sources, manual: manual, channel: channel(), sender: ( $( '[name="sender"]:checked', send ) || $( '[name="sender"]', send ) || {} ).value || 'info' } ).then( function ( r ) {
				countEl.textContent = r.count ? fmt( T.recipients, r.count ) + ( r.sample && r.sample.length ? ' · ' + r.sample.map( function ( x ) {
					return x.name ? x.name : x.to;
				} ).join( ', ' ) + ( r.count > r.sample.length ? '…' : '' ) : '' ) : T.noRecipients;
				if ( r.quota_note ) {
					countEl.textContent += ' · ' + r.quota_note;
				}
				countEl.classList.toggle( 'is-empty', ! r.count );
				paintWhy( r.why );
				lastRecipients = r;
				if ( msgpv ) {
					msgpv();
				}
			} ).catch( function () {
				countEl.textContent = '';
				paintWhy();
			} );
		}, 500 );
		var lastRecipients = null;
		var whyEl = $( '[data-recipient-why]', send );
		// Seçilen listeden neden kişi gelmediği (adres yok, izin yok, zaten listede) satır satır.
		var paintWhy = function ( lines ) {
			if ( ! whyEl ) {
				return;
			}
			whyEl.textContent = '';
			( lines || [] ).forEach( function ( l ) {
				var li = document.createElement( 'li' );
				li.textContent = l;
				whyEl.appendChild( li );
			} );
			whyEl.hidden = ! ( lines && lines.length );
		};

		// Sitenin (WordPress saat dilimi) şu anki saati: zamanlanmış gönderimi buna göre girersiniz.
		var clock = $( '[data-site-clock]', send );
		if ( clock ) {
			var skew = parseInt( clock.getAttribute( 'data-now' ), 10 ) * 1000 - Date.now();
			var off = parseInt( clock.getAttribute( 'data-offset' ), 10 ) * 1000;
			var two = function ( n ) {
				return ( n < 10 ? '0' : '' ) + n;
			};
			var tick = function () {
				var d = new Date( Date.now() + skew + off );
				$( '[data-site-clock-value]', clock ).textContent = two( d.getUTCDate() ) + '.' + two( d.getUTCMonth() + 1 ) + '.' + d.getUTCFullYear() + ' ' + two( d.getUTCHours() ) + ':' + two( d.getUTCMinutes() ) + ':' + two( d.getUTCSeconds() );
			};
			tick();
			setInterval( tick, 1000 );
		}

		/* WhatsApp / SMS önizlemesi: kanalın kendi kurallarıyla (uzunluk, SMS parçası, biçim, desteklenmeyen karakter). */
		var msgpv = ( function () {
			var box = $( '[data-msg-preview]', send );
			var ta = $( '[data-msg-text]', send );
			if ( ! box || ! ta ) {
				return null;
			}
			var M = T.msg || {};
			var boot = {};
			try {
				boot = JSON.parse( box.getAttribute( 'data-boot' ) || '{}' );
			} catch ( e ) {}
			var esc = function ( x ) {
				return String( x == null ? '' : x ).replace( /[&<>"']/g, function ( c ) {
					return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ c ];
				} );
			};
			var f = function ( str ) {
				var a = arguments, i = 0;
				return String( str || '' ).replace( /%(\d\$)?[sd]/g, function ( m, pos ) {
					i++;
					return a[ pos ? parseInt( pos, 10 ) : i ];
				} );
			};
			var num = function ( n ) {
				return Number( n ).toLocaleString( document.documentElement.lang || undefined );
			};
			// GSM 03.38 temel alfabe; uzantı tablosundakiler iki karakter sayılır.
			var GSM = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
			var GSM_EXT = '^{}\\[~]|€';
			var TR_SHIFT = 'çğışĞİŞ';
			var TR_ASCII = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ş': 's', 'Ğ': 'G', 'İ': 'I', 'Ş': 'S', 'Ç': 'C', 'ö': 'o', 'Ö': 'O', 'ü': 'u', 'Ü': 'U' };
			var sms = function ( text, turkish ) {
				var len = 0, bad = [], out = '';
				Array.from( text ).forEach( function ( ch ) {
					if ( ! turkish && TR_ASCII[ ch ] ) {
						ch = TR_ASCII[ ch ];
					}
					out += ch;
					if ( GSM.indexOf( ch ) > -1 ) {
						len += 1;
					} else if ( GSM_EXT.indexOf( ch ) > -1 || ( turkish && TR_SHIFT.indexOf( ch ) > -1 ) ) {
						len += 2;
					} else {
						len += 1;
						if ( bad.indexOf( ch ) === -1 && ch !== '\uFE0F' && ch !== '\u200D' ) {
							bad.push( ch );
						}
					}
				} );
				var one = turkish ? 155 : 160, part = turkish ? 146 : 153;
				var parts = len <= one ? ( len ? 1 : 0 ) : Math.ceil( len / part );
				return { len: len, parts: parts, one: one, part: part, cap: parts <= 1 ? one : parts * part, bad: bad, text: out };
			};
			var waHtml = function ( text ) {
				var h = esc( text );
				h = h.replace( /```([\s\S]+?)```/g, '<code>$1</code>' );
				h = h.replace( /(^|[\s.,;:!?(])\*(\S(?:[^*\n]*\S)?)\*(?=$|[\s.,;:!?)])/g, '$1<strong>$2</strong>' );
				h = h.replace( /(^|[\s.,;:!?(])_(\S(?:[^_\n]*\S)?)_(?=$|[\s.,;:!?)])/g, '$1<em>$2</em>' );
				h = h.replace( /(^|[\s.,;:!?(])~(\S(?:[^~\n]*\S)?)~(?=$|[\s.,;:!?)])/g, '$1<s>$2</s>' );
				return h.replace( /(https?:\/\/[^\s<]+)/g, '<span class="flxi-msgpv__link">$1</span>' );
			};
			var conn = function ( ch ) {
				var list = boot[ ch ] || [];
				var sel = $( 'select[name="connection_' + ch + '"]', send );
				var id = sel ? parseInt( sel.value, 10 ) : 0;
				for ( var i = 0; i < list.length; i++ ) {
					if ( list[ i ].id === id ) {
						return list[ i ];
					}
				}
				return list[ 0 ] || {};
			};
			var paint = function () {
				var ch = channel();
				if ( ch !== 'whatsapp' && ch !== 'sms' ) {
					return;
				}
				var c = conn( ch );
				var first = lastRecipients && lastRecipients.sample && lastRecipients.sample[ 0 ] ? lastRecipients.sample[ 0 ] : null;
				var full = first && first.name ? first.name : M.sampleName;
				var raw = ta.value;
				var hasVar = /\{(ad|ad_soyad|telefon)\}/.test( raw );
				var mk = $( '[data-msg-marketing]', send );
				var foot = boot.optout && boot.optout[ ch ] && ( ! mk || mk.checked ) ? boot.optout[ ch ] : '';
				// {Merhaba|Selam} çeşitlemesi: önizlemede ilk seçenek.
				raw = raw.replace( /\{([^{}]*\|[^{}]*)\}/g, function ( m0, a ) { return a.split( '|' )[ 0 ]; } );
				if ( foot && raw.trim() && raw.indexOf( foot ) === -1 ) {
					raw = raw.replace( /\s+$/, '' ) + ( ch === 'whatsapp' ? '\n\n_' + foot + '_' : '\n' + foot );
				}
				var text = raw.replace( /\{ad_soyad\}/g, full ).replace( /\{ad\}/g, String( full ).split( /\s+/ )[ 0 ] ).replace( /\{telefon\}/g, first && first.to ? first.to : '905301234567' );
				var count = lastRecipients ? lastRecipients.count : 0;
				var notes = [], stat = '', pct = 0, level = '';
				var now = new Date();
				var time = ( now.getHours() < 10 ? '0' : '' ) + now.getHours() + ':' + ( now.getMinutes() < 10 ? '0' : '' ) + now.getMinutes();
				box.className = 'flxi-msgpv is-' + ch;
				var body;
				if ( ch === 'sms' ) {
					var tr = c.encoding !== '';
					var m = sms( text, tr );
					body = esc( m.text );
					$( '[data-msg-title]', box ).textContent = c.header || boot.site || 'SMS';
					$( '[data-msg-sub]', box ).textContent = M.smsSub;
					stat = f( M.smsStat, num( m.len ), num( m.cap ), num( m.parts ) );
					pct = m.cap ? Math.min( 100, Math.round( m.len / m.cap * 100 ) ) : 0;
					if ( m.parts > 6 ) {
						level = 'bad';
						notes.push( [ 'bad', M.smsTooLong ] );
					} else if ( m.parts > 1 ) {
						level = 'warn';
						notes.push( [ 'warn', f( M.smsParts, num( m.parts ), num( m.one ) ) ] );
					}
					if ( count && m.parts ) {
						notes.push( [ '', f( M.smsCredits, num( count ), num( m.parts ), num( count * m.parts ) ) ] );
					}
					if ( m.bad.length ) {
						level = level || 'warn';
						notes.push( [ 'warn', f( M.smsBad, m.bad.slice( 0, 8 ).join( ' ' ) ) ] );
					}
					notes.push( [ '', tr ? M.smsTr : M.smsAscii ] );
					notes.push( [ '', c.iys && c.iys !== '0' ? M.smsIysOn : M.smsIysOff ] );
				} else {
					var n = Array.from( text ).length;
					body = waHtml( text );
					$( '[data-msg-title]', box ).textContent = c.title || boot.site || 'WhatsApp';
					$( '[data-msg-sub]', box ).textContent = c.me ? '+' + String( c.me ).replace( /\D/g, '' ) : ( c.name || '' );
					stat = f( M.waStat, num( n ), num( 4096 ) );
					pct = Math.min( 100, Math.round( n / 4096 * 100 ) );
					if ( n > 4096 ) {
						level = 'bad';
						notes.push( [ 'bad', M.waTooLong ] );
					}
					if ( c.type === 'wacloud' ) {
						notes.push( [ 'warn', M.waWindow ] );
					} else {
						if ( c.state && c.state !== 'open' ) {
							notes.push( [ 'bad', M.waNotOpen ] );
						}
						notes.push( [ '', M.waUnofficial ] );
					}
					notes.push( [ '', M.waFormat ] );
				}
				if ( hasVar ) {
					notes.push( [ '', f( M.varNote, full ) ] );
				}
				$( '[data-msg-chat]', box ).innerHTML = raw.trim() ? '<div class="flxi-msgpv__bubble"><div class="flxi-msgpv__text">' + body + '</div><span class="flxi-msgpv__time">' + time + '</span></div>' : '<p class="flxi-muted">' + esc( M.empty ) + '</p>';
				$( '[data-msg-stat]', box ).textContent = stat;
				var bar = $( '[data-msg-bar]', box );
				bar.style.width = pct + '%';
				bar.parentNode.className = 'flxi-bar' + ( level ? ' is-' + level : '' );
				$( '[data-msg-notes]', box ).innerHTML = notes.map( function ( x ) {
					return '<li' + ( x[ 0 ] ? ' class="is-' + x[ 0 ] + '"' : '' ) + '>' + esc( x[ 1 ] ) + '</li>';
				} ).join( '' );
			};
			ta.addEventListener( 'input', paint );
			var mkSwitch = $( '[data-msg-marketing]', send );
			if ( mkSwitch ) {
				mkSwitch.addEventListener( 'change', paint );
			}
			// Kampanya medyası: WordPress ortam kütüphanesinden seç.
			var pick = $( '[data-media-pick]', send );
			if ( pick ) {
				if ( ! ( window.wp && wp.media ) ) {
					pick.hidden = true;
				} else {
					pick.addEventListener( 'click', function () {
						var frame = wp.media( { multiple: false } );
						frame.on( 'select', function () {
							var a = frame.state().get( 'selection' ).first().toJSON();
							$( '[data-media-url]', send ).value = a.url || '';
						} );
						frame.open();
					} );
				}
			}
			$$( 'select[name^="connection_"]', send ).forEach( function ( el ) {
				el.addEventListener( 'change', paint );
			} );
			return paint;
		}() );

		$$( 'input[name="channel"]', send ).forEach( function ( r ) {
			r.addEventListener( 'change', applyChannel );
		} );
		$$( '[data-recipients]', send ).forEach( function ( el ) {
			el.addEventListener( 'input', countRecipients );
			el.addEventListener( 'change', countRecipients );
		} );
		if ( spv ) {
			$$( '[data-preview]', send ).forEach( function ( el ) {
				el.addEventListener( 'input', spv.later );
				el.addEventListener( 'change', spv.later );
			} );
			onEditorChange( spv.later );
			setupChips( send, spv.later );
			spv.load();
		} else {
			setupChips( send );
		}
		applyChannel();

		/* Onay penceresi düğmedeki data-flx-confirm ile (flx-brand modal). */
		send.addEventListener( 'submit', function () {
			if ( window.tinymce ) {
				window.tinymce.triggerSave();
			}
		} );

		var free = $( '[data-test-free]', send );
		if ( free ) {
			free.addEventListener( 'click', function () {
				var st = free.parentNode.querySelector( '.flxi-status' );
				var f = formFields( send );
				status( st, T.sending );
				free.disabled = true;
				// Gönderim ekranında test: kayıt ekranındaki serbest önizleme ile aynı içerik, alıcı = ben
				api( 'test-email', { key: '', free: f, sender: f.sender } ).then( function ( r ) {
					status( st, r.ok ? fmt( T.sentTo, r.to ) : T.failed + ( r.error ? ': ' + r.error : '' ), r.ok ? 'ok' : 'err' );
				} ).catch( function ( er ) {
					status( st, T.failed + ': ' + er.message, 'err' );
				} ).then( function () {
					free.disabled = false;
				} );
			} );
		}
	}

	/* Toplu gönderim ilerlemesi: açık sekme kuyruğu da iter (cron'a ek).
	   Gizli sekmede durur. Gönderim ilerlerken 1,5 sn; aynı yanıtta 15 sn'ye çıkar.
	   Kota molası 5 dk. Hata ve HTTP 429 katlanarak en çok 60 sn. Tek istek uçuşta. */
	var prog = $( '.flxi-progress[data-campaign]' );
	if ( prog && prog.getAttribute( 'data-open' ) === '1' ) {
		var cid = parseInt( prog.getAttribute( 'data-campaign' ), 10 );
		var txt = $( '[data-progress-text]', prog );
		var bar = $( '.flxi-bar span', prog );
		var tpl = txt ? txt.textContent : '';
		var progBusy = false, progFails = 0, progQuiet = 0, progTimer = 0, progSnap = '', progHold = false, progDone = false, progWake = false;
		var progDelay = function () {
			if ( progFails ) {
				return Math.min( 60000, 1500 * Math.pow( 2, Math.min( 6, progFails ) ) );
			}
			if ( progHold ) {
				return 300000;
			}
			if ( ! progQuiet ) {
				return 1500;
			}
			return Math.min( 15000, 1500 + Math.min( progQuiet, 3 ) * 4500 );
		};
		var progArm = function ( ms ) {
			clearTimeout( progTimer );
			progTimer = 0;
			if ( document.hidden ) {
				return;
			}
			progTimer = setTimeout( tick, ms );
		};
		var tick = function () {
			progTimer = 0;
			if ( document.hidden || progBusy ) {
				return;
			}
			progBusy = true;
			api( 'queue/run', { campaign: cid } ).then( function ( r ) {
				progFails = 0;
				var c = r.campaign;
				if ( ! c ) {
					progDone = true;
					return;
				}
				var done = ( +c.sent ) + ( +c.failed ) + ( +c.skipped );
				var pct = c.total ? Math.round( done * 100 / c.total ) : 100;
				if ( bar ) {
					bar.style.width = pct + '%';
				}
				if ( txt ) {
					// "%1$s / %2$s … %3$s" kalıbındaki ilk üç sayıyı güncelle
					var n = [ c.sent, c.total, c.failed ];
					var i = 0;
					txt.textContent = tpl.replace( /[\d.,]+/g, function ( m ) {
						return i < 3 ? String( n[ i++ ] ) : m;
					} );
				}
				var note = $( '[data-quota-paused]', prog );
				if ( r.paused_until && note ) {
					note.textContent = r.paused_text || '';
					note.hidden = false;
				}
				var active = c.status === 'running' || c.status === 'queued';
				if ( ! active ) {
					progDone = true;
					prog.classList.add( 'is-done' );
					setTimeout( function () {
						window.location.reload();
					}, 900 );
					return;
				}
				var snap = [ c.status, c.sent, c.failed, c.skipped, c.total, r.paused_until || 0 ].join( ':' );
				var changed = snap !== progSnap;
				if ( changed ) {
					progSnap = snap;
					progQuiet = 0;
				}
				progHold = !!( r.paused_until && active );
				var wait = progDelay();
				if ( ! changed && ! progHold ) {
					progQuiet = Math.min( 6, progQuiet + 1 );
				}
				progArm( wait );
			} ).catch( function () {
				progFails = Math.min( 8, progFails + 1 );
				progHold = false;
				progArm( progDelay() );
			} ).then( function () {
				progBusy = false;
				if ( progWake && ! progDone && ! document.hidden && ! progTimer ) {
					progWake = false;
					tick();
				}
				progWake = false;
			} );
		};
		document.addEventListener( 'visibilitychange', function () {
			clearTimeout( progTimer );
			progTimer = 0;
			if ( document.hidden ) {
				progWake = false;
				return;
			}
			progQuiet = 0;
			if ( progBusy ) {
				progWake = true;
				return;
			}
			tick();
		} );
		document.addEventListener( 'pointerdown', function () {
			if ( ! progQuiet || progFails || progBusy || progHold || document.hidden ) {
				return;
			}
			progQuiet = 0;
			progArm( 1500 );
		} );
		tick();
	}

	/* ---------------- Aç / kapa (kara liste "Ekle") ---------------- */

	$$( '[data-flxi-toggle]' ).forEach( function ( b ) {
		b.addEventListener( 'click', function () {
			var el = $( b.getAttribute( 'data-flxi-toggle' ) );
			if ( el ) {
				el.hidden = ! el.hidden;
				if ( ! el.hidden ) {
					var f = el.querySelector( 'input:not([type=hidden])' );
					if ( f ) {
						f.focus();
					}
				}
			}
		} );
	} );

	/* ---------------- Kayıtlar ---------------- */

	var dlg = $( '#flxi-log-dialog' );
	if ( dlg ) {
		var openLog = function ( id ) {
			var meta = $( '[data-log-meta]', dlg );
			var frame = $( '[data-log-frame]', dlg );
			meta.innerHTML = '';
			$( '#flxi-log-title', dlg ).textContent = '…';
			if ( dlg.showModal ) {
				dlg.showModal();
			} else {
				dlg.setAttribute( 'open', '' );
			}
			api( 'log/' + id, null, 'GET' ).then( function ( r ) {
				$( '#flxi-log-title', dlg ).textContent = r.subject || r.recipient;
				var rows = [
					[ 'To', r.recipient ],
					[ 'From', r.sender ],
					[ 'Status', r.status + ( r.error ? ' · ' + r.error : '' ) ],
					[ 'Mailer', r.mailer ],
					[ 'Template', r.template ],
					[ 'Source', r.source ],
					[ 'Time', r.created_at + ' UTC' ]
				];
				rows.forEach( function ( p ) {
					if ( ! p[ 1 ] ) {
						return;
					}
					var dt = document.createElement( 'dt' );
					var dd = document.createElement( 'dd' );
					dt.textContent = p[ 0 ];
					dd.textContent = p[ 1 ];
					meta.appendChild( dt );
					meta.appendChild( dd );
				} );
				frame.srcdoc = r.body || '<p style="font-family:sans-serif;color:#888;margin:16px">—</p>';
			} ).catch( function ( e ) {
				$( '#flxi-log-title', dlg ).textContent = T.error + ': ' + e.message;
			} );
		};
		$$( '.flxi-logrow' ).forEach( function ( row ) {
			row.addEventListener( 'click', function () {
				openLog( row.getAttribute( 'data-log' ) );
			} );
			row.addEventListener( 'keydown', function ( e ) {
				if ( e.key === 'Enter' || e.key === ' ' ) {
					e.preventDefault();
					openLog( row.getAttribute( 'data-log' ) );
				}
			} );
		} );
		$( '[data-close]', dlg ).addEventListener( 'click', function () {
			dlg.close ? dlg.close() : dlg.removeAttribute( 'open' );
		} );
		dlg.addEventListener( 'click', function ( e ) {
			if ( e.target === dlg && dlg.close ) {
				dlg.close();
			}
		} );
	}

	/* ---------------- Ayarlar ---------------- */

	var mailer = $$( 'input[data-mailer]' );
	if ( mailer.length ) {
		var applyMailer = function () {
			var v = ( mailer.filter( function ( i ) {
				return i.checked;
			} )[ 0 ] || {} ).value;
			$$( '[data-for-mailer]' ).forEach( function ( el ) {
				el.hidden = el.getAttribute( 'data-for-mailer' ) !== v;
			} );
			mailer.forEach( function ( i ) {
				i.parentNode.classList.toggle( 'is-active', i.checked );
			} );
		};
		mailer.forEach( function ( i ) {
			i.addEventListener( 'change', applyMailer );
		} );
		applyMailer();
	}

	var preset = $( '[data-preset-hostinger]' );
	if ( preset ) {
		preset.addEventListener( 'click', function () {
			var set = function ( n, v ) {
				var el = $( '[name="flxi[' + n + ']"]' );
				if ( el ) {
					el.value = v;
					el.dispatchEvent( new Event( 'change', { bubbles: true } ) );
				}
			};
			set( 'smtp_host', 'smtp.hostinger.com' );
			set( 'smtp_port', '465' );
			set( 'smtp_secure', 'ssl' );
			var user = $( '[name="flxi[smtp_user]"]' );
			var from = $( '[name="flxi[from_email]"]' );
			if ( user && ! user.value ) {
				user.value = from && from.value ? from.value : user.placeholder;
			}
			var auth = $( '[name="flxi[smtp_auth]"]' );
			if ( auth ) {
				auth.checked = true;
			}
			var pass = $( '[name="flxi[smtp_pass]"]' );
			if ( pass && ! pass.disabled ) {
				pass.focus();
			}
		} );
	}

	var testSettings = $( '[data-test-settings]' );
	if ( testSettings ) {
		testSettings.addEventListener( 'click', function () {
			var st = testSettings.parentNode.querySelector( '.flxi-status' );
			status( st, T.sending );
			testSettings.disabled = true;
			api( 'test-email', { to: $( '#flxi-test-to' ).value, sender: $( '#flxi-test-sender' ).value } ).then( function ( r ) {
				status( st, r.ok ? fmt( T.sentTo, r.to ) : T.failed + ( r.error ? ': ' + r.error : '' ), r.ok ? 'ok' : 'err' );
			} ).catch( function ( e ) {
				status( st, T.failed + ': ' + e.message, 'err' );
			} ).then( function () {
				testSettings.disabled = false;
			} );
		} );
	}

	var mbTest = $( '[data-mailbox-test]' );
	if ( mbTest ) {
		mbTest.addEventListener( 'click', function () {
			var st = mbTest.parentNode.querySelector( '.flxi-status' );
			status( st, T.checking );
			mbTest.disabled = true;
			api( 'mailbox/test', {} ).then( function ( r ) {
				status( st, r.message, r.ok ? 'ok' : 'err' );
			} ).catch( function ( e ) {
				status( st, e.message, 'err' );
			} ).then( function () {
				mbTest.disabled = false;
			} );
		} );
	}

	var dnsBtn = $( '[data-dns-check]' );
	if ( dnsBtn ) {
		dnsBtn.addEventListener( 'click', function () {
			var st = dnsBtn.parentNode.querySelector( '.flxi-status' );
			var out = $( '[data-dns-out]' );
			status( st, T.checking );
			dnsBtn.disabled = true;
			api( 'dns', {} ).then( function ( r ) {
				status( st, r.domain + ( r.error ? ' · ' + r.error : '' ), r.error ? 'err' : 'ok' );
				out.innerHTML = '';
				[ [ 'SPF', r.spf ], [ 'DMARC', r.dmarc ], [ 'MX', ( r.mx || [] ).join( ', ' ) ] ].forEach( function ( p ) {
					var dt = document.createElement( 'dt' );
					var dd = document.createElement( 'dd' );
					dt.textContent = p[ 0 ];
					if ( p[ 1 ] ) {
						var code = document.createElement( 'code' );
						code.textContent = p[ 1 ];
						dd.appendChild( code );
					} else {
						dd.textContent = '—';
						dd.className = p[ 0 ] === 'SPF' ? 'flxi-err' : 'flxi-muted';
					}
					out.appendChild( dt );
					out.appendChild( dd );
				} );
			} ).catch( function ( e ) {
				status( st, T.error + ': ' + e.message, 'err' );
			} ).then( function () {
				dnsBtn.disabled = false;
			} );
		} );
	}

	/* Logo seçici (WP ortam kütüphanesi) */
	var brandPv = null;
	$$( '[data-media]' ).forEach( function ( box ) {
		var img = $( '[data-media-img]', box );
		var input = $( '[data-media-input]', box );
		var pick = $( '[data-media-pick]', box );
		var clear = $( '[data-media-clear]', box );
		var def = img ? img.getAttribute( 'src' ) : '';
		if ( pick ) {
			pick.addEventListener( 'click', function () {
				if ( ! window.wp || ! window.wp.media ) {
					return;
				}
				var fr = window.wp.media( { title: T.chooseLogo, button: { text: T.use }, library: { type: 'image' }, multiple: false } );
				fr.on( 'select', function () {
					var a = fr.state().get( 'selection' ).first().toJSON();
					input.value = a.url;
					if ( img ) {
						img.src = a.url;
					}
					input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
				} );
				fr.open();
			} );
		}
		if ( clear ) {
			clear.addEventListener( 'click', function () {
				input.value = '';
				if ( img ) {
					var back = clear.getAttribute( 'data-media-clear' ) || def || '';
					img.src = flxiSafeUrl( back );
				}
				input.dispatchEvent( new Event( 'change', { bubbles: true } ) );
			} );
		}
	} );

	var brandFrame = $( '[data-brand-preview]' );
	if ( brandFrame ) {
		var brandRoot = brandFrame.closest( '.flxi-preview' ) || document;
		brandPv = Preview( brandRoot, function () {
			var b = {};
			$$( '[data-brand]' ).forEach( function ( el ) {
				var m = /^flxi\[([a-z_]+)\](?:\[([a-z_]+)\])?$/.exec( el.name || '' );
				if ( ! m || ( 'radio' === el.type && ! el.checked ) ) {
					return;
				}
				if ( m[ 2 ] ) {
					b[ m[ 1 ] ] = b[ m[ 1 ] ] || {};
					b[ m[ 1 ] ][ m[ 2 ] ] = el.value;
				} else {
					b[ m[ 1 ] ] = el.value;
				}
			} );
			return { key: 'brand', fields: { brand: b } };
		} );
		if ( brandPv ) {
			$$( '[data-brand]' ).forEach( function ( el ) {
				el.addEventListener( 'input', brandPv.later );
				el.addEventListener( 'change', brandPv.later );
			} );
			brandPv.load();
		}
	}
}() );
