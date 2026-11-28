import type { TFunction } from 'i18next';

import { asBoolean, asNumber, asString, type OptionDef, type OptionValues } from '_features/Tools/Kit/option-values';
import { Checkbox, Field, Input, Select } from '_ui';

/** Renders the controls for a list of option definitions; the parent owns the values. */
export function OptionControls({
  options,
  values,
  onChange,
  t,
}: {
  options: readonly OptionDef[];
  values: OptionValues;
  onChange: (next: OptionValues) => void;
  t: TFunction;
}) {
  const set = (key: string, value: string | number | boolean) => {
    onChange({ ...values, [key]: value });
  };

  return (
    <>
      {options.map((option) => {
        const label = t(option.label);

        switch (option.kind) {
          case 'checkbox':
            return (
              <Checkbox
                key={option.key}
                label={label}
                checked={asBoolean(values[option.key])}
                className="h-10"
                onChange={(event) => {
                  set(option.key, event.target.checked);
                }}
              />
            );
          case 'select':
            return (
              <Field key={option.key} label={label}>
                {(props) => (
                  <Select
                    {...props}
                    value={asString(values[option.key])}
                    onValueChange={(value) => {
                      set(option.key, value);
                    }}
                    options={option.choices.map((choice) => ({
                      value: choice.value,
                      label: choice.text ?? t(choice.label ?? choice.value),
                    }))}
                  />
                )}
              </Field>
            );
          case 'number':
            return (
              <Field key={option.key} label={label}>
                {(props) => (
                  <Input
                    {...props}
                    type="number"
                    min={option.min}
                    max={option.max}
                    value={asNumber(values[option.key])}
                    className="w-24"
                    onChange={(event) => {
                      const value = Number(event.target.value);

                      set(
                        option.key,
                        Number.isFinite(value) ? Math.min(Math.max(value, option.min), option.max) : option.default,
                      );
                    }}
                  />
                )}
              </Field>
            );
          case 'date':
            return (
              <Field key={option.key} label={label}>
                {(props) => (
                  <Input
                    {...props}
                    type="date"
                    value={asString(values[option.key])}
                    className="w-44"
                    onChange={(event) => {
                      set(option.key, event.target.value);
                    }}
                  />
                )}
              </Field>
            );
          default:
            return (
              <Field key={option.key} label={label}>
                {(props) => (
                  <Input
                    {...props}
                    type="text"
                    inputMode={option.kind === 'decimal' ? 'decimal' : 'text'}
                    autoComplete="off"
                    placeholder={option.placeholder}
                    value={asString(values[option.key])}
                    className={option.width ?? 'w-40'}
                    onChange={(event) => {
                      set(option.key, event.target.value);
                    }}
                  />
                )}
              </Field>
            );
        }
      })}
    </>
  );
}
