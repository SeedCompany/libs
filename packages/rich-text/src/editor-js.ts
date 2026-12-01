/**
 * Whether the value is a document from the old Editor.js UI (`{ blocks }`)
 * rather than Tiptap JSON (`{ type: 'doc', content }`).
 *
 * A Tiptap document that happens to carry a `blocks` key is not Editor.js.
 *
 * Only needed until every stored document has been upgraded and the API
 * stops returning Editor.js. Then remove it in a major version.
 */
export const isEditorJs = (value: unknown): value is { blocks: unknown[] } =>
  typeof value === 'object' &&
  value !== null &&
  'blocks' in value &&
  Array.isArray(value.blocks) &&
  !('type' in value);
