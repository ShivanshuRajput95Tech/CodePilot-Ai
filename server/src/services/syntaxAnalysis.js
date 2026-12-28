import { spawnSync } from 'node:child_process';

// Runs parser-only syntax checks (no code execution). Supported: JS module syntax and Python AST parsing.
export function runSyntaxChecks(code, language, fileName = 'source') {
  const lang = String(language || '').toLowerCase();
  let command;
  let args;

  // JavaScript is checked with Node's syntax checker in module mode.
  if ((lang === 'javascript' || lang === 'jsx') && !String(fileName).toLowerCase().endsWith('.jsx')) {
    command = process.execPath;
    args = ['--check', '--input-type=module'];
  } else if (lang === 'python') {
    // Python is checked by parsing the source into an AST (does not execute it).
    command = process.platform === 'win32' ? 'python' : 'python3';
    args = ['-c', 'import ast,sys; ast.parse(sys.stdin.read(), filename="submitted_source.py")'];
  } else {
    // Other languages currently have no local parser configured.
    return [];
  }

  // Feed code via stdin to avoid writing temp files and to keep the check isolated.
  const result = spawnSync(command, args, {
    input: code,
    encoding: 'utf8',
    timeout: 2500,
    maxBuffer: 256 * 1024,
    windowsHide: true
  });

  // If the parser binary is missing or fails to start, skip this check instead of breaking the review.
  if (result.error) {
    return [];
  }
  // Exit code 0 means the parser accepted the syntax.
  if (result.status === 0) return [];

  // Parse common line-number/message formats from Node/Python error output.
  const output = `${result.stderr || ''}\n${result.stdout || ''}`;
  const explicitLine = output.match(/\[stdin\]:(\d+)|line\s+(\d+)/i);
  const lineNumber = explicitLine ? Number(explicitLine[1] || explicitLine[2]) : null;
  const summary = output.match(/(?:SyntaxError|IndentationError|TabError):\s*([^\n]+)/);
  const message = summary?.[1] || 'The parser reported invalid syntax.';

  // Return a normalized finding object that matches the app's review schema.
  return [{
    severity: 'high',
    issue: 'Possible syntax error',
    explanation: `${lang} parser rejected this source: ${message}. The parser check does not execute the submitted code.`,
    suggested_fix: 'Review the reported syntax location and correct the language syntax before running the program.',
    line_number: Number.isInteger(lineNumber) && lineNumber > 0 ? lineNumber : null,
    file_name: fileName,
    category: 'correctness'
  }];
}
