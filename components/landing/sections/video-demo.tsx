"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";

export function VideoDemoSection() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sectionRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            if (videoRef.current) {
              videoRef.current.play().catch((e) => {
                console.log("Autoplay prevented:", e);
              });
              setIsPlaying(true);
            }
          } else {
            setIsVisible(false);
            if (videoRef.current) {
              videoRef.current.pause();
              setIsPlaying(false);
            }
          }
        });
      },
      {
        threshold: 0.5, // Khi 50% section hiển thị
        rootMargin: "0px 0px -100px 0px", // Trigger sớm hơn 100px
      },
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => {
      if (sectionRef.current) {
        observer.unobserve(sectionRef.current);
      }
    };
  }, []);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  return (
    <section
      ref={sectionRef}
      className="video-section relative flex min-h-screen flex-col items-center justify-center bg-linear-to-b from-paper to-emerald-50/30"
    >
      <div className="video-header mb-12 text-center">
        <h2 className="reveal-text mb-4 font-serif text-5xl font-bold text-[#4a795f]">
          See it in Action
        </h2>
        <p className="text-ink-light">A day in the life of a smart orchid.</p>
      </div>

      <div className="video-container group relative mx-auto w-[90%] overflow-hidden bg-black shadow-2xl">
        {/* Video Player */}
        <div className="relative h-full w-full">
          <video
            ref={videoRef}
            className="h-full w-full cursor-pointer object-cover"
            playsInline
            muted={isMuted}
            loop
            preload="metadata"
            poster="https://images.unsplash.com/photo-1566808906666-41f2213d2f33?q=80&w=2940&auto=format&fit=crop"
            onClick={togglePlay}
          >
            <source
              src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
              type="video/mp4"
            />
            Your browser does not support the video tag.
          </video>

          {/* Overlay gradient */}
          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent"></div>

          {/* Video Controls */}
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

              <div className="text-sm font-medium text-white">
                {isVisible ? "Auto-playing" : "Scroll to play"}
              </div>
            </div>

            <div className="pointer-events-none text-white">
              <p className="font-bold tracking-widest text-orchid-main">DEMO</p>
              <h3 className="text-2xl font-bold">The 24-Hour Cycle</h3>
            </div>
          </div>

          {/* Play indicator - appears when paused */}
          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative">
                <div className="absolute inset-0 animate-ping rounded-full bg-white/30"></div>
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white/20 backdrop-blur-md">
                  <Play className="ml-2 text-white" size={32} />
                </div>
              </div>
            </div>
          )}

          {/* Click to pause/play hint - fades out after first interaction */}
          <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2">
            <div className="animate-pulse rounded-full bg-black/50 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm">
              Click video to {isPlaying ? "pause" : "play"}
            </div>
          </div>
        </div>

        {/* Video info */}
        <div className="bg-linear-to-r from-black/90 to-gray-900/90 p-6">
          <div className="mx-auto max-w-7xl px-6">
            <h4 className="mb-2 text-xl font-bold text-white">
              Real-time Plant Monitoring Demo
            </h4>
            <p className="text-gray-300">
              Watch how OrchidPal monitors humidity, temperature, and light
              levels throughout a full day cycle. See automatic alerts and
              interventions that keep your orchids thriving.
            </p>
          </div>
        </div>
      </div>

      {/* Auto-play indicator */}
      <div className="mt-8 flex items-center justify-center gap-2 text-sm text-gray-600">
        <div
          className={`h-2 w-2 rounded-full ${isVisible ? "animate-pulse bg-emerald-500" : "bg-gray-400"}`}
        ></div>
        <span>
          {isVisible
            ? "Video is playing automatically"
            : "Scroll down to auto-play video"}
        </span>
      </div>
    </section>
  );
}
