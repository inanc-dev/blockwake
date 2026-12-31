import { cookies, headers } from "next/headers";
import { isLanguage, LANGUAGE_COOKIE, type Language } from "./i18n";

const COUNTRY_HEADERS = ["x-vercel-ip-country", "cf-ipcountry"];
// Cloudflare: XX is unknown, T1 is Tor
const UNKNOWN = ["XX", "T1"];

export async function detectLanguage(): Promise<Language> {
  const chosen = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  if (isLanguage(chosen)) return chosen;

  const requestHeaders = await headers();
  const country = COUNTRY_HEADERS.map((name) => requestHeaders.get(name))
    .find(Boolean)
    ?.toUpperCase();
  if (country && !UNKNOWN.includes(country)) return country === "TR" ? "tr" : "en";

  return requestHeaders.get("accept-language")?.toLowerCase().startsWith("tr") ? "tr" : "en";
}
