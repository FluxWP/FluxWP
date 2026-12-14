import type { ReceiptPdfProps } from './ReceiptPdf';

export function ReceiptPdf({ uri, label, onError }: ReceiptPdfProps) {
  return <iframe src={uri} title={label} onError={onError} style={{ width: '100%', height: 420, border: 0 }} />;
}
