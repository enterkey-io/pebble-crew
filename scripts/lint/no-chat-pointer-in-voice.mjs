/**
 * A call's requests, tool steps and replies are left out of the chat, so nothing a call
 * says or shows may send the owner there or claim that something is there.
 */
const POINTER =
  /\b(?:check|see|read|open|look (?:in|at))\s+(?:(?:the|your)\s+)?chat\b|\b(?:is|are|remains?)\s+(?:still\s+)?in\s+(?:(?:the|your)\s+)?chat\b/i;

export const noChatPointerInVoice = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      pointer:
        'Call turns are left out of the chat. Don’t send the owner there; name the voice transcript or ask the Pebble.',
    },
  },
  create(context) {
    const check = (node, text) => {
      if (typeof text === 'string' && POINTER.test(text.replace(/\s+/g, ' ')))
        context.report({ node, messageId: 'pointer' });
    };
    return {
      Literal: (node) => check(node, node.value),
      TemplateElement: (node) => check(node, node.value.cooked),
      JSXText: (node) => check(node, node.value),
    };
  },
};
