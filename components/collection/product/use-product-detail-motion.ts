import type { RefObject } from "react";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import styles from "./preset-product.module.css";

const controls = [
  `.${styles.actions} :is(button, a)`,
  `.${styles.media} button`,
  `.${styles.swatches} button`,
  `.${styles.gemSwatch}`,
  `.${styles.wheel} button`,
].join(", ");

export function useProductDetailMotion(root: RefObject<HTMLElement | null>, amount?: number) {
  useGSAP(() => {
    const page = root.current;
    if (!page) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      let press: gsap.core.Tween | undefined;
      let surface: HTMLElement | undefined;
      let photo: gsap.core.Tween | undefined;
      let image: HTMLImageElement | undefined;

      function release() {
        press?.kill();
        surface?.style.removeProperty("transform");
      }
      function click(event: MouseEvent) {
        const control = event.target instanceof Element ? event.target.closest<HTMLElement>(controls) : null;
        if (!control || control.matches(":disabled, [aria-disabled=true], :has(input:disabled)")) return;
        release();
        surface = control;
        press = gsap.fromTo(control, { scale: 0.98 }, {
          scale: 1, duration: 0.24, ease: "power2.out", clearProps: "transform",
        });
      }
      function revealPhoto(event: Event) {
        const loaded = event.target;
        if (!(loaded instanceof HTMLImageElement) || !loaded.matches(`.${styles.heroPhoto}, .${styles.configuredPhoto}`)) return;
        photo?.kill();
        image?.style.removeProperty("opacity");
        image = loaded;
        photo = gsap.fromTo(loaded, { opacity: 0.72 }, {
          opacity: 1, duration: 0.26, ease: "sine.out", clearProps: "opacity",
        });
      }
      page.addEventListener("click", click, true);
      page.addEventListener("load", revealPhoto, true);
      return () => {
        page.removeEventListener("click", click, true);
        page.removeEventListener("load", revealPhoto, true);
        release();
        photo?.kill();
        image?.style.removeProperty("opacity");
      };
    });
    return () => media.revert();
  }, { scope: root });

  useGSAP(() => {
    if (amount === undefined) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo("[data-pdp-amount]", { opacity: 0.72 }, {
        opacity: 1, duration: 0.24, ease: "sine.out", clearProps: "opacity",
      });
    }, root);
    return () => media.revert();
  }, { scope: root, dependencies: [amount], revertOnUpdate: true });
}
