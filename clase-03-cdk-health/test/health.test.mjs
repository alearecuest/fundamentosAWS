import assert from 'node:assert/strict';
import test from 'node:test';
import { handler } from '../lambda/health.mjs';

test('GET /health returns 200 with expected JSON payload and fallback region', async () => {
  const prevRegion = process.env.AWS_REGION;
  delete process.env.AWS_REGION;
  try {
    const res = await handler({
      rawPath: '/health',
      requestContext: { http: { method: 'GET' } },
    });

    assert.equal(res.statusCode, 200);
    assert.match(res.headers['content-type'], /^application\/json/);

    const body = JSON.parse(res.body);
    assert.equal(body.ok, true);
    assert.equal(body.service, 'studynotes');
    assert.equal(body.class, 3);
    assert.equal(body.region, 'unknown');
    assert.match(body.time, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  } finally {
    if (prevRegion === undefined) {
      delete process.env.AWS_REGION;
    } else {
      process.env.AWS_REGION = prevRegion;
    }
  }
});

test('GET /health returns region from AWS_REGION when defined', async () => {
  const prevRegion = process.env.AWS_REGION;
  process.env.AWS_REGION = 'us-east-2';
  try {
    const res = await handler({
      rawPath: '/health',
      requestContext: { http: { method: 'GET' } },
    });

    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.equal(body.region, 'us-east-2');
  } finally {
    if (prevRegion === undefined) {
      delete process.env.AWS_REGION;
    } else {
      process.env.AWS_REGION = prevRegion;
    }
  }
});

test('GET /unknown returns 404', async () => {
  const res = await handler({
    rawPath: '/unknown',
    requestContext: { http: { method: 'GET' } },
  });

  assert.equal(res.statusCode, 404);
  const body = JSON.parse(res.body);
  assert.equal(body.ok, false);
});

test('POST /health returns 405', async () => {
  const res = await handler({
    rawPath: '/health',
    requestContext: { http: { method: 'POST' } },
  });

  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, 'GET');
});
