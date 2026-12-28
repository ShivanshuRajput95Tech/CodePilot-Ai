import { spawnSync } from 'node:child_process';
import { env } from '../../config/env.js';

// Optional external analyzer adapter: runs a CLI command with code on stdin and strict timeout.
// Submitted code is passed as text to static tools and is never executed as a program.
export function createCommandAnalyzer({ name, languages, command, args, parse }) {
  return {
    name,
    languages,
    run(code, language, fileName) {
      if (!env.enableExternalAnalyzers) return [];
      const result = spawnSync(command, args, {
        input: code,
        encoding: 'utf8',
        timeout: 3000,
        maxBuffer: 256 * 1024,
        windowsHide: true
      });
      if (result.error) return [];
      return parse(result, fileName);
    }
  };
}
