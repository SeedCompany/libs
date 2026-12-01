/**
 * Link handling for rich text.
 *
 * Three questions, one function each:
 * - Can this href be stored? {@link isSafeHref} (the API, and the editor's link form)
 * - What did the user mean? {@link normalizeHref} (the editor's link form)
 * - What goes in `<a href>`? {@link toLinkHref} (every read-only view)
 */

const allowedProtocol = /^(https?:|mailto:|tel:)/i;

/**
 * Whether anything could read a protocol at the front, not only a browser.
 * A `:` or `&` before the first `/`, `?` or `#` counts, since a script link
 * can hide behind an invisible character that later gets trimmed
 * or behind an HTML entity (`javascript&colon;`).
 *
 * This also catches `host:port` without a protocol (`example.org:8080`).
 * That's on purpose: telling the two apart safely isn't worth it.
 */
const mayHaveProtocol = (href: string) => /^[^/?#]*[:&]/.test(href);

const host = String.raw`(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}`;
const bareHost = new RegExp(String.raw`^${host}(?:[/?#]|$)`, 'u');
const protocolRelative = new RegExp(String.raw`^//${host}(?:[/?#]|$)`, 'u');
const emailAddress = new RegExp(String.raw`^[^\s@/?#:&]+@${host}$`, 'u');

/**
 * A link that stays on the current site: a path from the root (`/projects/1`),
 * an anchor (`#_Toc123`) or a query (`?tab=2`).
 *
 * Not `//host` or `/\host`, which browsers send to another host,
 * even with a tab or newline between the two (browsers drop those).
 * Not `docs/notes` either, which depends on the page it's shown on.
 */
const sameSiteRelative = /^(?:\/(?![\t\n\r]*[/\\])|[#?])/;

/**
 * Whether a link can be stored and rendered without running script.
 *
 * Allows http(s), mailto & tel, plus links without a protocol
 * (`/path`, `#anchor`, `example.com`), which Cord's editor keeps from pasted
 * content (a Word document's table of contents, for one).
 *
 * The API rejects documents with any other link.
 */
export const isSafeHref = (href: string) =>
  allowedProtocol.test(href.trim()) || !mayHaveProtocol(href);

/**
 * Adds the protocol a person left off when typing or pasting a link.
 *
 * - `example.com/page` → `https://example.com/page`
 * - `//example.com/page` → `https://example.com/page`
 * - `someone@example.org` → `mailto:someone@example.org`
 *
 * Anything else comes back trimmed but otherwise as-is: links with a protocol
 * (safe or not, that's {@link isSafeHref}'s call), and relative links like
 * `/projects/1` or `#_Toc123`, which aren't a domain.
 */
export const normalizeHref = (href: string) => {
  const trimmed = href.trim();
  if (allowedProtocol.test(trimmed) || mayHaveProtocol(trimmed)) {
    return trimmed;
  }
  if (emailAddress.test(trimmed)) {
    return `mailto:${trimmed}`;
  }
  if (protocolRelative.test(trimmed)) {
    return `https:${trimmed}`;
  }
  if (bareHost.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
};

export interface ToLinkHrefOptions {
  /**
   * Whether to keep links to the current site: paths from the root
   * (`/projects/1`), anchors (`#_Toc123`) and queries (`?tab=2`).
   * Other links without a protocol (`docs/notes`, `//localhost/a`)
   * are never linked.
   *
   * Off by default, since rich text is shown on sites other than the one
   * it was written on, where those links lead nowhere.
   */
  relative?: boolean;
}

/**
 * The href to render for a link in rich text, or undefined to show the text
 * without a link.
 */
export const toLinkHref = (
  href: string,
  { relative = false }: ToLinkHrefOptions = {},
): string | undefined => {
  if (!isSafeHref(href)) {
    return undefined;
  }
  const normalized = normalizeHref(href);
  if (!normalized) {
    return undefined;
  }
  if (allowedProtocol.test(normalized)) {
    return normalized;
  }
  return relative && sameSiteRelative.test(normalized) ? normalized : undefined;
};
