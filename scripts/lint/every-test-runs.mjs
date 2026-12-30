const DECLARES = new Set(['test', 'it', 'describe']);
const LEFTOVER = new Set(['only', 'fixme', 'fail', 'fails', 'todo']);
const TEXT = new Set(['Literal', 'TemplateLiteral']);

/** What a chain such as `test.describe.serial.only` or `it.each(rows)` begins with. */
function root(node) {
  if (node.type === 'MemberExpression') return root(node.object);
  if (node.type === 'CallExpression') return root(node.callee);
  return node.name;
}

/** `test.skip(condition, reason)`, for a test that applies to one kind of device. */
function skipsByDevice(member) {
  const call = member.parent;
  if (call.type !== 'CallExpression' || call.callee !== member) return false;
  const [condition, reason] = call.arguments;
  return Boolean(condition && reason) && !TEXT.has(condition.type) && TEXT.has(reason.type);
}

export const everyTestRuns = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      leftover: 'Every test runs, and passes. Remove .{{ name }}.',
      skipped: 'Fix or delete this test. Skip one only for a device: test.skip(condition, reason).',
    },
  },
  create: (context) => ({
    MemberExpression(node) {
      const { name } = node.property;
      if (!DECLARES.has(root(node.object))) return;
      if (LEFTOVER.has(name))
        context.report({ node: node.property, messageId: 'leftover', data: { name } });
      if (name === 'skip' && !skipsByDevice(node))
        context.report({ node: node.property, messageId: 'skipped' });
    },
  }),
};
