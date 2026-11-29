import { JSONPath } from 'jsonpath-plus';

import { TextTransform } from '_features/Tools/Kit/TextTransform';
import { asString } from '_features/Tools/Kit/option-values';

const SAMPLE = JSON.stringify(
  {
    store: {
      book: [
        { title: 'Dune', price: 9.9, tags: ['sf'] },
        { title: 'Emma', price: 4.5, tags: [] },
      ],
    },
  },
  null,
  2,
);

export function JsonPathQuery() {
  return (
    <TextTransform
      sample={SAMPLE}
      options={[
        {
          kind: 'text',
          key: 'query',
          label: 'query',
          default: '$.store.book[?(@.price < 5)].title',
          placeholder: '$..title',
        },
      ]}
      transform={(input, values, t) => {
        const query = asString(values.query).trim();

        if (!input.trim() || !query) {
          return '';
        }

        let json: unknown;

        try {
          json = JSON.parse(input);
        } catch (error) {
          return { error: `${t('invalidJson')}: ${error instanceof Error ? error.message : ''}` };
        }

        try {
          // `eval: 'safe'` runs filters in a sandboxed expression evaluator (no access to globals or `Function`).
          const matches = JSONPath({ path: query, json: json as object, eval: 'safe', wrap: true }) as unknown[];

          return matches.length === 0 ? t('noMatches') : JSON.stringify(matches, null, 2);
        } catch (error) {
          return { error: error instanceof Error ? error.message : t('invalidQuery') };
        }
      }}
    />
  );
}
