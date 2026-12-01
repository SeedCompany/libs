import { describe, expect, it } from 'vitest';
import { doc, item, link, paragraph, text } from './test-docs.js';
import {
  countCharacters,
  isRichTextEmpty,
  isRichTextEqual,
  richTextBlocksAsText,
  richTextToText,
} from './text.js';

describe('isRichTextEmpty', () => {
  // Cord API's fromMaybe & cord-field's form validation
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a doc with no content', doc()],
    ['an empty paragraph', doc({ type: 'paragraph' })],
    ['whitespace', doc(paragraph(text(' \n\u00A0 ')))],
    ['only line breaks', doc(paragraph({ type: 'hardBreak' }))],
    [
      'an empty list',
      doc({ type: 'bulletList', content: [item({ type: 'paragraph' })] }),
    ],
    // Unvalidated input shouldn't throw
    ['content that is not a list', { type: 'doc', content: 'x' as never }],
  ])('treats %s as empty', (_, value) => {
    expect(isRichTextEmpty(value)).toBe(true);
  });

  it.each([
    ['text', doc(paragraph(text('hi')))],
    [
      'text deep in a list',
      doc({ type: 'bulletList', content: [item(paragraph(text('x')))] }),
    ],
    ['a lone divider', doc({ type: 'horizontalRule' })],
  ])('treats %s as not empty', (_, value) => {
    expect(isRichTextEmpty(value)).toBe(false);
  });
});

describe('countCharacters', () => {
  it('counts text across blocks, ignoring marks and line breaks', () => {
    expect(
      countCharacters(
        doc(
          paragraph(
            text('abc', { type: 'bold' }),
            { type: 'hardBreak' },
            text('de'),
          ),
          { type: 'bulletList', content: [item(paragraph(text('fgh')))] },
          { type: 'horizontalRule' },
        ),
      ),
    ).toBe(8);
  });

  it('counts an empty document as 0', () => {
    expect(countCharacters(doc())).toBe(0);
  });
});

describe('richTextToText', () => {
  it('drops formatting and keeps line breaks', () => {
    expect(
      richTextToText(
        paragraph(
          text('Behind ', { type: 'bold' }),
          text('schedule', link('https://seedcompany.com')),
          { type: 'hardBreak' },
          text('again'),
        ),
      ),
    ).toBe('Behind schedule\nagain');
  });

  it('puts list items and quoted paragraphs on their own lines', () => {
    expect(
      richTextToText(
        doc(
          {
            type: 'bulletList',
            content: [
              item(paragraph(text('Rain'))),
              item(paragraph(text('Roads'))),
            ],
          },
          {
            type: 'blockquote',
            content: [paragraph(text('First')), paragraph(text('Second'))],
          },
        ),
      ),
    ).toBe('Rain\nRoads\nFirst\nSecond');
  });
});

describe('richTextBlocksAsText', () => {
  // Seed API
  it('gives the plain text of each top-level block', () => {
    expect(
      richTextBlocksAsText(
        doc(
          paragraph(
            text('Behind ', { type: 'bold' }),
            text('schedule'),
            { type: 'hardBreak' },
            text('again'),
          ),
          {
            type: 'bulletList',
            content: [
              item(paragraph(text('Rain'))),
              item(paragraph(text('Roads'))),
            ],
          },
          { type: 'horizontalRule' },
          { type: 'paragraph' },
        ),
      ),
    ).toEqual(['Behind schedule\nagain', 'Rain\nRoads', '', '']);
  });
});

describe('isRichTextEqual', () => {
  it('treats a missing document as equal to an empty one', () => {
    expect(isRichTextEqual(null, doc())).toBe(true);
    expect(isRichTextEqual(undefined, null)).toBe(true);
    expect(isRichTextEqual(null, doc(paragraph(text('x'))))).toBe(false);
  });

  it('compares content, not identity or key order', () => {
    expect(
      isRichTextEqual(doc(paragraph(text('x', { type: 'bold' }))), {
        content: [
          {
            content: [{ marks: [{ type: 'bold' }], text: 'x', type: 'text' }],
            type: 'paragraph',
          },
        ],
        type: 'doc',
      }),
    ).toBe(true);
  });

  it.each([
    ['text', doc(paragraph(text('y')))],
    ['a mark', doc(paragraph(text('x', { type: 'italic' })))],
    ['a link', doc(paragraph(text('x', link('https://a.example'))))],
    [
      'an attribute',
      doc({ type: 'heading', attrs: { level: 2 }, content: [text('x')] }),
    ],
    ['an extra block', doc(paragraph(text('x')), { type: 'paragraph' })],
  ])('notices a different %s', (_, other) => {
    expect(isRichTextEqual(doc(paragraph(text('x'))), other)).toBe(false);
  });
});
