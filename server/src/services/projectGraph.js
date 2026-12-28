// Heuristic dependency hints extracted from import/require statements (not a full module resolver).
export function extractDependencies(files) {
  const names = new Set(files.map((f) => f.fileName));
  const baseNames = new Map();
  for (const name of names) {
    const base = name.replace(/\.[^.]+$/, '');
    baseNames.set(base, name);
    baseNames.set(name, name);
  }

  const nodes = files.map((file) => {
    const imports = [];
    const patterns = [
      /\bfrom\s+['"]([^'"]+)['"]/g,
      /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
      /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
      /^\s*#include\s*[<"]([^>"]+)[>"]/gm
    ];
    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(file.code))) {
        const target = match[1].replace(/^\.\//, '');
        const key = target.replace(/\.[^.]+$/, '');
        const resolved = baseNames.get(target) || baseNames.get(key) || null;
        imports.push({ specifier: target, localFile: resolved, internal: Boolean(resolved) });
      }
    }
    return { fileName: file.fileName, language: file.language, imports };
  });

  const edges = nodes.flatMap((node) => node.imports
    .filter((imp) => imp.internal && imp.localFile !== node.fileName)
    .map((imp) => ({ from: node.fileName, to: imp.localFile })));

  return { nodes, edges, note: 'Heuristic import/require hints only; dynamic paths and package aliases are not resolved.' };
}
