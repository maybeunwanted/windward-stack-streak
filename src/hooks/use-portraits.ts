import { useEffect, useState } from "react";

import cheer from "@/assets/orbit/chef_cheer.webp.asset.json";
import hello from "@/assets/orbit/chef_hello.webp.asset.json";
import oops from "@/assets/orbit/chef_oops.webp.asset.json";
import { dressPortrait } from "@/lib/orbit-art";
import type { LookId } from "@/lib/orbit-progress";

const PORTRAITS = { hello: hello.url, cheer: cheer.url, oops: oops.url };

/** The chef's large pictures in the chosen suit. */
export function usePortraits(look: LookId) {
  const [portraits, setPortraits] = useState(PORTRAITS);
  useEffect(() => {
    let current = true;
    const urls = Object.values(PORTRAITS).map((url) => dressPortrait(url, look));
    void Promise.all(urls).then(([hi = hello.url, yes = cheer.url, no = oops.url]) => {
      if (current) setPortraits({ hello: hi, cheer: yes, oops: no });
    });
    return () => {
      current = false;
    };
  }, [look]);
  return portraits;
}
