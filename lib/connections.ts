const setting = (name: string, fallback: number) => Number(process.env[name]) || fallback;

const open = new Map<string, number>();
let total = 0;

// returns a function that frees the place again, or null when there is none left
export function openConnection(client: string) {
  const count = open.get(client) ?? 0;
  if (count >= setting("MAX_STREAMS_PER_CLIENT", 10) || total >= setting("MAX_STREAMS", 1_000)) {
    return null;
  }
  open.set(client, count + 1);
  total++;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    total--;
    const left = open.get(client)! - 1;
    if (left) open.set(client, left);
    else open.delete(client);
  };
}
