// Fast source-text metrics. These are estimates, not compiler-grade measurements.
export function calculateComplexity(code, language) {
  // Count only non-empty lines for a simple "lines of code" metric.
  const lines = code.split(/\r?\n/);
  const nonBlank = lines.filter(line => line.trim().length > 0);
  const normalized = String(language || '').toLowerCase();

  // Roughly count decision points (branches/conditions) to estimate cyclomatic complexity.
  const decisions = (code.match(/\b(if|else\s+if|for|while|case|catch|except)\b|&&|\|\||\?/g) || []).length;
  // Heuristic count of function-like declarations across several languages.
  const functions = (code.match(/\bfunction\s+\w+\s*\(|\b(?:const|let|var)\s+\w+\s*=\s*(?:async\s*)?\([^)]*\)\s*=>|\b(?:def|func)\s+\w+\s*\(|\b\w+\s+\w+\s*\([^;{}]*\)\s*\{/g) || []).length;
  // Heuristic count of class declarations.
  const classes = (code.match(/\bclass\s+\w+/g) || []).length;
  // Average complexity per function (simple derived estimate, rounded to 1 decimal).
  const functionComplexity = functions ? Math.max(1, Math.round((decisions + functions) / functions * 10) / 10) : 0;

  return {
    // Standard cyclomatic complexity estimate starts at 1 and adds decision points.
    cyclomatic: Math.max(1, decisions + 1),
    function_complexity: functionComplexity,
    file_complexity: Math.max(1, decisions + 1),
    functions,
    classes,
    lines_of_code: nonBlank.length,
    // Make it explicit that this is a text-based estimate.
    notes: `Source-text estimate for ${normalized || 'unknown language'}. It may miss language-specific syntax, nested constructs, macros, and branches hidden in expressions.`
  };
}
