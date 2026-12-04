// Search without case or Turkish letters (İ/ı, ş, ğ…): "ziraat" finds "ZİRAAT".
export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .replace(/\s+/g, '');
}
