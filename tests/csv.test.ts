import { describe, expect, it } from 'vitest';
import { normalizeIndianMobile } from '../src/domain';
import { escapeCsvCell, parseCsv, toCsv } from '../src/worker/csv';

describe('escapeCsvCell', () => {
  it.each([
    ['=1+1', "'=1+1"], ['+91', "'+91"], ['-5', "'-5"], ['@SUM(A1)', "'@SUM(A1)"], ['\tx', "'\tx"],
    ['plain', 'plain'], ['a,b', '"a,b"'], ['say "hi"', '"say ""hi"""'], [null, ''], [7, '7'],
  ])('%j -> %j', (input, out) => expect(escapeCsvCell(input as string)).toBe(out));
  it('quotes after escaping when needed', () => expect(escapeCsvCell('=a,b')).toBe(`"'=a,b"`));
});

describe('parseCsv', () => {
  it('reads quotes, commas, escaped quotes, CRLF and a BOM', () => {
    expect(parseCsv('﻿name,note\r\n"A, B","say ""hi"""\r\nC,\r\n')).toEqual([['name', 'note'], ['A, B', 'say "hi"'], ['C', '']]);
  });
  it('keeps a newline inside a quoted cell and skips blank lines', () => {
    expect(parseCsv('a\n\n"x\ny"')).toEqual([['a'], ['x\ny']]);
  });
  it('round-trips toCsv', () => {
    const rows = [['n', 'v'], ['=x', 'a,"b"']];
    expect(parseCsv(toCsv(rows))).toEqual([['n', 'v'], ["'=x", 'a,"b"']]);
  });
});

describe('normalizeIndianMobile', () => {
  it.each([
    ['9876543210', '+919876543210'], ['98765 43210', '+919876543210'], ['+91 98765-43210', '+919876543210'],
    ['09876543210', '+919876543210'], ['919876543210', '+919876543210'], ['(98765) 43210', '+919876543210'],
  ])('%s -> %s', (i, o) => expect(normalizeIndianMobile(i)).toBe(o));
  it.each(['5876543210', '987654321', '98765432100', '', 'abcdefghij', '+1 9876543210'])('rejects %j', (i) => expect(normalizeIndianMobile(i)).toBeNull());
});
