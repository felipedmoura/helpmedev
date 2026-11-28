import { Calculator } from '_features/Tools/Kit/Calculator';
import { asString } from '_features/Tools/Kit/option-values';

import { formatNumber, parseNumber } from './numbers';
import { shapes, type ShapeId } from './shapes';

/** Shared calculator for every geometry tool: the shape decides the inputs, formula and results. */
export function AreaCalculator({ shape }: { shape: ShapeId }) {
  const spec = shapes[shape];

  return (
    <Calculator
      fields={spec.inputs.map((input) => ({
        kind: 'decimal' as const,
        key: input.key,
        label: input.key,
        default: input.initial ?? (input.kind === 'angle' ? '90' : input.kind === 'count' ? '5' : '10'),
        width: 'w-32',
      }))}
      caption={(t) => `${t('formula')}: ${spec.formula}`}
      compute={(values, t) => {
        const numbers: Record<string, number> = {};

        for (const input of spec.inputs) {
          const raw = asString(values[input.key]);

          if (raw.trim() === '') {
            return null;
          }

          numbers[input.key] = parseNumber(raw);
        }

        const result = spec.compute(numbers);

        if (!result) {
          return { error: t('invalidShape') };
        }

        return {
          rows: [
            { label: t('area'), value: formatNumber(result.area, 6) },
            ...(result.perimeter === undefined
              ? []
              : [{ label: t('perimeter'), value: formatNumber(result.perimeter, 6) }]),
          ],
        };
      }}
    />
  );
}
