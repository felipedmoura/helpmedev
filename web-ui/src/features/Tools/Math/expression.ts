/**
 * Safe arithmetic expression evaluator (recursive descent; never uses eval).
 * Grammar: expr = term (('+'|'-') term)*; term = unary (('*'|'/'|'%') unary)*; unary = '-' unary | power;
 * power = postfix ('^' unary)?; postfix = primary '!'?; primary = number | const | fn '(' args ')' | '(' expr ')'.
 */
export type AngleMode = 'deg' | 'rad';

export class ExpressionError extends Error {}

const constants: Record<string, number> = { pi: Math.PI, e: Math.E, tau: Math.PI * 2, phi: (1 + Math.sqrt(5)) / 2 };

type Fn = (angle: (value: number) => number, back: (value: number) => number) => (...args: number[]) => number;

const functions: Record<string, Fn> = {
  sin:
    (toRad) =>
    (x = 0) =>
      Math.sin(toRad(x)),
  cos:
    (toRad) =>
    (x = 0) =>
      Math.cos(toRad(x)),
  tan:
    (toRad) =>
    (x = 0) =>
      Math.tan(toRad(x)),
  asin:
    (_, back) =>
    (x = 0) =>
      back(Math.asin(x)),
  acos:
    (_, back) =>
    (x = 0) =>
      back(Math.acos(x)),
  atan:
    (_, back) =>
    (x = 0) =>
      back(Math.atan(x)),
  sqrt:
    () =>
    (x = 0) =>
      Math.sqrt(x),
  cbrt:
    () =>
    (x = 0) =>
      Math.cbrt(x),
  abs:
    () =>
    (x = 0) =>
      Math.abs(x),
  ln:
    () =>
    (x = 0) =>
      Math.log(x),
  log:
    () =>
    (x = 0) =>
      Math.log10(x),
  log2:
    () =>
    (x = 0) =>
      Math.log2(x),
  exp:
    () =>
    (x = 0) =>
      Math.exp(x),
  floor:
    () =>
    (x = 0) =>
      Math.floor(x),
  ceil:
    () =>
    (x = 0) =>
      Math.ceil(x),
  round:
    () =>
    (x = 0) =>
      Math.round(x),
  min:
    () =>
    (...xs) =>
      Math.min(...xs),
  max:
    () =>
    (...xs) =>
      Math.max(...xs),
  pow:
    () =>
    (x = 0, y = 0) =>
      x ** y,
};

type Token = { type: 'num'; value: number } | { type: 'id'; value: string } | { type: 'op'; value: string };

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const pattern = /\s*(?:(\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+)|([a-zA-Zπ]+)|([-+*/%^()!,×÷]))/y;
  let position = 0;

  while (position < source.length) {
    if (/^\s*$/.test(source.slice(position))) {
      break;
    }

    pattern.lastIndex = position;
    const match = pattern.exec(source);

    if (!match) {
      throw new ExpressionError('syntax');
    }

    position = pattern.lastIndex;

    if (match[1] !== undefined) {
      tokens.push({ type: 'num', value: Number(match[1]) });
    } else if (match[2] !== undefined) {
      tokens.push({ type: 'id', value: match[2] === 'π' ? 'pi' : match[2].toLowerCase() });
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'op', value: match[3] === '×' ? '*' : match[3] === '÷' ? '/' : match[3] });
    }
  }

  return tokens;
}

function factorial(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 170) {
    throw new ExpressionError('domain');
  }

  let result = 1;

  for (let index = 2; index <= value; index++) {
    result *= index;
  }

  return result;
}

export function evaluate(source: string, angle: AngleMode = 'deg'): number {
  const tokens = tokenize(source);
  let index = 0;
  const toRad = (value: number) => (angle === 'deg' ? (value * Math.PI) / 180 : value);
  const back = (value: number) => (angle === 'deg' ? (value * 180) / Math.PI : value);

  const peek = (): Token | undefined => tokens[index];
  const isOp = (value: string): boolean => {
    const token = peek();

    return token?.type === 'op' && token.value === value;
  };
  const expect = (value: string) => {
    if (!isOp(value)) {
      throw new ExpressionError('syntax');
    }

    index++;
  };

  function expression(): number {
    let value = term();

    while (isOp('+') || isOp('-')) {
      const operator = (tokens[index++] as Token).value;
      const right = term();

      value = operator === '+' ? value + right : value - right;
    }

    return value;
  }

  function term(): number {
    let value = unary();

    while (isOp('*') || isOp('/') || isOp('%')) {
      const operator = (tokens[index++] as Token).value;
      const right = unary();

      if (operator === '*') {
        value *= right;
      } else if (right === 0) {
        throw new ExpressionError('divisionByZero');
      } else {
        value = operator === '/' ? value / right : value % right;
      }
    }

    return value;
  }

  function unary(): number {
    if (isOp('-')) {
      index++;

      return -unary();
    }

    if (isOp('+')) {
      index++;

      return unary();
    }

    return power();
  }

  function power(): number {
    const base = postfix();

    if (isOp('^')) {
      index++;

      return base ** unary();
    }

    return base;
  }

  function postfix(): number {
    let value = primary();

    while (isOp('!')) {
      index++;
      value = factorial(value);
    }

    return value;
  }

  function primary(): number {
    const token = tokens[index++];

    if (!token) {
      throw new ExpressionError('syntax');
    }

    if (token.type === 'num') {
      return token.value;
    }

    if (token.type === 'op' && token.value === '(') {
      const value = expression();

      expect(')');

      return value;
    }

    if (token.type === 'id') {
      const constant = constants[token.value];

      if (constant !== undefined && !isOp('(')) {
        return constant;
      }

      const factory = functions[token.value];

      if (!factory) {
        throw new ExpressionError('unknown');
      }

      expect('(');
      const args: number[] = [];

      if (!isOp(')')) {
        do {
          if (isOp(',')) {
            index++;
          }

          args.push(expression());
        } while (isOp(','));
      }

      expect(')');

      return factory(toRad, back)(...args);
    }

    throw new ExpressionError('syntax');
  }

  if (tokens.length === 0) {
    throw new ExpressionError('empty');
  }

  const value = expression();

  if (index < tokens.length) {
    throw new ExpressionError('syntax');
  }

  if (!Number.isFinite(value)) {
    throw new ExpressionError('domain');
  }

  return value;
}

/** Trims binary floating point noise (0.1 + 0.2 → 0.3). */
export function cleanNumber(value: number): number {
  return Number.parseFloat(value.toPrecision(12));
}
