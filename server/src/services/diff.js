import { createTwoFilesPatch, applyPatch } from 'diff';
import { createHash } from 'node:crypto';

// Produce a unified diff between the submitted code and the AI-suggested improved code.
export function buildUnifiedDiff(before, after, fileName = 'source') {
  if (!after || before === after) return '';
  return createTwoFilesPatch(`a/${fileName}`, `b/${fileName}`, before, after, '', '', { context: 3 });
}

// Apply a unified patch to source text; returns the patched text or null when it cannot apply.
export function applyUnifiedPatch(before, patch) {
  try {
    return applyPatch(before, patch, { fuzzFactor: 0 });
  } catch {
    return null;
  }
}

// Stable fingerprint of submitted source so the UI can detect stale suggestions.
export function hashSource(code, language = '') {
  return createHash('sha256').update(`${language}\n${code}`).digest('hex').slice(0, 32);
}

// Normalize AI-provided fixes against the submitted source so only applicable patches are kept.
export function normalizeFixes(code, fileName, aiFixes = [], improvedCode = '') {
  const fixes = [];
  for (const fix of Array.isArray(aiFixes) ? aiFixes : []) {
    const patch = String(fix?.unifiedDiff || fix?.patch || '').trim();
    if (!patch) continue;
    const patched = applyUnifiedPatch(code, patch);
    if (!patched || patched === code) continue;
    fixes.push({
      findingIndex: Number.isInteger(Number(fix.findingIndex)) ? Number(fix.findingIndex) : null,
      fileName: String(fix.fileName || fileName),
      unifiedDiff: patch,
      patchedCode: patched
    });
  }

  // Always provide a whole-file diff as a fallback when the model returned no applicable patch.
  const fullDiff = buildUnifiedDiff(code, improvedCode, fileName);
  return { fixes, fullDiff };
}
