function numberFromEnv(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${name} must be a number`);
  return parsed;
}

const apiKeys = (process.env.API_KEYS || 'local-dev-key')
  .split(',')
  .map((key) => key.trim())
  .filter(Boolean);

module.exports = {
  port: numberFromEnv('PORT', 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  apiKeys,
  otp: {
    length: numberFromEnv('OTP_LENGTH', 6),
    ttlSeconds: numberFromEnv('OTP_TTL_SECONDS', 300),
    resendCooldownSeconds: numberFromEnv('OTP_RESEND_COOLDOWN_SECONDS', 60),
    maxAttempts: numberFromEnv('OTP_MAX_ATTEMPTS', 5),
    rateLimitWindowMinutes: numberFromEnv('OTP_RATE_LIMIT_WINDOW_MINUTES', 15),
    rateLimitMaxRequests: numberFromEnv('OTP_RATE_LIMIT_MAX_REQUESTS', 20),
  },
  provider: {
    name: process.env.OTP_PROVIDER || 'console',
    gateway: {
      url: process.env.OTP_GATEWAY_URL,
      token: process.env.OTP_GATEWAY_TOKEN,
    },
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      authToken: process.env.TWILIO_AUTH_TOKEN,
      fromNumber: process.env.TWILIO_FROM_NUMBER,
    },
  },
};
