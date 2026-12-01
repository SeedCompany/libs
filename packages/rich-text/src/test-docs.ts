// Builders for tests. Not exported from the package.
import type { RichTextMark, RichTextNode } from './types.js';

export const doc = (...content: RichTextNode[]) => ({
  type: 'doc' as const,
  content,
});

export const text = (
  value: string,
  ...marks: RichTextMark[]
): RichTextNode => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks } : {}),
});

export const paragraph = (...content: RichTextNode[]): RichTextNode => ({
  type: 'paragraph',
  content,
});

export const item = (...content: RichTextNode[]): RichTextNode => ({
  type: 'listItem',
  content,
});

export const link = (href: string): RichTextMark => ({
  type: 'link',
  attrs: { href },
});
