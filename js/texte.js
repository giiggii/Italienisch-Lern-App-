// Schlüssel für Tondateien. Groß- und Kleinschreibung und Satzzeichen am Ende spielen keine Rolle, das Fragezeichen schon.
export const tonKey = t => String(t || '').normalize('NFC').toLowerCase().replace(/[’`´]/g, "'").replace(/[«»„“”"()…]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.,;:!\s]+$/, '').replace(/^[.,;:!\s]+/, '');
export function tonId(t) {
  let a = 2166136261, b = 5381;
  for (const c of tonKey(t)) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 16777619) >>> 0; b = (Math.imul(b, 33) + n) >>> 0; }
  return a.toString(36) + b.toString(36);
}
