// next.config.ts uses the same pattern, so the header always matches the body
export const ACCEPTS_GZIP = String.raw`(?:.*,)?\s*gzip\s*(?:,.*|;(?!\s*q=0(?:\.0*)?\s*(?:,|$)).*)?`;

const pattern = new RegExp(`^${ACCEPTS_GZIP}$`);
export const acceptsGzip = (header: string | null) => pattern.test(header ?? "");
