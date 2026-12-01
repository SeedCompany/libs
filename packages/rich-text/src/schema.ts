/**
 * What a rich text document may hold.
 *
 * The node & mark names must match the extensions enabled in Cord's editor
 * (cord-field `src/components/RichText/extensions.ts`), since the API rejects
 * anything else. Change both together.
 */

export const RichTextNodeTypes: ReadonlySet<string> = new Set([
  'doc',
  'paragraph',
  'text',
  'hardBreak',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'blockquote',
  'horizontalRule',
]);

const blockTypes = [
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'blockquote',
  'horizontalRule',
];
const inlineTypes = ['text', 'hardBreak'];

/**
 * Which nodes each node may hold, as the editor's schema has it.
 * A node not listed here holds none.
 */
export const RichTextNodeContent: ReadonlyMap<
  string,
  ReadonlySet<string>
> = new Map([
  ['doc', new Set(blockTypes)],
  ['blockquote', new Set(blockTypes)],
  ['listItem', new Set(blockTypes)],
  ['paragraph', new Set(inlineTypes)],
  ['heading', new Set(inlineTypes)],
  ['bulletList', new Set(['listItem'])],
  ['orderedList', new Set(['listItem'])],
]);

export const RichTextMarkTypes: ReadonlySet<string> = new Set([
  'bold',
  'italic',
  'highlight',
  'link',
]);

/**
 * How deep nodes may nest. Far deeper than the editor's lists & quotes ever
 * go, and it keeps a hand-made document from overflowing the stack.
 */
export const RichTextMaxDepth = 100;

/**
 * How large a document may be, roughly in characters of JSON.
 *
 * A request can't carry more than this, so it never turns away a document
 * sent as it is stored.
 */
export const RichTextMaxSize = 1024 * 1024;
