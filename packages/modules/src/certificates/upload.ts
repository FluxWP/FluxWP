// Sends one file to POST /flx/v1/upload and returns the uploadId a mutation takes.
import type { ApiClient } from '@fluxwp/core';

export type UploadContext = 'file' | 'font' | 'background' | 'image' | 'thumb' | 'template';

export async function uploadFile(client: ApiClient, context: UploadContext, blob: Blob, name: string): Promise<string> {
  const fd = new FormData();
  fd.append('context', 'flx-certificates/' + context);
  fd.append('file', blob, name);
  const res = await client<{ uploadId: string }>('flx/v1/upload', { method: 'POST', formData: fd });
  return res.uploadId;
}
