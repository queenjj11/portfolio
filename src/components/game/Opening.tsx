"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Portrait } from "@/components/start/Portrait";
import { Stage } from "@/components/ui/Stage";
import { person, projects } from "@/content/site";
import { gsap, useGSAP } from "@/lib/motion";
import { FOLDS, jump, metresOf, multiplier, scoreOf } from "./rules";
import type { Phase, River } from "./scene";
import { setSailing } from "./state";

const BEST = "paper-boat-best-2";
const readBest = () => {
  try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; }
};
const create = async (canvas: HTMLCanvasElement) => (await import("./scene")).createRiver(canvas);
const count = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

/**
 * What I do and what I look like, right after my name, in front of a river with a
 * paper boat already under way. Anyone can take over the steering.
 */
export function Opening() {
  const root = useRef<HTMLElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const sail = useRef<HTMLButtonElement>(null);
  const scoreEl = useRef<HTMLSpanElement>(null);
  const flowersEl = useRef<HTMLSpanElement>(null);
  const river = useRef<River | null>(null);
  const [failed, setFailed] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [phase, setPhase] = useState<Phase>("title");
  const [folds, setFolds] = useState(FOLDS);
  const [times, setTimes] = useState(1);
  const [sign, setSign] = useState<{ n: number; title: string; hook: string } | null>(null);
  const [result, setResult] = useState({ score: 0, metres: 0, flowers: 0, best: 0, record: false, passed: 0 });
  const wanted = useRef(false);
  const endedAt = useRef(0), passed = useRef(0);

  const go = useCallback((next: Phase) => {
    if (river.current) river.current.phase = next;
    setPhase(next);
  }, []);

  // The game fills the screen, wherever the page was when it started.
  const settle = () => window.scrollTo({ top: root.current!.getBoundingClientRect().top + scrollY, behavior: "instant" });

  const play = useCallback(() => {
    const r = river.current;
    // Pressed before the river has loaded: it starts as soon as it can.
    if (!r) { wanted.current = true; setWaiting(true); return; }
    // Someone still hammering the jump key should get to see how they did.
    if (r.phase === "over" && performance.now() - endedAt.current < 700) return;
    if (r.phase === "paused") go("playing");
    else {
      r.play();
      passed.current = 0;
      setFolds(FOLDS);
      setTimes(1);
      setSign(null);
      setPhase("playing");
    }
    settle();
    setSailing(true);
    field.current?.focus({ preventScroll: true });
  }, [go]);

  const leave = useCallback(() => {
    const r = river.current;
    if (r?.phase === "over") r.play();
    go("title");
    setSailing(false);
    setSign(null);
  }, [go]);

  // Back to the portrait, with the menu along the top.
  const quit = () => { leave(); settle(); };

  const onReady = useCallback((scene: unknown) => {
    const r = scene as River;
    river.current = r;
    r.tell = (events, g) => {
      for (const e of events) {
        if (e.kind === "over") {
          const score = scoreOf(g), old = readBest(), record = score > old;
          if (record) try { localStorage.setItem(BEST, String(score)); } catch {}
          setResult({ score, metres: metresOf(g), flowers: g.flowers, best: Math.max(score, old), record, passed: passed.current });
          endedAt.current = performance.now();
          go("over");
        } else if (e.kind === "reach") {
          const p = projects[passed.current % projects.length];
          setSign({ n: ++passed.current, title: String(p.title), hook: String(p.hook) });
        }
      }
      setFolds(g.folds);
      setTimes(multiplier(g));
    };
    if (wanted.current) { wanted.current = false; setWaiting(false); play(); }
  }, [go, play]);

  // The counters change every frame, so they bypass React.
  useEffect(() => {
    if (phase !== "playing") return;
    const tick = () => {
      const g = river.current!.game();
      if (scoreEl.current) scoreEl.current.textContent = scoreOf(g).toLocaleString("en");
      if (flowersEl.current) flowersEl.current.textContent = count(g.flowers, "flower", "flowers");
    };
    gsap.ticker.add(tick);
    const away = () => go("paused");
    const hidden = () => { if (document.hidden) away(); };
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [phase, go]);

  // Whatever panel is up, its main button has the keyboard. Leaving gives it back to the button that started it.
  const played = useRef(false);
  useEffect(() => {
    if (phase === "playing") played.current = true;
    else if (phase !== "title") main.current?.focus({ preventScroll: true });
    else if (played.current) sail.current?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => () => setSailing(false), []);

  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const leaving = { trigger: root.current, start: "bottom bottom", end: "bottom 38%", scrub: true };
      gsap.to(".opening-copy", { autoAlpha: 0, y: -70, ease: "none", scrollTrigger: leaving });
    });
  }, { scope: root });

  const held = useRef(new Set<string>());
  const onKey = (e: React.KeyboardEvent) => {
    const r = river.current;
    if (!r || r.phase !== "playing") {
      if (r?.phase === "paused" && e.key === "Escape") { e.preventDefault(); play(); }
      return;
    }
    const g = r.game(), key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const side = key === "ArrowLeft" || key === "a" ? "left" : key === "ArrowRight" || key === "d" ? "right" : "";
    if (side) {
      held.current.add(side);
      g.aim = null;
      g.dir = side === "left" ? -1 : 1;
    } else if (key === "ArrowUp" || key === "w" || key === " ") { if (!e.repeat) jump(g); }
    else if (key === "p" || key === "Escape") { held.current.clear(); g.dir = 0; go("paused"); }
    else return;
    e.preventDefault();
  };
  const onKeyUp = (e: React.KeyboardEvent) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === "ArrowLeft" || key === "a") held.current.delete("left");
    if (key === "ArrowRight" || key === "d") held.current.delete("right");
    const g = river.current?.game();
    if (g) g.dir = held.current.has("left") ? -1 : held.current.has("right") ? 1 : 0;
  };

  // Drag to steer, tap or flick up to jump.
  const finger = useRef<{ x: number; y: number; from: number; moved: boolean; leapt: boolean } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    const r = river.current;
    if (r?.phase !== "playing") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    finger.current = { x: e.clientX, y: e.clientY, from: r.game().x, moved: false, leapt: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const f = finger.current, r = river.current;
    if (!f || r?.phase !== "playing") return;
    const g = r.game(), dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (Math.abs(dx) > 8) f.moved = true;
    if (f.moved) g.aim = f.from + (dx / Math.min(innerWidth, 900)) * 17;
    if (dy < -46 && !f.leapt) { f.leapt = true; jump(g); }
  };
  const onUp = () => {
    const f = finger.current, r = river.current;
    if (f && r?.phase === "playing") {
      if (!f.moved && !f.leapt) jump(r.game());
      r.game().aim = null;
    }
    finger.current = null;
  };

  const playing = phase === "playing", panel = phase === "paused" || phase === "over";
  return (
    <section
      ref={root}
      id="river"
      data-bar="sky"
      aria-label="Introduction"
      onKeyDown={onKey}
      onKeyUp={onKeyUp}
      {...(phase !== "title" && { "data-lenis-prevent": true })}
      className="over-sky relative bg-[#7d3a4c]"
    >
      {/* The river stays put while a longer introduction scrolls over it. */}
      <div className="sticky top-0 h-svh min-h-[20rem] overflow-hidden bg-[url(/sky/dusk.webp)] bg-size-[auto_170%] bg-position-[50%_100%] select-none">
      <div
        ref={field}
        tabIndex={-1}
        role={playing ? "application" : undefined}
        aria-label={playing ? "Paper boat game. Left and right arrows steer, space jumps, P pauses." : undefined}
        className={`absolute inset-0 outline-none ${playing ? "touch-none" : ""}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => { finger.current = null; }}
      >
        <Stage create={create} onReady={onReady} onFail={() => { setFailed(true); setWaiting(false); }} maxDpr={1.4} />
      </div>

      <div aria-hidden className={`sky-shade pointer-events-none absolute inset-0 transition-opacity duration-700 ${phase === "title" ? "" : "opacity-0"}`} />
      <div aria-hidden className={`sky-top pointer-events-none absolute inset-0 transition-opacity duration-700 ${phase === "title" ? "opacity-0" : ""}`} />

      <div className={`gutter pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 pt-4 transition-opacity duration-500 md:pt-6 ${phase === "title" ? "invisible opacity-0" : ""}`}>
        <div className={phase === "over" ? "invisible" : ""}>
          <p className="font-display text-[clamp(2.2rem,5vw,4.4rem)] leading-none font-extrabold tabular-nums"><span className="sr-only">Score </span><span ref={scoreEl}>0</span></p>
          <p className="mt-2 text-lg font-semibold"><span ref={flowersEl}>0 flowers</span>{times > 1 && `, worth ${times}×`}</p>
          <p className="mt-2 flex gap-1.5">
            <span className="sr-only">{folds} of {FOLDS} boats left</span>
            {Array.from({ length: FOLDS }, (_, i) => (
              <svg key={i} aria-hidden viewBox="0 0 32 22" className={`h-5 transition-opacity duration-300 ${i < folds ? "" : "opacity-25"}`}><path d="M0 9l9 11h14l9-11-10 4L16 0l-6 13z" fill="currentColor" /></svg>
            ))}
          </p>
        </div>
        {/* Above the panels, which cover the whole river. */}
        <div className="pointer-events-auto relative z-10 flex gap-5 font-semibold">
          {playing && <button type="button" className="link min-h-11" onClick={() => go("paused")}>Pause</button>}
          <button type="button" className="link min-h-11 shrink-0 whitespace-nowrap" onClick={quit}>Leave the game</button>
        </div>
      </div>

      {playing && !sign && (
        <p className="reach-sign gutter pointer-events-none absolute inset-x-0 bottom-[9svh] text-center text-lg font-semibold">
          <span className="[@media(hover:none)]:hidden">Arrow keys steer, space jumps</span>
          <span className="hidden [@media(hover:none)]:inline">Drag to steer, tap to jump</span>
        </p>
      )}
      {/* Each new stretch of river is named after a project. */}
      {playing && sign && (
        <p key={sign.n} className="reach-sign gutter pointer-events-none absolute inset-x-0 bottom-[8svh] text-center">
          <span className="display block text-[clamp(1.5rem,3.4vw,3rem)]">{sign.title}</span>
          <span className="mt-2 block text-lg font-semibold">{sign.hook}</span>
        </p>
      )}

      {panel && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto p-5 pt-20 md:justify-items-start md:pl-[clamp(1.25rem,7vw,8rem)]">
          <div className="w-full max-w-[31rem] bg-[#b9cc4c] p-6 text-[#220a20] md:p-9">
            {phase === "paused" ? (
              <>
                <h2 className="display text-[clamp(2.4rem,7vw,4rem)]">Paused</h2>
                <p className="mt-4 leading-snug font-medium">Pick up flowers, go round the rocks and jump the logs. A lotus mends the boat, and it only grows on the narrow side of an island.</p>
                <Keys />
              </>
            ) : (
              <>
                <h2 className="display text-[clamp(2.4rem,7vw,4rem)]">{result.record ? "New best" : "Soaked"}</h2>
                <p className="mt-5 font-display text-[clamp(3.4rem,12vw,6.4rem)] leading-[0.85] font-extrabold tracking-[-0.04em] tabular-nums">{result.score.toLocaleString("en")}</p>
                <p className="mt-4 leading-snug font-medium">
                  {count(result.metres, "metre", "metres")} and {count(result.flowers, "flower", "flowers")}.
                  {!result.record && ` Your best is ${result.best.toLocaleString("en")}.`}
                  {result.passed > 0 && ` You sailed past ${count(Math.min(result.passed, projects.length), "of my projects", "of my projects")}.`}
                </p>
              </>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <button ref={main} type="button" onClick={play} className="btn game-go">{phase === "paused" ? "Carry on" : "Sail again"}</button>
              {phase === "over"
                ? <a href="#projects" onClick={leave} className="btn game-back">See the projects</a>
                : <button type="button" onClick={quit} className="btn game-back">Back to the portfolio</button>}
            </div>
          </div>
        </div>
      )}
      </div>

      <div className={`start relative -mt-[max(100svh,20rem)] transition-[opacity,visibility] duration-500 ${phase === "title" ? "" : "invisible opacity-0"}`}>
        <Portrait />
        <div className="opening-copy start-words">
          <p className="display text-balance">{person.pitch}</p>
          <p className="start-note">{person.now}</p>
          {!failed && (
            <button ref={sail} type="button" onClick={play} aria-busy={waiting} className="btn sky-link gap-2.5">
              <svg aria-hidden viewBox="0 0 32 22" className="h-4"><path d="M0 9l9 11h14l9-11-10 4L16 0l-6 13z" fill="currentColor" /></svg>
              {waiting ? "Filling the river" : "Sail the boat"}
            </button>
          )}
        </div>
      </div>
      <p role="status" className="sr-only">{phase === "over" ? `Game over. ${result.score} points.` : ""}</p>
    </section>
  );
}

const Keys = () => (
  <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 leading-snug [@media(hover:none)]:hidden">
    {[["Left, right", "Steer"], ["Space or up", "Jump"], ["P", "Pause"]].map(([k, v]) => (
      <div key={k} className="contents"><dt className="font-bold">{k}</dt><dd>{v}</dd></div>
    ))}
  </dl>
);
