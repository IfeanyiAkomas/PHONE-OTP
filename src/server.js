const { createApp } = require('./app');
const config = require('./config');

const app = createApp(config);
app.listen(config.port, () => {
  console.log(`Phone OTP API listening on port ${config.port}`);
});
