/* Shared by Flux Donation and Flux Commerce. A receipt may be added after an AJAX upload. */
(function () {
	'use strict';
	const installed = Symbol.for('fluxwp.receiptPreview');
	if (window[installed] || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
	window[installed] = true;

	function privateReceipt(link) {
		if (link.origin !== location.origin || !/^https?:$/.test(link.protocol)) return false;
		if (/\/private\/(?:commerce-)?receipts\/[a-f0-9]{64}\/?$/i.test(link.pathname)) return true;
		const params = new URLSearchParams(link.search);
		return ['flx_receipt', 'flxcm_receipt'].some((key) => /^[a-f0-9]{64}$/i.test(params.get(key) || ''));
	}

	async function preview(url) {
		const labels = window.flxReceiptPreview || {};
		const dialog = document.createElement('dialog');
		const header = document.createElement('div');
		const title = document.createElement('strong');
		const close = document.createElement('button');
		const body = document.createElement('div');
		title.textContent = labels.title || 'Receipt';
		close.type = 'button';
		close.textContent = labels.close || 'Close';
		close.autofocus = true;
		close.onclick = () => dialog.close();
		dialog.setAttribute('aria-label', title.textContent);
		dialog.style.cssText = 'margin:auto;padding:1rem;border:0;border-radius:12px;width:min(56rem,90vw);box-sizing:border-box;box-shadow:0 12px 60px #0003';
		header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:.75rem';
		body.style.cssText = 'display:grid;place-items:center;min-height:6rem';
		body.setAttribute('aria-busy', 'true');
		body.textContent = '…';
		header.append(title, close);
		dialog.append(header, body);
		document.body.append(dialog);
		const controller = new AbortController();
		let source;
		dialog.addEventListener('close', () => {
			controller.abort();
			if (source) URL.revokeObjectURL(source);
			dialog.remove();
		}, { once: true });
		dialog.showModal();
		try {
			// Keep login pages and error documents out of the frame.
			const response = await fetch(url, { mode: 'same-origin', signal: controller.signal });
			if (!response.ok) throw new Error();
			const file = await response.blob();
			const type = file.type.split(';')[0];
			const pdf = type === 'application/pdf';
			if (!pdf && !type.startsWith('image/')) throw new Error();
			if (!dialog.open) return;
			source = URL.createObjectURL(file);
			const media = document.createElement(pdf ? 'iframe' : 'img');
			media.style.cssText = pdf ? 'width:100%;height:70vh;border:0' : 'max-width:100%;max-height:70vh;object-fit:contain';
			media[pdf ? 'title' : 'alt'] = title.textContent;
			media.src = source;
			body.replaceChildren(media);
		} catch {
			body.setAttribute('role', 'alert');
			body.textContent = labels.error || 'The data could not be loaded.';
		} finally {
			body.removeAttribute('aria-busy');
		}
	}

	document.addEventListener('click', (event) => {
		if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		const link = event.target.closest('a[href]:not([download])');
		if (!link || !privateReceipt(link)) return;
		event.preventDefault();
		preview(link.href);
	});
})();
