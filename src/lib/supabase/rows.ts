/** Shallow camelCase <-> snake_case, for records whose fields map one to one onto columns. */
const rename = (record: object, key: (k: string) => string) =>
  Object.fromEntries(Object.entries(record).map(([k, v]) => [key(k), v]));

export const toRow = (record: object) => rename(record, (k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`));
export const fromRow = <T,>(row: object) => rename(row, (k) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())) as T;
