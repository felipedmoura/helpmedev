import { emptyVoter, MAX_VOTED, parseVoter, withVote } from './voter';

const ID = '3f9d2a64-1c7e-4b0a-9a55-0c2d6a1f8e11';

describe('roadmap voter', () => {
  it('treats malformed storage as no identity', () => {
    expect(parseVoter(null)).toBe(emptyVoter);
    expect(parseVoter('{oops')).toBe(emptyVoter);
    expect(parseVoter('{"id":"nope","voted":["a"]}')).toBe(emptyVoter);
    expect(parseVoter(JSON.stringify({ id: ID, voted: ['ok-slug', 5, '<x>', 'ok-slug', 'Bad Slug'] }))).toEqual({
      id: ID,
      voted: ['ok-slug'],
    });
    expect(parseVoter(JSON.stringify({ id: ID.toUpperCase(), voted: 'x' }))).toEqual({ id: ID, voted: [] });
  });

  it('creates the id on the first vote only, and removes votes without dropping the id', () => {
    let calls = 0;
    const newId = () => {
      calls += 1;

      return ID;
    };

    const first = withVote(emptyVoter, 'a-item', true, newId);
    const second = withVote(first, 'b-item', true, newId);
    const removed = withVote(second, 'a-item', false, newId);

    expect(first).toEqual({ id: ID, voted: ['a-item'] });
    expect(second.voted).toEqual(['b-item', 'a-item']);
    expect(removed).toEqual({ id: ID, voted: ['b-item'] });
    expect(calls).toBe(1);
  });

  it('caps how many votes are remembered', () => {
    let state = withVote(emptyVoter, 'seed', true, () => ID);

    for (let index = 0; index < MAX_VOTED + 10; index += 1) {
      state = withVote(state, `item-${String(index)}`, true, () => ID);
    }

    expect(state.voted).toHaveLength(MAX_VOTED);
    expect(state.voted[0]).toBe(`item-${String(MAX_VOTED + 9)}`);
  });
});
