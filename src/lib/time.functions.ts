import { createServerFn } from "@tanstack/react-start";

/** The server's clock, so a phone with the wrong date still gets today's course. */
export const getServerTime = createServerFn({ method: "GET" }).handler(async () => Date.now());
