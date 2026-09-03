const { get } = require('../lib/bynderClient');

/**
 * Fetch media (assets) from Bynder.
 * Passes through any supported query params from the client.
 */
async function fetchMedia(params = {}) {
  return get('/api/v4/media/', params);
}

module.exports = { fetchMedia };
