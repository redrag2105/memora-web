// 1. Single Source of Truth for Colors (Modern UI Palette)
const RGB = {
  cyan: "119;221;231",
  yellow: "255;238;140",
  pink: "255;181;192",
  red: "209;93;93",
  green: "128;239;128",
  black: "0;0;0",
  blue: "52;152;219",
  time_color: "204;202;240",
};

// 2. ANSI Formatting Helpers
const fg = (rgb: string) => `\x1b[38;2;${rgb}m`;
const bg = (rgb: string) => `\x1b[48;2;${rgb}m`;
const reset = "\x1b[0m";
const bold = "\x1b[1m";
const dim = "\x1b[2m";
const italic = "\x1b[3m";

export class BoxLogger {
  private width: number;
  private buffer: string[] = [];

  constructor(
    private endpoint: string,
    private method: string,
  ) {
    // Safely check for terminal width (handles Node/Edge/Browser differences)
    const terminalWidth =
      typeof process !== "undefined" && process.stdout?.columns
        ? process.stdout.columns
        : 80;

    const idealWidth = Math.max(75, endpoint.length + 20);
    // Cap the box width at 100 to maintain stability during terminal resizing
    this.width = Math.min(Math.max(idealWidth, terminalWidth - 2), 100);
  }

  private strip = (str: string) => str.replace(/\x1b\[[0-9;]*m/g, "");

  private badge(
    text: string,
    bgRgb: string,
    fgRgb: string = RGB.black,
  ): string {
    return `${bold}${fg(fgRgb)}${bg(bgRgb)} ${text} ${reset}`;
  }

  // Helper to format current time as [HH:mm:ss]
  private getTimestamp(): string {
    const now = new Date();
    const time = now.toTimeString().split(" ")[0];
    return ` ${bold}${dim}[${italic}${time}${reset}${bold}]${reset} `;
  }

  private getSeparator(
    label: string,
    colorRgb: string,
    type: "top" | "mid" | "bot" = "mid",
    timestamp?: string,
  ): string {
    const visibleLabel = this.strip(label);
    const visibleTS = timestamp ? this.strip(timestamp) : "";
    const caps = { top: ["┏", "┓"], mid: ["┣", "┫"], bot: ["┗", "┛"] };
    const [start, end] = caps[type];

    // 1. BOTTOM BORDER
    if (type === "bot") {
      const barCount = Math.max(0, this.width - visibleLabel.length);
      return `${fg(colorRgb)}${start}${"━".repeat(barCount)}${reset}${label}${fg(colorRgb)}${end}${reset}`;
    }

    // 2. TOP BORDER (Fixing the layout shift)
    if (type === "top" && timestamp) {
      const centerPos = Math.floor(this.width / 2);
      const labelHalf = Math.floor(visibleLabel.length / 2);

      // Left side: Corner to Center
      const leftBarLen = centerPos - labelHalf - 1;
      const leftBar = "━".repeat(Math.max(0, leftBarLen));

      // Middle side: Label to Timestamp
      // We want the timestamp to end exactly 3 spaces before the corner for breathing room
      const rightPadding = 3;
      const gapToTS =
        this.width -
        leftBarLen -
        visibleLabel.length -
        visibleTS.length -
        rightPadding;
      const midBar = "━".repeat(Math.max(0, gapToTS));

      // End side: Remaining bar after timestamp to close the box
      const endBar = "━".repeat(rightPadding);

      return `${fg(colorRgb)}${start}${leftBar}${reset}${label}${fg(colorRgb)}${midBar}${reset}${timestamp}${fg(colorRgb)}${endBar}${end}${reset}`;
    }

    // 3. MIDDLE BORDER
    const totalBar = this.width - visibleLabel.length;
    const halfBar = "━".repeat(Math.max(0, Math.floor(totalBar / 2)));
    const extra = totalBar % 2 !== 0 ? "━" : "";
    return `${fg(colorRgb)}${start}${halfBar}${reset}${label}${fg(colorRgb)}${halfBar}${extra}${end}${reset}`;
  }

  private log(line: string) {
    this.buffer.push(line);
  }

  private flush() {
    // Print everything at once to prevent race conditions from parallel API calls
    console.log("\n" + this.buffer.join("\n") + "\n");
    this.buffer = [];
  }

  start(): void {
    const methodColors: Record<string, string> = {
      GET: RGB.green,
      POST: RGB.yellow,
      PUT: RGB.blue,
      DELETE: RGB.red,
    };
    const mBg = methodColors[this.method] || RGB.pink;

    const reqBadge = this.badge("REQUEST", RGB.cyan);
    const methBadge = this.badge(this.method, mBg);
    const ts = this.getTimestamp();

    this.log(this.getSeparator(`${reqBadge}${methBadge}`, RGB.cyan, "top", ts));

    const urlText = ` ${bold}URL:${reset} ${this.endpoint}`;
    // -4 accounts for the visual width of the emoji and spacing
    const pad = " ".repeat(
      Math.max(1, this.width - this.strip(urlText).length - 4),
    );
    this.log(
      `${fg(RGB.cyan)}┃${reset} 🔗 ${urlText}${pad}${fg(RGB.cyan)}┃${reset}`,
    );
  }

  payload(data: unknown): void {
    const payBadge = this.badge("PAYLOAD", RGB.yellow);
    this.log(this.getSeparator(payBadge, RGB.yellow));
    this.printWrapped(data, RGB.yellow);
  }

  response(data: unknown, status: number, ms: number): void {
    const isSuccess = status < 400;
    const statBg = isSuccess ? RGB.green : RGB.red;

    const resBadge = this.badge("RESPONSE", RGB.pink);
    const statBadge = this.badge(status.toString(), statBg);

    this.log(this.getSeparator(`${resBadge}${statBadge}`, RGB.pink));
    this.printWrapped(data, RGB.pink);

    const tCol = ms < 200 ? RGB.green : ms < 1000 ? RGB.yellow : RGB.red;
    const footerLabel = ` ${bold}${fg(tCol)}${ms}ms${reset} `;
    this.log(this.getSeparator(footerLabel, RGB.pink, "bot"));

    this.flush();
  }

  private printLine(line: string, colorRgb: string): void {
    const pad = " ".repeat(
      Math.max(1, this.width - this.strip(line).length - 1),
    );
    this.log(
      `${fg(colorRgb)}┃${reset} ${line}${reset}${pad}${fg(colorRgb)}┃${reset}`,
    );
  }

  private printWrapped(data: unknown, colorRgb: string): void {
    const json = JSON.stringify(data, null, 2);
    const displayJson =
      json.length > 1500 ? json.substring(0, 1500) + "\n... (truncated)" : json;

    const maxContentWidth = this.width - 4;

    displayJson.split("\n").forEach((line) => {
      let remainingLine = line;

      // Handle multi-line wrapping for long strings in JSON
      if (this.strip(remainingLine).length > maxContentWidth) {
        while (this.strip(remainingLine).length > 0) {
          const chunk = remainingLine.substring(0, maxContentWidth);
          this.printLine(chunk, colorRgb);
          remainingLine = remainingLine.substring(maxContentWidth);
        }
      } else {
        this.printLine(remainingLine, colorRgb);
      }
    });
  }
}
