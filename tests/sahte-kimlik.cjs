/* Testler için sahte Google ve Apple: kendi imza anahtarını yayınlar, onunla kimlik belirteci imzalar. Test ayarında
 * 'google_anahtar_adresi' ve 'apple_anahtar_adresi' => 'http://127.0.0.1:2527/' olmalı. */
const crypto = require('crypto'), http = require('http');
const GOOGLE = '123456-test.apps.googleusercontent.com', APPLE = 'com.example.giris', b = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const pair = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), real = pair(), other = pair();
function token(claims, o = {}) { const h = b({ alg: o.alg || 'RS256', kid: o.kid || 'k1' }) + '.' + b({ exp: Math.floor(Date.now() / 1000) + 600, ...claims }); return h + '.' + crypto.sign('sha256', Buffer.from(h), (o.forged ? other : real).privateKey).toString('base64url'); }
const google = (nonce, sub, email, name, x, o) => token({ iss: 'https://accounts.google.com', aud: GOOGLE, sub, email, email_verified: true, name, nonce, ...x }, o);
const apple = (nonce, sub, email, x, o) => token({ iss: 'https://appleid.apple.com', aud: APPLE, sub, email, email_verified: 'true', nonce, ...x }, o);
const start = (port = 2527) => new Promise(r => { const s = http.createServer((q, a) => a.end(JSON.stringify({ keys: [{ ...real.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] }))); s.listen(port, '127.0.0.1', () => r(s)); });
module.exports = { GOOGLE, APPLE, google, apple, start };
