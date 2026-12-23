// Pencere üst satırı: menüyü gizle/göster + geri/ileri. Masaüstünde macOS trafik ışıklarının sağında durur
// ve pencereyi sürükleme alanıdır.
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, PanelLeft } from 'lucide-react';
import { Button } from '@fluxwp/ui/reui';
import { useRoute } from '../state/route';
import { useMenuHidden, useSidebar } from '../state/sidebar';

export function TitleBar({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { past, future, back, forward } = useRoute();
  const hidden = useMenuHidden();
  const toggle = useSidebar((s) => s.toggle);
  return (
    <div className={'titlebar ' + className} data-tauri-drag-region>
      <Button type="button" variant="ghost" size="icon-sm" className="tb-btn" onClick={toggle} aria-label={t(hidden ? 'nav.expand' : 'nav.collapse')} title={t(hidden ? 'nav.expand' : 'nav.collapse')}>
        <PanelLeft size={17} />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" className="tb-btn" onClick={back} disabled={!past.length} aria-label={t('nav.back')} title={t('nav.back')}>
        <ChevronLeft size={19} />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm" className="tb-btn" onClick={forward} disabled={!future.length} aria-label={t('nav.forward')} title={t('nav.forward')}>
        <ChevronRight size={19} />
      </Button>
    </div>
  );
}
