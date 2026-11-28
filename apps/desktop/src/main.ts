import { mountApp } from '@fluxwp/panel';
import { desktopPlatform } from './platform';
import { startOta } from './ota';

// macOS: başlık çubuğu pencereye gömülü (trafik ışıkları için sol boşluk). Windows: yerel başlık çubuğu, boşluk yok.
document.documentElement.classList.add(/Mac/i.test(navigator.userAgent) ? 'os-macos' : 'os-windows');

const root = document.getElementById('root')!;
mountApp(root, desktopPlatform);
startOta(root);
