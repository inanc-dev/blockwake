import { isSceneName, SCENE_NAMES } from "@/lib/scene-names";
import { drawScene } from "@/lib/scenes";

// drawn once, while the site is built
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => SCENE_NAMES.map((name) => ({ name: `${name}.svg` }));

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const name = (await params).name.replace(".svg", "");
  if (!isSceneName(name)) return new Response(null, { status: 404 });
  return new Response(drawScene(name), {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=60, stale-while-revalidate=86400",
    },
  });
}
