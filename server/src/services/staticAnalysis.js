// Dependency-free static heuristics. Submitted code is inspected as text only; it is never executed.
export function runStaticChecks(code, language, fileName = 'source') {
  const findings = [];
  const lang = String(language || '').toLowerCase();
  // Some checks apply only to JS/TS-like code, others only to Python.
  const jsLike = ['javascript', 'typescript', 'jsx', 'tsx'].includes(lang);
  const python = lang === 'python';

  // Small helper to keep finding objects consistent across all checks.
  const add = (severity, issue, explanation, suggested_fix, line_number, category = 'quality') =>
    findings.push({ severity, issue, explanation, suggested_fix, line_number, file_name: fileName, category });

  // Split source into lines so we can report line numbers for simple pattern matches.
  const lines = code.split(/\r?\n/);

  lines.forEach((line, index) => {
    const n = index + 1;
    // Style/readability checks.
    if (line.length > 120) add('low', 'Long line', 'This line is longer than 120 characters and may be difficult to scan.', 'Break the expression into smaller, readable lines.', n, 'style');
    if (/[\t ]+$/.test(line)) add('low', 'Trailing whitespace', 'Whitespace at the end of a line creates noisy diffs.', 'Remove trailing spaces and tabs.', n, 'style');
    if (jsLike && /\bconsole\.(log|debug|info)\s*\(/.test(line)) add('info', 'Console output left in code', 'Debug logging may have been left in the submitted source.', 'Remove it or replace it with an appropriate logger.', n, 'style');
    if (/\b(TODO|FIXME)\b/.test(line)) add('info', 'TODO/FIXME comment', 'This comment marks work that may still be incomplete.', 'Resolve the task or document why it is intentionally deferred.', n, 'maintainability');

    // Basic security/correctness heuristics.
    if (/\beval\s*\(/.test(line)) add('high', 'Use of eval()', 'eval() executes a string as code and can create serious risks when input is untrusted.', 'Avoid eval(); use explicit parsing or a safer design.', n, 'security');
    if (/(password|secret|api[_-]?key)\s*[:=]\s*['"][^'"]{6,}['"]/i.test(line)) add('critical', 'Possible hard-coded secret', 'This line resembles a hard-coded credential. This heuristic may produce false positives.', 'Move secrets to environment variables and rotate any real credential that was committed.', n, 'security');
    if (/SELECT\s+.*FROM\s+.*\$\{|query\s*\(\s*['"`].*\+/.test(line)) add('high', 'Possible SQL string concatenation', 'Building SQL statements with string concatenation can expose an application to SQL injection.', 'Use parameterized queries and validate input.', n, 'security');

    // Language-specific best-practice hints.
    if (jsLike && /\bvar\s+/.test(line)) add('low', 'Use of var', 'var has function scope and can make variable lifetime harder to reason about.', 'Prefer const by default and let when reassignment is needed.', n, 'best-practice');
    if (python && /\bexcept\s*:\s*$/.test(line)) add('medium', 'Bare except clause', 'A bare except catches nearly every exception, including process-control exceptions.', 'Catch the specific exception types the code can handle.', n, 'correctness');
    if (python && /\bprint\s*\(/.test(line)) add('info', 'Print statement in source', 'Print output may be temporary debugging or unsuitable for production code.', 'Use a configurable logger where appropriate.', n, 'style');
  });

  // Find repeated non-trivial source lines. This is a simple duplicate-code hint, not clone detection.
  const seen = new Map();
  lines.forEach((line, index) => {
    const normalized = line.trim().replace(/\s+/g, ' ');
    if (normalized.length < 24 || normalized.startsWith('//') || normalized.startsWith('#')) return;
    if (seen.has(normalized)) {
      const first = seen.get(normalized);
      if (!findings.some(f => f.issue === 'Repeated source line' && f.line_number === index + 1)) {
        add('low', 'Repeated source line', `This line is identical to a line at ${first}. Repetition may be intentional.`, 'Consider extracting repeated logic into a reusable function.', index + 1, 'maintainability');
      }
    } else seen.set(normalized, index + 1);
  });

  // Conservative unused-variable hints for simple JS declarations only.
  if (jsLike) {
    const declarations = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g;
    let match;
    while ((match = declarations.exec(code))) {
      const name = match[1];
      const rest = code.slice(0, match.index) + code.slice(declarations.lastIndex);
      const occurrences = rest.match(new RegExp(`\\b${name.replace(/[$]/g, '\\$&')}\\b`, 'g')) || [];
      if (occurrences.length === 0) {
        const lineNumber = code.slice(0, match.index).split(/\r?\n/).length;
        add('low', 'Possibly unused variable', `The variable "${name}" is declared but no later reference was found.`, 'Remove it or use it where intended. Check this manually because destructuring and dynamic access can confuse text-based checks.', lineNumber, 'maintainability');
      }
    }
  }
  return findings;
}
