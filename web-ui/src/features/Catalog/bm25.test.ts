import { rankBm25, scoreBm25, tokenize } from './bm25';

const docs = [
  { id: 'a', title: 'JSON Formatter', body: 'pretty print and validate json documents' },
  { id: 'b', title: 'UUID Generator', body: 'random unique identifiers' },
  { id: 'c', title: 'Base64', body: 'encode and decode text as base64 or json' },
];

describe('bm25', () => {
  it('folds accents and drops one-letter tokens', () => {
    expect(tokenize('Código a b-3 é')).toEqual(['codigo']);
  });

  it('ranks the name match above a body mention', () => {
    expect(rankBm25(docs, 'json')).toEqual(['a', 'c']);
  });

  it('matches words in any order and by prefix', () => {
    expect(rankBm25(docs, 'identifiers random')[0]).toBe('b');
    expect(rankBm25(docs, 'uui')[0]).toBe('b');
  });

  it('does not prefix-match very short terms, and leaves out unrelated documents', () => {
    expect(rankBm25(docs, 'ba')).toEqual([]);
    expect(scoreBm25(docs, 'unrelated words').size).toBe(0);
    expect(rankBm25(docs, '')).toEqual([]);
  });

  it('drops weak matches next to a strong one', () => {
    const many = [
      { id: 'strong', title: 'docker compose converter', body: 'docker run to compose' },
      {
        id: 'weak',
        title: 'Other',
        body: 'mentions compose once among many unrelated words about nothing in particular here',
      },
    ];

    expect(rankBm25(many, 'docker run compose')).toEqual(['strong']);
  });
});
