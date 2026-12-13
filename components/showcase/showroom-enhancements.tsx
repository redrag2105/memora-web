"use client";

import { useRef, useState } from "react";
import { getImageProps } from "next/image";
import { ArrowUpRight } from "lucide-react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import type { PublishedExhibition } from "@/server/catalog/published-showroom";
import styles from "./showroom.module.css";

export function ShowroomExhibition({ exhibition, featured }: { exhibition: PublishedExhibition; featured: boolean }) {
  const { href, name, description, tone, image, mobile, detail, alt } = exhibition;
  const [failedImage, setFailedImage] = useState<string>();
  const [decoded, setDecoded] = useState("");
  const detailRequest = useRef<string>(null);
  const failed = Boolean(image && image === failedImage);
  const artwork = image && getImageProps({
    src: image, alt: alt ?? "", fill: true,
    sizes: featured ? "(max-width: 760px) 90vw, (max-width: 1700px) 54vw, 820px" : "(max-width: 760px) 90vw, 40vw",
  }).props;
  const phone = mobile && getImageProps({ src: mobile, alt: "", fill: true, sizes: "90vw" }).props;
  function prepareDetail() {
    if (!detail || detailRequest.current === detail || window.matchMedia(reducedMotionQuery).matches) return;
    detailRequest.current = detail;
    const source = new window.Image();
    source.src = detail;
    void source.decode().then(() => {
      if (detailRequest.current === detail) setDecoded(detail);
    }, () => {
      if (detailRequest.current === detail) detailRequest.current = null;
    });
  }

  return (
    <StorefrontLink className={styles.exhibition} href={href} data-tone={tone} data-featured={featured || undefined}
      aria-label={"Explore " + name} onPointerEnter={(event) => {
        if (event.pointerType === "mouse") prepareDetail();
      }} onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) prepareDetail();
      }}>
      <div className={styles.art} data-showroom-art>
        <div className={styles.artwork} data-showroom-image>
          {artwork && !failed ? <picture>
            {phone && <source media="(max-width: 760px)" srcSet={phone.srcSet} sizes={phone.sizes} />}
            <img {...artwork} alt={alt ?? ""} onError={() => setFailedImage(image)} />
          </picture> : <span className={styles.artFallback} aria-hidden="true" />}
          {detail && decoded === detail && !failed && <span data-showroom-detail className={styles.detail}
            aria-hidden="true" style={{ backgroundImage: "url(" + detail + ")" }} />}
        </div>
      </div>
      <div className={styles.label}>
        <div><h3>{name}</h3>{description && <p>{description}</p>}</div>
        <ArrowUpRight size={20} aria-hidden />
      </div>
    </StorefrontLink>
  );
}

export function ShowroomMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const gallery = marker.current?.closest<HTMLElement>("[data-showroom-gallery]");
    if (!gallery) return;
    const frames = Array.from(gallery.querySelectorAll<HTMLElement>("[data-showroom-art]"));
    const media = gsap.matchMedia();
    media.add({ motion: "(prefers-reduced-motion: no-preference)", fine: "(min-width: 761px) and (pointer: fine)" },
      ({ conditions }) => {
      if (!conditions?.motion) return;
      const { fine } = conditions;
      frames.forEach((art, index) => {
        const image = art.querySelector("[data-showroom-image]");
        const owner = art.parentElement;
        if (!image || !owner) return;
        const direction = index % 3;
        const masks = fine ? ["inset(3% 0% 15% 0%)", "inset(0% 0% 0% 17%)", "inset(14% 0% 0% 0%)"]
          : ["inset(0% 0% 8% 0%)", "inset(0% 0% 0% 7%)", "inset(6% 0% 0% 0%)"];
        const timeline = gsap.timeline({ scrollTrigger: {
          id: "memora-showroom-exhibit-" + index,
          trigger: owner, start: "top 96%", end: "top " + (fine ? [61, 55, 51][direction] : 75) + "%",
          scrub: true,
        } });
        timeline.fromTo(image, { clipPath: masks[direction], y: fine ? [10, 6, -7][direction] : 0 },
          { clipPath: "inset(0%)", y: 0, ease: "none", clearProps: "clipPath,transform" });
      });
    });
    return () => media.revert();
  }, { scope: marker });
  return <span ref={marker} hidden />;
}
