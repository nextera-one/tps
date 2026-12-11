// TypeScript's bundler resolution permits extensionless imports. Native Node ESM
// requires explicit emitted file extensions; keep source and CJS builds intact.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../dist/esm/', import.meta.url));
async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) { await visit(path); continue; }
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
    const text = await readFile(path, 'utf8');
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const edits = [];
    function walk(node) {
      let specifier;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier;
      else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) specifier = node.arguments[0];
      if (specifier && ts.isStringLiteral(specifier) && /^\.\.?\//.test(specifier.text) && !extname(specifier.text)) {
        const value = `${specifier.text}.js`;
        edits.push({ start: specifier.getStart(source), end: specifier.end, value });
      }
      ts.forEachChild(node, walk);
    }
    walk(source);
    let output = text;
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      // Fail the build if a source import cannot resolve to the emitted graph.
      await readFile(resolve(dirname(path), edit.value));
      output = output.slice(0, edit.start) + JSON.stringify(edit.value) + output.slice(edit.end);
    }
    if (output !== text) await writeFile(path, output);
  }
}
await visit(root);
await writeFile(join(root, 'package.json'), '{"type":"module"}\n');
