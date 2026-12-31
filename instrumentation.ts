// keeps collecting exchange flows while nobody is connected
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.FEED_ALWAYS_ON !== "true") return;
  const { blockFeed } = await import("./lib/block-feed");
  blockFeed.start();
}
