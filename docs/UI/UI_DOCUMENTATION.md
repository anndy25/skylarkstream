# Skylark Stream — UI Documentation

A clean, dark-mode RTSP multiviewer web application built with React, TypeScript, Tailwind CSS v4, and `lucide-react`. This document describes the visual design system, page layout, component structure, interactive functionality, and captured reference screenshots.

---

## 1. UI Description

### Overall Aesthetic

Skylark Stream uses a **neutral carbon dark-mode palette** tailored for continuous video monitoring. Unlike bright blue-tinted SaaS dashboards, the chrome recedes into low-contrast charcoal surfaces so the video feeds remain the focal point, while crisp off-white primary actions and semantic emerald/amber/red signals communicate state clearly.

### Color Palette

| Role                       | Color / Token         | Hex Value                                        | Usage                                                                                                  |
| :------------------------- | :-------------------- | :----------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| **App Canvas**             | Neutral Carbon        | `#0A0A0B`                                        | Main page background, modal input fields                                                               |
| **Top Bar Surface**        | Dark Graphite         | `#111113` (`95%` opacity + subtle backdrop blur) | Sticky `64px` top header bar                                                                           |
| **Card / Panel Surface**   | Elevated Charcoal     | `#141416`                                        | Stream cards, empty state panel, modal container, pagination buttons                                   |
| **Video Well**             | Deep Black            | `#060607`                                        | Video viewport background behind `<canvas>` streams                                                    |
| **Error Overlay**          | Obsidian              | `#09090B` (`94%` opacity)                        | Connection failure screen inside stream card                                                           |
| **Primary Border**         | Zinc 800              | `#27272A`                                        | Card outlines, header divider, pagination divider                                                      |
| **Hover / Focus Border**   | Zinc 700 / 500        | `#3F3F46` / `#71717A`                            | Interactive button hover and card hover states                                                         |
| **Primary Accent (CTA)**   | Off-White (Zinc 100)  | `#F4F4F5` (hover `#FFFFFF`)                      | Top bar **Add Stream** button, logo tile, active page button, **Retry** button                         |
| **Primary Accent Text**    | Carbon Ink (Zinc 950) | `#09090B`                                        | Text & icons placed on off-white CTA buttons                                                           |
| **Primary Text**           | Zinc 100              | `#F4F4F5`                                        | Titles, headings, brand wordmark                                                                       |
| **Secondary Text**         | Zinc 300 / 400        | `#D4D4D8` / `#A1A1AA`                            | Monospace RTSP URLs, live counters, pagination metadata, inactive buttons                              |
| **Muted Text**             | Zinc 500              | `#71717A`                                        | Input placeholders, empty-state icons                                                                  |
| **Status: Live**           | Emerald 400           | `#34D399`                                        | Live indicator dot + `Live` label                                                                      |
| **Status: Paused / Retry** | Amber 400             | `#FBBF24`                                        | `Paused` / `Reconnecting` dot, badge border (`rgba(245, 158, 11, 0.3)`), spinner                       |
| **Status: Error**          | Red 400               | `#F87171`                                        | `Error` label, error alert icon, required asterisk, destructive hover tint (`rgba(239, 68, 68, 0.15)`) |

> **Accessibility Note:** State is never conveyed by color alone—every status indicator pairs its colored dot with an explicit text label (`Live`, `Paused`, `Reconnecting`, or `Error`).

### Typography

| Role                      | Font Family     | Weights          | Sizes & Usage                                                                                         |
| :------------------------ | :-------------- | :--------------- | :---------------------------------------------------------------------------------------------------- |
| **Display / Headings**    | `DM Sans`       | `600` (SemiBold) | Brand wordmark (`16px`), card titles (`14px`), modal heading (`16px`), empty state title (`16px`)     |
| **Body / Controls**       | `DM Sans`       | `400`, `500`     | Buttons (`12px`), labels (`12px`), helper and error text (`12px`)                                     |
| **Monospace / Telemetry** | `IBM Plex Mono` | `400`, `500`     | RTSP URLs (`11px`), live count (`12px`), pagination numbers & range (`12px`), `Paused` badge (`12px`) |

