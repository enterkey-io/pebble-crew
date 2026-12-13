// Reply (DESIGN.md, Interaction patterns): a short quote of the message sits
// above the composer and is sent in front of your text as a Markdown quote.
// Messages are not threaded.

export type ReplyQuote = { id: string; excerpt: string };

const limit = 140;

/** The first lines of a message, flattened and cut to a short excerpt. */
export function quoteExcerpt(text: string) {
  const flat = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*(?:[#>*-]+|\d+\.)\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > limit ? `${flat.slice(0, limit - 1).trimEnd()}…` : flat;
}

export function withReplyQuote(text: string, quote: ReplyQuote | undefined) {
  return quote ? `> ${quote.excerpt}\n\n${text}` : text;
}
