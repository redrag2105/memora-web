"use client";
import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AssemblyModels } from "./assembly-models";
import {
  bindJourney,
  stages,
  promptText,
  type Journey,
} from "./journey-motion";
import styles from "./journey.module.css";

const load = () => import("./journey-stage");
const Stage = lazy(load);
class Boundary extends Component<
  { onFailure: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function RingJourney() {
  const root = useRef<HTMLElement>(null);
  const [motion] = useState<Journey>(() => ({
    t: 0,
    drag: { x: 0, y: 0 },
  }));
  const [models, setModels] = useState<AssemblyModels>();
  const ready = useCallback(() => {
    if (root.current && motion.invalidate) {
      root.current.dataset.live = "";
    }
  }, [motion]);
  const failed = useCallback(() => {
    if (root.current) delete root.current.dataset.live;

    setModels(undefined);
  }, []);
  useEffect(() => {
    const node = root.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    function start() {
      if (media.matches) return;
      const stop = bindJourney(node, motion);
      const controller = new AbortController();
      let current: AssemblyModels | undefined;
      let started = false;
      function loadStage() {
        if (started || controller.signal.aborted || !window.WebGL2RenderingContext) return;
        started = true;
        load()
          .then((module) => {
            controller.signal.throwIfAborted();
            return Promise.all([
              module.prepareAssembly(controller.signal, true),
              document.fonts
                .load('italic 500 56px "Memora Newsreader"', "Always")
                .catch(() => []),
            ]).then(([models]) => models);
          })
          .then((data) => {
            if (controller.signal.aborted) {
              data.dispose();
              return;
            }
            current = data;
            setModels(data);
          })
          .catch(() => {
            if (!controller.signal.aborted) failed();
          });
      }
      const observer = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { observer?.disconnect(); loadStage(); } }, { rootMargin: "800px 0px" });
      if (observer) observer.observe(node);
      else loadStage();
      return () => {
        observer?.disconnect();
        controller.abort();
        stop();
        current?.dispose();
        delete node.dataset.live;
      };
    }
    let cleanup = start();
    function change() {
      cleanup?.();
      failed();
      node
        .querySelectorAll("[data-part][style]")
        .forEach((el) => el.removeAttribute("style"));
      node.querySelector('[data-part="prompt"]')!.textContent = promptText;
      cleanup = start();
    }
    media.addEventListener("change", change);
    return () => {
      media.removeEventListener("change", change);
      cleanup?.();
    };
  }, [failed, motion]);
  return (
    <section
      ref={root}
      className={styles.journey}
      data-ring-journey=""
      data-curtain-incoming=""
      data-curtain-readiness="poster"
      aria-labelledby="engraving-title"
    >
      <h2 className="sr-only" id="engraving-title">
        How your ring is made
      </h2>
      <div data-part="sky"></div>
      <div data-part="veil"></div>
      <div data-part="collection-tone" aria-hidden="true" />
      <div data-part="hem">
        <div data-part="blue"></div>
      </div>
      <header>
        <span>MEMORA</span>
        <button data-part="play">Play ↗</button>
      </header>
      <article data-part="portal">
        <h3>
          Or choose
          <br /> <i>sound.</i>
        </h3>
      </article>
      <div
        data-part="stage"
        tabIndex={0}
        aria-label="Ring study. Drag or use left and right arrows to rotate. Double-click or press Escape to reset."
      >
        <div data-part="poster" data-frame="0" />
        {models && (
          <Boundary onFailure={failed}>
            <Suspense fallback={null}>
              <Stage
                models={models}
                motion={motion}
                ready={ready}
                failed={failed}
              />
            </Suspense>
          </Boundary>
        )}
      </div>
      <div data-part="film">
        <article data-part="idea">
          <small>AI shape prompt · Example</small>
          <h3>
            Describe <i>your ring.</i>
          </h3>
          <div className={styles.promptField}>
            <span className={styles.promptMeasure}>{promptText}</span>
            <span data-part="prompt" aria-hidden="true">
              {promptText}
            </span>
          </div>
        </article>
        <article data-part="form">
          <small>01 &nbsp; The silhouette</small>
          <h3>
            Review the <br />
            <i>shape.</i>
          </h3>
          <p>Rotate the 3D model to see the band from every angle.</p>
        </article>
        <article data-part="stone">
          <small>02 &nbsp; The setting</small>
          <h3>
            Add a <br />
            <i>gemstone.</i>
          </h3>
          <p>Choose a stone and where to place it.</p>
        </article>
        <article data-part="touch">
          <small>03 &nbsp; Fingerprint</small>
          <h3>
            Engrave a <br />
            <i>fingerprint.</i>
          </h3>
          <p>See how a sample print looks on the ring.</p>
        </article>
        <article data-part="voice">
          <small>04 &nbsp; SoundWave</small>
          <h3>
            Engrave a <br />
            <i>soundwave.</i>
          </h3>
          <p>Turn a short recording into a pattern on the band.</p>
        </article>
        <article data-part="text">
          <small>05 &nbsp; Text</small>
          <h3>
            Add a <br />
            <i>message.</i>
          </h3>
          <p>You can also choose a name, a date or a short message.</p>
        </article>
        <article data-part="pack">
          <small>06 &nbsp; Packaging</small>
          <h3>
            Protective <br />
            <i>packaging.</i>
          </h3>
          <p>We secure your finished ring in its box.</p>
        </article>
        <article data-part="ship">
          <small>07 &nbsp; Delivery</small>
          <h3>
            Ready for <i>delivery.</i>
          </h3>
          <p>We hand the boxed ring to the delivery team.</p>
        </article>
      </div>
      <footer>
        <span data-part="cue">Scroll to begin ↓</span>
        <nav aria-label="Ring journey" data-part="nav">
          <div data-part="rule"></div>
          {stages.map(([name]) => (
            <button type="button" key={name}>
              {name}
            </button>
          ))}
        </nav>
      </footer>
    </section>
  );
}
