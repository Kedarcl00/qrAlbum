const test = require('node:test');
const assert = require('node:assert/strict');
const {
  encryptText,
  decryptText,
  generateOtp,
  hashOtp,
  generatePublicSlug,
} = require('../src/utils/crypto');

test('encryptText and decryptText round-trip preserves secret', () => {
  const secret = 'cloudinary-super-secret-api-key-12345';
  const encrypted = encryptText(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(encrypted.split(':').length, 3);
  assert.equal(decryptText(encrypted), secret);
});

test('generateOtp produces 6-digit string and hashOtp is deterministic', () => {
  const otp = generateOtp();
  assert.match(otp, /^\d{6}$/);
  assert.equal(hashOtp(otp), hashOtp(otp));
  assert.notEqual(hashOtp(otp), otp);
});

test('generatePublicSlug produces 10-char hex slug', () => {
  const slug = generatePublicSlug();
  assert.match(slug, /^[0-9a-f]{10}$/);
});
