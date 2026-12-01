/**
 * A node of a rich text document: Tiptap/ProseMirror JSON.
 *
 * Kept loose (`type: string`) on purpose. Documents come from the network
 * and the DB, so code should check `type` rather than trust a union.
 */
export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: RichTextMark[];
  text?: string;
}

export interface RichTextMark {
  type: string;
  attrs?: Record<string, unknown>;
}

/** The root node of a rich text document: `{ type: 'doc', content }` */
export interface RichTextDoc extends RichTextNode {
  type: 'doc';
}
