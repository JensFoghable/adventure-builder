export type Props = Record<string, string>;

export interface BlockState {
  name: string;
  props: Props;
}

const cache = new Map<string, BlockState>();

export function parseState(text: string): BlockState {
  const hit = cache.get(text);
  if (hit) return hit;
  const open = text.indexOf("[");
  const name = open < 0 ? text : text.slice(0, open);
  const props: Props = {};
  if (open >= 0) {
    for (const part of text.slice(open + 1, -1).split(",")) {
      const [k, v] = part.split("=");
      if (k && v !== undefined) props[k.trim()] = v.trim();
    }
  }
  const state = { name, props };
  cache.set(text, state);
  return state;
}

export function formatState(name: string, props: Props): string {
  const keys = Object.keys(props).sort();
  if (!keys.length) return name;
  return `${name}[${keys.map((k) => `${k}=${props[k]}`).join(",")}]`;
}

export function withProps(text: string, change: Props): string {
  const s = parseState(text);
  return formatState(s.name, { ...s.props, ...change });
}

export function matches(actual: string, wanted: string): boolean {
  const a = parseState(actual);
  const w = parseState(wanted);
  if (a.name !== w.name) return false;
  for (const [k, v] of Object.entries(w.props)) if (a.props[k] !== v) return false;
  return true;
}

export function shortName(text: string): string {
  return parseState(text).name.replace(/^minecraft:/, "");
}

export function prettyName(text: string): string {
  const n = shortName(text).replace(/_/g, " ");
  return n.charAt(0).toUpperCase() + n.slice(1);
}
