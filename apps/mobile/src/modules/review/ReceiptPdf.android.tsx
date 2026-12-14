import { useMemo } from 'react';
import { WebView } from 'react-native-webview';
import type { ReceiptPdfProps } from './ReceiptPdf';

/** Android WebView lacks a native PDF viewer. Render one canvas at a time, entirely offline. */
function viewer(uri: string) {
  const bytes = uri.slice(uri.indexOf(',') + 1);
  if (!/^[a-zA-Z0-9+/]+=*$/.test(bytes)) return '';
  // Metro imports these two local scripts as text. No remote scripts, PDF URLs or tokens enter the view.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const pdf = require('../../../../../plugins/flx-certificates/assets/vendor/pdf.min.js') as string;
  const worker = require('../../../../../plugins/flx-certificates/assets/vendor/pdf.worker.min.js') as string;
  /* eslint-enable @typescript-eslint/no-require-imports */
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; font-src data: blob:; img-src data: blob:; style-src 'unsafe-inline'">
<style>body{margin:0;text-align:center}canvas{width:100%}button{min-width:44px;height:44px;font-size:20px}</style>
<div id="nav" hidden><button id="prev">‹</button> <span id="count"></span> <button id="next">›</button></div>
<canvas></canvas>
<script>${pdf}</script><script>${worker}</script>
<script>
const fail = () => window.ReactNativeWebView.postMessage('error');
window.onerror = fail;
(async () => {
  const doc = await pdfjsLib.getDocument({data:atob('${bytes}'), isEvalSupported:false, useWorkerFetch:false}).promise;
  const canvas = document.querySelector('canvas');
  const prev = document.getElementById('prev'), next = document.getElementById('next');
  document.getElementById('nav').hidden = doc.numPages === 1;
  let current = 1;
  async function show(n) {
    prev.disabled = next.disabled = true;
    const page = await doc.getPage(n);
    const box = page.getViewport({scale:1});
    const viewport = page.getViewport({scale:Math.min(1440/box.width,2048/box.height)});
    canvas.width = viewport.width; canvas.height = viewport.height;
    await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
    page.cleanup();
    current = n;
    document.getElementById('count').textContent = n + ' / ' + doc.numPages;
    prev.disabled = n === 1; next.disabled = n === doc.numPages;
  }
  prev.onclick = () => show(current - 1).catch(fail);
  next.onclick = () => show(current + 1).catch(fail);
  await show(1);
})().catch(fail);
</script>`;
}

export function ReceiptPdf({ uri, label, onError }: ReceiptPdfProps) {
  const source = useMemo(() => ({ html: viewer(uri) }), [uri]);
  return <WebView
    source={source}
    accessibilityLabel={label}
    incognito
    allowFileAccess={false}
    cacheEnabled={false}
    nestedScrollEnabled
    originWhitelist={['*']}
    onShouldStartLoadWithRequest={(req) => req.url === 'about:blank'}
    onError={onError}
    onMessage={onError}
    style={{ height: 420, flex: 0 }}
  />;
}
