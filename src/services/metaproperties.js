const { getAllPages, getAllCursor } = require('../lib/bynderClient');
const { mapWithConcurrency } = require('../utils/concurrency');

// Only these types actually have options; calling the options endpoint for
// 'date' or 'text' metaproperties isn't meaningful and can error server-side.
const SELECT_TYPES = new Set(['single-select', 'multi-select']);

// How many metaproperties to fetch options for at once. Bynder can 500
// under a fully-parallel burst, so keep this modest.
const OPTIONS_FETCH_CONCURRENCY = 4;

/**
 * Fetch every metaproperty.
 * GET /api/1/taxonomy/metaproperties (page-based pagination)
 */
async function fetchAllMetaproperties() {
  return getAllPages('/api/1/taxonomy/metaproperties', {
    itemsKey: 'metaproperties',
    limit: 200,
  });
}

/**
 * Fetch every option for a single metaproperty.
 * GET /api/1/taxonomy/metaproperties/{metapropertyId}/options (cursor pagination)
 */
async function fetchAllOptionsForMetaproperty(metapropertyId) {
  return getAllCursor(`/api/1/taxonomy/metaproperties/${metapropertyId}/options`, {
    itemsKey: 'options',
    limit: 500,
  });
}

/**
 * Fetch metaproperties + their options together.
 * Returns: [{ id, name, options: [{ id, name, ... }, ...] }, ...]
 */
async function fetchMetapropertiesWithOptions() {
  const metaproperties = await fetchAllMetaproperties();

  return mapWithConcurrency(metaproperties, OPTIONS_FETCH_CONCURRENCY, async (mp) => {
    if (!SELECT_TYPES.has(mp.metapropertyType)) {
      return { ...mp, options: [] };
    }
    const options = await fetchAllOptionsForMetaproperty(mp.id);
    return { ...mp, options };
  });
}

module.exports = {
  fetchAllMetaproperties,
  fetchAllOptionsForMetaproperty,
  fetchMetapropertiesWithOptions,
};