import type { ReactNode } from "react";
import { ArrowRight, Play, RotateCcw, Share2 } from "lucide-react";

import cheer from "@/assets/orbit/chef_cheer.webp.asset.json";
import hello from "@/assets/orbit/chef_hello.webp.asset.json";
import heart from "@/assets/orbit/heart.webp.asset.json";
import oops from "@/assets/orbit/chef_oops.webp.asset.json";
import rocket from "@/assets/orbit/rocket.webp.asset.json";
import saucer from "@/assets/orbit/macaron_saucer.webp.asset.json";
import star from "@/assets/orbit/star_pastry.webp.asset.json";
import toast from "@/assets/orbit/burnt_toast.webp.asset.json";
import { STAGES } from "@/lib/orbit-game";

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
  onNext,
}: {
  /** The stage just finished. */
  stage: number;
  score: number;
  lives: number;
  onNext: () => void;
}) {
  const next = STAGES[stage];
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
          <img src={toast.url} alt="" width={276} height={333} className="orbit-next-toast" />
          {stage > 1 ? (
            <img src={saucer.url} alt="" width={384} height={243} className="orbit-next-saucer" />
          ) : null}
        </div>
        <h2>Stage {stage} delivered!</h2>
        <ul className="orbit-tally" aria-label="Mission so far">
          <Tally icon={star.url}>{score.toLocaleString("en")} points</Tally>
          <Tally icon={heart.url}>{lives < 3 ? `${lives + 1} hearts, one back` : "3 hearts"}</Tally>
        </ul>
        <p className="orbit-next-brief">
          <strong>
            Stage {stage + 1}: {next?.name}
          </strong>
          {next?.brief}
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
  score,
  lives,
  progress,
  onResume,
}: {
  stage: number;
  score: number;
  lives: number;
  progress: number;
  onResume: () => void;
}) {
  return (
    <div className="orbit-overlay">
      <div className="orbit-card orbit-pause">
        <img src={hello.url} alt="" width={384} height={640} className="orbit-pause-chef" />
        <h2>Taking a breather</h2>
        <p>
          Stage {stage} of {STAGES.length} is paused.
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
  score,
  collected,
  pastries,
  lives,
  shared,
  onReplay,
  onShare,
  children,
}: {
  won: boolean;
  stage: number;
  score: number;
  collected: number;
  pastries: number;
  lives: number;
  shared: boolean;
  onReplay: () => void;
  onShare: () => void;
  children: ReactNode;
}) {
  const chef = won ? { ...cheer, width: 291, height: 480 } : { ...oops, width: 380, height: 420 };
  return (
    <div className="orbit-overlay orbit-result">
      <div className={`orbit-card ${won ? "orbit-card-won" : "orbit-card-missed"}`}>
        <div className="orbit-finale">
          <span className="orbit-rays" aria-hidden="true" />
          {won ? (
            <img src={rocket.url} alt="" width={327} height={420} className="orbit-finale-rocket" />
          ) : null}
          <img
            src={chef.url}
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
            Stage {stage} of {STAGES.length}
          </Tally>
          <Tally icon={heart.url}>{lives} left</Tally>
        </ul>
        <div className="orbit-result-actions">
          <button className="orbit-primary" onClick={onReplay}>
            <RotateCcw size={18} />
            Bake again
          </button>
          <button className="orbit-secondary" onClick={onShare}>
            <Share2 size={18} />
            {shared ? "Score copied" : "Share score"}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
