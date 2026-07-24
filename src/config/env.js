require('dotenv').config();

const config = {
  port: process.env.PORT || 4000,
  bynderDomain: process.env.BYNDER_DOMAIN,   // e.g. yourcompany.bynder.com (no protocol)
  bynderToken: process.env.BYNDER_TOKEN,     // permanent token value
};

function assertBynderConfigured() {
  if (!config.bynderDomain || !config.bynderToken) {
    const err = new Error(
      'Server is not configured. Set BYNDER_DOMAIN and BYNDER_TOKEN in .env.'
    );
    err.statusCode = 500;
    throw err;
  }
}

module.exports = { config, assertBynderConfigured };
