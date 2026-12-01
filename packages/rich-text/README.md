# @seedcompany/rich-text

Helpers for rich text stored as Tiptap (ProseMirror) JSON: its shape,
validation, link safety and plain text. No dependencies, so it works in
the API, the browser and the tests alike.

```bash
yarn add @seedcompany/rich-text
```

## Types & schema

`RichTextNode`, `RichTextMark` and `RichTextDoc` describe the JSON loosely.
`RichTextNodeTypes`, `RichTextNodeContent`, `RichTextMarkTypes`,
`RichTextMaxDepth` and `RichTextMaxSize` describe what Cord's editor allows.

## Validation

```ts
const reason = validateRichText(value);
if (reason) {
  throw new Error(`Invalid rich text: ${reason}`);
}
```

Returns why a document is invalid, or `undefined` if it's fine.
Editor.js documents are invalid; check `isEditorJs` first while those exist.

## Links

Each question about a link has its own function:

| Question                  | Function                         |
| ------------------------- | -------------------------------- |
| Can this href be stored?  | `isSafeHref(href)`               |
| What did the person mean? | `normalizeHref(href)`            |
| What goes in `<a href>`?  | `toLinkHref(href, { relative })` |

`isSafeHref` allows `http(s):`, `mailto:` and `tel:`, plus links without a
protocol, which Cord keeps from pasted content. Anything that could be read as
another protocol is refused, including `host:port` with no protocol
(`example.org:8080`).

`normalizeHref` adds what people leave off:

- `example.com/page` → `https://example.com/page`
- `//example.com/page` → `https://example.com/page`
- `someone@example.org` → `mailto:someone@example.org`
- `/projects/1` and `#_Toc123` are left alone

`toLinkHref` returns the href to render, or `undefined` to show the text
without a link. Links to the current site (`/projects/1`, `#_Toc123`,
`?tab=2`) are dropped unless you pass `{ relative: true }`, since rich text is
often shown on a different site from the one it was written on.

```tsx
const href = toLinkHref(mark.attrs.href, { relative: true });
return href ? <a href={href}>{children}</a> : children;
```

A bare name with a dot is read as a domain, so `notes.txt` becomes
`https://notes.txt`. Real domains end in `.zip` and `.mov`, so file names
can't be told apart reliably.

## Text

- `isRichTextEmpty(doc)`: whether there's nothing besides whitespace and empty
  blocks (a horizontal rule counts as content)
- `countCharacters(node)`: characters of text, not counting line breaks
- `isRichTextEqual(a, b)`: whether two documents hold the same content; a
  missing document equals an empty one
- `richTextToText(node)`: the whole document as plain text
- `richTextBlocksAsText(doc)`: plain text, one string per top-level block

## Editor.js

`isEditorJs(value)` spots documents saved before the move to Tiptap.
It's temporary and will be removed in a major version once they're converted.
