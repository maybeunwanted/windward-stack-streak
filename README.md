# Stack Streak

A one-tap stacking game for the phone, with a daily challenge and a global top 20. The game is `stack-streak.html` turned into one React component. Everything else is wrapped around it.

## Scores can be faked

Scores are submitted from the player's device. The database limits what a score can look like, but it can't tell whether the run really happened, so a determined person can post a made-up one. Stopping that would need a server that replays each run.

## Changes to the game code

The tuning values, physics, state machine, canvas loop, drawing, sounds and reduced-motion behavior are the same as in the file. These are all the differences, in `src/components/stack-streak.tsx`:

1. **Gold blocks are seeded.** The `Math.random()` that decides gold is now `mulberry32`, seeded with the UTC date as an integer (for example 20261229). It restarts with every run and gives one number per landed block, not only during a streak. That way block 12 gets the same draw for everyone. As before, gold still appears only on a streak of four or more. Particles keep `Math.random()`.
2. **`onGameOver({ score, playDate })`** is called once when a run ends. `playDate` is that moment's UTC date.
3. **`onStart` and `today` props** were added. `onStart` tells the app that a run has begun, and `today` gives the game the UTC date.
4. **The share button moved** from over the canvas to the game-over panel. Its message is unchanged. It now also says "Score copied" when the browser has no share menu.
5. **A panel covers the canvas after a run.** The canvas still draws its own game-over text underneath. "Play again" calls the file's own tap action, so the 700 ms lock still applies.
6. **The keyboard check changed.** The file ignored Space and Enter on the share button. The panel now does that for all of its buttons and the name field.
7. **React and TypeScript plumbing:** types, formatting, a canvas ref instead of an id, `land` receives the falling block as an argument, and the loop, listeners and sound stop when the component is removed.

### Values worth a look

No values were changed. Two things you may want to adjust yourself:

- `windPow: 0.01` moves a block by about 12 pixels over a whole gust on a 390-pixel screen. Players see "Wind blowing right" but will hardly feel it. Something around 0.04 would be noticeable without being unfair.
- The 40-pixel title on the start screen is slightly wider than a 320-pixel screen, so its first and last letters are clipped there. Phones 360 pixels wide and up are fine.

## Code

| Path                                        | What it does                                                    |
| ------------------------------------------- | --------------------------------------------------------------- |
| `src/components/stack-streak.tsx`           | The game, as one component.                                     |
| `src/components/game-over-panel.tsx`        | Score, share button and play again.                             |
| `src/components/daily-challenge.tsx`        | Connects the game to the name prompt, score sending and board.  |
| `src/components/leaderboard.tsx`            | Today's top 20, with the finished run highlighted.              |
| `src/components/name-prompt.tsx`            | Asks once for an optional name. It is saved on the device only. |
| `src/lib/daily.ts`                          | UTC date, date seed and `mulberry32`, with tests beside it.     |
| `src/lib/scores.ts`                         | Sends a score and reads the top 20.                             |
| `drizzle/migrations/0000_create_scores.sql` | The database migration: table, permissions, row-level security. |

## Scores table

`public.scores` has `id`, `player_name` (optional, 1 to 12 characters, trimmed), `score` (0 to 100000), `play_date` (UTC) and `created_at`.

- Anyone can add a score for today's UTC date. There are 15 minutes of grace after midnight.
- Anyone can read today's top 20, and no other row.
- Nobody can update or delete a score.

A score can't be edited after it is sent. So the first run waits for the name question before it is sent. Playing again without answering sends it as anonymous. Later runs are sent as soon as they end.

## Run locally

```sh
bun install
bun run dev
bun run test
```

## Deploy

1. **Database:** the migration is already applied to this project's Lovable Cloud database. There is nothing to run.
2. **Publish:** in Lovable, choose **Publish**.
3. **Check:** open the published address on a phone, finish a run and find it in today's top 20.
4. **Install:** on iPhone, open the address in Safari and choose Share, then Add to Home Screen. On Android, open it in Chrome and choose Install app or Add to Home screen from the menu. The game needs a connection to open.

To use a separate Supabase project instead, run `drizzle/migrations/0000_create_scores.sql` in its SQL editor. Then set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the build.
