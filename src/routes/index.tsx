import { createFileRoute } from "@tanstack/react-router";

import haulerArt from "@/assets/space/hauler.webp.asset.json";
import padArt from "@/assets/space/pad.webp.asset.json";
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
    links: [
      { rel: "canonical", href: "/" },
      // The game draws these on its first frame, so fetch them with the page.
      { rel: "preload", as: "image", href: padArt.url },
      { rel: "preload", as: "image", href: haulerArt.url },
    ],
  }),
  component: Index,
});

function Index() {
  const { serverTime } = Route.useLoaderData();
  return <DailyChallenge serverTime={serverTime} />;
}
