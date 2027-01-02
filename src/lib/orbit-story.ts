import { createCourse, STAGES, type Level, type Stage, type TwistId } from "./orbit-course";
import { playCourse } from "./orbit-game";

export const STORY_STAGES = 100;
export const CHAPTER_SIZE = 10;
export interface Chapter {
  name: string;
  place: string;
  opening: string;
  /** One line for each of its ten stages. */
  beats: string[];
  /** A place with rules of its own: low gravity, or icing on every cake. */
  twist?: TwistId;
}
/** A fixed story, not generated text. Later chapters steadily raise the stakes. */
export const CHAPTERS: Chapter[] = [
  {
    name: "A batch gone sideways",
    place: "Strawberry orbit",
    opening:
      "Orbit Oven feeds a galaxy of little worlds. Today its giant oven, the Toastmaster, has sneezed sparks, scattered the golden recipes and sent the breakfast bots rogue. You have a whisk, a spacesuit and absolutely no time for burnt croissants.",
    beats: [
      "The first cakes are still warm. Follow the pastry trail.",
      "A drone has mistaken you for a delivery. Show it your boots.",
      "Light a frosting candle. Even a chef needs a safe place to land.",
      "One wafer looks a little different. Someone has hidden a pantry.",
      "The lollipop melts quickly. Make every sweet shot count.",
      "Two jumps, one very tall cake. Mind the icing.",
      "The breakfast crew is definitely not following the recipe.",
      "Find the cards above the strawberry clouds.",
      "The ovens here are getting hotter. Something is wrong upstream.",
      "A little Toastmaster blocks the route. Cool it down and send the first recipes home.",
    ],
  },
  {
    name: "The missing deliveries",
    place: "Honeycomb harbour",
    opening:
      "The strawberry kitchens are safe, but the honey freighters have stopped arriving. Every dock is stacked with undelivered breakfast. Find out what has jammed the harbour before the whole galaxy skips a meal.",
    beats: [
      "Honey cakes drift where ships should be.",
      "The dock drones refuse to let anyone unload.",
      "Candles mark the crews' old supply stops.",
      "Someone left crumbs pointing to a sealed pantry.",
      "A sticky bridge is the only way across the freight lane.",
      "Macaron saucers are circling the missing cargo.",
      "The recipe cards carry the harbour's shipping stamps.",
      "You can see the first freighter, but no one is aboard.",
      "Its oven is still running. The fuel gauge is almost empty.",
      "Shut down the dock's overheated Toastmaster so the deliveries can move.",
    ],
  },
  {
    name: "A bitter message",
    place: "Cocoa belt",
    opening:
      "A rescued freighter carries a damaged message: the Toastmaster did not simply malfunction. Something in the cocoa belt has been telling every oven to burn hotter. Follow that signal through the asteroid bakeries.",
    beats: [
      "Dark cocoa rocks hide the old relay stations.",
      "The signal makes the drones charge without stopping.",
      "A candle still burns outside an abandoned kitchen.",
      "Behind an unusual wafer, a pantry holds the crew's last supplies.",
      "The first relay repeats the same instruction: more heat.",
      "Climb above the dust to trace where the message comes from.",
      "These recipe cards have been overwritten with furnace settings.",
      "One relay is trying to send a warning instead.",
      "It points to the caramel transit line.",
      "Break the relay oven's grip and carry its warning onward.",
    ],
  },
  {
    name: "The long way home",
    place: "Caramel crossings",
    opening:
      "The caramel bridges connect worlds that cannot grow their own food. If the ovens keep overheating, those worlds will go hungry first. The mission is no longer just a bakery repair: someone is depending on every delivery.",
    beats: [
      "The first bridge has started to soften under the heat.",
      "A supply capsule is stranded above the crossing.",
      "Keep the candles lit. Crews are following your route.",
      "A sheltered pantry is the last stop before the broken bridges.",
      "Crumbly wafers cannot hold for long. Keep moving.",
      "The saucers guard a delivery meant for the outer worlds.",
      "A recipe card tells you how to keep the caramel stable.",
      "The far bridge is losing its supports.",
      "There is only one safe route left to the transit kitchen.",
      "Cool its Toastmaster before the last crossing melts.",
    ],
  },
  {
    name: "The quiet kitchens",
    place: "Moon-milk district",
    twist: "floaty",
    opening:
      "The district is silent. Its bakers evacuated when their ovens stopped obeying them. You find notes in the empty pantries: an ancient heat regulator beneath Orbit Oven is sending the commands. The recipes may be the only way to reset it.",
    beats: [
      "No breakfast bell rings over these pale cakes.",
      "The bots patrol kitchens with no one left to serve.",
      "Light a candle so the evacuees know the route is open.",
      "A pantry has been sealed to protect the last ingredients.",
      "The notes mention a regulator older than the bakery itself.",
      "The golden cards contain more than recipes: they are calibration records.",
      "Climb the cooling towers to collect the missing settings.",
      "A warning says the regulator thinks the galaxy is freezing.",
      "Its solution is to heat every oven at once.",
      "Stop the district oven and recover the first reset sequence.",
    ],
  },
  {
    name: "Under the sugar storm",
    place: "Sprinkle frontier",
    opening:
      "You cross the frontier to find the regulator's original recipe. Sugar storms have cut off the settlements. Each oven you cool buys them time, but the central furnace is still growing hotter. Your little mission now carries the hope of whole kitchens.",
    beats: [
      "Sprinkles hide the next landing. Trust your double jump.",
      "The frontier's supply drones have turned against their own routes.",
      "A candle is a promise that someone can get through.",
      "Strange frosting marks a shelter stocked for a long storm.",
      "The reset sequence is missing its cooling instructions.",
      "An old baker hid the card high above the storm line.",
      "The storms are getting stronger as the central oven heats.",
      "There is a narrow passage between the patrols.",
      "Reach the frontier kitchen before its cooling tanks fail.",
      "The Toastmaster holds the next part of the reset. Recover it.",
    ],
  },
  {
    name: "A recipe for repair",
    place: "Clockwork bakery",
    opening:
      "The original bakers left a clockwork workshop for moments like this. Its machines are damaged, not evil. The golden cards show how to repair them, but the regulator's signal keeps drowning out your commands. Reach the workshop's transmitter.",
    beats: [
      "The workshop cakes ride old cooling lifts.",
      "Every bot is caught between two conflicting instructions.",
      "Light the repair crews' candles as you pass.",
      "A hidden pantry stores the parts the crews could not carry.",
      "The first transmitter is buried beneath broken wafer decks.",
      "Find the card that restores its listening channel.",
      "The signal weakens for a moment. A drone almost stands down.",
      "The central regulator immediately overrides it.",
      "You need the workshop's larger transmitter to be heard.",
      "Cool the workshop Toastmaster and send the first repair message.",
    ],
  },
  {
    name: "The failing cold chain",
    place: "Frozen fondant",
    twist: "glaze",
    opening:
      "The repair message has reached the outer kitchens, but their chillers are failing. You must cross the frozen supply chain and bring its cooling recipe back. Without it, restarting the central regulator would only delay the disaster.",
    beats: [
      "Icing sheets are the last cold path between the stores.",
      "A warm pulse from the central oven cracks the fondant.",
      "Candles guide the supply teams through the cold haze.",
      "An oddly warm wafer hides an emergency pantry.",
      "The cooling card is split across the high storage routes.",
      "Watch the moving decks above the failing chillers.",
      "The last supplies are being moved to the inner worlds.",
      "The chain cannot take another heat surge.",
      "Reach the cold room's controls before they shut down.",
      "Recover the cooling recipe from its guardian oven.",
    ],
  },
  {
    name: "Into the oven's shadow",
    place: "Ember approaches",
    opening:
      "The repaired kitchens are feeding the evacuees. Now you take the complete reset toward Orbit Oven. The sky glows with waste heat and the regulator's defenses are waking. Every candle you leave behind is a route for the crews who will follow.",
    beats: [
      "The cakes here have been baked far too long.",
      "The defense drones guard the road to the central furnace.",
      "Light the candle. You are not the last one through.",
      "A hidden pantry keeps the repair crews' final supplies safe.",
      "The recipe cards must survive the heat ahead.",
      "The upper route skirts the furnace exhaust.",
      "The regulator has noticed your repair signal.",
      "Its last defense wave blocks the cooling corridor.",
      "The doors to Orbit Oven are just beyond the next cake.",
      "Cool the approach Toastmaster and open the way inside.",
    ],
  },
  {
    name: "The last warm light",
    place: "Heart of Orbit Oven",
    opening:
      "Inside the bakery, the regulator is still trying to protect a galaxy it no longer understands. It cannot hear the bakers. Carry their complete recipe to the Toastmaster, cool the furnace and give the kitchens their voices back.",
    beats: [
      "The first furnace decks tremble under your boots.",
      "The defense bots are running on the regulator's last reserve.",
      "Light a candle for the crew waiting beyond the doors.",
      "One quiet pantry holds a final batch made before the evacuation.",
      "The cooling route climbs above the heart of the furnace.",
      "Every recipe card is a piece of the reset the bakers entrusted to you.",
      "The regulator is overheating its own controls.",
      "You can hear the kitchens answering your signal.",
      "One last crossing. Keep the repair recipe safe.",
      "The final Toastmaster stands between you and the reset. Finish the mission.",
    ],
  },
];
export const STORY_ENDING =
  "The furnace quiets. Across the galaxy, breakfast bots stop charging and start delivering. The bakers return to their kitchens, following the candles you left burning. Orbit Oven is warm again—not too hot, not too cold. The first batch is for everyone who waited. You take off your helmet, dust flour from your sleeves and finally sit down for breakfast.";
