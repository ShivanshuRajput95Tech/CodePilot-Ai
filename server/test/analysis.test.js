import test from 'node:test';
import assert from 'node:assert/strict';
import { runStaticChecks } from '../src/services/staticAnalysis.js';
import { calculateComplexity } from '../src/services/complexity.js';
import { runSyntaxChecks } from '../src/services/syntaxAnalysis.js';

test('static checks flag eval and hard-coded secrets', () => {
  const code = `const api_key = "abcdef123456";\neval(userInput);`;
  const findings = runStaticChecks(code, 'javascript');
  assert.ok(findings.some(f => f.issue === 'Use of eval()'));
  assert.ok(findings.some(f => f.issue === 'Possible hard-coded secret'));
});

test('complexity returns line, function, class and branch estimates', () => {
  const code = `class Cart {\n  function total(items) {\n    if (items.length) return items.length;\n    return 0;\n  }\n}`;
  const metrics = calculateComplexity(code, 'javascript');
  assert.equal(metrics.lines_of_code, 6);
  assert.equal(metrics.classes, 1);
  assert.ok(Number(metrics.cyclomatic) >= 2);
});

test('static checks detect style, duplicate-line and simple unused-variable hints', () => {
  const code = `const unused = 42;  \nconst message = "This is a repeated source line long enough";\nconst message = "This is a repeated source line long enough";`;
  const findings = runStaticChecks(code, 'javascript');
  assert.ok(findings.some(f => f.issue === 'Trailing whitespace'));
  assert.ok(findings.some(f => f.issue === 'Possibly unused variable'));
  assert.ok(findings.some(f => f.issue === 'Repeated source line'));
});

test('Python bare except is reported without running submitted code', () => {
  const findings = runStaticChecks('try:\n    do_work()\nexcept:\n    pass', 'python');
  assert.ok(findings.some(f => f.issue === 'Bare except clause'));
});


test('JavaScript parser reports invalid syntax without executing code', () => {
  const findings = runSyntaxChecks('const broken = ;', 'javascript', 'broken.js');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].issue, 'Possible syntax error');
});

test('Python parser reports invalid syntax without executing code', () => {
  const findings = runSyntaxChecks('def broken(:\n    pass', 'python', 'broken.py');
  assert.equal(findings.length, 1);
  assert.equal(findings[0].category, 'correctness');
});
