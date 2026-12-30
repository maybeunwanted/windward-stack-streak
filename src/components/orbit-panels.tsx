import type { ReactNode } from "react";
import { ArrowRight, Hammer, Play, RotateCcw, Share2, Shirt } from "lucide-react";

import heart from "@/assets/orbit/heart.webp.asset.json";
import card from "@/assets/orbit/recipe_card.webp.asset.json";
import rocket from "@/assets/orbit/rocket.webp.asset.json";
import saucer from "@/assets/orbit/macaron_saucer.webp.asset.json";
import star from "@/assets/orbit/star_pastry.webp.asset.json";
import toast from "@/assets/orbit/burnt_toast.webp.asset.json";
import bossArt from "@/assets/orbit/toastmaster.webp.asset.json";
import { CARDS_PER_STAGE } from "@/lib/orbit-course";

function Tally({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <li>
      <img src={icon} alt="" width={26} height={26} />
      {children}
    </li>
  );
}

/** Between two stages: the points so far and what the next stage brings. */
export function StagePanel({
  stage,
  score,
  lives,
  maxLives,
  cards,
  next,
  onNext,
}: {
  /** The stage just finished. */
  stage: number;
  score: number;
  lives: number;
  maxLives: number;
  /** Recipe cards found in the stage just finished. */
  cards: number;
  next: { name: string; brief: string; boss: boolean };
  onNext: () => void;
}) {
  return (
    <div className="orbit-overlay">
      <div
        className="orbit-card orbit-next"
        tabIndex={-1}
        ref={(card) => card?.focus()}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target === e.currentTarget) onNext();
        }}
      >
        <div className="orbit-finale">
          <span className="orbit-rays" aria-hidden="true" />
          {next.boss ? (
            <img src={bossArt.url} alt="" width={486} height={400} className="orbit-next-toast" />
          ) : (
            <>
              <img src={toast.url} alt="" width={276} height={333} className="orbit-next-toast" />
              {stage > 1 ? (
                <img
                  src={saucer.url}
                  alt=""
                  width={384}
                  height={243}
                  className="orbit-next-saucer"
                />
              ) : null}
            </>
          )}
        </div>
        <h2>Stage {stage} delivered!</h2>
        <ul className="orbit-tally" aria-label="Mission so far">
          <Tally icon={star.url}>{score.toLocaleString("en")} points</Tally>
          <Tally icon={heart.url}>
            {lives < maxLives ? `${lives + 1} hearts, one back` : `${lives} hearts`}
          </Tally>
          <Tally icon={card.url}>
            {cards} of {CARDS_PER_STAGE} recipe cards
          </Tally>
        </ul>
        <p className="orbit-next-brief">
          <strong>
            Stage {stage + 1}: {next.name}
          </strong>
          {next.brief}
        </p>
        <button className="orbit-primary" onClick={onNext}>
          Start stage {stage + 1}
          <ArrowRight size={20} />
        </button>
      </div>
    </div>
  );
}

export function PausePanel({
  stage,
  stages,
  score,
  lives,
  progress,
  portrait,
  onResume,
}: {
  stage: number;
  stages: number;
  score: number;
  lives: number;
  progress: number;
  portrait: string;
  onResume: () => void;
}) {
  return (
    <div className="orbit-overlay">
      <div className="orbit-card orbit-pause">
        <img src={portrait} alt="" width={384} height={640} className="orbit-pause-chef" />
        <h2>Taking a breather</h2>
        <p>
          Stage {stage} of {stages} is paused.
        </p>
        <button className="orbit-primary" onClick={onResume}>
          <Play size={20} fill="currentColor" />
          Keep baking
        </button>
        <ul className="orbit-tally" aria-label="Mission so far">
          <Tally icon={star.url}>{score.toLocaleString("en")} points</Tally>
          <Tally icon={heart.url}>{lives} left</Tally>
          <Tally icon={rocket.url}>{progress}% there</Tally>
        </ul>
      </div>
    </div>
  );
}

export function ResultPanel({
  won,
  stage,
  stages,
  score,
  collected,
  pastries,
  cards,
  unlocked,
  portrait,
  shared,
  built = false,
  onReplay,
  onHome,
  onShare,
  children,
}: {
  won: boolean;
  stage: number;
  stages: number;
  score: number;
  collected: number;
  pastries: number;
  cards: number;
  /** Names of the suits this run unlocked. */
  unlocked: string[];
  portrait: string;
  shared: boolean;
  /** A test of a world from the stage builder, which has no suits and nothing to share. */
  built?: boolean;
  onReplay: () => void;
  onHome: () => void;
  onShare: () => void;
  children: ReactNode;
}) {
  const chef = won ? { width: 291, height: 480 } : { width: 380, height: 420 };
  return (
    <div className="orbit-overlay orbit-result">
      <div className={`orbit-card ${won ? "orbit-card-won" : "orbit-card-missed"}`}>
        <div className="orbit-finale">
          <span className="orbit-rays" aria-hidden="true" />
          {won ? (
            <img src={rocket.url} alt="" width={327} height={420} className="orbit-finale-rocket" />
          ) : null}
          <img
            src={portrait}
            alt=""
            width={chef.width}
            height={chef.height}
            className="orbit-finale-chef"
          />
        </div>
        <h2>{won ? "Mission complete!" : "Next batch, better."}</h2>
        <p className="orbit-result-score">
          {score.toLocaleString("en")}
          <span>points</span>
        </p>
        <ul className="orbit-tally" aria-label="Your run">
          <Tally icon={star.url}>
            {collected} of {pastries} pastries
          </Tally>
          <Tally icon={rocket.url}>
            Stage {stage} of {stages}
          </Tally>
          <Tally icon={card.url}>
            {built
              ? `${cards} recipe cards`
              : `${cards} of ${stages * CARDS_PER_STAGE} recipe cards`}
          </Tally>
        </ul>
        {unlocked.length > 0 ? (
          <p className="orbit-unlocked">New suit unlocked: {unlocked.join(" and ")}!</p>
        ) : null}
        <div className="orbit-result-actions">
          <button className="orbit-primary" onClick={onReplay}>
            <RotateCcw size={18} />
            Bake again
          </button>
          {built ? (
            <button className="orbit-secondary" onClick={onHome}>
              <Hammer size={18} />
              Back to builder
            </button>
          ) : (
            <>
              <button className="orbit-secondary" onClick={onShare}>
                <Share2 size={18} />
                {shared ? "Score copied" : "Share score"}
              </button>
              <button className="orbit-quiet" onClick={onHome}>
                <Shirt size={16} />
                Change suit or difficulty
              </button>
            </>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
