import { Play } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
} from "@/components/ui/dialog";
import * as VisuallyHidden from "@radix-ui/react-visually-hidden";

export function VideoDemoSection() {
  return (
    <section className="video-section relative flex min-h-screen flex-col items-center justify-center bg-cipher-6 px-cipher-5 py-cipher-12">
      <div className="mb-cipher-9 text-center">
        <h2 className="cipher-reveal mb-cipher-4 text-[clamp(2rem,5vw,3.5rem)] leading-cipher-display text-cipher-1">
          <span className="cipher-line-mask">
            <span className="cipher-line-inner block">See it in action</span>
          </span>
        </h2>
        <p className="cipher-fade text-cipher-base text-cipher-2">
          A day in the life of a connected deployment.
        </p>
      </div>

      <Dialog>
        <DialogTrigger asChild>
          <button
            type="button"
            className="video-container cipher-parallax-layer group relative flex h-[70vh] w-full max-w-5xl cursor-pointer items-center justify-center overflow-hidden cipher-shadow-md transition-[color,opacity] duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cipher-2"
            aria-label="Play product demo video"
          >
            <div className="absolute inset-0 bg-[linear-gradient(135deg,var(--color-cipher-1)_0%,var(--color-cipher-2)_100%)] opacity-80" />
            <div className="relative z-10 flex h-cipher-11 w-cipher-11 items-center justify-center rounded-cipher cipher-shadow-md bg-cipher-6/20 transition-transform duration-[650ms] ease-[cubic-bezier(0.625,0.05,0,1)] group-hover:scale-105">
              <Play fill="currentColor" className="ml-1 text-cipher-6" size={32} />
            </div>
            <div className="absolute bottom-cipher-7 left-cipher-7 z-10 text-left text-cipher-6">
              <p className="text-cipher-xs text-cipher-3">Demo</p>
              <h3 className="text-cipher-sm leading-cipher-base">The 24-hour cycle</h3>
            </div>
          </button>
        </DialogTrigger>

        <DialogContent className="max-w-6xl border-none bg-cipher-1 p-0 text-cipher-6 sm:max-w-[90vw]">
          <VisuallyHidden.Root>
            <DialogTitle>Cipher Digital product demo</DialogTitle>
          </VisuallyHidden.Root>
          <div className="aspect-video w-full overflow-hidden rounded-cipher">
            <iframe
              width="100%"
              height="100%"
              src="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1"
              title="Demo"
              allow="autoplay; encrypted-media"
              className="h-full w-full"
            />
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
