const { config } = require('../config/env');

const baseUrl = () => `https://${config.bynderDomain}`;

const authHeaders = () => ({
  Authorization: `Bearer ${config.bynderToken}`,
  Accept: 'application/json',
});

function buildUrl(path, searchParams = {}) {
  const url = new URL(path, baseUrl());
  Object.entries(searchParams).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    url.searchParams.set(key, value);
  });
  return url;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * GET a Bynder API path with query params. Throws a descriptive error on
 * non-2xx responses. Retries a couple of times on 5xx / network errors,
 * since Bynder occasionally returns a transient 500 under load.
 */
async function get(path, searchParams = {}, { retries = 2 } = {}) {
  const url = buildUrl(path, searchParams);

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    let res;
    try {
      res = await fetch(url, { headers: authHeaders() });
    } catch (networkErr) {
      if (attempt === retries) {
        const err = new Error(`Bynder API request failed for ${url}: ${networkErr.message}`);
        err.statusCode = 502;
        throw err;
      }
      await sleep(300 * (attempt + 1));
      continue;
    }

    if (res.ok) return res.json();

    const body = await res.text().catch(() => '');
    const isTransient = res.status >= 500 && res.status < 600;

    if (isTransient && attempt < retries) {
      await sleep(300 * (attempt + 1));
      continue;
    }

    const err = new Error(
      `Bynder API request failed (${res.status} ${res.statusText}) for ${url}: ${body}`
    );
    err.statusCode = 502;
    throw err;
  }
}

/**
 * POST JSON to a Bynder API path. Throws a descriptive error on non-2xx
 * responses.
 */
async function post(path, body = {}) {
  const url = buildUrl(path);
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(
      `Bynder API request failed (${res.status} ${res.statusText}) for ${url}: ${text}`
    );
    err.statusCode = 502;
    throw err;
  }

  return res.json();
}

/**
 * Walk every page of a page-numbered Bynder list endpoint (limit/page +
 * metadata.totalCount), collecting all items from `itemsKey` into one array.
 */
async function getAllPages(path, { itemsKey, limit = 200, extraParams = {} }) {
  const all = [];
  let page = 1;

  while (true) {
    const data = await get(path, { ...extraParams, limit, page });
    const batch = data[itemsKey] || [];
    all.push(...batch);

    const totalCount = data.metadata?.totalCount ?? all.length;
    const gotFullPage = batch.length === limit;
    const haveEverything = all.length >= totalCount;

    if (!gotFullPage || haveEverything || batch.length === 0) break;
    page += 1;
  }

  return all;
}

/**
 * Walk every page of a cursor-paginated Bynder list endpoint
 * (start/before + metadata.nextPage), collecting all items from
 * `itemsKey` into one array.
 */
async function getAllCursor(path, { itemsKey, limit = 500, extraParams = {} }) {
  const all = [];
  let start;

  while (true) {
    const data = await get(path, { ...extraParams, limit, start });
    const batch = data[itemsKey] || [];
    all.push(...batch);

    const nextPage = data.metadata?.nextPage;
    if (!nextPage || batch.length === 0) break;
    start = nextPage;
  }

  return all;
}

module.exports = { get, post, getAllPages, getAllCursor };