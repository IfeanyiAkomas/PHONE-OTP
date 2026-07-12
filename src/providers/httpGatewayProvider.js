function createHttpGatewayProvider({ url, token }) {
  if (!url) throw new Error('HTTP gateway provider requires OTP_GATEWAY_URL');

  return {
    async sendOtp({ phoneNumber, code }) {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          to: phoneNumber,
          message: `Your verification code is ${code}. It expires soon.`,
          type: 'otp',
        }),
      });

      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(payload.error || payload.message || 'HTTP SMS gateway delivery failed');
      }

      return {
        provider: 'http-gateway',
        messageId: payload.messageId || payload.id || `gateway-${Date.now()}`,
      };
    },
  };
}

async function readPayload(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

module.exports = createHttpGatewayProvider;
