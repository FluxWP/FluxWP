// Keeps the CSS of the bundle inside .flux-root, so it never reaches the pages of WordPress itself.

const CONDITION = String.raw`(?:\.[\w-]+|\[[^\]]*\]|:(?:not|is|where|has)\([^()]*\))`;
const HTML_OR_BODY = `(?:html|body)${CONDITION}*`;
/** What a selector says about the page before it says anything about the screen: html.flxa-dark, html:not(.a) body.b, :is(body.dark, html.dark). */
const PAGE = new RegExp(
  `^(:(?:is|where)\\(\\s*${HTML_OR_BODY}(?:\\s*,\\s*${HTML_OR_BODY})*\\s*\\)|html${CONDITION}*\\s+body${CONDITION}*|(?:html|body)${CONDITION}+)(?=$|[\\s>+~])\\s*([\\s\\S]*)$`,
);

/** @param prefixed What postcss-prefix-selector would write: `prefix selector`. */
export function scopeSelector(prefix: string, selector: string, prefixed: string): string {
  // The condition stays in front of the prefix. Behind it the rule would never match, or always.
  const page = PAGE.exec(selector);
  if (page) return [page[1], prefix, page[2]].filter(Boolean).join(' ');
  if (/^(html|body|:root|#root)\b/.test(selector)) return selector.replace(/^(html|body|:root|#root)(\.[\w-]+)*/, prefix);
  if (selector.startsWith(prefix)) return selector;
  if (selector.startsWith('*')) return `${prefix} ${selector}, ${prefix}`;
  return prefixed;
}
