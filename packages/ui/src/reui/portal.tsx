// Keep Radix overlays inside the owning admin screen. A navigation can briefly mount two independent roots.
import { useState } from 'react';

export function usePortalTarget(container?: HTMLElement | null) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const marker = (
    <span hidden ref={(node) => {
      if (node) setTarget(node.closest<HTMLElement>('.flx-reui') ?? node.ownerDocument.body);
    }} />
  );
  return { target: container ?? target, marker };
}

export function closeLabel() {
  const lang = document.documentElement.lang.split('-')[0] || 'en';
  const labels: Record<string, string> = {
    tr: 'Kapat', de: 'Schließen', fr: 'Fermer', es: 'Cerrar', pt: 'Fechar', ru: 'Закрыть',
    ar: 'إغلاق', ja: '閉じる', zh: '关闭',
  };
  return labels[lang] ?? 'Close';
}
