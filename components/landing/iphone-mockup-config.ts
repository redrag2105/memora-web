/**
 * iPhone Mockup Config — chỉnh kích cỡ điện thoại tại đây
 * ========================================================
 *
 * width / widthSm  → chiều rộng khung (px). Tăng = to hơn đồng đều.
 * aspectRatio      → tỷ lệ màn hình. Tăng mẫu số (20 → 21) = dài hơn.
 *                    Giảm mẫu số = ngắn hơn.
 */

export const IPHONE_MOCKUP = {
  /** Mobile (<640px) */
  width: 380,
  /** sm breakpoint trở lên */
  widthSm: 320,

  /**
   * Tỷ lệ khung iPhone (width / height).
   * iPhone thật ~ 9:19.5. Muốn dài hơn: thử "9 / 21"
   */
  aspectRatio: "10 / 20",

  bezelPadding: 10,

  dynamicIsland: {
    width: 96,
    height: 26,
  },
} as const;
