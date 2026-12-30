import ts from 'typescript';
import { words, wordsInside } from './words.mjs';

const CONTROL =
  /^(button|a|input|label|Input|Textarea|Checkbox|Switch|Label)$|(Button|Trigger|Submit|Action|Cancel|Toggle|NavigationItem|MenuItem|ToggleGroupItem|SelectItem)$/;
const HANDLER =
  /^(onClick|onSelect|onChange|onCheckedChange|onValueChange|onPressedChange|onSubmit|action|href)$/;
const NAME = ['aria-label', 'label'];
/** The title of one of these is a hint on what to type. */
const FIELD = /^(input|Input|Textarea)$/;

/** "Saving…" is how a control looks while it works, not something to press. */
const isProgress = (name) => name.endsWith('…');

/**
 * Every action a screen's source offers, by the name a person sees or hears. Reads controls, the
 * labels of fields and the `{ label, action }` entries of menus. A control named only at runtime
 * has no action of its own: whoever names it does.
 */
export function readActions(source) {
  const file = ts.createSourceFile(
    'screen.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const names = new Set();
  const visit = (node) => {
    if (ts.isJsxOpeningLikeElement(node)) controlNames(node).forEach((name) => names.add(name));
    if (ts.isObjectLiteralExpression(node)) entryNames(node).forEach((name) => names.add(name));
    ts.forEachChild(node, visit);
  };
  visit(file);
  return [...names].filter((name) => /\p{L}/u.test(name) && !isProgress(name));
}

function controlNames(element) {
  const attributes = new Map(
    element.attributes.properties
      .filter(ts.isJsxAttribute)
      .map((attribute) => [attribute.name.getText(), attribute.initializer]),
  );
  const tag = element.tagName.getText();
  const isControl = CONTROL.test(tag);
  if (!isControl && ![...attributes.keys()].some((name) => HANDLER.test(name))) return [];
  const label = NAME.find((name) => attributes.has(name));
  if (label) return words(attributes.get(label));
  const shown = isControl && ts.isJsxOpeningElement(element) ? wordsInside(element.parent) : [''];
  return shown.some(Boolean) || FIELD.test(tag) ? shown : words(attributes.get('title'));
}

function entryNames(entry) {
  const values = new Map(
    entry.properties
      .filter((property) => property.name)
      .map((property) => [property.name.getText(), property.initializer]),
  );
  return [...values.keys()].some((name) => HANDLER.test(name)) ? words(values.get('label')) : [];
}
