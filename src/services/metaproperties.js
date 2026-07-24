const { getAllPages, getAllCursor } = require('../lib/bynderClient');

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

  return Promise.all(
    metaproperties.map(async (mp) => {
      const options = await fetchAllOptionsForMetaproperty(mp.id);
      return { ...mp, options };
    })
  );
}

module.exports = {
  fetchAllMetaproperties,
  fetchAllOptionsForMetaproperty,
  fetchMetapropertiesWithOptions,
};
