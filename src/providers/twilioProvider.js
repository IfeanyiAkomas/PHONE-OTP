function createTwilioProvider({ accountSid, authToken, fromNumber }) {
  if (!accountSid || !authToken || !fromNumber) {
    throw new Error('Twilio provider requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER');
  }

  return {
    async sendOtp({ phoneNumber, code }) {
      const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const form = new URLSearchParams({ From: fromNumber, To: phoneNumber, Body: `Your verification code is ${code}. It expires soon.` });
      const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Twilio SMS delivery failed');
      return { provider: 'twilio', messageId: payload.sid };
    },
  };
}

module.exports = createTwilioProvider;
