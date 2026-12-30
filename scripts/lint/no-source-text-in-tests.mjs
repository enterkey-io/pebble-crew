const READERS = new Set(['readFileSync', 'readFile']);
const DATA = /\.(?:css|json|sql|png|html|webmanifest|svg|txt)$/;
const SOURCE_FILE =
  /(?:^|\/)(?:apps\/web\/src|packages\/[^/]+\/src|plugins\/bot-web)\/.*\.(?:[cm]?[jt]sx?|py)$/;
const SOURCE_DIR = /(?:^|\/)(?:apps\/web\/src|packages\/[^/]+\/src|plugins\/bot-web)\/?$/;

function textOf(node) {
  if (!node) return '';
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral')
    return node.quasis.map((part) => part.value.cooked ?? '').join('');
  return '';
}

function readerName(callee) {
  if (callee.type === 'Identifier') return callee.name;
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.property.type === 'Identifier'
  )
    return callee.property.name;
  return '';
}

function productSource(path) {
  const normalized = path.replaceAll('\\', '/');
  if (!normalized || DATA.test(normalized)) return false;
  return SOURCE_FILE.test(normalized) || SOURCE_DIR.test(normalized);
}

/** Tests import and run product code, or drive it in a browser. They do not grep its text. */
export const noSourceTextInTests = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      source:
        'Import and run this code, or open it in a browser flow, instead of reading its text.',
    },
  },
  create: (context) => {
    let readsFiles = false;
    const pending = new Set();
    const consider = (node, path) => {
      if (productSource(path)) pending.add(node);
    };
    return {
      ImportDeclaration(node) {
        if (
          ['fs', 'node:fs', 'fs/promises', 'node:fs/promises'].includes(node.source.value) &&
          node.specifiers.some(
            (specifier) =>
              specifier.type === 'ImportSpecifier' && READERS.has(specifier.imported.name),
          )
        )
          readsFiles = true;
      },
      Literal(node) {
        if (typeof node.value === 'string') consider(node, node.value);
      },
      TemplateLiteral(node) {
        consider(node, textOf(node));
      },
      CallExpression(node) {
        if (!READERS.has(readerName(node.callee))) return;
        readsFiles = true;
        consider(node.arguments[0], textOf(node.arguments[0]));
      },
      'Program:exit'() {
        if (!readsFiles) return;
        for (const node of pending) context.report({ node, messageId: 'source' });
      },
    };
  },
};
