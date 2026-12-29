# Stack Streak

A one-tap stacking game for the phone. Everyone gets the same course on the same UTC date.

## Rules

- Tap (or press Space) to start, then to drop each sliding block. Whatever hangs over the edge is cut off. Miss the tower and the run ends.
- A drop close enough to centre is perfect: nothing is cut and the streak grows. The first three blocks are forgiving, then the window tightens.
- A block scores 1 point. A perfect drop adds the current streak, up to 8 extra. A perfect drop of a gold block scores triple.
- After every tenth block, a gust pushes the sliding block for 3.2 seconds.
- The UTC date decides which blocks are gold and which way each gust blows, so everyone plays the same course.

The tuning values come unchanged from the original single-file game. They are in `RULES`, at the top of `src/game/rules.ts`. One rule had to change for the daily challenge: gold used to appear at random during a streak, and now has fixed positions for the day (from the fifth block on, at the same 40% rate).

## Code

| Path                                        | What it does                                               |
| ------------------------------------------- | ---------------------------------------------------------- |
| `src/game/rules.ts`                         | Every game rule. Pure: no browser, clock or random calls.  |
| `src/game/rules.test.ts`                    | Rule tests, run without a browser.                         |
| `src/game/draw.ts`                          | Canvas drawing for the game and the share card.            |
| `src/game/use-game.ts`                      | Frame loop: passes time and taps to the rules, then draws. |
| `src/game/feedback.ts`                      | Sounds and vibration.                                      |
| `src/game/share.ts`                         | Share card image, share sheet and copy fallback.           |
| `src/lib/scores.ts`                         | Posts a score and reads today's top 20.                    |
| `drizzle/migrations/0000_create_scores.sql` | The SQL migration: table, grants and row-level security.   |

## Scores table

`public.scores` has `id`, `player_name` (optional, 12 characters at most), `score`, `play_date` (UTC) and `created_at`.

- Anyone can insert a score for today's UTC date, with 15 minutes of grace after midnight for a run that started before it.
- Anyone can read today's top 20. The policy itself enforces the limit, so no other row can be read.
- Updates and deletes are refused.

Scores come from the player's device, so a determined person can post a made-up one. Stopping that would need the server to replay each run.

## Run locally

```sh
bun install
bun run dev
bun run test
```

## Deploy

1. **Database:** the migration is already applied to this project's Lovable Cloud database. There is nothing to run.
2. **Publish:** in Lovable, choose **Publish**. The address you get is the one the share card shows.
3. **Check:** open the published address on a phone, finish a run, post the score and share the card.
4. **Install:** on iPhone, open it in Safari and choose Share, then Add to Home Screen. On Android, open it in Chrome and choose Install app or Add to Home screen from the menu. The game needs a connection to open.

To use a separate Supabase project instead, run `drizzle/migrations/0000_create_scores.sql` in its SQL editor, then set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the build.
