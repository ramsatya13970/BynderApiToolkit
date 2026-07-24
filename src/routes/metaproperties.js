const express = require('express');
const { assertBynderConfigured } = require('../config/env');
const { fetchMetapropertiesWithOptions } = require('../services/metaproperties');
const { columnsToCsv, sendCsv } = require('../utils/csv');

const router = express.Router();

// GET /api/metaproperties -> raw JSON (metaproperties + nested options)
router.get('/metaproperties', async (req, res, next) => {
  try {
    assertBynderConfigured();
    const data = await fetchMetapropertiesWithOptions();
    res.json({ metaproperties: data });
  } catch (err) {
    next(err);
  }
});

// GET /api/metaPropertiesAndOptions -> CSV download
// Row 1 = metaproperty names, each column below = that metaproperty's option names
router.get('/metaPropertiesAndOptions', async (req, res, next) => {
  try {
    assertBynderConfigured();
    const data = await fetchMetapropertiesWithOptions();

    const columns = data.map((mp) => ({
      header: mp.name,
      values: mp.options.map((opt) => opt.name),
    }));

    const csv = columnsToCsv(columns);
    sendCsv(res, csv, 'metaproperties-and-options.csv');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
