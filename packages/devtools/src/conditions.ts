/** A runtime property value that can be read by a display condition. */
export interface ConditionPropertyValue {
  value: boolean | number | string | null;
}

/** Property values available to a Wallpaper Engine display condition. */
export type ConditionValues = Record<string, ConditionPropertyValue | undefined>;

type Primitive = ConditionPropertyValue['value'] | undefined;
type Result = Primitive | string[];

type TokenKind
  = | 'and'
    | 'question'
    | 'colon'
    | 'comma'
    | 'member'
    | 'eof'
    | 'equal'
    | 'greater'
    | 'greaterEqual'
    | 'less'
    | 'lessEqual'
    | 'not'
    | 'notEqual'
    | 'openParen'
    | 'closeParen'
    | 'or'
    | 'reference'
    | 'strictEqual'
    | 'strictNotEqual'
    | 'value';

interface Token {
  kind: TokenKind;
  value?: Primitive;
}

type Expression
  = | { type: 'binary'; left: Expression; operator: TokenKind; right: Expression }
    | { type: 'conditional'; test: Expression; yes: Expression; no: Expression }
    | { type: 'member'; target: Expression; name: string; args: Expression[] }
    | { type: 'literal'; value: Primitive }
    | { key: string; type: 'reference' }
    | { expression: Expression; type: 'not' };

const MAX_EXPRESSION_LENGTH = 2048;
const MAX_TOKENS = 256;
const ESCAPED_CHARACTERS: Readonly<Record<string, string>> = {
  n: '\n',
  r: '\r',
  t: '\t',
};
const OPERATORS: ReadonlyArray<readonly [string, TokenKind]> = [
  ['===', 'strictEqual'],
  ['!==', 'strictNotEqual'],
  ['>=', 'greaterEqual'],
  ['<=', 'lessEqual'],
  ['==', 'equal'],
  ['!=', 'notEqual'],
  ['&&', 'and'],
  ['||', 'or'],
  ['>', 'greater'],
  ['<', 'less'],
  ['!', 'not'],
  ['?', 'question'],
  [':', 'colon'],
  [',', 'comma'],
  ['(', 'openParen'],
  [')', 'closeParen'],
];
const parsedExpressions = new Map<string, Expression>();
const invalidExpressions = new Set<string>();
const warnedExpressions = new Set<string>();

/**
 * Evaluates Wallpaper Engine conditions without executing author JavaScript.
 * Unknown keys have no value. Invalid expressions keep the control visible.
 */
export function isConditionVisible(
  condition: string | undefined,
  values: ConditionValues,
): boolean {
  if (!condition)
    return true;

  try {
    const expression = getExpression(condition);
    return Boolean(evaluate(expression, values));
  }
  catch (error) {
    warnOnce(condition, error);
    return true;
  }
}

/** Only describe direct switches. Compound expressions can have other prerequisites. */
export function enablingSwitch(condition: string): string | undefined {
  try {
    const expression = getExpression(condition);
    if (expression.type === 'reference')
      return expression.key;
    if (expression.type === 'binary' && (expression.operator === 'equal' || expression.operator === 'strictEqual')
      && expression.left.type === 'reference' && expression.right.type === 'literal' && expression.right.value === true) {
      return expression.left.key;
    }
  }
  catch {
    // isConditionVisible owns diagnostics for invalid expressions.
  }
}

function getExpression(source: string): Expression {
  const cached = parsedExpressions.get(source);
  if (cached)
    return cached;
  if (invalidExpressions.has(source))
    throw new Error('The expression could not be parsed.');

  try {
    const parser = new Parser(tokenize(source));
    const expression = parser.parse();
    parsedExpressions.set(source, expression);
    return expression;
  }
  catch (error) {
    invalidExpressions.add(source);
    throw error;
  }
}

function evaluate(expression: Expression, values: ConditionValues): Result {
  switch (expression.type) {
    case 'literal':
      return expression.value;
    case 'reference':
      return Object.hasOwn(values, expression.key) ? values[expression.key]?.value : undefined;
    case 'conditional':
      return evaluate(evaluate(expression.test, values) ? expression.yes : expression.no, values);
    case 'member':
      return evaluateMember(expression, values);
    case 'not':
      return !evaluate(expression.expression, values);
    case 'binary':
      return evaluateBinary(expression, values);
  }
}

