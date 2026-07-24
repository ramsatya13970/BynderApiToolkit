const express = require('express');

const metapropertiesRouter = require('./routes/metaproperties');
// Add more routers here as you wrap more Bynder APIs, e.g.:
// const assetsRouter = require('./routes/assets');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', metapropertiesRouter);
// app.use('/api', assetsRouter);

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

// Centralized error handler — every route's `next(err)` lands here
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(err.statusCode || 500).json({ error: err.message || 'Internal server error' });
});

module.exports = app;
