import type { Translate } from "./use-t";

/** The database stores a shop order of several products as "Lamp + 2 more". Only those words are ours to translate. */
export const orderItems = (tr: Translate, name: string) => (/ \+ \d+ more$/.test(name) ? tr(name) : name);
