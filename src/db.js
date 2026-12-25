'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const SEED_PATH = path.join(DATA_DIR, 'products.seed.json');

let cache = null;

function emptyDb(products) {
  return {
    products: products || [],
    users: [],
    carts: {},      // { userId: [ { productId, qty } ] }
    orders: [],     // [ { id, userId, items, total, shipping, status, createdAt } ]
    sessions: {}    // { token: { userId, createdAt } }
  };
}

/** Load (and lazily initialize) the in-memory database backed by data/db.json. */
function load() {
  if (cache) return cache;
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (!fs.existsSync(DB_PATH)) {
    const products = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
    cache = emptyDb(products);
    save();
    return cache;
  }

  const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  if (!Array.isArray(parsed.products)) parsed.products = [];
  if (!Array.isArray(parsed.users)) parsed.users = [];
  if (!Array.isArray(parsed.orders)) parsed.orders = [];
  if (typeof parsed.carts !== 'object' || parsed.carts === null) parsed.carts = {};
  if (typeof parsed.sessions !== 'object' || parsed.sessions === null) parsed.sessions = {};
  cache = parsed;
  return cache;
}

/**
 * Persist the in-memory database to disk atomically.
 *
 * The payload is written to a temporary file first and then renamed over the
 * real database, so a crash mid-write can never leave a truncated or corrupted
 * db.json. Writes are synchronous, which serialises them within this single
 * process; running multiple server processes against the same file is still
 * unsupported (use a real database for that).
 */
function save() {
  if (!cache) return;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(cache, null, 2));
  fs.renameSync(tmpPath, DB_PATH);
}

/** Reset everything back to the seed catalog (used by tests). */
function reset() {
  const products = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  cache = emptyDb(products);
  save();
  return cache;
}

module.exports = { load, save, reset, DB_PATH, DATA_DIR };
