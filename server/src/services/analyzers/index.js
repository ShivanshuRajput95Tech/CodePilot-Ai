import { builtInAnalyzers } from './builtIn.js';
import { createCommandAnalyzer } from './commandAdapter.js';

// Optional Semgrep adapter (opt-in via ENABLE_EXTERNAL_ANALYZERS=true and installed CLI).
const semgrepAnalyzer = createCommandAnalyzer({
  name: 'semgrep',
  languages: ['javascript', 'typescript', 'python', 'java', 'go', 'cpp', 'c'],
  command: 'semgrep',
  args: ['--config', 'p/ci', '--json', '--quiet', '--no-git-ignore', '-'],
  parse(result, fileName) {
    if (result.status !== 0 && result.status !== 1) return [];
    let payload;
    try { payload = JSON.parse(result.stdout || '{}'); } catch { return []; }
    return (payload.results || []).map((item) => ({
      severity: /ERROR/i.test(item.extra?.severity || '') ? 'high' : 'medium',
      issue: item.check_id || 'Semgrep finding',
      explanation: item.extra?.message || 'Static rule matched submitted source.',
      suggested_fix: item.extra?.fix || 'Review the matched rule and apply the recommended fix.',
      line_number: item.start?.line || null,
      file_name: fileName,
      category: 'security'
    }));
  }
});

// Registry of all available analyzers; built-ins always run, external ones are opt-in.
export const analyzers = [...builtInAnalyzers, semgrepAnalyzer];

// Run all analyzers applicable to a language and isolate failures per analyzer.
export function runAnalyzers(code, language, fileName) {
  const findings = [];
  const ran = [];
  for (const analyzer of analyzers) {
    if (analyzer.languages && !analyzer.languages.includes(language)) continue;
    try {
      const result = analyzer.run(code, language, fileName);
      if (Array.isArray(result)) {
        findings.push(...result);
        ran.push(analyzer.name);
      }
    } catch {
      // An optional analyzer failing must never fail the whole review.
    }
  }
  return { findings, ran };
}