- All numeric counters (`6 of 8 live`, `Showing 1–6 of 8`, page numbers) apply `tabular-nums` to prevent layout shift.
- Visible keyboard focus outlines use `#3B82F6` (`2px solid`, `2px` offset) via `:focus-visible`.

### Icons

Icons are sourced from **`lucide-react`** at consistent thin-to-medium stroke weights (`1.6`–`2.2`):

| Icon                           | Component                 | Usage                                              |
| :----------------------------- | :------------------------ | :------------------------------------------------- |
| `Video`                        | Brand & Empty State       | Logo mark (`16px`) and empty state visual (`32px`) |
| `Plus`                         | Top Bar & Empty State     | **Add Stream** primary button                      |
| `ArrowLeft`                    | Top Bar (Single View)     | **Back to grid** navigation button                 |
| `Play` / `Pause`               | Stream Card Footer        | Toggle stream playback                             |
| `Maximize2`                    | Stream Card Footer        | **Open** single-stream full view                   |
| `Trash2`                       | Stream Card Footer        | Remove stream from grid                            |
| `RefreshCw`                    | Stream Card Overlays      | **Retry** button and spinning reconnect state      |
| `AlertCircle`                  | Stream Card Error Overlay | Connection failure visual indicator                |
| `ChevronLeft` / `ChevronRight` | Pagination Bar            | **Previous** / **Next** page controls              |
| `X`                            | Add Stream Modal          | Close modal button                                 |

### Visual Elements & Surface Styling

- **Corner Radius:** `rounded-xl` (`12px`) for stream cards, modal container, and empty state frame; `rounded-lg` (`8px`) for buttons, inputs, and logo container; `rounded-md` (`6px`) for inline `Paused` pill overlay.
- **Elevation:** Flat single-elevation surfaces separated by `1px` `#27272A` hairline borders rather than heavy drop shadows. Only the modal overlay uses `shadow-2xl` with a dimmed `bg-black/75` + `backdrop-blur-[2px]` scrim.
- **Video Feed Previews:** Rendered using HTML5 `<canvas>` (`LiveStreamCanvas`) with DPR scaling, 6 distinct simulated camera scenes, smooth `requestAnimationFrame` motion, automatic freeze-frame when paused, and `prefers-reduced-motion` support.

---

## 2. Layout & Structure

The application is a **single-page viewport-locked workspace** on desktop (`lg:h-[calc(100vh-4rem)]`) so active streams fill the available screen height cleanly without unnecessary vertical scrolling.

### Page Sections

1. **Sticky Top Bar (`<header>`, height `64px` / `h-16`)**
   - _Left zone:_ Brand logo mark + `Skylark Stream` wordmark (Grid View), or **Back to grid** button + active stream name (Single-Stream View).
   - _Right zone:_ Live stream counter (`6 of 8 live`, hidden on narrow mobile widths) and the primary **Add Stream** button.
2. **Main Content Viewport (`<main>`)**
   - Switches cleanly between three mutually exclusive modes:
     - **Grid View:** Automatic Google Meet–style layout displaying up to **6 streams per page** plus the conditional pagination bar.
     - **Single-Stream View:** Dedicated full-viewport frame displaying one selected stream (`max-w-6xl` centered).
     - **Empty State:** Dashed-border panel prompting the user to add the first stream when `streams.length === 0`.
3. **Pagination Bar (`<nav>`)**
   - Shown below the grid **only when `totalPages > 1`**.
   - Displays `Showing X–Y of Z` on the left and `Previous`, numeric page buttons, and `Next` on the right.
4. **Add Stream Modal (Overlay Dialog)**
   - Triggered from the top bar **Add Stream** button (or the empty-state CTA). Centered `max-w-md` dialog above a dimmed backdrop.

### Stream Card Component Anatomy

Each card (`StreamCard.tsx`) uses a vertical flex layout:

