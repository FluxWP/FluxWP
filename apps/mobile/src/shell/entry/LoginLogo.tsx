import { SvgXml } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';
import { onColor } from '@fluxwp/tokens';
import { LOGO, LOGO_DARK } from '@/brand';

const clean = (xml: string) => xml.replace(/\s(?:aria-label|role)="[^"]*"/g, '');
const darkInk = clean(LOGO);
const lightInk = clean(LOGO_DARK || LOGO);

export function LoginLogo({ surface, width, height }: { surface: 'bg' | 'surface'; width: number; height: number }) {
  const { theme } = useUnistyles();
  // Site themes can override the background independently of the system appearance.
  const ink = onColor(theme.colors[surface]);
  return <SvgXml key={ink} xml={ink === '#FFFFFF' ? lightInk : darkInk} width={width} height={height} />;
}
