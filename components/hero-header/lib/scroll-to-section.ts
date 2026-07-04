import { ScrollTrigger } from "gsap/ScrollTrigger";
import { scrollToElement } from "@/components/landing/lenis-scroll-bridge";
import { BIORING_FORCE_UNLOCK } from "../hero-config";

const HEADER_OFFSET = 96;

export function scrollToSection(selector: string) {
  const target = document.querySelector(selector);
  if (!target) return;

  window.dispatchEvent(new CustomEvent(BIORING_FORCE_UNLOCK));

  scrollToElement(selector, HEADER_OFFSET);

  window.setTimeout(() => {
    ScrollTrigger.refresh();
  }, 1400);
}