// Only the documented text operations are callable. Never look up a method
// by an author-supplied key on a JavaScript object.
function evaluateMember(expression: Extract<Expression, { type: 'member' }>, values: ConditionValues): Result {
  const target = evaluate(expression.target, values);
  if (expression.name === 'length' && (typeof target === 'string' || Array.isArray(target)))
    return target.length;
  if (typeof target !== 'string')
    throw new TypeError('Expected text for a display condition.');

  const [first, second] = expression.args;
  const search = first ? String(evaluate(first, values)) : undefined;
  const position = second ? Number(evaluate(second, values)) : undefined;
  switch (expression.name) {
    case 'includes': return target.includes(String(search), position);
    case 'startsWith': return target.startsWith(String(search), position);
    case 'endsWith': return target.endsWith(String(search), position);
    case 'indexOf': return target.indexOf(String(search), position);
    case 'split': return search === undefined ? [target] : target.split(search, position);
    default: throw new Error('Unsupported text function.');
  }
}

function evaluateBinary(expression: Extract<Expression, { type: 'binary' }>, values: ConditionValues): Result {
  const left = evaluate(expression.left, values);
  if (expression.operator === 'and')
    return left && evaluate(expression.right, values);
  if (expression.operator === 'or')
    return left || evaluate(expression.right, values);

  const right = evaluate(expression.right, values);
  switch (expression.operator) {
    // Match the native distinction between loose and strict comparisons.
    // eslint-disable-next-line eqeqeq
    case 'equal': return left == right;
    // eslint-disable-next-line eqeqeq
    case 'notEqual': return left != right;
    case 'strictEqual': return left === right;
    case 'strictNotEqual': return left !== right;
  }
  const bothStrings = typeof left === 'string' && typeof right === 'string';
  const a = bothStrings ? left : Number(left);
  const b = bothStrings ? right : Number(right);
  switch (expression.operator) {
    case 'greater': return a > b;
    case 'greaterEqual': return a >= b;
    case 'less': return a < b;
    case 'lessEqual': return a <= b;
    default: throw new Error('Unsupported comparison operator.');
  }
}

function warnOnce(condition: string, error: unknown): void {
  if (warnedExpressions.has(condition))
    return;
  warnedExpressions.add(condition);
  console.warn('[WE Dev] Unable to evaluate property display condition; leaving it visible.', {
    condition,
    error,
  });
}

function tokenize(source: string): Token[] {
  if (source.length > MAX_EXPRESSION_LENGTH)
    throw new Error('The expression is too long.');

  if (source.includes('$'))
    throw new Error('Display conditions cannot contain a dollar sign.');

  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    if (/\s/.test(source[index]!)) {
      index++;
      continue;
    }
    if (tokens.length >= MAX_TOKENS)
      throw new Error('The expression contains too many tokens.');

    const token = readToken(source, index);
    tokens.push(token.token);
    index = token.nextIndex;
  }
  tokens.push({ kind: 'eof' });
  return tokens;
}

function readToken(source: string, index: number): { nextIndex: number; token: Token } {
  const rest = source.slice(index);
  const operator = matchOperator(rest);
  if (operator)
    return { nextIndex: index + operator.length, token: operator.token };

  const quote = source[index]!;
  if (quote === '\'' || quote === '"') {
    const string = readString(source, index, quote);
    return { nextIndex: string.nextIndex, token: { kind: 'value', value: string.value } };
  }

  const member = /^\.\s*(length|includes|startsWith|endsWith|indexOf|split)\b/.exec(rest);
  if (member)
    return { nextIndex: index + member[0].length, token: { kind: 'member', value: member[1] } };

  const number = /^[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:e[+-]?\d+)?/i.exec(rest);
  if (number)
    return { nextIndex: index + number[0].length, token: { kind: 'value', value: Number(number[0]) } };

  const reference = /^([A-Za-z_]\w*)\s*\.\s*value\b/.exec(rest);
  if (reference)
    return { nextIndex: index + reference[0].length, token: { kind: 'reference', value: reference[1]! } };

  const literal = /^(true|false|null)\b/.exec(rest);
  if (literal)
    return { nextIndex: index + literal[0].length, token: { kind: 'value', value: literalValue(literal[1]!) } };

  throw new Error(`Unexpected token at character ${index + 1}.`);
}

