"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";

const VIDEO_SRC =
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4";

const POSTER_SRC =
  "https://images.unsplash.com/photo-1515562141207-5a88fb0661c2?q=80&w=2940&auto=format&fit=crop";

export function VideoDemoSection() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            videoRef.current?.play().catch(() => {});
            setIsPlaying(true);
          } else {
            setIsVisible(false);
            videoRef.current?.pause();
            setIsPlaying(false);
          }
        });
      },
      {
        threshold: 0.5,
        rootMargin: "0px 0px -100px 0px",
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  return (
    <section
      ref={sectionRef}
      className="video-section relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-bioring-ivory to-bioring-champagne/20"
    >
      <div className="video-header mb-12 text-center">
        <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-bioring-gold uppercase">
          Project Story
        </p>
        <h2 className="reveal-text mb-4 font-serif text-4xl font-bold text-bioring-ink md:text-5xl">
          See BioRing in Action
        </h2>
        <p className="mx-auto max-w-lg text-bioring-muted">
          From biometric engraving to digital memories — experience the journey
          behind every personalized ring.
        </p>
      </div>

      <div className="video-container group relative mx-auto w-[90%] overflow-hidden bg-black shadow-2xl">
        <div className="relative h-full w-full">
          <video
            ref={videoRef}
            className="h-full w-full cursor-pointer object-cover"
            playsInline
            muted={isMuted}
            loop
            preload="metadata"
            poster={POSTER_SRC}
            onClick={togglePlay}
          >
            <source src={VIDEO_SRC} type="video/mp4" />
            Your browser does not support the video tag.
          </video>

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

          <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2">
            <div className="animate-pulse rounded-full bg-black/50 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm">
              Click video to {isPlaying ? "pause" : "play"}
            </div>
          </div>

          <div className="pointer-events-none absolute right-6 bottom-6 left-6 flex items-center justify-between">
            <div className="pointer-events-auto flex items-center gap-4">
              <button
                onClick={togglePlay}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-md transition-all hover:scale-110 hover:bg-white/30"
                aria-label={isPlaying ? "Pause video" : "Play video"}
              >
                {isPlaying ? (
                  <Pause className="text-white" size={24} />
                ) : (
                  <Play className="ml-1 text-white" size={24} />
                )}
              </button>

              <button
                onClick={toggleMute}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 backdrop-blur-md transition-all hover:scale-110 hover:bg-white/30"
                aria-label={isMuted ? "Unmute video" : "Mute video"}
              >
                {isMuted ? (
                  <VolumeX className="text-white" size={20} />
                ) : (
                  <Volume2 className="text-white" size={20} />
                )}
              </button>

              <div className="hidden text-sm font-medium text-white sm:block">
                {isVisible ? "Auto-playing" : "Scroll to play"}
              </div>
            </div>

            <div className="pointer-events-none text-right text-white">
              <p className="text-xs font-bold tracking-widest text-bioring-gold">
                DEMO
              </p>
              <h3 className="text-lg font-bold md:text-2xl">
                Memory · Craft · Wear
              </h3>
            </div>
          </div>

          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative">
                <div className="absolute inset-0 animate-ping rounded-full bg-white/30" />
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white/20 backdrop-blur-md">
                  <Play className="ml-2 text-white" size={32} />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="bg-gradient-to-r from-bioring-charcoal to-bioring-ink p-6">
          <div className="mx-auto max-w-7xl px-2 md:px-6">
            <h4 className="mb-2 text-lg font-bold text-white md:text-xl">
              BioRing — O2O Personalized Jewelry
            </h4>
            <p className="text-sm leading-relaxed text-bioring-champagne/80 md:text-base">
              An AI-assisted platform that turns fingerprints, voice waveforms,
              and hidden messages into rings linked to a secure QR memory
              experience.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-center gap-2 text-sm text-bioring-muted">
        <div
          className={`h-2 w-2 rounded-full ${isVisible ? "animate-pulse bg-bioring-gold" : "bg-bioring-muted/40"}`}
        />
        <span>
          {isVisible
            ? "Video is playing automatically"
            : "Scroll down to auto-play video"}
        </span>
      </div>
    </section>
  );
}
