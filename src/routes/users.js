const express = require('express');
const { assertBynderConfigured } = require('../config/env');
const { fetchUsers } = require('../services/users');

const router = express.Router();

// GET /api/users -> proxy to Bynder GET /api/v4/users/
router.get('/users', async (req, res, next) => {
  try {
    assertBynderConfigured();
    const data = await fetchUsers(req.query);
    res.json({ users: data });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
