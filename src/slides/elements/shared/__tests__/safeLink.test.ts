import { describe, expect, it } from 'vitest';
import { safeLinkHref } from '../safeLink';

describe('safeLinkHref', () => {
  it('allows absolute web links and common contact links', () => {
    expect(safeLinkHref('https://example.com/path')).toBe('https://example.com/path');
    expect(safeLinkHref('http://example.com')).toBe('http://example.com');
    expect(safeLinkHref('mailto:hello@example.com')).toBe('mailto:hello@example.com');
    expect(safeLinkHref('tel:+15551234567')).toBe('tel:+15551234567');
  });

  it('allows relative and fragment links', () => {
    expect(safeLinkHref('/chapter/2')).toBe('/chapter/2');
    expect(safeLinkHref('#sources')).toBe('#sources');
  });

  it('rejects executable, embedded, and malformed links', () => {
    expect(safeLinkHref('javascript:alert(1)')).toBeUndefined();
    expect(safeLinkHref('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(safeLinkHref('vbscript:msgbox(1)')).toBeUndefined();
    expect(safeLinkHref('https://example.com/\nnext')).toBeUndefined();
    expect(safeLinkHref('   ')).toBeUndefined();
  });
});
