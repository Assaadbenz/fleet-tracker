import { toCsv } from './csv';

describe('toCsv', () => {
  it('starts with a UTF-8 BOM and uses CRLF', () => {
    expect(
      toCsv([
        ['a', 'b'],
        [1, 2],
      ]),
    ).toBe('﻿a,b\r\n1,2');
  });

  it('quotes cells with commas, quotes and newlines', () => {
    expect(toCsv([['x,y', 'say "hi"', 'a\nb']])).toBe('﻿"x,y","say ""hi""","a\nb"');
  });

  it('neutralises spreadsheet formulas', () => {
    expect(toCsv([['=HYPERLINK("x")', '+1', '-2', '@SUM']])).toBe('﻿"\'=HYPERLINK(""x"")",\'+1,\'-2,\'@SUM');
  });

  it('does not alter negative numbers passed as numbers', () => {
    expect(toCsv([[-5]])).toBe('﻿-5');
  });
});
