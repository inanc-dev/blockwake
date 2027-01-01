import { FIRST_BLOCK } from "./search";

const PARAMETER = "block";

export function blockIn(href: string) {
  const value = new URL(href).searchParams.get(PARAMETER) ?? "";
  return /^\d{1,9}$/.test(value) && Number(value) >= FIRST_BLOCK ? Number(value) : null;
}

export function withBlock(href: string, number: number | null) {
  const url = new URL(href);
  if (number === null) url.searchParams.delete(PARAMETER);
  else url.searchParams.set(PARAMETER, String(number));
  return url.href;
}
