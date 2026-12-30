import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const SOURCE = 'apps/web/src';
const ENTRY = `${SOURCE}/main.tsx`;
/** The app's entry file also opens the lab, in development only. */
const LAB = `${SOURCE}/ui-lab/`;

/** Every file with a screen in it that the app loads, at the start or later. */
export function appScreens() {
  const loaded = new Set([ENTRY]);
  for (const file of loaded)
    for (const specifier of importsOf(readFileSync(file, 'utf8'))) {
      const target = resolve(file, specifier);
      const opensLab = file === ENTRY && target?.startsWith(LAB);
      if (target && !opensLab) loaded.add(target);
    }
  return [...loaded].filter((file) => file.endsWith('.tsx')).sort();
}

/** What a file loads: imports, re-exports and `import()`, without the ones only for types. */
export function importsOf(source) {
  const file = ts.createSourceFile(
    'file.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found = [];
  const add = (node) => node && ts.isStringLiteralLike(node) && found.push(node.text);
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) add(node.moduleSpecifier);
    if (ts.isExportDeclaration(node) && !node.isTypeOnly) add(node.moduleSpecifier);
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword)
      add(node.arguments[0]);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/** The source file an import names, or nothing for a package or a stylesheet. */
function resolve(from, specifier) {
  const base = specifier.startsWith('@/')
    ? path.posix.join(SOURCE, specifier.slice(2))
    : specifier.startsWith('.') && path.posix.join(path.posix.dirname(from), specifier);
  if (!base) return undefined;
  return [base, `${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`].find(
    (file) => /\.tsx?$/.test(file) && existsSync(file) && statSync(file).isFile(),
  );
}
