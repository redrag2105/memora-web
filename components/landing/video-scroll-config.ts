/**
 * Video scroll — chỉnh độ “nhạy” cuộn chuột
 * =========================================
 *
 * wheelStepPx   → ~1 notch cuộn chuột (px). Tăng nếu cuộn quá nhanh.
 * expandScrolls → số lần cuộn để video gần full màn hình (mặc định: 2)
 * totalScrolls  → tổng số lần cuộn trong section pin, lần cuộn cuối thoát (mặc định: 3)
 */

export const VIDEO_SCROLL = {
  wheelStepPx: 120,
  expandScrolls: 2,
  totalScrolls: 3,

  /** Kích cỡ gần full sau khi expand xong (2 lần cuộn) */
  expandedWidth: "100vw",
  expandedHeight: "100vh",
  expandedRadius: "0rem",

  /** Kích cỡ ban đầu khi vừa vào section video */
  initialWidth: "96%",
  initialHeight: "78vh",
  initialRadius: "1.5rem",
} as const;

export function getVideoScrollDistances() {
  const expandPx = VIDEO_SCROLL.wheelStepPx * VIDEO_SCROLL.expandScrolls;
  const totalPx = VIDEO_SCROLL.wheelStepPx * VIDEO_SCROLL.totalScrolls;
  const holdPx = totalPx - expandPx;
  return { expandPx, totalPx, holdPx };
}
