import { isSafeHref } from './href.js';
import {
  RichTextMarkTypes,
  RichTextMaxDepth,
  RichTextMaxSize,
  RichTextNodeContent,
  RichTextNodeTypes,
} from './schema.js';
import type { RichTextMark, RichTextNode } from './types.js';

/**
 * Returns why the value is not a document Cord's editor could have produced,
 * or undefined if it is valid.
 *
 * Only Tiptap JSON is accepted. Convert Editor.js documents first.
 */
export const validateRichText = (value: unknown): string | undefined => {
  if (
    typeof value !== 'object' ||
    value === null ||
    (value as Partial<RichTextNode>).type !== 'doc'
  ) {
    return 'Expected a document';
  }
  const root = value as RichTextNode;
  return (
    validateNode(root) ??
    (isTooLarge(root) ? 'Document is too large' : undefined)
  );
};

/**
 * Whether the document is past the size limit, adding it up node by node and
 * stopping once over, so the full JSON of an oversized one is never built.
 */
const isTooLarge = (root: RichTextNode) => {
  let size = 0;
  const visit = (node: RichTextNode): boolean => {
    const { content, ...own } = node;
    size += JSON.stringify(own).length;
    return size > RichTextMaxSize || (content ?? []).some(visit);
  };
  return visit(root);
};

const validateNode = (
  node: RichTextNode,
  depth = 0,
  // A converted document can share one mark object between many pieces of
  // text, so a long link is checked once, not once for each.
  checkedMarks = new Set<RichTextMark>(),
): string | undefined => {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- stored JSON doesn't follow the types
  if (typeof node !== 'object' || node === null) {
    return 'Expected a node object';
  }
  if (depth > RichTextMaxDepth) {
    return 'Nested too deeply';
  }
  if (!RichTextNodeTypes.has(node.type)) {
    return `Unsupported node type: ${String(node.type)}`;
  }
  if (node.type === 'text' && (typeof node.text !== 'string' || !node.text)) {
    return 'Text nodes must have text';
  }
  if (node.marks !== undefined && !Array.isArray(node.marks)) {
    return 'Node marks must be a list';
  }
  for (const mark of node.marks ?? []) {
    if (checkedMarks.has(mark)) {
      continue;
    }
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- stored JSON doesn't follow the types
    if (typeof mark !== 'object' || mark === null) {
      return 'Expected a mark object';
    }
    if (!RichTextMarkTypes.has(mark.type)) {
      return `Unsupported mark type: ${String(mark.type)}`;
    }
    if (mark.type === 'link') {
      const href = mark.attrs?.href;
      if (typeof href !== 'string' || !isSafeHref(href)) {
        return `Unsupported link: ${String(href)}`;
      }
    }
    checkedMarks.add(mark);
  }
  if (node.content !== undefined && !Array.isArray(node.content)) {
    return 'Node content must be a list';
  }
  const allowed = RichTextNodeContent.get(node.type);
  for (const child of node.content ?? []) {
    const problem = validateNode(child, depth + 1, checkedMarks);
    if (problem) {
      return problem;
    }
    if (!allowed?.has(child.type)) {
      return `Unsupported node in ${node.type}: ${child.type}`;
    }
  }
  return undefined;
};
