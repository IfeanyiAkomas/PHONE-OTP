const crypto = require('crypto');

class OtpStore {
  constructor({ ttlSeconds, resendCooldownSeconds, maxAttempts, length }) {
    this.ttlMs = ttlSeconds * 1000;
    this.cooldownMs = resendCooldownSeconds * 1000;
    this.maxAttempts = maxAttempts;
    this.length = length;
    this.records = new Map();
  }

  issue(phoneNumber) {
    const now = Date.now();
    const existing = this.records.get(phoneNumber);
    if (existing && now - existing.lastSentAt < this.cooldownMs) {
      const retryAfterSeconds = Math.ceil((this.cooldownMs - (now - existing.lastSentAt)) / 1000);
      const error = new Error('OTP was sent recently. Please wait before requesting another code.');
      error.status = 429;
      error.retryAfterSeconds = retryAfterSeconds;
      throw error;
    }

    const code = this.generateCode();
    const record = {
      codeHash: this.hash(code),
      expiresAt: now + this.ttlMs,
      attempts: 0,
      lastSentAt: now,
      verified: false,
    };
    this.records.set(phoneNumber, record);
    return { code, expiresAt: new Date(record.expiresAt).toISOString() };
  }

  verify(phoneNumber, code) {
    const record = this.records.get(phoneNumber);
    if (!record) return { valid: false, reason: 'not_found' };
    if (Date.now() > record.expiresAt) {
      this.records.delete(phoneNumber);
      return { valid: false, reason: 'expired' };
    }
    if (record.attempts >= this.maxAttempts) {
      this.records.delete(phoneNumber);
      return { valid: false, reason: 'too_many_attempts' };
    }

    record.attempts += 1;
    if (this.hash(code) !== record.codeHash) {
      return { valid: false, reason: 'invalid_code', attemptsRemaining: this.maxAttempts - record.attempts };
    }

    this.records.delete(phoneNumber);
    return { valid: true };
  }

  generateCode() {
    const min = 10 ** (this.length - 1);
    const max = 10 ** this.length - 1;
    return String(crypto.randomInt(min, max + 1));
  }

  hash(value) {
    return crypto.createHash('sha256').update(String(value)).digest('hex');
  }
}

module.exports = OtpStore;
