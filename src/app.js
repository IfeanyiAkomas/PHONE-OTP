const http = require('http');
const OtpStore = require('./otpStore');
const createProvider = require('./providers');
const defaultConfig = require('./config');

function createApp(config = defaultConfig) {
  const store = new OtpStore(config.otp);
  const provider = createProvider(config.provider);
  const rateBuckets = new Map();

  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') return send(res, 204, null);
      if (req.method === 'GET' && req.url === '/health') {
        return send(res, 200, { ok: true, provider: config.provider.name });
      }

      if (req.url === '/v1/otp/send' && req.method === 'POST') {
        if (!authenticate(req, config)) return send(res, 401, { success: false, error: 'Missing or invalid API key' });
        if (!checkRateLimit(req, config, rateBuckets)) return send(res, 429, { success: false, error: 'Too many requests' });
        const body = await readJson(req);
        const phoneNumber = normalizePhoneNumber(body.phoneNumber, body.country || 'US');
        const issued = store.issue(phoneNumber);
        const delivery = await provider.sendOtp({ phoneNumber, code: issued.code });
        return send(res, 202, {
          success: true,
          phoneNumber,
          expiresAt: issued.expiresAt,
          delivery: { provider: delivery.provider, messageId: delivery.messageId },
        });
      }

      if (req.url === '/v1/otp/verify' && req.method === 'POST') {
        if (!authenticate(req, config)) return send(res, 401, { success: false, error: 'Missing or invalid API key' });
        const body = await readJson(req);
        const phoneNumber = normalizePhoneNumber(body.phoneNumber, body.country || 'US');
        const code = String(body.code || '').trim();
        if (!/^\d{4,10}$/.test(code)) return send(res, 400, { success: false, error: 'code must be 4 to 10 digits' });
        const result = store.verify(phoneNumber, code);
        if (!result.valid) return send(res, 400, { success: false, ...result });
        return send(res, 200, { success: true, verified: true, phoneNumber });
      }

      return send(res, 404, { success: false, error: 'Not found' });
    } catch (error) {
      return send(res, error.status || 500, { success: false, error: error.message, retryAfterSeconds: error.retryAfterSeconds });
    }
  });
}

function authenticate(req, config) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : req.headers['x-api-key'];
  return Boolean(token && config.apiKeys.includes(token));
}

function checkRateLimit(req, config, buckets) {
  const key = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = config.otp.rateLimitWindowMinutes * 60 * 1000;
  const bucket = buckets.get(key) || { resetAt: now + windowMs, count: 0 };
  if (now > bucket.resetAt) {
    bucket.resetAt = now + windowMs;
    bucket.count = 0;
  }
  bucket.count += 1;
  buckets.set(key, bucket);
  return bucket.count <= config.otp.rateLimitMaxRequests;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 16 * 1024) {
        const error = new Error('Request body too large');
        error.status = 413;
        reject(error);
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const error = new Error('Invalid JSON body');
        error.status = 400;
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (body === null) return res.end();
  res.setHeader('Content-Type', 'application/json');
  return res.end(JSON.stringify(body));
}

function normalizePhoneNumber(value, country) {
  if (!value) {
    const error = new Error('phoneNumber is required');
    error.status = 400;
    throw error;
  }
  const raw = String(value).trim();
  const digits = raw.replace(/\D/g, '');
  let normalized;
  if (raw.startsWith('+')) normalized = `+${digits}`;
  else if (country === 'US' && digits.length === 10) normalized = `+1${digits}`;
  else if (country === 'US' && digits.length === 11 && digits.startsWith('1')) normalized = `+${digits}`;
  else normalized = `+${digits}`;

  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    const error = new Error('phoneNumber must be a valid E.164-compatible phone number');
    error.status = 400;
    throw error;
  }
  return normalized;
}

module.exports = { createApp, normalizePhoneNumber };