function literalValue(value: string): Primitive {
  if (value === 'true')
    return true;
  if (value === 'false')
    return false;
  return null;
}

function matchOperator(source: string): { length: number; token: Token } | undefined {
  const match = OPERATORS.find(([operator]) => source.startsWith(operator));
  return match ? { length: match[0].length, token: { kind: match[1] } } : undefined;
}

function readString(source: string, start: number, quote: string): { nextIndex: number; value: string } {
  let value = '';
  for (let index = start + 1; index < source.length; index++) {
    const character = source[index]!;
    if (character === quote)
      return { nextIndex: index + 1, value };
    if (character === '\\') {
      const escaped = source[++index];
      if (escaped === undefined)
        break;
      value += ESCAPED_CHARACTERS[escaped] ?? escaped;
    }
    else {
      value += character;
    }
  }
  throw new Error('Unterminated string literal.');
}

class Parser {
  private index = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): Expression {
    const expression = this.parseConditional();
    if (this.current.kind !== 'eof')
      throw new Error('Unexpected trailing condition content.');
    return expression;
  }

  private parseConditional(): Expression {
    const test = this.parseOr();
    if (this.current.kind !== 'question')
      return test;
    this.advance();
    const yes = this.parseConditional();
    this.expect('colon');
    return { type: 'conditional', test, yes, no: this.parseConditional() };
  }

  private parseOr(): Expression {
    return this.parseBinary(() => this.parseAnd(), ['or']);
  }

  private parseAnd(): Expression {
    return this.parseBinary(() => this.parseEquality(), ['and']);
  }

  private parseEquality(): Expression {
    return this.parseBinary(() => this.parseComparison(), ['equal', 'notEqual', 'strictEqual', 'strictNotEqual']);
  }

  private parseComparison(): Expression {
    return this.parseBinary(() => this.parseUnary(), ['greater', 'greaterEqual', 'less', 'lessEqual']);
  }

  private parseBinary(parseOperand: () => Expression, operators: TokenKind[]): Expression {
    let expression = parseOperand();
    while (operators.includes(this.current.kind)) {
      const operator = this.advance().kind;
      expression = { type: 'binary', left: expression, operator, right: parseOperand() };
    }
    return expression;
  }

  private parseUnary(): Expression {
    if (this.current.kind === 'not') {
      this.advance();
      return { type: 'not', expression: this.parseUnary() };
    }
    let target = this.parsePrimary();
    while (this.current.kind === 'member') {
      const name = this.advance().value as string;
      const args = name === 'length' ? [] : this.parseArguments();
      target = { type: 'member', target, name, args };
    }
    return target;
  }

  private parseArguments(): Expression[] {
    this.expect('openParen');
    const args: Expression[] = [];
    if (this.current.kind !== 'closeParen') {
      args.push(this.parseConditional());
      if (this.current.kind === 'comma') {
        this.advance();
        args.push(this.parseConditional());
      }
    }
    this.expect('closeParen');
    return args;
  }

  private parsePrimary(): Expression {
    if (this.current.kind === 'openParen') {
      this.advance();
      const expression = this.parseConditional();
      this.expect('closeParen');
      return expression;
    }
    const token = this.advance();
    if (token.kind === 'reference')
      return { type: 'reference', key: token.value as string };
    if (token.kind === 'value')
      return { type: 'literal', value: token.value as Primitive };
    throw new Error('Expected a property reference, literal, or parenthesized expression.');
  }

  private expect(kind: TokenKind): void {
    if (this.current.kind !== kind)
      throw new Error(`Expected ${kind}.`);
    this.advance();
  }

  private advance(): Token {
    const token = this.current;
    this.index++;
    return token;
  }

  private get current(): Token {
    return this.tokens[this.index] ?? { kind: 'eof' };
  }
}
