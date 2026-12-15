// Parses user-typed numbers: comma or point as decimal sign, no thousands separators, no negatives.
export function parseNumberDe(text) {
  const t = String(text ?? '').trim();
  if (t === '') return { kind: 'empty' };
  if (!/^\d+([.,]\d+)?$/.test(t)) return { kind: 'invalid' };
  return { kind: 'ok', value: Number(t.replace(',', '.')) };
}
