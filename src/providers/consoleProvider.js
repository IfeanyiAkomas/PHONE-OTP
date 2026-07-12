module.exports = {
  async sendOtp({ phoneNumber, code }) {
    console.log(`[OTP] ${code} -> ${phoneNumber}`);
    return { provider: 'console', messageId: `console-${Date.now()}` };
  },
};
