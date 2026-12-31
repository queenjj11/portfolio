"use client";

import { useEffect, useRef, useState } from "react";
import { nav, person } from "@/content/site";
import { useSailing } from "@/components/game/state";
import { toggleLights, useLights } from "@/lib/room";

/**
 * What the bar is over. Every stretch of the page says so with `data-bar`, and
 * the bar takes its colours from that. `bare` means nothing needs fading out behind it.
 */
function under() {
  let tone = "room", bare = false, depth = 0;
  document.querySelectorAll<HTMLElement>("[data-bar]").forEach((el) => {
    const r = el.getBoundingClientRect();
    // Skills opens like an iris, so it only counts once it reaches the edges.
    if (r.top > 32 || r.bottom <= 32 || (el.style.clipPath && el.style.clipPath !== "none")) return;
    tone = el.dataset.bar!;
    depth = 0;
    // How far through a pinned section we are. The film never runs under the menu.
    const gone = -r.top / Math.max(1, r.height - innerHeight);
    bare = tone === "deep" && r.top <= 0 && r.bottom >= innerHeight;
    if (el.id === "river") bare = r.top > -24;
    // Clear sky until the wave reaches the menu, then the colour of the water.
    if (el.id === "tide") {
      bare = r.top > -24 || (gone > 0 && gone < 0.45);
      depth = Math.round(100 * Math.min(1, Math.max(0, (gone - 0.5) / 0.35))) / 100;
    }
    // The name stays put until it has been in the developer too long and goes dark.
    if (tone === "print") {
      bare = -r.top / r.height < 0.36;
      tone = bare ? "flood" : "room";
    }
    // GitHub starts in shallow water and gets deeper.
    if (tone === "water") depth = Math.round(100 * Math.min(1, (-r.top / innerHeight) * 0.55)) / 100;
  });
  return { tone, bare, depth };
}

export function Nav() {
  const lights = useLights();
  const sailing = useSailing();
  const menu = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState("");
  const [bar, setBar] = useState({ hidden: false, named: false, tone: "flood", bare: true, depth: 0 });

  useEffect(() => {
    let last = scrollY;
    const river = document.getElementById("river");
    const onScroll = () => {
      const r = river?.getBoundingClientRect();
      // Over the river the bar stays put.
      const named = !r || r.bottom < innerHeight * 0.1, stays = !named && r.top <= 32;
      const at = under(), moved = Math.abs(scrollY - last) > 6;
      const down = scrollY > last;
      setBar((b) => {
        const next = { hidden: stays ? false : moved ? down : b.hidden, named, ...at };
        return (Object.keys(next) as (keyof typeof next)[]).every((k) => next[k] === b[k]) ? b : next;
      });
      if (moved || stays) last = scrollY;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setCurrent(e.target.id)),
      { rootMargin: "-45% 0px -50%" },
    );
    document.querySelectorAll("main > section[id]").forEach((s) => io.observe(s));
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      io.disconnect();
    };
  }, []);

  const lightSwitch = (
    <button type="button" onClick={toggleLights} className="flex min-h-11 items-center gap-2 font-semibold">
      <span
        aria-hidden
        className={`size-3.5 rounded-full transition-all duration-300 ${lights ? "bg-current" : "bg-lamp shadow-[0_0_14px_3px_var(--lamp)]"}`}
      />
      Turn lights {lights ? "off" : "on"}
    </button>
  );

  // The corner name waits until the big one and the introduction have gone by.
  return (
    <header
      data-tone={bar.tone}
      data-bare={bar.bare || undefined}
      style={{ "--depth": bar.depth } as React.CSSProperties}
      className={`bar fixed inset-x-0 top-0 z-40 transition-[translate,color,visibility] duration-300 focus-within:translate-y-0 ${bar.hidden || sailing ? "-translate-y-[125%]" : ""} ${sailing ? "invisible" : ""}`}
    >
      <a href="#main" className="absolute -top-20 left-4 z-10 bg-beam px-4 py-3 text-on-beam focus:top-2">Skip to content</a>
      <div className="gutter flex h-16 items-center justify-between gap-6 text-base">
        <a href="#top" className={`font-display text-lg font-extrabold tracking-tight transition-[opacity,visibility] duration-300 ${bar.named ? "" : "invisible opacity-0"}`}>{person.name}</a>
        <nav aria-label="Sections" className="hidden xl:block">
          <ul className="flex gap-6">
            {nav.map((n) => (
              <li key={n.id}>
                <a
                  href={`#${n.id}`}
                  aria-current={current === n.id ? "true" : undefined}
                  className="flex min-h-11 items-center decoration-2 underline-offset-8 hover:underline aria-[current]:underline"
                >
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-6">
          {lightSwitch}
          <button type="button" className="min-h-11 font-semibold xl:hidden" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
            Menu
          </button>
        </div>
      </div>

      <dialog
        ref={menu}
        aria-label="Menu"
        data-lenis-prevent
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-flood text-on-flood backdrop:bg-transparent"
      >
        <div className="gutter flex h-16 items-center justify-end">
          <button type="button" className="min-h-11 font-semibold" onClick={() => menu.current?.close()}>Close</button>
        </div>
        <ul className="gutter flex flex-col">
          {nav.map((n) => (
            <li key={n.id}>
              <a
                href={`#${n.id}`}
                onClick={() => menu.current?.close()}
                className="display block py-1.5 text-[clamp(1.9rem,min(10.5vw,8.6vh),5rem)] transition-[font-stretch] duration-300 [font-stretch:80%] hover:[font-stretch:140%] focus-visible:[font-stretch:140%]"
              >
                {n.label}
              </a>
            </li>
          ))}
        </ul>
      </dialog>
    </header>
  );
}
