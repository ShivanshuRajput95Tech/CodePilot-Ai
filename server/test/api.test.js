import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = '';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

const { createApp } = await import('../src/app.js');
const { createFakeDb, createFakeAuth } = await import('./helpers/fakeDb.js');

const auth = 'Bearer valid-token';

function setup() {
  const db = createFakeDb();
  const app = createApp({ db, authClient: createFakeAuth() });
  return { db, app };
}

test('health and ready endpoints respond', async (t) => {
  const { app } = setup();
  const { default: request } = await import('supertest');
  const health = await request(app).get('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');
  const ready = await request(app).get('/api/ready');
  assert.equal(ready.status, 200);
  assert.equal(ready.body.supabase, true);
});

test('protected routes reject missing or invalid tokens', async (t) => {
  const { app } = setup();
  const { default: request } = await import('supertest');
  assert.equal((await request(app).get('/api/reviews')).status, 401);
  assert.equal((await request(app).get('/api/reviews').set('Authorization', 'Bearer bad')).status, 401);
});

test('create review validates input and persists findings', async () => {
  const { app, db } = setup();
  const { default: request } = await import('supertest');

  const bad = await request(app).post('/api/reviews').set('Authorization', auth).send({ code: '', language: 'javascript' });
  assert.equal(bad.status, 422);

  const unsupported = await request(app).post('/api/reviews').set('Authorization', auth).send({ code: 'x', language: 'cobol' });
  assert.equal(unsupported.status, 422);

  const created = await request(app).post('/api/reviews').set('Authorization', auth)
    .send({ code: 'eval(userInput);\nconst a = 1;  ', language: 'javascript', fileName: 'demo.js' });
  assert.equal(created.status, 201);
  assert.equal(created.body.review.file_name, 'demo.js');
  assert.ok(created.body.review.findings.some((f) => f.issue === 'Use of eval()'));
  assert.equal(created.body.warning, 'AI review is temporarily unavailable; showing static checks only.');
  assert.equal(db.tables.reviews.length, 1);
});

test('project review saves per-file metrics and dependency hints', async () => {
  const { app, db } = setup();
  const { default: request } = await import('supertest');
  const res = await request(app).post('/api/reviews/project').set('Authorization', auth).send({
    files: [
      { fileName: 'a.js', language: 'javascript', code: 'import { b } from "./b.js";\nexport const a = b + 1;' },
      { fileName: 'b.js', language: 'javascript', code: 'export const b = 2;' }
    ]
  });
  assert.equal(res.status, 201);
  assert.equal(db.tables.review_file_metrics.length, 2);
  assert.ok(res.body.review.dependencyHints.edges.some((e) => e.from === 'a.js' && e.to === 'b.js'));
});

test('finding triage and review tags work end-to-end', async () => {
  const { app } = setup();
  const { default: request } = await import('supertest');
  const created = await request(app).post('/api/reviews').set('Authorization', auth)
    .send({ code: 'eval(input);', language: 'javascript', fileName: 'x.js' });
  const reviewId = created.body.review.id;
  const findingId = created.body.review.findings[0].id;

  const triaged = await request(app).patch(`/api/reviews/${reviewId}/findings/${findingId}`)
    .set('Authorization', auth).send({ status: 'accepted', note: 'Will fix' });
  assert.equal(triaged.status, 200);
  assert.equal(triaged.body.finding.status, 'accepted');

  const tagged = await request(app).patch(`/api/reviews/${reviewId}/tags`)
    .set('Authorization', auth).send({ tags: ['security', 'sprint-1'] });
  assert.equal(tagged.status, 200);
  assert.deepEqual(tagged.body.tags, ['security', 'sprint-1']);

  const full = await request(app).get(`/api/reviews/${reviewId}`).set('Authorization', auth);
  assert.equal(full.body.review.triage.accepted, 1);
});

test('projects CRUD and file snapshots', async () => {
  const { app } = setup();
  const { default: request } = await import('supertest');
  const created = await request(app).post('/api/projects').set('Authorization', auth)
    .send({ projectName: 'My App', files: [{ fileName: 'index.js', language: 'javascript', code: 'const x = 1;' }] });
  assert.equal(created.status, 201);
  const projectId = created.body.project.id;

  const detail = await request(app).get(`/api/projects/${projectId}`).set('Authorization', auth);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.files.length, 1);
  assert.equal(detail.body.files[0].content, 'const x = 1;');

  const updated = await request(app).put(`/api/projects/${projectId}/files`).set('Authorization', auth)
    .send({ files: [{ fileName: 'index.js', language: 'javascript', code: 'const x = 2;' }] });
  assert.equal(updated.status, 200);
  const file = await request(app).get(`/api/projects/${projectId}/files/index.js`).set('Authorization', auth);
  assert.equal(file.body.file.content, 'const x = 2;');
});

test('history supports search, pagination, export and comparison', async () => {
  const { app } = setup();
  const { default: request } = await import('supertest');
  for (const name of ['alpha.js', 'beta.py']) {
    await request(app).post('/api/reviews').set('Authorization', auth)
      .send({ code: 'eval(1);', language: name.endsWith('py') ? 'python' : 'javascript', fileName: name });
  }
  const list = await request(app).get('/api/reviews?limit=1').set('Authorization', auth);
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);
  assert.ok(list.body.nextCursor);

  const search = await request(app).get('/api/reviews?q=alpha').set('Authorization', auth);
  assert.equal(search.body.items.length, 1);

  const csv = await request(app).get('/api/reviews?format=csv').set('Authorization', auth);
  assert.match(csv.text, /alpha\.js/);

  const ids = (await request(app).get('/api/reviews').set('Authorization', auth)).body.items.map((r) => r.id);
  const single = await request(app).get(`/api/reviews/${ids[0]}/export?format=md`).set('Authorization', auth);
  assert.equal(single.status, 200);
  assert.match(single.text, /# Review History/);
  const compare = await request(app).get(`/api/reviews/compare?a=${ids[0]}&b=${ids[1]}`).set('Authorization', auth);
  assert.equal(compare.status, 200);
});
