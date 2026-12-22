/** Progress or success bar. The number is next to it in text. */
export function Bar({ value, kind }: { value: number; kind?: string }) {
  return <div className="flxca-bar" aria-hidden="true"><i data-kind={kind} style={{ width: Math.min(100, Math.round(value)) + '%' }} /></div>;
}
