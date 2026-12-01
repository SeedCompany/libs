import type { RichTextNode } from './types.js';

type Maybe<T> = T | null | undefined;

/** Whether there's nothing besides whitespace & empty blocks. */
export const isRichTextEmpty = (doc: Maybe<RichTextNode>) =>
  !doc || !hasContent(doc);

const hasContent = (node: RichTextNode): boolean =>
  node.type === 'horizontalRule' ||
  (node.type === 'text' && !!node.text?.trim()) ||
  (Array.isArray(node.content) && node.content.some(hasContent));

/** The number of characters of text, not counting line breaks. */
export const countCharacters = (node: RichTextNode): number =>
  node.type === 'text'
    ? node.text?.length ?? 0
    : (node.content ?? []).reduce(
        (total, child) => total + countCharacters(child),
        0,
      );

/**
 * The plain text of a node.
 *
 * Line breaks and the boundaries between blocks (list items, quoted
 * paragraphs) become `\n`. Formatting & links are dropped.
 */
export const richTextToText = (node: RichTextNode): string => {
  if (node.type === 'text') {
    return node.text ?? '';
  }
  if (node.type === 'hardBreak') {
    return '\n';
  }
  const separator =
    node.type === 'paragraph' || node.type === 'heading' ? '' : '\n';
  return (node.content ?? []).map(richTextToText).join(separator);
};

/** The plain text of each top-level block, for places that list them. */
export const richTextBlocksAsText = (doc: RichTextNode): string[] =>
  (doc.content ?? []).map(richTextToText);

/**
 * Whether two documents hold the same content.
 *
 * A missing document equals an empty one, so an untouched field doesn't
 * count as changed. Key order doesn't matter.
 */
export const isRichTextEqual = (
  a: Maybe<RichTextNode>,
  b: Maybe<RichTextNode>,
) => jsonEqual(a?.content ?? [], b?.content ?? []);

const jsonEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) {
    return true;
  }
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }
  const aRecord = a as Record<string, unknown>;
  const bRecord = b as Record<string, unknown>;
  const keys = Object.keys(aRecord);
  return (
    keys.length === Object.keys(bRecord).length &&
    keys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(bRecord, key) &&
        jsonEqual(aRecord[key], bRecord[key]),
    )
  );
};
