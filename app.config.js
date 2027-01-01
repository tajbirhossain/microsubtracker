/* global __dirname */
const fs = require('fs');
const path = require('path');

// Extends app.json. Push alerts on Android need Firebase's google-services.json,
// which is kept out of git.
module.exports = ({ config }) => {
  const file = process.env.GOOGLE_SERVICES_JSON_PATH || './google-services.json';
  if (!fs.existsSync(path.resolve(__dirname, file))) {
    return config;
  }
  return { ...config, android: { ...config.android, googleServicesFile: file } };
};