- **Video Area (`flex-1 min-h-0`):** Expands to fill the grid cell; hosts `<LiveStreamCanvas />` and conditional state overlays (`Paused`, `Reconnecting`, `Connection failed`).
- **Footer Bar (fixed height, `border-t border-zinc-800/90`):**
  - _Left:_ Stream title, dot separator, status dot + label (`Live` / `Paused` / `Reconnecting` / `Error`), and truncated monospace RTSP URL below.
  - _Right:_ **Play / Pause** toggle, **Open** button (hidden in Single-Stream View; text label hides on narrow mobile widths), and **Remove** (`Trash2`) button.

### Automatic Google Meet–Style Grid Rules

No manual layout switcher is shown. Columns and row placement adapt automatically to the number of streams visible on the **current page** (maximum 3 columns, 6 streams per page):

| Streams on Page | Desktop Grid Structure             | Implementation Strategy                                                                          |
| :-------------: | :--------------------------------- | :----------------------------------------------------------------------------------------------- |
|      **1**      | `1 × 1` (Full space)               | `grid-cols-1 grid-rows-1 max-w-6xl mx-auto`                                                      |
|      **2**      | `2 × 1` (Vertically centered 16:9) | `grid-cols-1 md:grid-cols-2 md:grid-rows-1 items-center`, tiles use `md:aspect-video md:my-auto` |
|      **3**      | `2 + 1` (Top 2, bottom 1 centered) | `md:grid-cols-4 md:grid-rows-2`; tiles 1–2 span 2 cols, tile 3 spans 2 cols starting at col 2    |
|      **4**      | `2 × 2` (Symmetric quad)           | `md:grid-cols-2 md:grid-rows-2`                                                                  |
|      **5**      | `3 + 2` (Top 3, bottom 2 centered) | `lg:grid-cols-6 lg:grid-rows-2`; tiles 1–3 span 2 cols, tiles 4–5 start at cols 2 & 4            |
|      **6**      | `3 × 2` (Full matrix)              | `lg:grid-cols-3 lg:grid-rows-2`                                                                  |

### Responsive Breakpoints

- **Mobile (`< 640px`):** Single-column vertical stack, live counter hidden in header, `Open` and `Previous`/`Next` labels collapse to crisp icon-only controls to prevent wrapping.
- **Tablet (`640px – 1023px`):** 2-column grid for multi-stream pages with vertical scrolling as needed.
- **Desktop (`>= 1024px`):** Viewport-locked height (`calc(100vh - 4rem)`), exact centered `2+1` and `3+2` rows with identical tile sizes.

---

## 3. Functionality

| Section / Component       | Feature / Action             | Behavior & Rules                                                                                                                                                                                 |
| :------------------------ | :--------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Top Bar**               | **Add Stream**               | Opens `AddStreamModal` from any view (Grid, Single View, or Empty State).                                                                                                                        |
| **Top Bar**               | Live Counter                 | Dynamically displays `{liveCount} of {totalCount} live` across all configured streams.                                                                                                           |
| **Top Bar (Single View)** | **Back to grid**             | Closes single-stream focus and returns to the user's current grid page.                                                                                                                          |
| **Add Stream Modal**      | RTSP URL Validation          | Requires URL starting with `rtsp://` or `rtsps://` (regex-validated). Displays inline error message if invalid.                                                                                  |
| **Add Stream Modal**      | Optional Label               | If left blank, automatically derives a human-readable name from the last URL path segment (e.g., `/north-gate` → `North Gate`).                                                                  |
| **Add Stream Modal**      | Submit / Cancel / `Escape`   | Adding prepends the new stream to the list, resets pagination to **Page 1**, closes the modal, and clears form inputs. Pressing `Escape` or clicking the backdrop closes without saving.         |
| **Stream Card**           | **Play / Pause**             | Toggles between `live` (animated canvas) and `paused` (freezes current frame + shows `Paused` overlay). Disabled during `error` or `reconnecting` states.                                        |
| **Stream Card**           | **Open**                     | Opens the selected stream alone in the dedicated Single-Stream View frame.                                                                                                                       |
| **Stream Card**           | **Retry** (Error state)      | Transitions stream from `error` → `reconnecting` (spinner) and recovers to `live` after a simulated handshake delay (`1.2s`).                                                                    |
| **Stream Card**           | **Remove**                   | Deletes the stream. If viewing that stream in Single View, automatically returns to the grid. If deleting the last item on the final page, clamps `currentPage` down to the previous valid page. |
| **Pagination**            | **Previous / Page # / Next** | Slices `streams` in chunks of **6 streams per page** (`STREAMS_PER_PAGE = 6`). Disables `Previous` on Page 1 and `Next` on the last page. Automatically hides when `totalPages <= 1`.            |

