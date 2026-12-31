// earlier blocks are empty, the first Ethereum transaction is in this one
export const FIRST_BLOCK = 46_147;

const FULL = /0x(?:[0-9a-f]{64}|[0-9a-f]{40})(?![0-9a-f])/;
const BLOCK_NUMBER = /^#?(\d{1,9}|\d{1,3}([.,]\d{3}){1,2})$/;

export function parseSearch(input: string) {
  const text = input.trim().toLowerCase();
  const full = text.match(FULL)?.[0];
  return {
    text: full ?? text,
    address: full?.length === 42 ? full : null,
    hash: full?.length === 66 ? full : null,
    block: BLOCK_NUMBER.test(text) ? Number(text.replace(/\D/g, "")) : null,
  };
}
