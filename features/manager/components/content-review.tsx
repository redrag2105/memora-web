"use client";

import { memo, useRef, useCallback, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Check,
  X,
  FileText,
  BookOpen,
  Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { gsap, Flip, prefersReducedMotion } from "@/lib/gsap-setup";

// ============================================================================
// TYPES
// ============================================================================
export interface ContentData {
  id: string;
  title: string;
  author: string;
  type: "guide" | "article" | "video";
  status: "pending" | "approved" | "rejected";
  submittedAt: string;
}

// ============================================================================
// TYPE ICON MAP
// ============================================================================
const TYPE_ICONS: Record<ContentData["type"], React.ComponentType<{ className?: string }>> = {
  guide: BookOpen,
  article: FileText,
  video: Video,
};

const TYPE_STYLES: Record<ContentData["type"], string> = {
  guide: "bg-orchid-main/10 text-orchid-deep",
  article: "bg-[#4a795f]/10 text-[#4a795f]",
  video: "bg-clay/15 text-amber-700",
};

// ============================================================================
// CONTENT REVIEW
// ============================================================================
export const ContentReview = memo(function ContentReview({
  content: initialContent,
  onApprove,
  onReject,
  onViewAll,
}: {
  content: ContentData[];
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onViewAll?: () => void;
}) {
  const [items, setItems] = useState(initialContent);
  const listRef = useRef<HTMLDivElement>(null);

  const handleAction = useCallback(
    (id: string, action: "approve" | "reject") => {
      const container = listRef.current;
      if (!container) return;

      const itemEl = container.querySelector(`[data-content-id="${id}"]`);

      if (prefersReducedMotion() || !itemEl) {
        if (action === "approve") onApprove?.(id);
        else onReject?.(id);
        setItems((prev) => prev.filter((c) => c.id !== id));
        return;
      }

      // Capture Flip state before removal
      const state = Flip.getState(container.querySelectorAll(".flip-item"));

      // Animate the item out
      gsap.to(itemEl, {
        opacity: 0,
        x: action === "approve" ? 30 : -30,
        scale: 0.95,
        duration: 0.3,
        ease: "power2.inOut",
        onComplete: () => {
          if (action === "approve") onApprove?.(id);
          else onReject?.(id);
          setItems((prev) => prev.filter((c) => c.id !== id));

          // Animate remaining items into position
          requestAnimationFrame(() => {
            const remaining = container.querySelectorAll(".flip-item");
            if (remaining.length) {
              Flip.from(state, {
                targets: remaining,
                duration: 0.35,
                ease: "power3.out",
                stagger: 0.03,
              });
            }
          });
        },
      });
    },
    [onApprove, onReject]
  );

  const pendingItems = items.filter((c) => c.status === "pending");

  return (
    <Card className="border-ink/[0.04] bg-white/90 backdrop-blur-sm shadow-[0_2px_12px_-4px_rgba(20,40,29,0.06)] rounded-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="font-serif text-lg font-bold text-ink tracking-tight">
              Content Review
            </CardTitle>
            <CardDescription className="text-sm text-ink-light/60">
              {pendingItems.length} items awaiting review
            </CardDescription>
          </div>
          {onViewAll && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onViewAll}
              className="text-orchid-main hover:text-orchid-deep hover:bg-orchid-main/5 rounded-xl gap-1.5 text-xs font-semibold"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div ref={listRef} className="space-y-3">
          {pendingItems.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-ink-light/50">
                All content has been reviewed ✓
              </p>
            </div>
          ) : (
            pendingItems.map((item) => {
              const TypeIcon = TYPE_ICONS[item.type];
              return (
                <div
                  key={item.id}
                  data-content-id={item.id}
                  className="flip-item group flex items-center gap-4 rounded-xl border border-ink/[0.04] bg-paper/50 px-4 py-3.5 transition-colors hover:bg-paper"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      TYPE_STYLES[item.type]
                    )}
                  >
                    <TypeIcon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {item.title}
                    </p>
                    <p className="text-xs text-ink-light/50">
                      {item.author} · {item.submittedAt}
                    </p>
                  </div>

                  <Badge
                    variant="outline"
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase border hidden sm:inline-flex",
                      TYPE_STYLES[item.type]
                    )}
                  >
                    {item.type}
                  </Badge>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleAction(item.id, "approve")}
                      className="h-8 w-8 p-0 rounded-lg text-[#4a795f] hover:bg-[#4a795f]/10 hover:text-[#4a795f]"
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleAction(item.id, "reject")}
                      className="h-8 w-8 p-0 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
});