export const chapterOf = (stage: number) => Math.min(9, Math.max(0, Math.floor((stage - 1) / 10)));
export function storyStage(stage: number) {
  const n = Math.min(100, Math.max(1, Math.floor(stage)));
  const chapter = CHAPTERS[chapterOf(n)]!;
  const index = (n - 1) % CHAPTER_SIZE;
  return {
    chapter,
    chapterNumber: chapterOf(n) + 1,
    name: `${chapter.place} · ${index + 1}`,
    brief: chapter.beats[index]!,
    boss: index === 9,
    number: n,
  };
}
/** Scale within a chapter and between chapters, without piling up hundreds of enemies. */
export function storyPlan(stage: number): Stage {
  const c = chapterOf(stage),
    part = (stage - 1) % 10;
  const rank = (c * 10 + part) / 99;
  const base = STAGES[Math.min(4, Math.floor(rank * 5))]!;
  const info = storyStage(stage);
  return {
    ...base,
    name: info.name,
    brief: info.brief,
    decks: 9 + Math.floor(rank * 5),
    gap: 58 + Math.round(rank * 36),
    floats: 1 + Math.floor(rank * 2),
    bridges: 1 + Math.floor(rank * 2),
    droneSpeed: 42 + rank * 48,
    toastSpeed: 75 + rank * 75,
    saucerSpeed: 88 + rank * 80,
    waves: base.waves.map((w) => ({ ...w })),
  };
}
/** Every story stage starts afresh, with full hearts and no points. */
export function newStoryGame(stage: number, level: Level) {
  const n = storyStage(stage).number;
  const { name, boss, chapter } = storyStage(n);
  const { twist } = chapter;
  const plan = { plan: storyPlan(n), boss };
  const course = createCourse("2026-12-31", n, twist ?? "bouncy", level, plan);
  const g = playCourse(course, {
    day: "",
    twist: twist ?? null,
    level,
    stage: n,
    stages: STORY_STAGES,
  });
  g.event = name;
  return g;
}
/** The furthest stage that is open after finishing one. 101 means the story is complete. */
export function advanceStory(completed: number, unlocked: number) {
  return completed <= unlocked ? Math.max(unlocked, Math.min(101, completed + 1)) : unlocked;
}
export interface StorySave {
  easy: number;
  medium: number;
  hard: number;
}
export const FRESH_STORY: StorySave = { easy: 1, medium: 1, hard: 1 };
