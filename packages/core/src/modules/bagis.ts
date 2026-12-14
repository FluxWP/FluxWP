// Flux Donate › Onay bekleyenler (flxb/v1/app/*). Sözleşme: docs/fluxapp/MODUL-API.md §3
import type { ApiClient } from '../api/client';
import type { Page } from './common';

export interface PendingDonation {
  id: number;
  order_id: number;
  title: string;
  amount?: number;
  amount_label: string;
  at?: string;
  date_label: string;
  waiting_label: string;
  donor: { name: string; phone: string; email: string };
  ref: { name: string } | null;
  lines: { title: string; quantity: number; amount_label: string }[];
  receipt: { url: string; type: 'image' | 'pdf'; name?: string; at_label: string; warn?: string; count?: number } | null;
  note: string;
  web_url: string;
}

export const bagisReview = (api: ApiClient) => ({
  pending: (page = 1) => api<Page<PendingDonation>>('flxb/v1/app/pending', { query: { page, per_page: 30 } }),
  approve: (id: number) => api<{ ok: boolean; status_label: string; certificates: number }>(`flxb/v1/app/donations/${id}/approve`, { method: 'POST' }),
  reject: (id: number, reason: string, notify = true) =>
    api<{ ok: boolean; status_label: string }>(`flxb/v1/app/donations/${id}/reject`, { method: 'POST', body: { reason, notify } }),
});

export type ReviewReceipt = NonNullable<PendingDonation['receipt']>;

/** The account client verifies origin and installation path, and refreshes expired tokens.
 * Older servers return signed URLs. Never attach credentials to these or to third-party media. */
export async function loadReviewReceipt(api: ApiClient, receipt: Pick<ReviewReceipt, 'url' | 'type'>, signal: AbortSignal): Promise<Blob | string> {
  if (receipt.type === 'image' && receipt.url.startsWith('data:image/svg+xml;utf8,')) return receipt.url; // Demo.
  const url = new URL(receipt.url);
  const route = url.searchParams.get('rest_route') ?? url.pathname;
  const privateRoute = /\/flxb\/v1\/app\/receipts\/[a-f0-9]{64}$/.test(route);
  const blob = await api<Blob>(receipt.url, {
    as: 'blob', signal, anonymous: !privateRoute,
    headers: { Accept: receipt.type === 'pdf' ? 'application/pdf' : 'image/*' },
  });
  const expected = receipt.type === 'pdf' ? /^application\/pdf$/i : /^image\/(jpeg|png|webp|heic|heif|gif|avif)$/i;
  if (!blob?.size || !expected.test(blob.type.split(';')[0] ?? '')) throw new Error('Invalid receipt');
  return blob;
}
