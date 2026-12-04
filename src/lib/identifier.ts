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

/**
 * Resizes an image file client-side to max 1280px, JPEG quality 0.8,
 * and returns base64 data WITHOUT the "data:...;base64," prefix.
 */
export async function resizeImageToBase64(
  file: File
): Promise<{ data: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('image_read_failed'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => {
        // Fallback if image decode fails in headless browser
        const stripped = dataUrl.replace(/^data:[^;]+;base64,/, '');
        resolve({
          data: stripped,
          mimeType: file.type || 'image/jpeg',
          previewUrl: dataUrl,
        });
      };
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width || 1;
        canvas.height = height || 1;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const stripped = dataUrl.replace(/^data:[^;]+;base64,/, '');
          resolve({ data: stripped, mimeType: 'image/jpeg', previewUrl: dataUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.8);
        const stripped = compressedUrl.replace(/^data:image\/jpeg;base64,/, '');
        resolve({
          data: stripped,
          mimeType: 'image/jpeg',
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
