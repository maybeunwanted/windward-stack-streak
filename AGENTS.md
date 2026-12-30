<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- Orbit Oven is the front-page platformer. `src/lib/orbit-course.ts` builds the daily course and `src/lib/orbit-game.ts` holds the rules; both stay browser-free and take randomness only from the day's seed, so physics can be tested and everyone plays the same game. `orbit-draw.ts`, `orbit-effects.ts` and `orbit-art.ts` read the game and never change it; the rules report events through `g.cues`, which only `src/components/orbit-oven.tsx` empties. Suits and the ghost (`orbit-progress.ts`, `orbit-ghost.ts`) never affect play or scores. Keep its scores in `orbit_scores` to avoid mixing different games. The retained Stack Streak modules remain unchanged.

- `src/components/stack-streak.tsx` is the user's `stack-streak.html` as one component. Keep its loop, physics and `T` values as they are, because the game is already tuned; only its look may change; build features around it through its props and children.
- Any change to that game code must be listed in the README under "Changes to the game code", because the user asked for a complete list.
- Gold draws come from `mulberry32` seeded with the UTC date, one number per landed block, so placements never depend on a player's streak. Particles may use `Math.random`.
- `src/lib/space-scene.ts` only draws. It never changes game state, so a new look can't change scores.
- Browsers read and write `public.scores` directly under row-level security; the insert never asks for the row back, because rows outside the top 20 are not readable.
- Interface colours and the typeface are tokens in `src/styles.css`; the canvas keeps matching constants in `src/lib/space-scene.ts` and `stack-streak.tsx`, so change a colour in both.
