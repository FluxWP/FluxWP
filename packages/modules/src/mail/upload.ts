// Uploads of Send and Mailbox: the shared upload endpoint takes the file, the mutation puts it in the media library.
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxMailMediaAdd } from '@fluxwp/graphql/operations';
import { useHost } from '../host';
import { errorText, payloadError } from './common';

/** Returns upload(file): the address of the file, or null after telling why not. */
export function useMediaUpload(fail: (text: string) => void, fallback: string): (file: File) => Promise<string | null> {
  const host = useHost();
  const add = useFlxMutation(FlxMailMediaAdd);
  return async (file) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      const up = await host.client<{ uploadId: string }>('flx/v1/upload', { method: 'POST', query: { context: 'flx-mail/media' }, formData: fd });
      const r = (await add.mutateAsync({ input: { uploadId: up.uploadId } })).flxMailMediaAdd;
      const err = payloadError(r?.errors);
      if (!err && r?.url) return r.url;
      fail(err ?? fallback);
    } catch (e) {
      fail(errorText(e, fallback));
    }
    return null;
  };
}
