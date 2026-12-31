const FULL = /0x(?:[0-9a-f]{64}|[0-9a-f]{40})(?![0-9a-f])/;

export function parseSearch(input: string) {
  const text = input.trim().toLowerCase();
  const full = text.match(FULL)?.[0];
  return {
    text: full ?? text,
    address: full?.length === 42 ? full : null,
    hash: full?.length === 66 ? full : null,
  };
}
