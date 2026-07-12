const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp, normalizePhoneNumber } = require('../src/app');

function testConfig() {
  return {
    nodeEnv: 'test',
    apiKeys: ['test-key'],
    otp: { length: 6, ttlSeconds: 300, resendCooldownSeconds: 0, maxAttempts: 5, rateLimitWindowMinutes: 15, rateLimitMaxRequests: 100 },
    provider: { name: 'console', twilio: {} },
  };
}

function listen(app) {
  return new Promise((resolve) => {
    app.listen(0, () => resolve(app.address().port));
  });
}

test('normalizes valid US phone numbers to E.164', () => {
  assert.equal(normalizePhoneNumber('(202) 555-0125', 'US'), '+12025550125');
});

test('requires API key for OTP send', async () => {
  const app = createApp(testConfig());
  const port = await listen(app);
  const res = await fetch(`http://127.0.0.1:${port}/v1/otp/send`, { method: 'POST', body: JSON.stringify({ phoneNumber: '+12025550125' }) });
  assert.equal(res.status, 401);
  app.close();
});

test('sends an OTP with a valid API key', async () => {
  const app = createApp(testConfig());
  const port = await listen(app);
  const res = await fetch(`http://127.0.0.1:${port}/v1/otp/send`, {
    method: 'POST',
    headers: { Authorization: 'Bearer test-key', 'Content-Type': 'application/json' },
    body: JSON.stringify({ phoneNumber: '+12025550125' }),
  });
  const body = await res.json();
  assert.equal(res.status, 202);
  assert.equal(body.success, true);
  assert.equal(body.phoneNumber, '+12025550125');
  assert.equal(body.delivery.provider, 'console');
  app.close();
});

test('sends OTP through a self-hosted HTTP gateway provider', async () => {
  let gatewayPayload;
  const gateway = await new Promise((resolve) => {
    const server = require('node:http').createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => { raw += chunk; });
      req.on('end', () => {
        gatewayPayload = JSON.parse(raw);
        assert.equal(req.headers.authorization, 'Bearer gateway-token');
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ messageId: 'self-hosted-1' }));
      });
    });
    server.listen(0, () => resolve(server));
  });

  const app = createApp({
    ...testConfig(),
    provider: {
      name: 'http-gateway',
      gateway: { url: `http://127.0.0.1:${gateway.address().port}/send`, token: 'gateway-token' },
      twilio: {},
    },
  });
  const port = await listen(app);
  const res = await fetch(`http://127.0.0.1:${port}/v1/otp/send`, {
    method: 'POST',
    headers: { Authorization: 'Bearer test-key', 'Content-Type': 'application/json' },
    body: JSON.stringify({ phoneNumber: '+12025550125' }),
  });
  const body = await res.json();

  assert.equal(res.status, 202);
  assert.equal(body.delivery.provider, 'http-gateway');
  assert.equal(body.delivery.messageId, 'self-hosted-1');
  assert.equal(gatewayPayload.to, '+12025550125');
  assert.match(gatewayPayload.message, /verification code/);
  app.close();
  gateway.close();
});
