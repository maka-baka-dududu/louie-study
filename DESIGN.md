# DESIGN.md — Louie 的小站 (`me.louiehub.win`)

> Built with the **Google × Antigravity 10-Piece Design Kit** (`gemini-frontend-design`, `DESIGN.md` spec, `Atmospheric Glass`, `modern-web-guidance`, and `a11y-debugging`).

## 1. Visual Philosophy & Editorial Direction

**Direction:** *Quiet Editorial Atelier × Atmospheric Glass*

Louie 的小站 is a long-lived personal study, project, work, and life workspace. Rather than generic AI-template gradients or noisy chrome, the visual language draws directly from the site's obsidian-and-champagne-gold starburst emblem and six calm, nature-toned paper palettes:

- **Typography & Proportion Lead:** High-legibility Chinese/Latin pairing (`PingFang SC`, `SF Pro Display`, system sans) with `text-wrap: balance` on display titles, `tabular-nums` on every metric/timer/date, and generous editorial whitespace.
- **Atmospheric Glass Surfaces:** Sidebar, header, destination cards, project cards, KPI strips, and modals sit on translucent frosted glass (`blur(18px) saturate(1.25)`) with a crisp `1px` specular top highlight (`inset 0 1px 0`) and soft ambient shadows that adapt automatically to the active theme tint.
- **Three Distinct, Harmonized Modes:**
  1. **Visitor Reading Mode (`body.access-reading`)**: Adaptive across 6 quiet palettes (雾蓝, 苔绿, 奶油黄, 烟粉, 暮紫, 暖石) with cool silver accents and airy frosted glass.
  2. **Owner Editing Atelier (`body.access-editing`)**: Deep obsidian-bronze navigation paired with warm ivory vellum frosted cards and restrained brushed-gold interactions.
  3. **Private Starlight Vault (`body.private-shell`)**: Deep midnight frosted glass portals allowing the quiet layered starfield to diffuse softly behind content.
- **Accessibility First (WCAG AA ≥ 4.8:1):** Secondary/muted ink tones across all three modes are elevated from legacy ~3.4:1–4.0:1 to ≥ 5.7:1, paired with a keyboard skip-to-content link, unmistakable `:focus-visible` outlines, and comfortable 40–44px mobile touch targets.
- **Modern Native Motion:** Progressive-enhancement View Transitions API (`document.startViewTransition`) for smooth cross-view navigation, native `@starting-style` modal open choreography, subtle micro-elevation on interactive cards, and full `prefers-reduced-motion: reduce` compliance.

---

## 2. Design Tokens (Machine-Readable YAML)

```yaml
design_system:
  name: "Louie Personal Space"
  version: "2.0.0"
  aesthetic: "Quiet Editorial Atelier × Atmospheric Glass"

tokens:
  colors:
    reading:
      canvas_bg: "{theme.bg}"
      ambient_tint: "{theme.tint}"
      accent: "{theme.accent}"
      accent_hover: "{theme.hover}"
      accent_soft: "{theme.soft}"
      ink_primary: "#1e2630"
      ink_muted: "#515c68"        # Contrast vs #eff3f7 >= 6.1:1 (WCAG AA+)
      border_subtle: "{theme.line}"
      glass_surface: "rgba(255, 255, 255, 0.78)"
      glass_elevated: "rgba(255, 255, 255, 0.88)"
      glass_specular: "rgba(255, 255, 255, 0.82)"
    editing:
      canvas_bg: "#f4eedf"
      ambient_tint: "#e7d6ad"
      accent: "#8f6923"
      accent_hover: "#735216"
      accent_soft: "#eee1bf"
      ink_primary: "#2d2417"
      ink_muted: "#5f523c"        # Contrast vs #f4eedf >= 6.4:1 (WCAG AA+)
      sidebar_bg: "linear-gradient(168deg, rgba(48, 41, 29, 0.96), rgba(28, 25, 19, 0.98))"
      sidebar_ink: "#f2e4c2"
      sidebar_muted: "#c9b894"    # Contrast vs #211f19 >= 8.5:1
      glass_surface: "rgba(255, 253, 246, 0.82)"
      glass_elevated: "rgba(255, 252, 242, 0.92)"
      glass_specular: "rgba(255, 250, 234, 0.88)"
    private:
      canvas_bg: "#090a0e"
      ink_primary: "#f1f3f9"
      ink_muted: "#a3aabf"        # Contrast vs #14161d >= 7.6:1 (WCAG AA+)
      accent: "#c4cef5"
      glass_surface: "rgba(20, 23, 34, 0.70)"
      glass_elevated: "rgba(26, 31, 46, 0.82)"
      glass_specular: "rgba(255, 255, 255, 0.12)"

  glass:
    blur_card: "16px"
    blur_shell: "20px"
    blur_modal: "24px"
    saturate: "1.25"
    shadow_card: "0 10px 30px -14px rgba(18, 28, 45, 0.10), 0 1px 2px rgba(18, 28, 45, 0.04)"
    shadow_hover: "0 18px 40px -16px rgba(18, 28, 45, 0.16), 0 2px 6px rgba(18, 28, 45, 0.06)"
    shadow_editing: "0 12px 32px -14px rgba(92, 66, 20, 0.14), 0 1px 3px rgba(92, 66, 20, 0.06)"

  typography:
    font_sans: "system-ui, -apple-system, 'SF Pro Display', 'PingFang SC', 'Hiragino Sans GB', sans-serif"
    font_mono: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace"
    display_home: "clamp(40px, 5vw, 68px)"
    h1: "clamp(26px, 2.6vw, 34px)"
    h2: "17px"
    body: "14.5px"
    line_height_body: "1.72"
    tabular_nums: true

  radii:
    control: "10px"
    card: "16px"
    hero: "20px"
    modal: "22px"
    pill: "999px"

  motion:
    ease_out_expo: "cubic-bezier(0.16, 1, 0.3, 1)"
    duration_micro: "160ms"
    duration_view: "240ms"
    duration_modal: "260ms"
    view_transitions: true
    reduced_motion_fallback: "instant"

  accessibility:
    min_contrast_normal_text: "4.8:1"
    min_tap_target_mobile: "44px"
    skip_link: true
    focus_ring_width: "2px"
    focus_ring_offset: "2px"
```

---

## 3. Component & Layout Guardrails

- **Do not alter** viewport-locked specialist modes (`body.qa-page`, `body.algo-page`, `body.travel-page`, `#tripPlanner`, `.private-photo-lightbox`, `#aiHq3dStage`).
- **Preserve all 6 visitor themes** (`app.js` `themes[]`) and **owner warm-gold tokens** (`access-ui.js`). All Atmospheric Glass accents inherit from CSS custom properties (`--bg`, `--tint`, `--green`, `--accent-soft`, `--line`).
- **No external fonts or CDN assets**: everything stays self-contained for instant Cloudflare Worker startup and zero third-party tracking.
