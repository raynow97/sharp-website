/* A share link carries the text inside itself, compressed. No server stores it. */
function toBase64Url(bytes) {
  let s = "";
  for (let k = 0; k < bytes.length; k++) {
    s += String.fromCharCode(bytes[k]);
  }
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(s) {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
export async function pack(o) {
  const raw = new TextEncoder().encode(JSON.stringify(o));
  if (!window.CompressionStream) {
    return `u${toBase64Url(raw)}`;
  }
  const st = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return `z${toBase64Url(new Uint8Array(await new Response(st).arrayBuffer()))}`;
}
export async function unpack(s) {
  const kind = s[0];
  const bytes = fromBase64Url(s.slice(1));
  let raw = bytes;
  if (kind === "z") {
    const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    raw = new Uint8Array(await new Response(st).arrayBuffer());
  }
  return JSON.parse(new TextDecoder().decode(raw));
}
