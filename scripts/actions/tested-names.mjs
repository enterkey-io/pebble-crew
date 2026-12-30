import ts from 'typescript';
import { ANY, words } from './words.mjs';

/** Like no name in the app. A pattern that finds it finds anything, so it names nothing. */
const UNRELATED = 'Qqzx 0 qzx';
/** Where a pattern looks for a control. Elsewhere it reads text or styles. */
const LOOKS_FOR = /^(getBy\w+|name|hasText)$/;

function looksForControl({ parent }) {
  const by = ts.isCallExpression(parent)
    ? parent.expression.name?.text
    : ts.isPropertyAssignment(parent) && parent.name.getText();
  return LOOKS_FOR.test(by || '');
}

/** The name a pattern spells out, such as "Archive *" for /^Archive (Beta|Nova)$/. */
function spelledOut(body) {
  const name = body
    .replace(/^\^|\$$|\\b/g, '')
    .replace(/\([^()]*\)|\[[^\]]*\][*+]?|(\.|\\[dSw])[*+]/g, ANY)
    .replace(/\\([^\w\s])/g, '$1');
  return /\\\w|[|^$]/.test(name) ? [] : [name];
}

/** The control names a browser test looks for: its strings, templates and patterns. */
export function namesInTest(source) {
  const file = ts.createSourceFile('test.ts', source, ts.ScriptTarget.Latest, true);
  const strings = new Set();
  const patterns = [];
  const visit = (node) => {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateExpression(node) ||
      ts.isBinaryExpression(node)
    )
      for (const name of words(node)) strings.add(name);
    if (ts.isRegularExpressionLiteral(node) && looksForControl(node)) {
      const [, body, flags] = node.text.match(/^\/(.*)\/([a-z]*)$/s);
      patterns.push(new RegExp(body, flags.replace(/[gy]/g, '')));
      for (const name of spelledOut(body)) strings.add(name);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return { strings, patterns };
}

/** Whether a test names this action. Says nothing about what the test then checks. */
export function namesAction({ strings, patterns }, action) {
  if (strings.has(action)) return true;
  if (action.includes(ANY)) {
    const parts = action.split(ANY).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const written = new RegExp(`^${parts.join('.+')}$`, 's');
    if ([...strings].some((text) => written.test(text))) return true;
  }
  const example = action.replaceAll(ANY, UNRELATED);
  return patterns.some((pattern) => pattern.test(example) && !pattern.test(UNRELATED));
}
