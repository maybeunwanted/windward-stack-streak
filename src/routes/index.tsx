import { createFileRoute } from "@tanstack/react-router";

import { DailyChallenge } from "@/components/daily-challenge";
import { getServerTime } from "@/lib/time.functions";

const title = "Stack Streak: today's stacking challenge";
const description =
  "Tap to drop each block, land it dead center and build your streak. Everyone gets the same gold blocks today.";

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
  return <DailyChallenge serverTime={serverTime} />;
}
