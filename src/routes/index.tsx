import { createFileRoute } from "@tanstack/react-router";

import { Game } from "@/components/game";
import { getServerTime } from "@/lib/time.functions";

const title = "Stack Streak: a new stacking course every day";
const description =
  "Drop each block square on the tower, read the wind and keep your streak. Everyone gets the same course today.";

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
    links: [{ rel: "canonical", href: "/" }],
  }),
  component: Index,
});

function Index() {
  const { serverTime } = Route.useLoaderData();
  return <Game serverTime={serverTime} />;
}
