"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { defaultMemoryCrop, type MemoryLayout } from "@/lib/memory-kit";
import { webArQaTargetPath, webArQaTargets, type WebArQaTarget } from "@/lib/webar-qa-fixtures";
import { MemoryArScanner } from "./memory-ar-scanner";
import { MemoryPoster } from "./memory-poster";
import lens from "./memory-lens.module.css";

const labels = { soundwave: "SoundWave", fingerprint: "Fingerprint" } as const;

export function WebArDemo({ layout }: { layout: MemoryLayout }) {
  const [scan, setScan] = useState(() => ({ fixture: "soundwave" as WebArQaTarget, slow: false, expiresAt: Date.now() + 15 * 60_000 }));
  const [revealed, setRevealed] = useState(false);
  const poster = useRef<HTMLElement>(null);

  function reset(fixture = scan.fixture, slow = scan.slow) {
    setScan({ fixture, slow, expiresAt: Date.now() + 15 * 60_000 });
  }

  useEffect(() => {
    if (revealed && poster.current) {
      poster.current.focus({ preventScroll: true });
      poster.current.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [revealed]);

  return <section aria-labelledby="webar-qa" className="mx-auto max-w-xl rounded-3xl border border-ring-primary/12 bg-white/75 p-5 sm:p-8">
    <h1 id="webar-qa" className="font-serif text-4xl leading-tight sm:text-5xl">WebAR QA</h1>
    <p className="mt-3 text-sm leading-relaxed text-shop-muted">Chọn target, mở ảnh trên laptop hoặc in ra rồi dùng điện thoại quét. Giữ trọn ảnh trong khung và tránh phản chiếu.</p>
    <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Chọn target">
      {webArQaTargets.map((fixture) => <Button key={fixture} type="button" size="customer" variant="customer-secondary"
        className="aria-pressed:bg-ring-primary aria-pressed:text-white" aria-pressed={scan.fixture === fixture}
        onClick={() => { if (scan.fixture !== fixture) reset(fixture); }}>{labels[fixture]}</Button>)}
      <Button asChild size="customer" variant="customer-tertiary">
        <a href={webArQaTargetPath(scan.fixture)} target="_blank" rel="noopener noreferrer">Mở ảnh {labels[scan.fixture]} (PNG)</a>
      </Button>
    </div>
    <label className="my-3 flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" className="size-4 accent-ring-primary" checked={scan.slow}
        onChange={(event) => reset(scan.fixture, event.target.checked)} /> Kéo dài bước chuẩn bị để kiểm tra loading
    </label>
    <div lang="en">
      <MemoryArScanner key={`${scan.fixture}-${scan.expiresAt}`} scan={scan} onReopen={() => reset()} />
    </div>
    <Button type="button" size="customer" variant="customer-secondary" aria-expanded={revealed}
      aria-controls="webar-sample-poster" onClick={() => setRevealed(!revealed)}>
      {revealed ? "Ẩn Digital Memory mẫu" : "Xem Digital Memory mẫu"}
    </Button>
    <section id="webar-sample-poster" hidden={!revealed} ref={poster} tabIndex={-1} aria-label="Memory Poster mẫu"
      className={`mt-4 scroll-mt-4 ${revealed ? lens.reveal : ""}`}>
      {revealed && <>
        <div className="mx-auto max-w-md overflow-hidden rounded-lg border border-ring-primary/15">
          <MemoryPoster layout={layout} data={{ text: { title: "Một chút nắng thương", recipientName: "An",
            message: "Gửi lại một ngày bình yên." }, photos: {} }}
            localPhotos={{ photo_main: { url: "/image/memory-card-01.jpg", crop: defaultMemoryCrop } }} />
        </div>
        <p className="sr-only">Một chút nắng thương. An, gửi lại một ngày bình yên.</p>
      </>}
    </section>
    <details className="mt-5 border-t border-ring-primary/12 pt-3 text-sm text-shop-muted">
      <summary className="min-h-9 w-fit cursor-pointer font-medium text-ring-primary">Kiểm tra camera denied và timeout</summary>
      <p className="mt-2 leading-relaxed">Từ chối quyền camera để thấy trạng thái Camera access denied. Cấp lại quyền trong cài đặt trình duyệt rồi chọn Try again.</p>
      <p className="mt-2 leading-relaxed">Để kiểm tra timeout, hướng camera ra xa target trong 35 giây. Sau đó chọn Try again và quét đúng ảnh.</p>
    </details>
  </section>;
}
