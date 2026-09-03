const express = require('express');
const { assertBynderConfigured } = require('../config/env');
const { fetchMedia } = require('../services/media');

const router = express.Router();

// GET /api/media -> proxy to Bynder GET /api/v4/media/
router.get('/media', async (req, res, next) => {
  try {
    assertBynderConfigured();
    const data = await fetchMedia(req.query);
    res.json({ media: data });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
