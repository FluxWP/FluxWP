import { WebView } from 'react-native-webview';

export interface ReceiptPdfProps {
  uri: string;
  label: string;
  onError: () => void;
}

/** WKWebView renders a local PDF directly. Refuse navigation, including embedded links. */
export function ReceiptPdf({ uri, label, onError }: ReceiptPdfProps) {
  return <WebView
    source={{ uri }}
    accessibilityLabel={label}
    incognito
    allowsLinkPreview={false}
    cacheEnabled={false}
    javaScriptEnabled={false}
    originWhitelist={['*']}
    onShouldStartLoadWithRequest={(req) => req.url === uri}
    onError={onError}
    style={{ height: 420, flex: 0 }}
  />;
}
