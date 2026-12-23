import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';

/** Copies a value of the user and says so for a moment. `label`: what is copied, for screen readers. */
export function CopyButton({ t, text, label }: { t: Translate; text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      title={text}
      aria-label={(done ? t('Copied') : t('Copy')) + ': ' + label}
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
    >
      {done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {done ? t('Copied') : t('Copy')}
    </Button>
  );
}
