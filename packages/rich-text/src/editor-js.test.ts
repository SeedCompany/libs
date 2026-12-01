import { describe, expect, expectTypeOf, it } from 'vitest';
import { isEditorJs } from './editor-js.js';
import { doc, paragraph, text } from './test-docs.js';

describe('isEditorJs', () => {
  it('recognizes an Editor.js document', () => {
    expect(
      isEditorJs({
        time: 1700000000000,
        version: '2.28.2',
        blocks: [{ type: 'paragraph', data: { text: 'hi' } }],
      }),
    ).toBe(true);
    expect(isEditorJs({ blocks: [] })).toBe(true);
  });

  it.each<[string, unknown]>([
    ['a Tiptap document', doc(paragraph(text('hi')))],
    // IRP only checked for `blocks` (review finding)
    ['a Tiptap document carrying a blocks key', { ...doc(), blocks: [] }],
    ['blocks that are not a list', { blocks: 'x' }],
    ['null', null],
    ['undefined', undefined],
    ['a string', '{"blocks":[]}'],
    ['a list', []],
  ])('does not treat %s as Editor.js', (_, value) => {
    expect(isEditorJs(value)).toBe(false);
  });

  it('narrows a union of the two shapes', () => {
    interface EditorJs {
      blocks: Array<{ type: string }>;
    }
    const value = doc() as ReturnType<typeof doc> | EditorJs;
    if (isEditorJs(value)) {
      expectTypeOf(value).toEqualTypeOf<EditorJs>();
    } else {
      expectTypeOf(value).toEqualTypeOf<ReturnType<typeof doc>>();
    }
  });
});
