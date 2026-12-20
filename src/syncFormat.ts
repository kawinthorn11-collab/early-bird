// Keep existing accounts as plain JSON. A notebook containing thousands of example
// sentences can exceed the sync document limit, so compress only large records.
const PREFIX = 'eb-gzip-v1:';

export async function packSync(data: unknown) {
  const json = JSON.stringify(data);
  const raw = new Blob([json]);
  if (raw.size < 780_000 || typeof CompressionStream === 'undefined') return json;
  const compressed = new Response(raw.stream().pipeThrough(new CompressionStream('gzip')));
  const bytes = new Uint8Array(await compressed.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return PREFIX + btoa(binary);
}

export async function unpackSync<T>(record: string): Promise<T> {
  if (!record.startsWith(PREFIX)) return JSON.parse(record);
  const bytes = Uint8Array.from(atob(record.slice(PREFIX.length)), c => c.charCodeAt(0));
  const raw = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(raw).text());
}
