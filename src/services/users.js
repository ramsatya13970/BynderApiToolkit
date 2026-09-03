const { get } = require('../lib/bynderClient');

/**
 * Fetch users from Bynder.
 * Passes through query params like includeInActive, limit, page.
 */
async function fetchUsers(params = {}) {
  return get('/api/v4/users/', params);
}

module.exports = { fetchUsers };
