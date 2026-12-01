import { describe, expect, it } from 'vitest';
import { isSafeHref, normalizeHref, toLinkHref } from './href.js';

// Script links that must never be stored or linked.
// From Cord API's validator tests, where each one was a real bypass idea.
const scriptLinks: Array<[string, string]> = [
  // eslint-disable-next-line no-script-url -- the case under test
  ['a script link', 'javascript:alert(1)'],
  ['a padded script link', ' javascript:alert(1)'],
  ['a script link split by a tab', 'java\tscript:alert(1)'],
  ['a script link split by a newline', 'java\nscript:alert(1)'],
  ['a script link behind a control character', '\u0001javascript:alert(1)'],
  // eslint-disable-next-line no-script-url -- the case under test
  ['an uppercase script link', 'JAVASCRIPT:alert(1)'],
  ['a data link', 'data:text/html,<script>alert(1)</script>'],
  ['a file link', 'file:///etc/passwd'],
  ['an ftp link', 'ftp://example.org'],
  // A browser reads these as relative, but they are script links to
  // anything that trims or decodes them first.
  ['a script link behind a non-breaking space', '\u00A0javascript:alert(1)'],
  ['a script link behind a byte-order mark', '\uFEFFjavascript:alert(1)'],
  ['a script link behind a zero-width space', '\u200Bjavascript:alert(1)'],
  ['a script link behind a line separator', '\u2028javascript:alert(1)'],
  ['a script link with an entity letter', '&#106;avascript:alert(1)'],
  ['a script link with an entity colon', 'javascript&colon;alert(1)'],
  ['a script link with an encoded letter', '%6Aavascript:alert(1)'],
];

// Links without a protocol that Cord's editor keeps from pasted content,
// e.g. a Word document's table of contents. (Cord API)
const withoutProtocol = [
  '#_Toc123',
  '/projects/1',
  '//example.com/a',
  'example.com',
  'docs/notes?time=10:30',
  'search?a=1&b=2',
];

describe('isSafeHref', () => {
  it.each([
    'https://seedcompany.com',
    'http://example.org/a?b=1#c',
    'mailto:someone@example.org',
    'tel:+15555550123',
    ' HTTPS://example.org ',
  ])('accepts an allowed protocol: %j', (href) => {
    expect(isSafeHref(href)).toBe(true);
  });

  it.each(withoutProtocol)('accepts a link without a protocol: %j', (href) => {
    expect(isSafeHref(href)).toBe(true);
  });

  it.each(scriptLinks)('rejects %s', (_, href) => {
    expect(isSafeHref(href)).toBe(false);
  });

  // Can't be told apart from a protocol without risk. (IRP linked it before.)
  it('rejects a host and port without a protocol', () => {
    expect(isSafeHref('example.org:8080')).toBe(false);
  });
});

describe('normalizeHref', () => {
  it.each([
    // cord-field & IRP
    ['example.com', 'https://example.com'],
    ['www.bible.org/page', 'https://www.bible.org/page'],
    ['seedcompany.com?a=1', 'https://seedcompany.com?a=1'],
    ['  seedcompany.com  ', 'https://seedcompany.com'],
    ['someone@example.org', 'mailto:someone@example.org'],
    // Not handled by any repo before
    ['//example.com/a', 'https://example.com/a'],
    ['bücher.de', 'https://bücher.de'],
  ])('adds a protocol: %j → %j', (href, expected) => {
    expect(normalizeHref(href)).toBe(expected);
  });

  it.each([
    'https://seedcompany.com',
    'mailto:someone@example.org',
    'tel:+15555550123',
    // cord-field turned these into `https:///projects/1` & `https://#_Toc123`
    '/projects/1',
    '#_Toc123',
    '?a=1',
    // A path, not a domain
    'docs/notes',
    // Not ours to judge; isSafeHref rejects it
    'ftp://example.org',
    // An email with a query isn't an address alone
    'someone@example.org?subject=hi',
    '',
  ])('leaves %j as it is', (href) => {
    expect(normalizeHref(href)).toBe(href);
  });

  it('never makes an unsafe link look safe', () => {
    for (const [, href] of scriptLinks) {
      const normalized = normalizeHref(href);
      expect(!isSafeHref(normalized) || normalized.startsWith('https://')).toBe(
        true,
      );
    }
  });
});

describe('toLinkHref', () => {
  it.each([
    ['https://seedcompany.com', 'https://seedcompany.com'],
    ['mailto:someone@example.org', 'mailto:someone@example.org'],
    ['tel:+15555550123', 'tel:+15555550123'],
    // Stored by Cord from pasted content (IRP review finding)
    ['www.bible.org/page', 'https://www.bible.org/page'],
    ['someone@example.org', 'mailto:someone@example.org'],
    ['//example.com/a', 'https://example.com/a'],
  ])('links %j as %j', (href, expected) => {
    expect(toLinkHref(href)).toBe(expected);
  });

  it.each([
    '/projects/1',
    '#_Toc123',
    'docs/notes?time=10:30',
    'search?a=1&b=2',
    'example.org:8080',
    '',
    '   ',
    // An invisible character makes it no longer look like a domain
    '\u200Bexample.com',
  ])('does not link %j by default', (href) => {
    expect(toLinkHref(href)).toBeUndefined();
  });

  it.each(scriptLinks)('does not link %s', (_, href) => {
    expect(toLinkHref(href)).toBeUndefined();
    expect(toLinkHref(href, { relative: true })).toBeUndefined();
  });

  it('links relative links when asked', () => {
    expect(toLinkHref('/projects/1', { relative: true })).toBe('/projects/1');
    expect(toLinkHref('#_Toc123', { relative: true })).toBe('#_Toc123');
    expect(toLinkHref('  /a  ', { relative: true })).toBe('/a');
    expect(toLinkHref('?tab=2', { relative: true })).toBe('?tab=2');
    expect(toLinkHref('/', { relative: true })).toBe('/');
    expect(toLinkHref('', { relative: true })).toBeUndefined();
  });

  it.each([
    // Browsers send these to another host
    '//localhost/a',
    '/\\evil.com',
    '\\\\evil.com',
    '/\t/evil.com',
    '/\n\\evil.com',
    // Depends on the page it's shown on
    'docs/notes?time=10:30',
    'search?a=1&b=2',
  ])('does not link %j even when relative links are kept', (href) => {
    expect(toLinkHref(href, { relative: true })).toBeUndefined();
  });

  it('links a domain that looks like a file name', () => {
    // .zip is a real top-level domain, so names like these can't be told apart
    expect(toLinkHref('notes.txt')).toBe('https://notes.txt');
    expect(toLinkHref('report.zip')).toBe('https://report.zip');
  });
});
