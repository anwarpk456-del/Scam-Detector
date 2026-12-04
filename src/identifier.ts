export type IdType = 'phone' | 'facebook_page' | 'wallet' | 'url' | 'other';

export function normalizeIdentifier(type: IdType, raw: string): string {
  const s = raw.trim();
  if (type === 'phone') {
    let d = s.replace(/\D/g, '');
    if (d.startsWith('880')) d = '0' + d.slice(3);
    if (d.length === 10 && d.startsWith('1')) d = '0' + d;
    return d;
  }
  if (type === 'facebook_page' || type === 'url') {
    return s
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/[?#].*$/, '')
      .replace(/\/+$/, '');
  }
  return s;
}

export async function hashIdentifier(type: IdType, raw: string): Promise<string> {
  const data = new TextEncoder().encode(`${type}:${normalizeIdentifier(type, raw)}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function maskIdentifier(type: IdType, raw: string): string {
  const n = normalizeIdentifier(type, raw);
  if (type === 'phone') return n.length >= 6 ? `${n.slice(0, 3)}••••••${n.slice(-2)}` : '••••';
  if (n.length <= 8) return n.slice(0, 2) + '•••';
  return `${n.slice(0, 4)}•••${n.slice(-3)}`;
}
