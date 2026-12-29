# Orbit Oven

An original astronaut–pastry-chef platformer replaces the front page. Run across cosmic cake decks, collect star pastries, stomp drones, find espresso power-ups and reach the rocket before 180 seconds run out. Keyboard: arrows/A/D to move; Space/W/Up to jump. Touch: hold the left/right and Jump buttons. Release Jump for a shorter hop. Pause and sound controls sit above the game.

A mission has five stages, and every UTC day builds each of them from a seed, so everyone plays the same course. Each stage has more enemies than the last, moving faster over wider gaps: drones patrol, burnt toast charges and leaps the gaps, and macaron saucers swoop in by air. The `STAGES` list in `src/lib/orbit-game.ts` sets the mix. Points carry over, each finished stage gives one heart back (up to three) and has its own 180 seconds, and a run ends when the hearts or the time run out. Pastries award 100 points, any enemy 150, espresso 200 with eight seconds of invincibility, and finishing a stage adds 1000 plus 10 per remaining whole second. Falls and hits consume hearts; safe ground saves a respawn point. The separate `orbit_scores` table keeps these scores out of the old Stack Streak competition.

| Path                              | What it does                                                            |
| --------------------------------- | ----------------------------------------------------------------------- |
| `src/lib/orbit-game.ts`           | The rules and the daily course, with tests beside it.                   |
| `src/lib/orbit-draw.ts`           | Draws the sky, cakes, treats, drones, rocket and chef.                  |
| `src/lib/orbit-effects.ts`        | Crumbs, sparkles, squash and stretch. Reads the game, never changes it. |
| `src/lib/orbit-art.ts`            | Loads the painted pictures and knows where each sits in the sheet.      |
| `src/lib/orbit-sound.ts`          | The sound effects.                                                      |
| `src/components/orbit-oven.tsx`   | The game screen, controls and score sending.                            |
| `src/components/orbit-panels.tsx` | The pause and result panels.                                            |

The game works with the phone held either way. Sideways, it fills the screen and the buttons sit on top of it. Players who ask for reduced motion get no shaking, particles, bobbing or buzz.

The retained Stack Streak game code has not changed in this replacement. Its earlier changes are documented below. The new title and character are original proposed content.

## Scores can be faked

Scores are submitted from the player's device. The database limits what a score can look like, but it can't tell whether the run really happened, so a determined person can post a made-up one. Stopping that would need a server that replays each run.

## Changes to the game code

The tuning values, physics, state machine, canvas loop and sounds are the same as in the file. The drawing is new, in a space look. These are all the differences, in `src/components/stack-streak.tsx`:

1. **Gold blocks are seeded.** The `Math.random()` that decides gold is now `mulberry32`, seeded with the UTC date as an integer (for example 20261229). It restarts with every run and gives one number per landed block, not only during a streak. That way block 12 gets the same draw for everyone. As before, gold still appears only on a streak of four or more. Particles keep `Math.random()`.
2. **`onGameOver({ score, playDate })`** is called once when a run ends. `playDate` is that moment's UTC date.
3. **`onStart` and `today` props** were added. `onStart` tells the app that a run has begun, and `today` gives the game the UTC date.
4. **The share button moved** from over the canvas to the game-over panel. Its message is unchanged. It now also says "Score copied" when the browser has no share menu.
5. **A panel covers the canvas after a run.** It replaces the game-over text the file drew on the canvas. "Play again" calls the file's own tap action, so the 700 ms lock still applies.
6. **The keyboard check changed.** The file ignored Space and Enter on the share button. The panel now does that for all of its buttons and the name field.
7. **React and TypeScript plumbing:** types, formatting, a canvas ref instead of an id, `land` receives the falling block as an argument, and the loop, listeners and sound stop when the component is removed.
8. **The drawing is new.** A cargo ship carries each block in a tractor beam and flies off when it drops. Blocks are space station decks, the tower stands on a moon base, and other ships pass behind it. Perfect landings send out a ring of light. Cut-off pieces tumble. This only changes how things look: `src/lib/space-scene.ts` has no say in where blocks land or what they score.
9. **On-screen text.** "Wind" now reads "Solar wind" and its direction sits at the top right. The streak has a row of eight lights. The title and "Tap to start" are page text, so they fit every screen. The score hides on the start screen and once the game-over panel shows it.
10. **Reduced motion** also turns off passing ships, twinkling stars, light rings and tumbling.

### Values worth a look

No values were changed. One you may want to adjust yourself:

- `windPow: 0.01` moves a block by about 12 pixels over a whole gust on a 390-pixel screen. Players see "Solar wind, blowing right" but will hardly feel it. Something around 0.04 would be noticeable without being unfair.

## Code

| Path                                        | What it does                                                    |
| ------------------------------------------- | --------------------------------------------------------------- |
| `src/components/stack-streak.tsx`           | The game, as one component.                                     |
| `src/lib/space-scene.ts`                    | The sky, ships, launch pad and look of a block.                 |
| `src/components/game-over-panel.tsx`        | Score, share button and play again.                             |
| `src/components/daily-challenge.tsx`        | Connects the game to the name prompt, score sending and board.  |
| `src/components/leaderboard.tsx`            | Today's top 20, with the finished run highlighted.              |
| `src/components/name-prompt.tsx`            | Asks once for an optional name. It is saved on the device only. |
| `src/lib/daily.ts`                          | UTC date, date seed and `mulberry32`, with tests beside it.     |
| `src/lib/scores.ts`                         | Sends a score and reads the top 20.                             |
| `drizzle/migrations/0000_create_scores.sql` | The database migration: table, permissions, row-level security. |

## Orbit Oven leaderboard

`orbit_scores` is created by `drizzle/migrations/0001_create_orbit_scores.sql`, already applied. Anyone can submit for today only and read today’s top 20, ordered by score, creation time and id. Players cannot update or delete scores, or forge creation times. Name is optional and asked once on the device. The original `scores` table and stacking code remain unchanged.

## Original Stack Streak scores table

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
