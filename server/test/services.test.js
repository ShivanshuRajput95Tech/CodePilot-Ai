import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUnifiedDiff, applyUnifiedPatch, hashSource, normalizeFixes } from '../src/services/diff.js';
import { extractDependencies } from '../src/services/projectGraph.js';
import { runAnalyzers } from '../src/services/analyzers/index.js';
import { createReviewSchema, sanitizeFileName } from '../src/validators/schemas.js';

test('diff generation and patch application round-trip', () => {
  const before = 'const a = 1;\nconst b = 2;\n';
  const after = 'const a = 1;\nconst b = 3;\n';
  const diff = buildUnifiedDiff(before, after, 'demo.js');
  assert.match(diff, /\+const b = 3;/);
  assert.equal(applyUnifiedPatch(before, diff), after);
  assert.equal(buildUnifiedDiff(before, before, 'demo.js'), '');
});

test('normalizeFixes keeps only applicable patches and adds a full diff fallback', () => {
  const before = 'const a = 1;\n';
  const after = 'const a = 2;\n';
  const diff = buildUnifiedDiff(before, after, 'demo.js');
  const { fixes, fullDiff } = normalizeFixes(before, 'demo.js', [
    { findingIndex: 0, unifiedDiff: diff },
    { findingIndex: 1, unifiedDiff: '--- invalid\n+++ invalid\n@@ -1 +1 @@\n-nonexistent\n+other\n' }
  ], after);
  assert.equal(fixes.length, 1);
  assert.equal(fixes[0].patchedCode, after);
  assert.equal(fullDiff, diff);
  assert.equal(hashSource(before), hashSource(before));
  assert.notEqual(hashSource(before, 'javascript'), hashSource(before, 'python'));
});

test('project dependency hints resolve local imports', () => {
  const graph = extractDependencies([
    { fileName: 'main.js', language: 'javascript', code: 'import { x } from "./lib.js";\nconst y = require("./helper");' },
    { fileName: 'lib.js', language: 'javascript', code: 'export const x = 1;' },
    { fileName: 'helper.js', language: 'javascript', code: 'module.exports = 2;' }
  ]);
  assert.equal(graph.edges.length, 2);
  assert.ok(graph.edges.some((e) => e.from === 'main.js' && e.to === 'lib.js'));
});

test('analyzer registry returns normalized findings and analyzer list', () => {
  const { findings, ran } = runAnalyzers('eval(user);', 'javascript', 'a.js');
  assert.ok(findings.some((f) => f.issue === 'Use of eval()'));
  assert.ok(ran.includes('static-heuristics'));
  assert.ok(ran.includes('parser-syntax'));
  const py = runAnalyzers('try:\n  pass\nexcept:\n  pass', 'python', 'a.py');
  assert.ok(py.findings.some((f) => f.issue === 'Bare except clause'));
});

test('validators normalize language and sanitize file names', () => {
  assert.equal(sanitizeFileName('src/../app\\name.js'), 'src_.._app_name.js');
  const parsed = createReviewSchema.safeParse({ code: 'const a=1;', language: 'JavaScript', fileName: 'a/b.js' });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.language, 'javascript');
  assert.equal(parsed.data.fileName, 'a_b.js');
  assert.equal(createReviewSchema.safeParse({ code: 'x'.repeat(60001) }).success, false);
});
