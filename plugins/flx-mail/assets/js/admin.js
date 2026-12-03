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

	/* ---------------- Bağlantılar ---------------- */

	/* Test penceresi: alıcı, senaryolar (metin/resim/ses/belge/şablon), önizleme, sonuçlar */
	var td = document.getElementById( 'flxi-test-dialog' );
	if ( td ) {
		var TT = T.test || {}, SM = T.samples || {};
		var tbody = $( '[data-test-body]', td );
		var th = function ( v ) {
			var d = document.createElement( 'div' );
			d.textContent = v == null ? '' : String( v );
			return d.innerHTML;
		};
		var ICON = {
			text: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg>',
			image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>',
			audio: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
			document: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
			template: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>'
		};
		var ts = { id: 0, type: '', scen: [], sel: {}, tpls: null, tpl: null };
		var lsGet = function ( k ) {
			try {
				return localStorage.getItem( k ) || '';
			} catch ( e ) {
				return '';
			}
		};
		var lsSet = function ( k, v ) {
			try {
				localStorage.setItem( k, v );
			} catch ( e ) {}
		};
		var clock = function () {
			var d = new Date();
			return ( '0' + d.getHours() ).slice( -2 ) + ':' + ( '0' + d.getMinutes() ).slice( -2 );
		};
		var tplText = function () {
			if ( ! ts.tpl ) {
				return '';
			}
			var body = ts.tpl.body || ts.tpl.name;
			$$( '[data-tpl-param]', tbody ).forEach( function ( inp, i ) {
				body = body.split( '{{' + ( i + 1 ) + '}}' ).join( inp.value || '{{' + ( i + 1 ) + '}}' );
			} );
			return body;
		};
		var bubble = function ( k ) {
			var txt = ( $( '[data-test-text]', tbody ) || {} ).value || '';
			var cap = ( $( '[data-test-cap]', tbody ) || {} ).value || '';
			var meta = '<span class="flxi-bubble__meta">' + clock() + ' <span data-tick></span></span>';
			var inner = '';
			if ( k === 'text' ) {
				inner = '<div class="flxi-bubble__text">' + th( txt ) + '</div>';
			} else if ( k === 'image' ) {
				inner = '<img src="' + th( SM.image ) + '" alt="" class="flxi-bubble__img">' + ( cap ? '<div class="flxi-bubble__text">' + th( cap ) + '</div>' : '' );
			} else if ( k === 'audio' ) {
				inner = '<audio controls preload="none" src="' + th( SM.audio ) + '"></audio>';
			} else if ( k === 'document' ) {
				inner = '<div class="flxi-bubble__doc">' + ICON.document + '<div><strong>' + th( TT.pdfName ) + '</strong><small>' + th( TT.pdfMeta ) + '</small></div></div>' + ( cap ? '<div class="flxi-bubble__text">' + th( cap ) + '</div>' : '' );
			} else if ( k === 'template' ) {
				inner = '<div class="flxi-bubble__text">' + ( ts.tpl ? th( tplText() ) : '<em>' + th( TT.tplPick ) + '</em>' ) + '</div>';
			}
			return '<div class="flxi-bubble flxi-bubble--' + th( k ) + '" data-bubble="' + th( k ) + '">' + inner + meta + '<div class="flxi-bubble__err" data-err hidden></div></div>';
		};
		var tpreview = function () {
			var box = $( '[data-test-preview]', tbody );
			var list = ts.scen.filter( function ( k ) {
				return ts.sel[ k ];
			} );
			box.innerHTML = list.length ? list.map( bubble ).join( '' ) : '<p class="flxi-muted">' + th( TT.needOne ) + '</p>';
			$( '[data-test-cap-row]', tbody ).hidden = ! ( ts.sel.image || ts.sel.document );
			var tr = $( '[data-test-text-row]', tbody );
			if ( tr ) {
				tr.hidden = ! ts.sel.text;
			}
			var tp = $( '[data-test-tpl-row]', tbody );
			if ( tp ) {
				tp.hidden = ! ts.sel.template;
			}
			var go = $( '[data-test-send]', tbody );
			go.textContent = list.length > 1 ? TT.sendN.replace( '%d', list.length ) : TT.send;
			go.disabled = ! list.length;
		};
		var loadTpls = function () {
			var row = $( '[data-test-tpl-row]', tbody );
			if ( ! row || ts.tpls ) {
				return;
			}
			var sel = $( 'select', row ), st = $( '.flxi-status', row );
			status( st, TT.tplLoad );
			api( 'wacloud/' + ts.id + '/templates', null, 'GET' ).then( function ( list ) {
				ts.tpls = list.filter( function ( t ) {
					return t.status === 'approved';
				} );
				status( st, ts.tpls.length ? '' : TT.tplNone );
				sel.innerHTML = '<option value="">' + th( TT.tplPick ) + '</option>' + ts.tpls.map( function ( t, i ) {
					return '<option value="' + i + '">' + th( t.name + ' · ' + t.lang ) + '</option>';
				} ).join( '' );
			} ).catch( function ( e ) {
				ts.tpls = [];
				status( st, e.message, 'err' );
			} );
		};
		var trender = function ( b ) {
			var state = ( $( '[data-wa-state="' + ts.id + '"]' ) || { getAttribute: function () {
				return '';
			} } ).getAttribute( 'data-state' );
			var wa = ts.type !== 'netgsm' && ts.scen.length > 1;
			var html = '<p class="flxi-muted flxi-test__sub">' + th( b.getAttribute( 'data-label' ) ) + '</p>';
			html += '<div class="flxi-test__check"><button type="button" class="button" data-test-check>' + th( TT.check ) + '</button> <span class="flxi-status" aria-live="polite"></span><small class="flxi-muted">' + th( TT.checkHelp ) + '</small></div>';
			if ( wa && ts.type !== 'wacloud' && state && state !== 'open' ) {
				html += '<p class="flxi-callout flxi-callout--warn">' + th( TT.notOpen ) + '</p>';
			}
			if ( ts.type === 'wacloud' ) {
				html += '<p class="flxi-callout">' + th( TT.window ) + '</p>';
			}
			if ( ! wa ) {
				html += '<p class="flxi-callout">' + th( TT.smsNote ) + '</p>';
			}
			html += '<div class="flxi-test__grid"><div class="flxi-test__form">';
			html += '<label class="flxi-field"><span>' + th( TT.to ) + '</span><input type="tel" inputmode="tel" data-test-to placeholder="905301234567" value="' + th( lsGet( 'flxi-test-to' ) ) + '"><small class="flxi-muted">' + th( TT.toHelp ) + '</small></label>';
			if ( wa ) {
				html += '<fieldset class="flxi-test__scen"><legend>' + th( TT.scenarios ) + '</legend>' + ts.scen.map( function ( k ) {
					return '<label class="flxi-chip"><input type="checkbox" value="' + th( k ) + '"' + ( ts.sel[ k ] ? ' checked' : '' ) + '>' + ( ICON[ k ] || '' ) + '<span>' + th( TT[ k ] ) + '</span></label>';
				} ).join( '' ) + '</fieldset>';
			}
			html += '<label class="flxi-field" data-test-text-row><span>' + th( TT.message ) + '</span><textarea rows="3" data-test-text>' + th( wa ? TT.sampleText : TT.sampleSms ) + '</textarea></label>';
			html += '<label class="flxi-field" data-test-cap-row hidden><span>' + th( TT.caption ) + '</span><input type="text" data-test-cap value="' + th( TT.sampleCap ) + '"></label>';
			if ( ts.scen.indexOf( 'template' ) > -1 ) {
				html += '<div class="flxi-field" data-test-tpl-row hidden><span>' + th( TT.template ) + '</span><select data-test-tpl><option value="">' + th( TT.tplLoad ) + '</option></select><div data-tpl-params></div><span class="flxi-status"></span></div>';
			}
			html += '</div><div class="flxi-test__phone"><div class="flxi-test__phonehead">' + th( TT.preview ) + ( wa ? '' : ' · ' + th( TT.sms ) ) + '</div><div class="flxi-test__chat' + ( wa ? '' : ' is-sms' ) + '" data-test-preview></div></div></div>';
			html += '<div class="flxi-test__foot"><span class="flxi-status" data-test-sum aria-live="polite"></span><button type="button" class="button button-primary" data-test-send>' + th( TT.send ) + '</button></div>';
			tbody.innerHTML = html;
			tpreview();

			$( '[data-test-check]', tbody ).addEventListener( 'click', function () {
				var st = this.nextElementSibling, btn = this;
				status( st, T.testing );
				btn.disabled = true;
				api( 'connection-test', { id: ts.id, to: '' } ).then( function ( r ) {
					status( st, r.ok ? T.ok : T.error + ': ' + ( r.error || '' ), r.ok ? 'ok' : 'err' );
				} ).catch( function ( e ) {
					status( st, T.error + ': ' + e.message, 'err' );
				} ).then( function () {
					btn.disabled = false;
				} );
			} );
			$$( '.flxi-test__scen input', tbody ).forEach( function ( c ) {
				c.addEventListener( 'change', function () {
					ts.sel[ c.value ] = c.checked;
					if ( c.value === 'template' && c.checked ) {
						loadTpls();
					}
					tpreview();
				} );
			} );
			[ '[data-test-text]', '[data-test-cap]' ].forEach( function ( q ) {
				var el = $( q, tbody );
				el.addEventListener( 'input', debounce( tpreview, 150 ) );
			} );
			var tsel = $( '[data-test-tpl]', tbody );
			if ( tsel ) {
				tsel.addEventListener( 'change', function () {
					ts.tpl = tsel.value === '' ? null : ts.tpls[ +tsel.value ];
					var pb = $( '[data-tpl-params]', tbody ), n = ts.tpl ? ts.tpl.params : 0, out = '';
					for ( var i = 1; i <= n; i++ ) {
						out += '<input type="text" data-tpl-param placeholder="' + th( TT.tplParam.replace( '%d', i ) ) + '">';
					}
					pb.innerHTML = out;
					$$( '[data-tpl-param]', pb ).forEach( function ( inp ) {
						inp.addEventListener( 'input', debounce( tpreview, 150 ) );
					} );
					tpreview();
				} );
			}
			$( '[data-test-send]', tbody ).addEventListener( 'click', function () {
				var btn = this, sum = $( '[data-test-sum]', tbody );
				var to = $( '[data-test-to]', tbody ).value.trim();
				var list = ts.scen.filter( function ( k ) {
					return ts.sel[ k ];
				} );
				if ( ! to ) {
					status( sum, TT.needTo, 'err' );
					$( '[data-test-to]', tbody ).focus();
					return;
				}
				lsSet( 'flxi-test-to', to );
				tpreview();
				btn.disabled = true;
				var okN = 0, i = 0;
				var next = function () {
					if ( i >= list.length ) {
						status( sum, TT.summary.replace( '%1$d', okN ).replace( '%2$d', list.length ) + ( okN ? ' ' + TT.checkPhone : '' ), okN === list.length ? 'ok' : 'err' );
						btn.disabled = false;
						return;
					}
					var k = list[ i++ ], bub = $( '[data-bubble="' + k + '"]', tbody );
					var tick = $( '[data-tick]', bub ), err = $( '[data-err]', bub );
					bub.classList.add( 'is-sending' );
					if ( bub.scrollIntoView ) {
						bub.scrollIntoView( { block: 'nearest', behavior: 'smooth' } );
					}
					tick.textContent = '🕓';
					status( sum, TT.sending + ' ' + i + '/' + list.length );
					var data = { id: ts.id, to: to, scenario: k, text: $( '[data-test-text]', tbody ).value, caption: $( '[data-test-cap]', tbody ).value };
					if ( k === 'template' && ts.tpl ) {
						data.template = { name: ts.tpl.name, lang: ts.tpl.lang, params: $$( '[data-tpl-param]', tbody ).map( function ( x ) {
							return x.value;
						} ) };
					}
					api( 'connection-test', data ).then( function ( r ) {
						return r;
					}, function ( e ) {
						return { ok: false, error: e.message };
					} ).then( function ( r ) {
						bub.classList.remove( 'is-sending' );
						bub.classList.add( r.ok ? 'is-ok' : 'is-err' );
						tick.textContent = r.ok ? '✓✓' : '✕';
						tick.title = r.ok ? TT.delivered : T.error;
						if ( ! r.ok ) {
							err.hidden = false;
							err.textContent = r.error || T.error;
						} else {
							okN++;
						}
						next();
					} );
				};
				next();
			} );
		};
		$$( '[data-conn-test]' ).forEach( function ( b ) {
			b.addEventListener( 'click', function () {
				ts.id = b.getAttribute( 'data-conn-test' );
				ts.type = b.getAttribute( 'data-type' );
				ts.scen = ( b.getAttribute( 'data-scenarios' ) || 'text' ).split( ',' );
				ts.sel = { text: true };
				ts.tpls = null;
				ts.tpl = null;
				$( '#flxi-test-title', td ).textContent = TT.title + ' · ' + b.getAttribute( 'data-name' );
				trender( b );
				if ( td.showModal ) {
					td.showModal();
				} else {
					td.setAttribute( 'open', '' );
				}
			} );
		} );
		$( '[data-close]', td ).addEventListener( 'click', function () {
			td.close ? td.close() : td.removeAttribute( 'open' );
		} );
	}

	/* ---------------- WhatsApp hesapları (QR, durum, sunucu) ---------------- */

	var W = T.wa || {};
	function waLabel( s ) {
		var t = { open: W.open, connecting: W.connecting, close: W.close, missing: W.missing, error: W.unreach, 'new': W[ 'new' ] }[ s.state ] || W.unknown;
		return s.state === 'open' && s.me ? t + ' · ' + s.me : t;
	}
	function waBadge( id, s ) {
		$$( '[data-wa-state="' + id + '"]' ).forEach( function ( b ) {
			b.textContent = waLabel( s );
			b.setAttribute( 'data-state', s.state || '' );
			b.title = s.error || ( s.name || '' );
		} );
		$$( '.flxi-wa-connect-main[data-wa-connect="' + id + '"]' ).forEach( function ( b ) {
			b.hidden = s.state === 'open';
		} );
	}
	var waBadges = $$( '[data-wa-state]' );
	if ( waBadges.length ) {
		// Liste açılınca durumları bir kez tazele (sırayla; Hostinger hız sınırına takılmasın).
		waBadges.reduce( function ( p, b ) {
			return p.then( function () {
				var id = b.getAttribute( 'data-wa-state' );
				return api( 'wa/' + id + '/state?fresh=1', null, 'GET' ).then( function ( s ) {
					waBadge( id, s );
				} ).catch( function () {} );
			} );
		}, Promise.resolve() );
	}

	/* 1.34.3: "Sil…" ayrı pencere açar; seçenekler (sunucuda kalsın / sunucudan da sil, Flux Chat verisi) orada seçilir. */
	var dd = document.getElementById( 'flxi-del-dialog' );
	if ( dd ) {
		$( '[data-close]', dd ).addEventListener( 'click', function () {
			dd.close ? dd.close() : dd.removeAttribute( 'open' );
		} );
		dd.addEventListener( 'click', function ( e ) {
			if ( e.target.closest && e.target.closest( '[data-close]' ) ) {
				dd.close ? dd.close() : dd.removeAttribute( 'open' );
			}
		} );
		document.addEventListener( 'click', function ( e ) {
			var b = e.target.closest ? e.target.closest( '[data-flxi-delete]' ) : null;
			if ( ! b ) {
				return;
			}
			var row = b.closest( 'li' );
			var tpl = row ? row.querySelector( '[data-flxi-del-tpl]' ) : null;
			if ( ! tpl ) {
				return;
			}
			var more = b.closest( 'details' );
			if ( more ) {
				more.removeAttribute( 'open' );
			}
			var body = $( '[data-del-body]', dd );
			body.innerHTML = '';
			body.appendChild( tpl.content.cloneNode( true ) );
			dd.showModal ? dd.showModal() : dd.setAttribute( 'open', '' );
		} );
	}

	var wd = document.getElementById( 'flxi-wa-dialog' );
	if ( wd ) {
		var wid = 0, wtimer = 0, wtick = 0, wnum = '';
		var wImg = $( '[data-wa-qr]', wd ), wCode = $( '[data-wa-code]', wd ), wMsg = $( '[data-wa-msg]', wd );
		var wSteps = $( '[data-wa-steps]', wd ), wPair = $( '[data-wa-pair]', wd ), wDone = $( '[data-wa-done]', wd );
		var stop = function () {
			clearTimeout( wtimer );
			wid = 0;
		};
		var show = function ( r ) {
			if ( r.state === 'open' ) {
				wImg.hidden = true;
				wCode.hidden = true;
				wSteps.hidden = true;
				wPair.hidden = true;
				if ( wDone ) {
					wDone.hidden = false;
				}
				wMsg.className = 'flxi-wa__state is-ok';
				wMsg.textContent = W.done + ( r.me ? ' ' + r.me : '' ) + ( r.name ? ' (' + r.name + ')' : '' );
				waBadge( wid, r );
				clearTimeout( wtimer );
				return;
			}
			if ( wDone ) {
				wDone.hidden = true;
			}
			// QR her zaman varsayılan; eşleştirme kodu yalnız "Kodla bağlan" ile numara girilince gelir.
			wPair.hidden = false;
			wMsg.className = 'flxi-wa__state';
			wImg.hidden = ! r.qr;
			if ( r.qr ) {
				wImg.src = r.qr;
			}
			wSteps.hidden = ! r.qr;
			wMsg.textContent = r.qr ? W.scan : ( r.pairing ? W.pairHint : W.wait );
			wCode.hidden = ! r.pairing;
			if ( r.pairing ) {
				wCode.textContent = r.pairing.replace( /^(.{4})(.{4})$/, '$1-$2' );
				wPair.open = true;
			}
		};
		var fail = function ( e ) {
			wMsg.className = 'flxi-wa__state is-err';
			wMsg.textContent = e.message;
		};
		var connect = function () {
			if ( ! wid ) {
				return Promise.resolve();
			}
			var id = wid;
			return api( 'wa/' + id + '/connect', { number: wnum } ).then( function ( r ) {
				if ( id === wid ) {
					show( r );
				}
				return r;
			} );
		};
		// QR ~20 sn'de değişir: 5 sn'de bir durum, her 4. turda QR yenilenir (köprü belgesindeki öneri).
		var poll = function () {
			clearTimeout( wtimer );
			wtimer = setTimeout( function () {
				if ( ! wid || ! wd.open ) {
					return;
				}
				var id = wid;
				wtick++;
				var p = wtick % 4 === 0 && ! wnum ? connect() : api( 'wa/' + id + '/state?fresh=1', null, 'GET' ).then( function ( s ) {
					if ( id === wid && s.state === 'open' ) {
						show( s );
					}
					return s;
				} );
				p.then( function ( s ) {
					if ( s && s.state !== 'open' ) {
						poll();
					}
				} ).catch( function ( e ) {
					fail( e );
					poll();
				} );
			}, 5000 );
		};
		var wPick = $( '[data-wa-picker]', wd ), wList = $( '[data-wa-list]', wd );
		var start = function () {
			wPick.hidden = true;
			wMsg.className = 'flxi-wa__state';
			wMsg.textContent = W.wait;
			connect().then( function ( r ) {
				if ( r && r.state !== 'open' ) {
					poll();
				}
			} ).catch( fail );
		};
		// Bağlantının hesabı (instance) yoksa ya da değiştirilecekse: sunucudaki hesaplar + yeni hesap.
		var link = function ( name, number ) {
			var id = wid;
			wMsg.className = 'flxi-wa__state';
			wMsg.textContent = W.wait;
			return api( 'wa/' + id + '/instance', { name: name || '', number: number || '' } ).then( function () {
				if ( id !== wid ) {
					return;
				}
				wnum = number || '';
				// Ana "Bağlan" düğmesi artık doğrudan bağlanır; menüdeki "Hesabı değiştir" seçiciyi açmaya devam eder.
				$$( '.flxi-wa-connect-main[data-wa-connect="' + id + '"]' ).forEach( function ( x ) {
					x.removeAttribute( 'data-wa-pick' );
				} );
				start();
			} ).catch( fail );
		};
		var picker = function () {
			var id = wid;
			wPick.hidden = false;
			wSteps.hidden = true;
			wPair.hidden = true;
			wList.textContent = '';
			wMsg.className = 'flxi-wa__state';
			wMsg.textContent = W.wait;
			api( 'wa/' + id + '/instances', null, 'GET' ).then( function ( rows ) {
				if ( id !== wid ) {
					return;
				}
				wMsg.textContent = '';
				if ( ! rows.length ) {
					var e = document.createElement( 'li' );
					e.className = 'flxi-muted';
					e.textContent = W.noAccounts;
					wList.appendChild( e );
				}
				rows.forEach( function ( row ) {
					var li = document.createElement( 'li' );
					var txt = document.createElement( 'span' );
					txt.textContent = row.name + ( row.me ? ' · ' + row.me : '' ) + ( row.state ? ' · ' + waLabel( { state: row.state === 'connected' ? 'open' : row.state } ) : '' );
					li.appendChild( txt );
					if ( row.used && row.used !== id ) {
						var u = document.createElement( 'small' );
						u.className = 'flxi-muted';
						u.textContent = ' (' + W.inUse + ')';
						li.appendChild( u );
					} else if ( row.used === id ) {
						var cur = document.createElement( 'small' );
						cur.className = 'flxi-muted';
						cur.textContent = ' (' + W.current + ')';
						li.appendChild( cur );
					} else {
						var b = document.createElement( 'button' );
						b.type = 'button';
						b.className = 'button';
						b.textContent = W.use;
						b.addEventListener( 'click', function () {
							link( row.name, '' );
						} );
						li.appendChild( b );
					}
					wList.appendChild( li );
				} );
			} ).catch( fail );
		};
		$( '[data-wa-create]', wd ).addEventListener( 'click', function () {
			var nm = $( '[data-wa-newname]', wd ), num = $( '[data-wa-newnumber]', wd ) || { value: '' };
			if ( nm.value && ! nm.checkValidity() ) {
				nm.reportValidity();
				return;
			}
			link( nm.value.trim(), ( num.value || '' ).replace( /\D/g, '' ) );
		} );
		var open = function ( id, name, pick, num ) {
			wid = +id;
			wtick = 0;
			wnum = num || '';
			if ( wDone ) {
				wDone.hidden = true;
			}
			$( '#flxi-wa-title', wd ).textContent = name || 'WhatsApp';
			wImg.hidden = true;
			wImg.removeAttribute( 'src' );
			wCode.hidden = true;
			wPair.open = false;
			wPick.hidden = true;
			$( '[data-wa-newname]', wd ).value = '';
			wMsg.className = 'flxi-wa__state';
			wMsg.textContent = W.wait;
			if ( wd.showModal ) {
				wd.showModal();
				// Sayfa yüklenirken açılırsa ekran kabuğu adayı taşıyıp modal durumunu düşürebilir: yeniden modal yap.
				var tries = 0, keep = setInterval( function () {
					if ( ++tries > 20 || ! wd.open ) {
						clearInterval( keep );
						return;
					}
					if ( ! wd.matches( ':modal' ) ) {
						wd.removeAttribute( 'open' );
						wd.showModal();
					}
				}, 300 );
			} else {
				wd.setAttribute( 'open', '' );
			}
			if ( pick ) {
				picker();
				return;
			}
			start();
		};
		$$( '[data-wa-connect]' ).forEach( function ( b ) {
			b.addEventListener( 'click', function () {
				open( b.getAttribute( 'data-wa-connect' ), b.getAttribute( 'data-wa-name' ), b.hasAttribute( 'data-wa-pick' ) );
			} );
		} );
		$( '[data-wa-paircode]', wd ).addEventListener( 'click', function () {
			wnum = ( $( '[data-wa-number]', wd ).value || '' ).replace( /\D/g, '' );
			if ( ! wnum ) {
				return;
			}
			wMsg.textContent = W.wait;
			connect().then( function () {
				poll();
			} ).catch( fail );
		} );
		$( '[data-close]', wd ).addEventListener( 'click', function () {
			wd.close();
		} );
		var dClose = $( '[data-wa-done-close]', wd ), dTest = $( '[data-wa-done-test]', wd );
		if ( dClose ) {
			dClose.addEventListener( 'click', function () {
				wd.close();
			} );
		}
		if ( dTest ) {
			dTest.addEventListener( 'click', function () {
				var id = wid, tb = $( '[data-conn-test="' + id + '"]' );
				wd.close();
				if ( tb ) {
					tb.click();
				}
			} );
		}
		wd.addEventListener( 'close', stop );
		var qs = new URLSearchParams( location.search ), auto = qs.get( 'wa_connect' ), autoNum = ( qs.get( 'wa_number' ) || '' ).replace( /\D/g, '' );
		var ab = auto && $( '[data-wa-connect="' + auto + '"]' );
		if ( auto && window.history.replaceState ) {
			qs.delete( 'wa_connect' );
			qs.delete( 'wa_number' );
			window.history.replaceState( null, '', location.pathname + '?' + qs.toString() );
		}
		if ( ab ) {
			open( auto, ab.getAttribute( 'data-wa-name' ), ab.hasAttribute( 'data-wa-pick' ), autoNum );
		}
	}

	// Ekleme formu: önce sunucu adresi + API anahtarı denenir; geçince kaydedilip hesap adımına gidilir.
	$$( 'form[data-wa-formtest]' ).forEach( function ( form ) {
		var box = $( '[data-wa-testbox]', form ), btn = $( '[data-wa-go]', form ), passed = false;
		var url = $( '[name="cfg[base_url]"]', form ), key = $( '[name="cfg[api_key]"]', form );
		var say = function ( text, ok ) {
			box.hidden = ! text;
			box.textContent = text || '';
			box.className = 'flxi-testbox' + ( ok === true ? ' is-ok' : ( ok === false ? ' is-err' : '' ) );
		};
		[ url, key ].forEach( function ( el ) {
			if ( el ) {
				el.addEventListener( 'input', function () {
					passed = false;
					say( '' );
				} );
			}
		} );
		form.addEventListener( 'submit', function ( e ) {
			var cp = $( '[data-wa-copy]', form );
			if ( ! url || ! key || passed || ( cp && cp.value ) || $( '[name="copy_from"]', form ) && $( '[name="copy_from"]', form ).value ) {
				return;
			}
			e.preventDefault();
			if ( ! form.reportValidity() ) {
				return;
			}
			btn.disabled = true;
			say( W.testing );
			api( 'wa-server-test', { base_url: url.value, api_key: key.value, id: +form.getAttribute( 'data-wa-formtest' ) || 0 } ).then( function ( r ) {
				if ( ! r.ok ) {
					say( r.error || W.unreach, false );
					btn.disabled = false;
					return;
				}
				passed = true;
				say( fmt( W.testOk, r.accounts || 0 ).replace( '%d', r.accounts || 0 ), true );
				setTimeout( function () {
					form.submit();
				}, 700 );
			} ).catch( function ( er ) {
				say( er.message, false );
				btn.disabled = false;
			} );
		} );
	} );

	var waAct = function ( attr, path, confirmText ) {
		$$( '[' + attr + ']' ).forEach( function ( b ) {
			b.addEventListener( 'click', async function () {
				var id = b.getAttribute( attr );
				if ( confirmText && ! (await window.flxDialog.confirm({ message:  confirmText  })) ) {
					return;
				}
				var more = b.closest( 'details' );
				if ( more ) {
					more.open = false;
				}
				var st = $( '.flxi-status', b.closest( '.flxi-row__actions' ) );
				status( st, W.wait );
				api( 'wa/' + id + '/' + path, {} ).then( function ( s ) {
					waBadge( id, s );
					status( st, W.okDone, 'ok' );
				} ).catch( function ( e ) {
					status( st, T.error + ': ' + e.message, 'err' );
				} );
			} );
		} );
	};
	waAct( 'data-wa-restart', 'restart' );
	waAct( 'data-wa-logout', 'logout', W.confirmLogout );

	/* Ortak sağlayıcı ayarları: instance ayarları + webhook + geçmiş aktarma */
	var pd = document.getElementById( 'flxi-prov' );
	if ( pd ) {
		var P = T.prov || {}, pbody = $( '[data-prov-body]', pd ), pid = 0;
		var pesc = function ( v ) {
			var d = document.createElement( 'div' );
			d.textContent = v == null ? '' : String( v );
			return d.innerHTML;
		};
		var sw = function ( name, label, help, on, off ) {
			return '<label class="flxi-prov__row' + ( off ? ' is-off' : '' ) + '"><span class="flxi-prov__txt"><strong>' + pesc( label ) + '</strong>' + ( help ? '<small>' + pesc( help ) + '</small>' : '' ) + ( off ? '<small class="flxi-muted">' + pesc( P.notApplied ) + '</small>' : '' ) +
				'</span><span class="flxi-switch"><input type="checkbox" name="' + pesc( name ) + '"' + ( on ? ' checked' : '' ) + ( off ? ' disabled' : '' ) + '><span class="flxi-switch__track" aria-hidden="true"></span></span></label>';
		};
		var prender = function ( j ) {
			var S = j.settings, H = j.webhook, h = '<form data-prov-form>';
			h += '<h3 class="flxi-prov__h">' + pesc( P.instance ) + '</h3>';
			if ( ! S ) {
				h += '<p class="flxi-muted">' + pesc( P.noSettings ) + '</p>';
			} else {
				[ 'rejectCall', 'groupsIgnore', 'alwaysOnline', 'readMessages', 'readStatus', 'syncFullHistory' ].forEach( function ( k ) {
					h += sw( 's_' + k, P[ k ], P[ k + 'H' ], S[ k ], j.applied && j.applied.indexOf( k ) < 0 );
				} );
				h += '<label class="flxi-field"><span>' + pesc( P.msgCall ) + '</span><input type="text" name="s_msgCall" value="' + pesc( S.msgCall ) + '"' + ( j.applied && j.applied.indexOf( 'rejectCall' ) < 0 ? ' disabled' : '' ) + '></label>';
			}
			h += '<h3 class="flxi-prov__h">' + pesc( P.webhook ) + '</h3>';
			if ( ! H ) {
				h += '<p class="flxi-muted">' + pesc( P.noWebhook ) + '</p>';
			} else {
				h += '<p class="flxi-callout">' + pesc( P.hookWarn ) + '</p>';
				h += sw( 'w_enabled', P.enabled, '', H.enabled ) + '<label class="flxi-field"><span>' + pesc( P.url ) + '</span><input type="url" name="w_url" value="' + pesc( H.url ) + '"></label>';
				h += sw( 'w_byEvents', P.byEvents, P.byEventsH, H.webhookByEvents ) + sw( 'w_base64', P.base64, P.base64H, H.webhookBase64 );
				h += '<div class="flxi-prov__ev"><div class="flxi-prov__evh"><strong>' + pesc( P.events ) + '</strong><span><button type="button" class="button" data-prov-all="1">' + pesc( P.markAll ) + '</button> <button type="button" class="button" data-prov-all="0">' + pesc( P.unmarkAll ) + '</button></span></div>';
				j.events.forEach( function ( e ) {
					h += '<label class="flxi-prov__row flxi-prov__row--ev"><span class="flxi-prov__txt"><code>' + pesc( e ) + '</code></span><span class="flxi-switch"><input type="checkbox" data-ev="' + pesc( e ) + '"' + ( H.events.indexOf( e ) >= 0 ? ' checked' : '' ) + '><span class="flxi-switch__track" aria-hidden="true"></span></span></label>';
				} );
				h += '</div>';
			}
			h += '<div class="flxi-actions"><button type="submit" class="button button-primary"' + ( S || H ? '' : ' disabled' ) + '>' + pesc( P.save ) + '</button> <span class="flxi-status" data-prov-st aria-live="polite"></span></div></form>';
			h += '<h3 class="flxi-prov__h">' + pesc( P.actions ) + '</h3><div class="flxi-prov__row"><span class="flxi-prov__txt"><strong>' + pesc( P.import ) + '</strong><small>' + pesc( j.canImport ? P.importH : P.importNeed ) + '</small></span><button type="button" class="button" data-prov-import' + ( j.canImport ? '' : ' disabled' ) + '>' + pesc( P.import ) + '</button></div><span class="flxi-status" data-prov-ist aria-live="polite"></span>';
			pbody.innerHTML = h;
			var f = $( '[data-prov-form]', pbody ), st = $( '[data-prov-st]', pbody );
			$$( '[data-prov-all]', pbody ).forEach( function ( b ) {
				b.addEventListener( 'click', function () {
					$$( '[data-ev]', pbody ).forEach( function ( c ) {
						c.checked = b.getAttribute( 'data-prov-all' ) === '1';
					} );
				} );
			} );
			f.addEventListener( 'submit', function ( e ) {
				e.preventDefault();
				var el = f.elements, d = {};
				if ( S ) {
					d.settings = {};
					[ 'rejectCall', 'groupsIgnore', 'alwaysOnline', 'readMessages', 'readStatus', 'syncFullHistory' ].forEach( function ( k ) {
						if ( ! el[ 's_' + k ].disabled ) {
							d.settings[ k ] = el[ 's_' + k ].checked;
						}
					} );
					if ( ! el.s_msgCall.disabled ) {
						d.settings.msgCall = el.s_msgCall.value;
					}
				}
				if ( H ) {
					d.webhook = { enabled: el.w_enabled.checked, url: el.w_url.value, webhookByEvents: el.w_byEvents.checked, webhookBase64: el.w_base64.checked, events: $$( '[data-ev]:checked', pbody ).map( function ( c ) {
						return c.getAttribute( 'data-ev' );
					} ) };
				}
				status( st, W.wait );
				api( 'wa/' + pid + '/provider', d ).then( function ( j2 ) {
					prender( j2 );
					status( $( '[data-prov-st]', pbody ), P.saved, 'ok' );
				} ).catch( function ( er ) {
					status( st, T.error + ': ' + er.message, 'err' );
				} );
			} );
			var ib = $( '[data-prov-import]', pbody );
			ib.addEventListener( 'click', function () {
				var ist = $( '[data-prov-ist]', pbody );
				ib.disabled = true;
				status( ist, P.importing );
				api( 'wa/' + pid + '/import', { chats: 50 } ).then( function () {
					status( ist, P.imported, 'ok' );
				} ).catch( function ( er ) {
					status( ist, T.error + ': ' + er.message, 'err' );
				} ).then( function () {
					ib.disabled = false;
				} );
			} );
		};
		$$( '[data-wa-provider]' ).forEach( function ( b ) {
			b.addEventListener( 'click', function () {
				var more = b.closest( 'details' );
				if ( more ) {
					more.open = false;
				}
				pid = +b.getAttribute( 'data-wa-provider' );
				$( '#flxi-prov-title', pd ).textContent = P.title + ' · ' + ( b.getAttribute( 'data-wa-name' ) || '' );
				pbody.innerHTML = '<p class="flxi-muted">' + pesc( W.wait ) + '</p>';
				if ( pd.showModal ) {
					pd.showModal();
				} else {
					pd.setAttribute( 'open', '' );
				}
				api( 'wa/' + pid + '/provider', null, 'GET' ).then( prender ).catch( function ( er ) {
					pbody.innerHTML = '<p class="flxi-err">' + pesc( er.message ) + '</p>';
				} );
			} );
		} );
		$( '[data-close]', pd ).addEventListener( 'click', function () {
			pd.close();
		} );
	}

	/* Flux WPAPI sunucu ayarları */
	var sd = document.getElementById( 'flxi-wa-server' );
	if ( sd ) {
		var sbody = $( '[data-ws-body]', sd ), sid = 0;
		var esc = function ( v ) {
			var d = document.createElement( 'div' );
			d.textContent = v == null ? '' : String( v );
			return d.innerHTML;
		};
		var render = function ( j ) {
			var db = j.db || {}, lock = j.locked || {}, ka = j.keepAliveState || {};
			var kaText = j.lastKeepAlive ? new Date( j.lastKeepAlive ).toLocaleString() + ( ka.ok === false ? ' · ' + ( ka.error || T.error ) : '' ) : W.never;
			var dbOff = lock.db ? ' disabled' : '';
			sbody.innerHTML =
				'<dl class="flxi-dl flxi-wa__info">' +
				'<dt>' + esc( W.version ) + '</dt><dd>' + esc( ( j.version || '?' ) + ' · Baileys ' + ( j.baileys || '?' ) + ' · Node ' + ( j.node || '?' ) ) + '</dd>' +
				'<dt>' + esc( W.store ) + '</dt><dd>' + esc( j.store === 'mysql' ? 'MySQL' : W.file ) + ( j.storeError ? ' · <span class="flxi-err">' + esc( j.storeError ) + '</span>' : '' ) + '</dd>' +
				'<dt>' + esc( W.lastKa ) + '</dt><dd>' + esc( kaText ) + '</dd>' +
				'<dt>' + esc( W.voice ) + '</dt><dd>' + esc( j.ffmpeg ? W.yes : W.no ) + '</dd>' +
				'</dl><form class="flxi-wa__form" data-ws-form>' +
				'<label class="flxi-field"><span>' + esc( W.publicUrl ) + '</span><input type="url" name="publicUrl" value="' + esc( j.publicUrl ) + '" placeholder="https://wa.ornek.com"><small>' + esc( W.publicUrlHelp ) + '</small></label>' +
				'<label class="flxi-check"><input type="checkbox" name="keepAlive"' + ( j.keepAlive ? ' checked' : '' ) + '> ' + esc( W.keepAlive ) + '</label>' +
				'<fieldset class="flxi-wa__db"' + dbOff + '><legend>' + esc( W.db ) + '</legend>' + ( lock.db ? '<p class="flxi-muted">' + esc( W.dbLocked ) + '</p>' : '' ) +
				'<label class="flxi-field"><span>' + esc( W.driver ) + '</span><select name="driver"><option value="file"' + ( db.driver !== 'mysql' ? ' selected' : '' ) + '>' + esc( W.file ) + '</option><option value="mysql"' + ( db.driver === 'mysql' ? ' selected' : '' ) + '>MySQL</option></select></label>' +
				'<div class="flxi-grid2" data-ws-mysql>' +
				'<label class="flxi-field"><span>' + esc( W.host ) + '</span><input type="text" name="host" value="' + esc( db.host || 'localhost' ) + '"></label>' +
				'<label class="flxi-field"><span>Port</span><input name="port" type="number" value="' + esc( db.port || 3306 ) + '"></label>' +
				'<label class="flxi-field"><span>' + esc( W.dbName ) + '</span><input type="text" name="database" value="' + esc( db.database ) + '"></label>' +
				'<label class="flxi-field"><span>' + esc( W.dbUser ) + '</span><input type="text" name="user" value="' + esc( db.user ) + '" autocomplete="off"></label>' +
				'<label class="flxi-field"><span>' + esc( W.dbPass ) + '</span><input name="password" type="password" value="" autocomplete="new-password" placeholder="' + esc( db.passwordSet ? W.passKeep : '' ) + '"></label>' +
				'<label class="flxi-field"><span>' + esc( W.prefix ) + '</span><input type="text" name="prefix" value="' + esc( db.prefix || 'flxw_' ) + '"></label>' +
				'</div><p class="flxi-muted">' + esc( W.dbWarn ) + '</p></fieldset>' +
				'<div class="flxi-actions"><button type="submit" class="button button-primary">' + esc( W.save ) + '</button> <button type="button" class="button" data-ws-test' + dbOff + '>' + esc( W.dbTest ) + '</button> <span class="flxi-status" aria-live="polite"></span></div></form>';
			var f = $( '[data-ws-form]', sbody ), drv = f.elements.driver, my = $( '[data-ws-mysql]', f );
			var sync = function () {
				my.hidden = drv.value !== 'mysql';
			};
			drv.addEventListener( 'change', sync );
			sync();
			var data = function ( withDb ) {
				var d = { publicUrl: f.elements.publicUrl.value, keepAlive: f.elements.keepAlive.checked };
				if ( withDb && ! lock.db && ( drv.value !== ( db.driver || 'file' ) || drv.value === 'mysql' ) ) {
					d.db = { driver: drv.value };
					[ 'host', 'port', 'database', 'user', 'password', 'prefix' ].forEach( function ( k ) {
						d.db[ k ] = f.elements[ k ].value;
					} );
				}
				return d;
			};
			var st = $( '.flxi-status', f );
			f.addEventListener( 'submit', async function ( e ) {
				e.preventDefault();
				var d = data( true );
				if ( d.db && d.db.driver !== ( db.driver || 'file' ) && ! (await window.flxDialog.confirm({ message:  W.dbSwitch  })) ) {
					return;
				}
				status( st, W.wait );
				api( 'wa/' + sid + '/server', d ).then( function ( j2 ) {
					render( j2 );
					status( $( '.flxi-status', sbody ), W.okDone, 'ok' );
				} ).catch( function ( e2 ) {
					status( st, T.error + ': ' + e2.message, 'err' );
				} );
			} );
			$( '[data-ws-test]', f ).addEventListener( 'click', function () {
				var d = data( true );
				d.db = d.db || { driver: drv.value };
				d.test = true;
				status( st, T.testing );
				api( 'wa/' + sid + '/server', d ).then( function ( r ) {
					status( st, r.ok ? T.ok : T.error + ': ' + ( r.error || '' ), r.ok ? 'ok' : 'err' );
				} ).catch( function ( e2 ) {
					status( st, T.error + ': ' + e2.message, 'err' );
				} );
			} );
		};
		$$( '[data-wa-server]' ).forEach( function ( b ) {
			b.addEventListener( 'click', function () {
				var more = b.closest( 'details' );
				if ( more ) {
					more.open = false;
				}
				sid = b.getAttribute( 'data-wa-server' );
				sbody.innerHTML = '<p class="flxi-muted">' + W.wait + '</p>';
				if ( sd.showModal ) {
					sd.showModal();
				} else {
					sd.setAttribute( 'open', '' );
				}
				api( 'wa/' + sid + '/server', null, 'GET' ).then( render ).catch( function ( e ) {
					sbody.innerHTML = '<p class="flxi-err">' + esc( e.message ) + '</p>';
				} );
			} );
		} );
		$( '[data-close]', sd ).addEventListener( 'click', function () {
			sd.close();
		} );
	}

	/* WhatsApp Cloud API kurulum penceresi */
	var cd = document.getElementById( 'flxi-wac-setup' );
	if ( cd ) {
		var cbody = $( '[data-wac-body]', cd ), cid = 0;
		var h = function ( v ) {
			var d = document.createElement( 'div' );
			d.textContent = v == null ? '' : String( v );
			return d.innerHTML;
		};
		var when = function ( t ) {
			return t ? new Date( t * 1000 ).toLocaleString() : W.never;
		};
		var copyRow = function ( label, val ) {
			return '<label class="flxi-field"><span>' + h( label ) + '</span><div class="flxi-wa__pairrow"><input type="text" readonly value="' + h( val ) + '"><button type="button" class="button" data-copy>' + h( W.copy ) + '</button></div></label>';
		};
		var crender = function ( j ) {
			var i = j.info || {}, hk = j.hook || {};
			var q = { green: W.qGreen, yellow: W.qYellow, red: W.qRed }[ String( i.quality_rating || '' ).toLowerCase() ] || '';
			var html = '';
			if ( j.error ) {
				html += '<p class="flxi-wa__state is-err">' + h( j.error ) + '</p>';
			} else {
				html += '<p class="flxi-wa__state is-ok">' + h( W.done + ' ' + ( i.display_phone_number || '' ) + ( i.verified_name ? ' (' + i.verified_name + ')' : '' ) ) + '</p>';
				if ( q ) {
					html += '<p class="flxi-muted">' + h( W.quality + ': ' + q ) + '</p>';
				}
			}
			html += '<h3 class="flxi-wac__h">' + h( W.hookTitle ) + '</h3><p class="flxi-muted">' + h( W.hookHelp ) + '</p>';
			html += copyRow( W.callback, j.webhook ) + copyRow( W.verifyTok, j.verify );
			html += '<dl class="flxi-dl flxi-wa__info"><dt>' + h( W.lastVerify ) + '</dt><dd>' + h( when( hk.verify ) ) + '</dd><dt>' + h( W.lastEvent ) + '</dt><dd>' + h( when( hk.event ) ) + '</dd>' +
				( hk.bad_signature ? '<dt>' + h( W.badSig ) + '</dt><dd class="flxi-err">' + h( when( hk.bad_signature ) ) + '</dd>' : '' ) +
				( hk.no_secret ? '<dt>' + h( W.noSecretHit ) + '</dt><dd class="flxi-err">' + h( when( hk.no_secret ) ) + '</dd>' : '' ) +
				'<dt>' + h( W.openChats ) + '</dt><dd>' + h( j.open_chats ) + '</dd></dl>';
			if ( ! j.signed ) {
				html += '<p class="flxi-callout flxi-callout--warn">' + h( W.noSecret ) + '</p>';
			}
			html += '<div class="flxi-actions"><button type="button" class="button" data-wac-tpl' + ( j.has_waba ? '' : ' disabled title="' + h( W.needWaba ) + '"' ) + '>' + h( W.templates ) + '</button> <span class="flxi-status" aria-live="polite"></span></div><div data-wac-tpls></div>';
			cbody.innerHTML = html;
			$$( '[data-copy]', cbody ).forEach( function ( b ) {
				b.addEventListener( 'click', function () {
					var inp = b.previousElementSibling;
					inp.select();
					( navigator.clipboard ? navigator.clipboard.writeText( inp.value ) : Promise.reject() ).catch( function () {
						document.execCommand( 'copy' );
					} );
					b.textContent = T.copied;
				} );
			} );
			var tb = $( '[data-wac-tpl]', cbody );
			tb.addEventListener( 'click', function () {
				var st = $( '.flxi-status', cbody ), box = $( '[data-wac-tpls]', cbody );
				status( st, W.wait );
				api( 'wacloud/' + cid + '/templates', null, 'GET' ).then( function ( list ) {
					status( st, '' );
					if ( ! list.length ) {
						box.innerHTML = '<p class="flxi-muted">' + h( W.noTpl ) + '</p>';
						return;
					}
					box.innerHTML = '<ul class="flxi-wac__tpls">' + list.map( function ( t ) {
						return '<li><strong>' + h( t.name ) + '</strong> <span class="flxi-muted">' + h( t.lang + ' · ' + t.category ) + '</span> <span class="flxi-wa-state" data-state="' + ( t.status === 'approved' ? 'open' : ( t.status === 'rejected' ? 'error' : 'connecting' ) ) + '">' + h( t.status ) + '</span><div class="flxi-muted">' + h( t.body ) + '</div></li>';
					} ).join( '' ) + '</ul>';
				} ).catch( function ( e ) {
					status( st, T.error + ': ' + e.message, 'err' );
				} );
			} );
		};
		var copen = function ( id, name ) {
			cid = id;
			$( '#flxi-wac-title', cd ).textContent = name || 'WhatsApp Cloud API';
			cbody.innerHTML = '<p class="flxi-muted">' + h( W.wait ) + '</p>';
			if ( cd.showModal ) {
				cd.showModal();
			} else {
				cd.setAttribute( 'open', '' );
			}
			api( 'wacloud/' + id + '/setup', null, 'GET' ).then( function ( j ) {
				crender( j );
				waBadge( id, j.error ? { state: 'error', error: j.error } : { state: 'open', me: ( j.info || {} ).display_phone_number || '' } );
			} ).catch( function ( e ) {
				cbody.innerHTML = '<p class="flxi-err">' + h( e.message ) + '</p>';
			} );
		};
		$$( '[data-wac-setup]' ).forEach( function ( b ) {
			b.addEventListener( 'click', function () {
				copen( b.getAttribute( 'data-wac-setup' ), b.getAttribute( 'data-wa-name' ) );
			} );
		} );
		$( '[data-close]', cd ).addEventListener( 'click', function () {
			cd.close();
		} );
		var cq = new URLSearchParams( location.search ), cauto = cq.get( 'wac_setup' );
		var cb = cauto && $( '[data-wac-setup="' + cauto + '"]' );
		if ( cauto && window.history.replaceState ) {
			cq.delete( 'wac_setup' );
			window.history.replaceState( null, '', location.pathname + '?' + cq.toString() );
		}
		if ( cb ) {
			copen( cauto, cb.getAttribute( 'data-wa-name' ) );
		}
	}

	/* Yeni numara formu: "Aynı sunucu" seçiliyse adres + API key gizlenir. */
	var wcopy = $( '[data-wa-copy]' );
	if ( wcopy ) {
		var wsync = function () {
			$$( '[data-wa-server]' ).forEach( function ( l ) {
				var on = ! wcopy.value;
				l.hidden = ! on;
				$$( 'input', l ).forEach( function ( i ) {
					if ( on && ! i.dataset.req ) {
						return;
					}
					if ( ! i.dataset.req ) {
						i.dataset.req = i.required ? '1' : '0';
					}
					i.required = on && i.dataset.req === '1';
				} );
			} );
		};
		wcopy.addEventListener( 'change', wsync );
		wsync();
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
