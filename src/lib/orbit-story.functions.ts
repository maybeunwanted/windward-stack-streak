import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const getStorySave = createServerFn({ method: "POST" }).handler(async () => {
  const { readStorySave } = await import("./orbit-story.server");
  return readStorySave();
});
export const saveStoryStage = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        level: z.enum(["easy", "medium", "hard"]),
        stage: z.number().int().min(1).max(100),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { completeStoryStage } = await import("./orbit-story.server");
    return completeStoryStage(data.level, data.stage);
  });