---

## 4. Screenshots

All screenshots were captured directly from the live running application (`1440×900` desktop and `390×844` mobile viewports) and are stored in [`screenshots/`](./screenshots/).

### 4.1 Grid View — Page 1 (6 Streams, `3 × 2` Layout + Error State)

Shows the default landing state: 5 live streams, 1 simulated connection failure (`Loading Bay 02`) with an explicit **Retry** button, the top bar live counter, and the pagination bar (`Showing 1–6 of 8`).

![Grid View Page 1 - 6 Streams](./screenshots/01_grid_page1_6_streams.png)

### 4.2 Grid View — Page 2 (2 Streams, `2 × 1` Centered 16:9 + Paused State)

Shows automatic pagination and 16:9 vertical centering on Page 2 with one live feed (`South Courtyard`) and one paused feed (`East Dock Apron`).

![Grid View Page 2 - 2 Streams](./screenshots/02_grid_page2_2_streams.png)

### 4.3 Add Stream Modal

Triggered from the top bar **Add Stream** button. Includes the required RTSP URL input, optional stream label, inline validation, and Escape/backdrop dismissal.

![Add Stream Modal](./screenshots/03_add_stream_modal.png)

### 4.4 Single-Stream View (`Open`)

Dedicated full-viewport frame for inspecting one stream at a time. The top bar switches to **Back to grid** with the active stream name; the card hides the redundant `Open` button.

![Single Stream View](./screenshots/04_single_stream_view.png)

### 4.5 Automatic Grid — 3 Streams (`2 + 1` Centered Layout)

When 3 streams exist on a page, the top row shows 2 equal tiles and the 3rd tile centers cleanly below using a 4-column CSS grid so all three cards stay the same size.

![Grid View - 3 Streams Centered](./screenshots/05_grid_3_streams_centered.png)

### 4.6 Automatic Grid — 1 Stream (`1 × 1` Full Viewport)

When only 1 stream exists, it automatically expands to occupy the available space.

![Grid View - 1 Stream Full Space](./screenshots/06_grid_1_stream_full.png)

### 4.7 Empty State

Displayed when all streams are removed, providing a clear prompt and direct **Add Stream** action.

![Empty State](./screenshots/07_empty_state.png)

### 4.8 Mobile Responsive Layout (`390 × 844`)

Single-column vertical stacking with compact top bar and icon-first stream controls.

![Mobile Responsive View](./screenshots/08_mobile_responsive.png)

---

## 5. Assets & Folder Organization

```text
docs/
├── UI_DOCUMENTATION.md                  # This documentation file
├── skylark-stream-ui-docs.zip           # Packaged archive of docs + screenshots
└── screenshots/
    ├── 01_grid_page1_6_streams.png      # Desktop 1440×900 — Page 1 (3×2 + error state)
    ├── 02_grid_page2_2_streams.png      # Desktop 1440×900 — Page 2 (2×1 + paused state)
    ├── 03_add_stream_modal.png          # Desktop 1440×900 — Add Stream dialog
    ├── 04_single_stream_view.png        # Desktop 1440×900 — Single-stream focus frame
    ├── 05_grid_3_streams_centered.png   # Desktop 1440×900 — 2+1 centered grid
    ├── 06_grid_1_stream_full.png        # Desktop 1440×900 — 1×1 full viewport grid
    ├── 07_empty_state.png               # Desktop 1440×900 — Zero-stream empty state
    └── 08_mobile_responsive.png         # Mobile 390×844 — Responsive stacked grid
```
