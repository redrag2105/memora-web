# Project skill registry

Discoverable copies live in `.agents/skills/`. The 33 Skills CLI entries record the exact Git commit and computed content in [skills-lock.json](../../skills-lock.json). Impeccable adds a 34th directory through its own installer. Node 22.17 remains the application runtime. Skills CLI 1.10.1 ran with portable Node 22.22.0 because that CLI requires Node 22.20 or later.

| Source | Resolved revision | Installed skills |
| --- | --- | --- |
| [Scroll Craft](https://github.com/nateherkai/scroll-craft) | `75d81f74e83692add18cd7a8a8e078b8a887a579` | `scroll-craft` |
| [Three.js Skills](https://github.com/cloudai-x/threejs-skills) | `0e181866f095b5f06d005133876e926515390d95` | All 13 upstream skills, including asset pipeline, geometry, materials, lighting, interaction, performance and R3F |
| [Official GSAP Skills](https://github.com/greensock/gsap-skills) | `aed9cfd3277740755f6bfc1155c7aa645403b760` | The original eight names reconciled in place. Core, frameworks, performance, plugins, React, ScrollTrigger, timeline, utils |
| [Awwwards Web Design](https://github.com/owenisas/awwwards-web-design) | `454614764cab3dac18e6165a5eb3ef067659c2cd` | `awwwards-web-design` 1.0.0, community research corpus |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | `952435f63acece7d2fcb4b4d3c1786c1c43603e0` | `design-taste-frontend` 2.5.1, selected by the upstream frontmatter name |
| [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `d638695a5f42a9ccf347025b6703872183d86f1d` | `ui-ux-pro-max` |
| [Vercel Agent Skills](https://github.com/vercel-labs/agent-skills) | `18e8440f8e9eebe072fe1617bf19af957e942a97` | `web-design-guidelines`, `vercel-react-best-practices`, `vercel-composition-patterns` |
| [Anthropic Skills](https://github.com/anthropics/skills/tree/main/skills/webapp-testing) | `c82f95bc9d46711013adb11f692bcd915f559ce0` | `webapp-testing` |
| [Chrome DevTools Skills](https://github.com/ChromeDevTools/chrome-devtools-mcp) | `09ccf1c00bcbe3fa8d4d89fd1313c6cca69bc0e9` | `chrome-devtools`, `a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging` |
| [Impeccable](https://github.com/pbakaus/impeccable) | npm `4.13.11`, engine `0.1.46` | `impeccable` via the project installer. Windows engine SHA-256 matched the published package manifest. |

The CLI used project copy mode with audit enabled and usage telemetry disabled. Impeccable used `--no-hooks` and the checked native engine. Run its detector explicitly as required for design QA. The project directory scan verified every installed skill has a SKILL.md and found no reparse points. Upstream scope licenses stay with the skills or in `.agents/licenses/`. Reload Codex for normal project skill discovery. This session read installed files directly.

The DevTools skills are available. Playwright with an isolated Edge context supplies browser QA here. The optional Chrome DevTools MCP, external asset generators proposed by skills, and Graphify remain outside the runtime setup.

The local Taste Skill install serves as a design reference. The bundled `assets/` library, including starter HTML, demo components, scenes and stock imagery, was removed from the checkout. Memora's application has no references to those templates. Taste workflows that assemble starter pages or copy bundled assets require the pinned upstream library. The lockfile describes the full upstream distribution, so a full skill restore can bring the assets back.
