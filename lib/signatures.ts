import {
  decodeFunctionData,
  encodeFunctionData,
  parseAbiItem,
  toEventSelector,
  toFunctionSelector,
  type AbiFunction,
  type Hex,
} from "viem";
import type { MethodCall } from "./types";

const DATABASE = "https://api.4byte.sourcify.dev/signature-database/v1/lookup";
const MAX_KNOWN = 5_000;
const MAX_VALUE_LENGTH = 200;

type Kind = "function" | "event";
type Found = Record<Kind, Record<string, { name: string }[] | null>>;

const selectorOf = { function: toFunctionSelector, event: toEventSelector };

// signatures never change, so whatever was found once is kept
const known = new Map<string, string[]>();

// anyone can add entries to the database, but the text has to hash to what was asked for
function matches(kind: Kind, selector: string, text: string) {
  try {
    return selectorOf[kind](text) === selector;
  } catch {
    return false;
  }
}

// a selector without an entry in the result could not be looked up or is not known
export async function findSignatures(functions: string[], events: string[]) {
  const wanted: Record<Kind, string[]> = {
    function: functions.filter((s) => !known.has(s)),
    event: events.filter((s) => !known.has(s)),
  };
  const query = (["function", "event"] as const)
    .filter((kind) => wanted[kind].length)
    .map((kind) => `${kind}=${wanted[kind].join(",")}`)
    .join("&");
  if (query) {
    try {
      const response = await fetch(`${DATABASE}?${query}`, { signal: AbortSignal.timeout(2_500) });
      if (!response.ok) throw new Error(`Sourcify ${response.status}`);
      const { result } = (await response.json()) as { result: Found };
      for (const kind of ["function", "event"] as const) {
        for (const selector of wanted[kind]) {
          const names = (result[kind]?.[selector] ?? []).map((entry) => entry.name);
          const valid = names.filter((name) => matches(kind, selector, name));
          if (valid.length) known.set(selector, valid);
        }
      }
    } catch (error) {
      console.error("Could not look up signatures:", error instanceof Error ? error.message : error);
    }
  }
  const found = new Map([...functions, ...events].map((s) => [s, known.get(s) ?? []]));
  while (known.size > MAX_KNOWN) known.delete(known.keys().next().value!);
  return found;
}

function show(value: unknown): string {
  const text =
    typeof value === "object"
      ? JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v))
      : String(value);
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

function decode(input: Hex, signature: string) {
  try {
    const item = parseAbiItem(`function ${signature}` as string) as AbiFunction;
    const { args = [] } = decodeFunctionData({ abi: [item], data: input });
    const values = args as readonly unknown[];
    const encoded = encodeFunctionData({ abi: [item], functionName: item.name, args: values });
    return {
      // some apps add their own bytes at the end
      exact: input.startsWith(encoded),
      args: item.inputs.map(({ type }, i) => ({ type, value: show(values[i]) })),
    };
  } catch {
    return null;
  }
}

// four bytes are easy to collide with, so prefer the signature that explains the whole input
export function describeCall(input: Hex, candidates: string[]): MethodCall | null {
  if (input.length < 10) return null;
  const selector = input.slice(0, 10);
  const decoded = candidates.flatMap((signature) => {
    const result = decode(input, signature);
    return result ? [{ signature, ...result }] : [];
  });
  const best = decoded.find((d) => d.exact) ?? decoded[0];
  return { selector, signature: best?.signature ?? null, args: best?.args ?? [] };
}
