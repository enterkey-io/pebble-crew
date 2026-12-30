import ts from 'typescript';

/** Stands for whatever the app fills in, such as a pebble's name. */
export const ANY = '*';

const ENTITIES = {
  '&apos;': "'",
  '&quot;': '"',
  '&amp;': '&',
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
};
const decoded = (text) =>
  text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&\w+;/g, (entity) => ENTITIES[entity] ?? entity);
const VISIBLE_NOTHING = new Set([
  ts.SyntaxKind.NullKeyword,
  ts.SyntaxKind.TrueKeyword,
  ts.SyntaxKind.FalseKeyword,
]);

/** What a piece of source can read as, one entry for each way its conditions can go. */
export function words(node) {
  if (!node || ts.isJsxSelfClosingElement(node) || VISIBLE_NOTHING.has(node.kind)) return [''];
  if (ts.isStringLiteralLike(node))
    return [ts.isJsxAttribute(node.parent) ? decoded(node.text) : node.text];
  if (ts.isJsxText(node)) return [decoded(node.text)];
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node)) return words(node.expression);
  if (ts.isJsxElement(node)) return isComponent(node) ? [''] : wordsInside(node);
  if (ts.isJsxFragment(node)) return wordsInside(node);
  if (ts.isConditionalExpression(node)) return [...words(node.whenTrue), ...words(node.whenFalse)];
  if (ts.isTemplateExpression(node))
    return joined([
      [node.head.text],
      ...node.templateSpans.flatMap((span) => [words(span.expression), [span.literal.text]]),
    ]);
  if (ts.isBinaryExpression(node)) return operatorWords(node);
  return [ANY];
}

/** The words an element shows itself. A component inside it, such as a field in its label, has its own. */
export const wordsInside = (element) => joined(element.children.map(words));

const isComponent = (element) => /^[A-Z]/.test(element.openingElement.tagName.getText());

function operatorWords({ left, operatorToken, right }) {
  switch (operatorToken.kind) {
    case ts.SyntaxKind.PlusToken:
      return joined([words(left), words(right)]);
    case ts.SyntaxKind.AmpersandAmpersandToken:
      return ['', ...words(right)];
    case ts.SyntaxKind.BarBarToken:
    case ts.SyntaxKind.QuestionQuestionToken:
      return [...words(left), ...words(right)];
    default:
      return [ANY];
  }
}

/** A name with more readings than this is known by the words that stay the same. */
const MOST_READINGS = 4;

/** Every way the parts can read together, with the spacing a person sees. */
function joined(alternatives) {
  const parts = alternatives.map((part) => [...new Set(part)]);
  const count = parts.reduce((product, part) => product * part.length, 1);
  const readings = parts
    .map((part) => (count > MOST_READINGS && part.length > 1 ? [ANY] : part))
    .reduce((before, part) => before.flatMap((start) => part.map((end) => start + end)), ['']);
  return [...new Set(readings.map((reading) => reading.replace(/\s+/g, ' ').trim()))];
}
