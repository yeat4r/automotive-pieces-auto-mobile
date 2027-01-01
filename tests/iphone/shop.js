/* global __dirname, Buffer */
const { readFileSync, writeFileSync, existsSync } = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const FILE = path.join(__dirname, 'shop.json');
const SHOP = 'http://127.0.0.1:3000';
const recording = process.env.RECORD === '1';
const known = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

/** A question to the shop, by what it asks: the same one is always answered the same way. */
const keyOf = (method, url, body) => `${method} ${url.replace(/^https?:\/\/[^/]+/, '')}${body ? ` ${body}` : ''}`;

const reply = ({ status, body }) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => null },
  text: async () => JSON.stringify(body),
  json: async () => structuredClone(body),
});

const askTheShop = (method, url, headers, sent) =>
  new Promise((done, fail) => {
    const request = http.request(SHOP + url.replace(/^https?:\/\/[^/]+/, ''), { method, headers }, (response) => {
      const parts = [];
      response.on('data', (part) => parts.push(part));
      response.on('end', () => done({ status: response.statusCode, body: JSON.parse(Buffer.concat(parts).toString('utf8')) }));
    });
    request.on('error', fail);
    request.end(sent);
  });

/** `fetch`, answered from shop.json — or, with RECORD=1, by the local shop, and written down. */
exports.answer = async (url, { method = 'GET', headers = {}, body } = {}) => {
  const at = String(url);
  // What the app counts for the shop (services/analytics) has no answer worth keeping.
  if (at.endsWith('/api/v1/events')) return reply({ status: 200, body: { data: { ok: true } } });
  const asked = keyOf(method, at, body);
  if (recording) {
    // The phone in these tests is signed in as "customer" and "staff": the real keys stay in record.mjs.
    const key = { 'Bearer customer': process.env.CUSTOMER, 'Bearer staff': process.env.STAFF }[headers.Authorization];
    known[asked] = await askTheShop(method, at, key ? { ...headers, Authorization: `Bearer ${key}` } : headers, body);
    // An order's own key stays out of the file as well: any will do here.
    writeFileSync(FILE, `${JSON.stringify(known, null, 0).replace(/"token":"[^"]+"/g, '"token":"key"').replace(/("(?:GET|POST|PUT|PATCH|DELETE) )/g, '\n$1')}\n`);
  }
  if (!known[asked]) console.error(`shop.json has no answer for: ${asked}. Record it again (tests/iphone/record.mjs).`);
  return reply(known[asked] ?? { status: 404, body: { error: 'not_recorded' } });
};
