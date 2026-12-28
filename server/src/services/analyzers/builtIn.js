import { runStaticChecks } from '../staticAnalysis.js';
import { runSyntaxChecks } from '../syntaxAnalysis.js';

// Built-in analyzers implement { name, languages, run(code, language, fileName) -> findings[] }.
export const builtInAnalyzers = [
  {
    name: 'static-heuristics',
    languages: null,
    run: (code, language, fileName) => runStaticChecks(code, language, fileName)
  },
  {
    name: 'parser-syntax',
    languages: ['javascript', 'jsx', 'python'],
    run: (code, language, fileName) => runSyntaxChecks(code, language, fileName)
  }
];
