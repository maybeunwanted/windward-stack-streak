import { createFileRoute } from "@tanstack/react-router";

import sky from "@/assets/orbit/candy_sky.webp.asset.json";
import sprites from "@/assets/orbit/sprites.webp.asset.json";
import { OrbitOven } from "@/components/orbit-oven";
import { getServerTime } from "@/lib/time.functions";

const title = "Orbit Oven: a space-chef adventure";
const description =
  "Hop across cosmic cakes, collect star pastries and deliver your astronaut pastry chef to the rocket. A fresh platforming mission every day.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: async () => ({ serverTime: await getServerTime().catch(() => Date.now()) }),
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: "/" },
      // The game draws these on its first frame, so fetch them with the page.
      { rel: "preload", as: "image", href: sky.url },
      { rel: "preload", as: "image", href: sprites.url },
    ],
  }),
  component: Index,
});

function Index() {
  const { serverTime } = Route.useLoaderData();
  return <OrbitOven serverTime={serverTime} />;
}
