import { describe, expect, it } from 'vitest';
import { RichTextMaxDepth, RichTextMaxSize } from './schema.js';
import { doc, item, link, paragraph, text } from './test-docs.js';
import type { RichTextNode } from './types.js';
import { validateRichText } from './validate.js';

/** A node the types wouldn't allow, as stored JSON could hold. */
const malformed = (node: unknown) => node as RichTextNode;

// Ported from Cord API's RichTextDocument.validate tests, minus Editor.js,
// which callers convert before validating.

const times = <T>(count: number, make: (i: number) => T) =>
  Array.from({ length: count }, (_, i) => make(i));

describe('validateRichText', () => {
  it('accepts what the editor produces', () => {
    expect(
      validateRichText(
        doc(
          { type: 'heading', attrs: { level: 1 }, content: [text('Hi')] },
          paragraph(
            text('bold', { type: 'bold' }, { type: 'italic' }),
            text('lit', { type: 'highlight' }),
            { type: 'hardBreak' },
            text('site', {
              type: 'link',
              attrs: { href: 'https://seedcompany.com', target: '_blank' },
            }),
          ),
          { type: 'horizontalRule' },
          { type: 'paragraph' },
        ),
      ),
    ).toBeUndefined();
  });

  it('accepts lists and quotes nested the way the editor nests them', () => {
    expect(
      validateRichText(
        doc(
          {
            type: 'bulletList',
            content: [
              item(paragraph(text('one')), {
                type: 'orderedList',
                attrs: { start: 0 },
                content: [item(paragraph(text('two')))],
              }),
            ],
          },
          {
            type: 'blockquote',
            content: [
              { type: 'heading', attrs: { level: 2 }, content: [text('q')] },
              paragraph(text('a'), { type: 'hardBreak' }, text('b')),
              { type: 'bulletList', content: [item(paragraph(text('c')))] },
              { type: 'horizontalRule' },
              { type: 'blockquote', content: [paragraph(text('d'))] },
            ],
          },
        ),
      ),
    ).toBeUndefined();
  });

  it.each([
    '#_Toc123',
    '/projects/1',
    'example.com',
    'mailto:someone@example.org',
  ])('accepts a link to %j', (href) => {
    expect(
      validateRichText(doc(paragraph(text('x', link(href))))),
    ).toBeUndefined();
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['a string', 'hello'],
    ['a list', [paragraph(text('x'))]],
    ['a node that is not a doc', paragraph(text('x'))],
    ['an unknown shape', { foo: 'bar' }],
    [
      'Editor.js',
      { time: 1, version: '2.28.2', blocks: [{ type: 'paragraph' }] },
    ],
  ])('rejects %s as not a document', (_, value) => {
    expect(validateRichText(value)).toBe('Expected a document');
  });

  it.each<[string, RichTextNode, string]>([
    [
      'a paragraph inside a paragraph',
      doc(paragraph(paragraph(text('x')))),
      'Unsupported node in paragraph: paragraph',
    ],
    [
      'text outside a paragraph',
      doc(text('x')),
      'Unsupported node in doc: text',
    ],
    [
      'a list item outside a list',
      doc(item(paragraph(text('x')))),
      'Unsupported node in doc: listItem',
    ],
    [
      'a list holding a paragraph directly',
      doc({ type: 'bulletList', content: [paragraph(text('x'))] }),
      'Unsupported node in bulletList: paragraph',
    ],
    [
      'a heading holding a list',
      doc({
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'bulletList' }],
      }),
      'Unsupported node in heading: bulletList',
    ],
    [
      'a divider holding text',
      doc({ type: 'horizontalRule', content: [text('x')] }),
      'Unsupported node in horizontalRule: text',
    ],
    [
      'a document inside a document',
      doc(doc(paragraph(text('x')))),
      'Unsupported node in doc: doc',
    ],
  ])('rejects %s', (_, value, problem) => {
    expect(validateRichText(value)).toBe(problem);
  });

  it.each<[string, unknown, string]>([
    ['an unknown node', doc({ type: 'image' }), 'Unsupported node type: image'],
    [
      'an unknown mark',
      doc(paragraph(text('x', { type: 'code' }))),
      'Unsupported mark type: code',
    ],
    [
      'a script link',
      // eslint-disable-next-line no-script-url -- the case under test
      doc(paragraph(text('x', link('javascript:alert(1)')))),
      // eslint-disable-next-line no-script-url -- the case under test
      'Unsupported link: javascript:alert(1)',
    ],
    [
      'a link without an href',
      doc(paragraph(text('x', { type: 'link', attrs: {} }))),
      'Unsupported link: undefined',
    ],
    [
      'an empty text node',
      doc(paragraph(text(''))),
      'Text nodes must have text',
    ],
    [
      'marks that are not a list',
      {
        type: 'doc',
        content: [paragraph(malformed({ type: 'text', text: 'x', marks: {} }))],
      },
      'Node marks must be a list',
    ],
    [
      'a mark that is not an object',
      {
        type: 'doc',
        content: [
          paragraph(malformed({ type: 'text', text: 'x', marks: [null] })),
        ],
      },
      'Expected a mark object',
    ],
    [
      'content that is not a list',
      { type: 'doc', content: 'x' },
      'Node content must be a list',
    ],
    [
      'a node that is not an object',
      { type: 'doc', content: [null] },
      'Expected a node object',
    ],
  ])('rejects %s', (_, value, problem) => {
    expect(validateRichText(value)).toBe(problem);
  });

  it('accepts a document nearly as large as a request can carry', () => {
    const value = doc(...times(900, () => paragraph(text('x'.repeat(1000)))));
    expect(JSON.stringify(value).length).toBeGreaterThan(900_000);
    expect(validateRichText(value)).toBeUndefined();
  });

  it('rejects a document larger than the limit', () => {
    const value = doc(...times(1100, () => paragraph(text('x'.repeat(1000)))));
    expect(JSON.stringify(value).length).toBeGreaterThan(RichTextMaxSize);
    expect(validateRichText(value)).toBe('Document is too large');
  });

  const quoted = (levels: number) =>
    doc(
      times(levels, () => null).reduce<RichTextNode>(
        (node) => ({ type: 'blockquote', content: [node] }),
        paragraph(text('x')),
      ),
    );

  it('accepts nesting deeper than the editor goes', () => {
    expect(validateRichText(quoted(50))).toBeUndefined();
  });

  it('accepts nesting right up to the limit', () => {
    // doc → quotes → paragraph → text
    expect(validateRichText(quoted(RichTextMaxDepth - 2))).toBeUndefined();
    expect(validateRichText(quoted(RichTextMaxDepth - 1))).toBe(
      'Nested too deeply',
    );
  });

  // This would otherwise overflow the stack, which is a server error.
  it('rejects nesting that is far too deep', () => {
    expect(validateRichText(quoted(20_000))).toBe('Nested too deeply');
  });
});
