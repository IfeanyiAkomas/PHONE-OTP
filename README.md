# PHONE-OTP

A Node.js REST API server that lets other applications request and verify phone OTP codes. It is built as a Twilio alternative: the OTP API is provider-agnostic and can send through your own HTTP SMS gateway, such as an Android phone, GSM modem, or any small bridge you control.

> Important: this server is free and the OTP logic is free. Real phone networks can still charge SMS/carrier fees. Use `console` for fully free development, or `http-gateway` to route messages through your own phone/SIM/gateway instead of Twilio.

## Features

- API-key protected endpoints for app-to-app usage.
- Phone number validation and normalization to E.164 format.
- Configurable OTP length, TTL, resend cooldown, attempts, and rate limits.
- Free `console` provider for development.
- `http-gateway` provider for a self-hosted Twilio alternative using your own Android phone, GSM modem, or SMS bridge.
- Optional Twilio SMS provider only as a fallback, not as the primary path.
- In-memory OTP store suitable for demos and single-process deployments.

## Quick start

```bash
npm install
cp .env.example .env
npm start
```

The default API key is `local-dev-key` when `API_KEYS` is not set.

## API

### Health check

```bash
curl http://localhost:3000/health
```

### Send OTP

```bash
curl -X POST http://localhost:3000/v1/otp/send \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer local-dev-key' \
  -d '{"phoneNumber":"+12025550125"}'
```

With the console provider, the OTP is printed in the server logs.

### Verify OTP

```bash
curl -X POST http://localhost:3000/v1/otp/verify \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer local-dev-key' \
  -d '{"phoneNumber":"+12025550125","code":"123456"}'
```

## Configuration

See `.env.example` for all options.

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port. |
| `API_KEYS` | `local-dev-key` | Comma-separated keys accepted by the API. |
| `OTP_PROVIDER` | `console` | `console`, `http-gateway`, or `twilio`. |
| `OTP_GATEWAY_URL` | empty | URL for your own HTTP SMS gateway when using `http-gateway`. |
| `OTP_GATEWAY_TOKEN` | empty | Optional bearer token sent to your gateway. |
| `OTP_TTL_SECONDS` | `300` | Code validity period. |
| `OTP_RESEND_COOLDOWN_SECONDS` | `60` | Minimum seconds between sends for one phone number. |
| `OTP_MAX_ATTEMPTS` | `5` | Verification attempts before invalidation. |

## Self-hosted SMS gateway mode

Set `OTP_PROVIDER=http-gateway` and point `OTP_GATEWAY_URL` at a service you control. The server sends this JSON payload to your gateway:

```json
{
  "to": "+12025550125",
  "message": "Your verification code is 123456. It expires soon.",
  "type": "otp"
}
```

Your gateway should respond with a `2xx` status and optional JSON such as `{ "messageId": "abc123" }`. This makes the Node.js server a Twilio alternative while leaving actual SMS transport to your own device/SIM/gateway.

## Production notes

- Replace the in-memory store with Redis or a database before running multiple server instances.
- Use HTTPS and keep `API_KEYS` secret.
- Review SMS/telecom laws for the countries where you send OTPs.
- For free/self-hosted delivery, configure `http-gateway`; the console provider only logs codes.
