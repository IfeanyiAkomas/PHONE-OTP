const consoleProvider = require('./consoleProvider');
const createHttpGatewayProvider = require('./httpGatewayProvider');
const createTwilioProvider = require('./twilioProvider');

function createProvider(config) {
  if (config.name === 'console') return consoleProvider;
  if (config.name === 'http-gateway') return createHttpGatewayProvider(config.gateway);
  if (config.name === 'twilio') return createTwilioProvider(config.twilio);
  throw new Error(`Unsupported OTP_PROVIDER: ${config.name}`);
}

module.exports = createProvider;
