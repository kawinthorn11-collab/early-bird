// Upper bound on a decoded response, even when the publisher omits Content-Length.
// Largest catalogued edition is a 29.34 MB comic. Bound both declared and streamed bytes.
export const MAX_PDF_BYTES = 32_000_000;

export async function readPublisherPdf(response: Response, expected: number, report: (bytes: number) => void) {
  const length = Number(response.headers.get('Content-Length'));
  const reader = response.body?.getReader();
  if (!reader) throw new Error('source');
  try {
    if (length > MAX_PDF_BYTES || expected > MAX_PDF_BYTES) throw new Error('size');
    let data = new Uint8Array(expected);
    let used = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const end = used + chunk.value.length;
      if (end > MAX_PDF_BYTES) throw new Error('size');
      if (end > data.byteLength) {
        const larger = new Uint8Array(Math.min(MAX_PDF_BYTES, Math.max(end, data.byteLength * 2)));
        larger.set(data);
        data = larger;
      }
      data.set(chunk.value, used);
      if (used < 5 && end >= 5 && new TextDecoder().decode(data.subarray(0, 5)) !== '%PDF-') {
        throw new Error('format');
      }
      used = end;
      report(used);
    }
    if (used < 5) throw new Error('format');
    return used === data.byteLength ? data.buffer : data.buffer.slice(0, used);
  } catch (e) {
    await reader.cancel().catch(() => {});
    throw e;
  } finally {
    reader.releaseLock();
  }
}

// A publisher's own PDF can be opened locally even when the site does not
// allow a cross-origin request. Only the exact reviewed edition matches our
// page references, word positions and lesson links. Never send the file out.
export async function checkLocalEdition(file: Blob, edition: { bytes: number; sha256: string }) {
  if (file.size > MAX_PDF_BYTES || file.size !== edition.bytes || file.size < 5) return false;
  const buffer = await file.arrayBuffer();
  if (new TextDecoder().decode(buffer.slice(0, 5)) !== '%PDF-') return false;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  return Array.from(digest, n => n.toString(16).padStart(2, '0')).join('') === edition.sha256;
}
