// إشعارات الجوال (Web Push) بمعيار RFC 8291/8292، بـ WebCrypto فقط ليعمل على Cloudflare Workers بلا حزم
const enc = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
export const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]): Bytes => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDH', namedCurve: 'P-256' } as const, DSA = { name: 'ECDSA', namedCurve: 'P-256' } as const;
async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, len: number): Promise<Bytes> {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

export type Sub = { endpoint: string; p256dh: string; auth: string };
export type Vapid = { public_key: string; private_jwk: JsonWebKey };

export async function newVapid(): Promise<Vapid> {
  const k = await crypto.subtle.generateKey(DSA, true, ['sign', 'verify']) as CryptoKeyPair;
  return { public_key: b64u(await crypto.subtle.exportKey('raw', k.publicKey) as ArrayBuffer), private_jwk: await crypto.subtle.exportKey('jwk', k.privateKey) as JsonWebKey };
}

/** يشفّر المحتوى لجهاز واحد. fixed للاختبار بمتجه RFC فقط */
export async function encrypt(sub: Sub, text: string, fixed?: { keys: CryptoKeyPair; salt: Bytes }): Promise<Bytes> {
  const ua = unb64u(sub.p256dh), auth = unb64u(sub.auth), salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const me = fixed?.keys ?? await crypto.subtle.generateKey(EC, true, ['deriveBits']) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey) as ArrayBuffer);
  const peer = await crypto.subtle.importKey('raw', ua, EC, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer } as EcdhKeyDeriveParams, me.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), ua, pub), 32);
  const [cek, iv] = await Promise.all([hkdf(salt, ikm, cat(enc.encode('Content-Encoding: aes128gcm\0')), 16), hkdf(salt, ikm, cat(enc.encode('Content-Encoding: nonce\0')), 12)]);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, cat(enc.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, pub.length]), pub, body);
}

export async function vapidHeader(endpoint: string, v: Vapid, subject: string, now = Date.now()) {
  const part = (o: object) => b64u(enc.encode(JSON.stringify(o)));
  const h = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const key = await crypto.subtle.importKey('jwk', v.private_jwk, DSA, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(h));
  return `vapid t=${h}.${b64u(sig)}, k=${v.public_key}`;
}

/** gone = الجهاز ألغى الاشتراك، فيُحذف */
export async function sendPush(sub: Sub, payload: object, v: Vapid, o: { subject: string; ttl: number }): Promise<'ok' | 'gone' | 'fail'> {
  try {
    const r = await fetch(sub.endpoint, {
      method: 'POST', body: await encrypt(sub, JSON.stringify(payload)), signal: AbortSignal.timeout(5000), redirect: 'manual',
      headers: { Authorization: await vapidHeader(sub.endpoint, v, o.subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(o.ttl), Urgency: 'high' },
    });
    if (r.status === 404 || r.status === 410) return 'gone';
    if (!r.ok) console.error('push_failed', r.status, new URL(sub.endpoint).host);
    return r.ok ? 'ok' : 'fail';
  } catch { return 'fail'; }
}
