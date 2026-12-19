/**
 * `snake_case` ↔ `camelCase` conversion between Postgres rows and the domain
 * interfaces. The border is the service: a row that is read goes through
 * `toCamelCase`, a payload that is written through `toSnakeCase`, and no
 * component ever handles a `snake_case` key.
 *
 * The conversion is recursive to cover Supabase joins, where
 * `select('*, fuel_logs(*)')` returns nested objects and arrays. Anything that
 * is neither a plain object nor an array — string, number, boolean, `null`,
 * `Date` — goes through untouched.
 */

/** `'is_full_tank'` → `'isFullTank'`, at the type level. */
type CamelCaseKey<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<CamelCaseKey<Tail>>}`
  : S;

/** `'isFullTank'` → `'is_full_tank'`, at the type level. */
type SnakeCaseKey<S extends string> = S extends `${infer Head}${infer Tail}`
  ? Head extends Uppercase<Head>
    ? Head extends Lowercase<Head> // digits and separators: neither one nor the other
      ? `${Head}${SnakeCaseKey<Tail>}`
      : `_${Lowercase<Head>}${SnakeCaseKey<Tail>}`
    : `${Head}${SnakeCaseKey<Tail>}`
  : S;

/** Same shape, keys in `camelCase`. */
export type Camelized<T> = T extends readonly (infer Item)[]
  ? Camelized<Item>[]
  : T extends Date
    ? T
    : T extends object
      ? { [K in keyof T as CamelCaseKey<K & string>]: Camelized<T[K]> }
      : T;

/** Same shape, keys in `snake_case`. */
export type Snakeized<T> = T extends readonly (infer Item)[]
  ? Snakeized<Item>[]
  : T extends Date
    ? T
    : T extends object
      ? { [K in keyof T as SnakeCaseKey<K & string>]: Snakeized<T[K]> }
      : T;

/**
 * Tells apart the values whose keys are worth converting: plain objects only,
 * so a `Date`, a `null` or a primitive goes through as is.
 *
 * @param value Value to inspect.
 * @returns `true` when the value is an object literal.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  );
}

/**
 * Walks a value and rewrites every key it finds, arrays and nested objects
 * included.
 *
 * @param value Value to walk.
 * @param convertKey Rewrites one key.
 * @returns The value with its keys rewritten.
 */
function convertKeys(value: unknown, convertKey: (key: string) => string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => convertKeys(item, convertKey));
  }

  if (!isPlainObject(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [convertKey(key), convertKeys(item, convertKey)]),
  );
}

/**
 * `'is_full_tank'` → `'isFullTank'`.
 *
 * @param key Column name.
 * @returns The key in `camelCase`.
 */
export function camelCaseKey(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase());
}

/**
 * `'isFullTank'` → `'is_full_tank'`.
 *
 * @param key Property name.
 * @returns The key in `snake_case`.
 */
export function snakeCaseKey(key: string): string {
  return key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
}

/**
 * Converts a row read from the database into the domain shape.
 *
 * @param row Row as Postgres returned it.
 * @returns The same data with `camelCase` keys.
 */
export function toCamelCase<T>(row: T): Camelized<T> {
  return convertKeys(row, camelCaseKey) as Camelized<T>;
}

/**
 * Converts a domain payload into database columns.
 *
 * @param payload Data as the domain holds it.
 * @returns The same data with `snake_case` keys.
 */
export function toSnakeCase<T>(payload: T): Snakeized<T> {
  return convertKeys(payload, snakeCaseKey) as Snakeized<T>;
}
