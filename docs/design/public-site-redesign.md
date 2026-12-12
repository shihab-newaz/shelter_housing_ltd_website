# Public site redesign

A design pass on the public site: the home page (`src/app/page.tsx`) and the project page (`src/app/projects/[slug]/page.tsx`). It keeps every section, its order and its content. What changes is how spacing, color, icons, copy, type, layout, details, visuals and motion are done.

Status: **proposed, not started.** Nothing in the code has changed yet.

## What stays

- The logo, deep green `#173d34` and sand `#cbb799`
- The architectural walkthrough video of Shelter Allahdad behind the hero
- The building renders, project photos and head office photos
- Every section, in this order: navbar, hero, projects, about, why choose us, testimonials, contact, footer, floating contact widget
- The project carousel with its detail modal, the office photo carousel, the testimonial switcher, the contact form with Turnstile and the honeypot
- The About figures and copy, including "25+ completed projects", "500+ happy residents" and "nearly three decades". All are confirmed real.

## Decisions

| Question | Decision |
| --- | --- |
| Unverified figures in About | Kept. Confirmed real as written. |
| Footer "Resources" (Blog, Careers, Privacy Policy, Terms of Service), all `#` | Removed |
| About's "Learn More About Us" button, which has no link or action | Removed |
| Admin panel | Out of scope. It shares `index.css`, `button.tsx` and the font tokens, so it picks up the working fonts, the new neutrals and calmer buttons. Its layout is not changed. I check it renders afterwards. |

## Audit

What the site does now, and where.

**Surfaces and color**
- `index.css` body: two radial color washes (sage and gold) behind every page
- `.bg-geometric` diagonal stripes on Projects and About; `.bg-noise` texture on the hero and the About photo
- Why Choose Us: a diagonal green-to-sage gradient band (`bg-gradient-primary`) with glass cards (`bg-white/10 backdrop-blur`)
- About photos: a gradient tint laid over each photo (`bg-gradient-primary opacity-10`)
- Shadows tinted green (`--shadow-elegant`, `--shadow-card`, `--shadow-hover`), and `shadow-lg` on pills, buttons and carousel arrows
- Floating contact widget: glass panel with off-brand blue and green icons
- Project card hover: black at 40% with a 48px maximize icon; on mobile a gold "View Details" pill over the photo
- A gold bar above every section heading (5 times), so nothing stands out

**Type**
- The fonts are broken. `--font-display` is Manrope and `--font-sans` is Plus Jakarta Sans, but neither is loaded (the page loads Space Grotesk, Playfair Display and JetBrains Mono). Headings and body fall back to Arial. Tailwind's `font-display` points at a third family, Playfair.
- Headings at weight 900, 800 and 700; Title Case throughout ("Get In Touch", "What Our Clients Say")
- A global `p, a` rule makes every paragraph and link responsive up to 18px, nav and footer links included
- Stat labels in JetBrains Mono at weight 200 (`text-mono-light`)
- Testimonial in italic with straight quotes
- Uppercase tracked labels: "LAND AREA", "NO. OF FLOORS", "ONGOING"
- Footer wordmark typed as two-tone caps ("SHELTER" in sage, "HOUSING LIMITED" in white) instead of the logo

**Icons**
- Two sets: lucide, and tabler in `apple-cards-carousel.tsx`
- Sizes from 16 to 48px; colors gold, sage, blue and green, often inside tinted circles
- Decorative icons before spec section titles (Building, Home)

**Spacing and layout**
- Featured Projects: one centered 640px-tall card inside `py-20`, leaving an empty band of about 700px; the arrows sit alone at the far right
- All five section headers are stacked and centered: gold bar, H2, subline
- About has two headings ("Our Head Office", then "Crafting Luxury Living Since 2006") and two gold bars
- Contact rows: 48px icon circles and 30px headings next to 16px details
- The same `py-12 sm:py-16 lg:py-20 xl:py-24` chain repeated per section; odd steps such as `p-2.5` and `-top-4 sm:-top-6 lg:-top-8`

**Copy**
- Hero: "Creating Homes, Defining Skylines." and "Discover luxury living spaces crafted with precision, elegance, and sustainable design principles." would fit any developer anywhere
- "Learn More" twice, plus "Learn More About Us"
- "seamless experience", "Designed with excellence for luxury living."
- "Message Sent!", "Validation Error", "Sending..."

**Components and details**
- Radii from `rounded-3xl` cards and full pills (filters, flat sizes, arrows) to `rounded-md` buttons, with no nesting logic
- Stat tiles with tinted backgrounds and a lift on hover
- Filter tabs that grow to 105% and gain `shadow-lg` when active

**Motion**
- Overshooting spring easing (`cubic-bezier(.34,1.56,.64,1)`) on most buttons; `hover:scale-110` on CTAs and arrows; `hover-lift` moves cards 8px up and scales them to 1.02
- An infinitely bouncing scroll chevron and a gold spinner in the hero
- GSAP parallax on the hero video, a clip-path reveal on the H1, and a different scroll entrance in each section (clip wipe, 3D `rotateY` cards, a stagger on form fields)
- Icons rotate on card hover; testimonials rotate every 6 seconds
- `transition-all` throughout, including the base `Button`

## Direction

- **Product.** A Dhaka residential developer showing its ongoing, completed and upcoming apartment buildings to families looking for a flat, and taking their inquiries.
- **Character.** Grounded, exact, unhurried.
- **World.** Dhaka residential blocks: warm plaster and poured concrete, planted balconies, street trees, the developer's site board on the hoarding out front.
- **Moments.**
  1. The hero is a full-bleed scene: the Allahdad walkthrough video, with the headline on its calmer left side.
  2. Project cards read as large building photos with their real figures written underneath, like a site board.
- **Signature.** A site-board spec line: a project's facts in Inter with tabular figures at 13px, separated by thin vertical rules, built only from fields the project already has. For example: `Jolshiri │ G + Mezzanine + 8 │ 5 katha │ December 2027`. It appears on project cards, under the project page title and in the About figures, and nowhere else.

## Passes

### 1. Spacing

- Everything on the 4px scale; every arbitrary and half step (`p-2.5`, `-top-4 sm:-top-6 lg:-top-8`) removed
- Page edge: `px-6` on mobile, `px-8` from `lg`; content capped at 1280px
- Sections: 64px top and bottom on mobile, 96px from `lg`. One `.section` utility instead of five copies of the padding chain.
- Section header to content: 48px. Heading to its line: 12px.
- Cards and panels: 24px padding. List rows: 12px apart; groups: 24px apart.
- Hero: text block centered in the space between the navbar and the bottom edge, nudged a little above the middle

### 2. Color

Warm plaster neutrals with the brand on top. Tokens in `index.css`, as HSL variables like today.

| Role | Value | Use |
| --- | --- | --- |
| Page | `#f7f4ee` | Body, light sections |
| Card | `#fdfbf7` | Cards, inputs, modal |
| Raised | `#efe9df` | Segmented control track, hover rows |
| Hairline | `#173d34` at 10% | All borders |
| Primary text | `#173d34` | Headings, body, values |
| Secondary text | `#4f5c56` | Paragraphs, details |
| Muted text and icons | `#6a726c` | Meta, captions, icons (4.5:1 on page) |
| Dark band | `#173d34` | Navbar after scroll, Why Choose Us, footer |
| Text on dark | `#efe9de`, secondary at 72% | |
| Accent | `#cbb799` with `#173d34` text (6:1) | Hero primary button, navbar Call button. Only on dark surfaces. |
| Primary button on light | `#173d34` with `#f7f4ee` text | Send message, Download brochure |
| Error | `#b42318` | Field errors, destructive toast |

- Removed: body radial washes, `bg-geometric`, `bg-noise`, `bg-atmospheric`, all `--gradient-*` tokens, the gradient tint on office photos, glass cards, the green-tinted shadows
- Why Choose Us becomes a solid `#173d34` band
- The hero keeps a scrim over the video, but as one tone: `#173d34` from 70% on the left to 15% on the right, so the headline sits on calm, dark space
- Sage and earth brown leave the interface; the dark mode block in `index.css` is left as is
- Shadows: `0 1px 2px rgb(0 0 0 / 5%)` for small things, `0 8px 24px rgb(0 0 0 / 6%)` for the modal and the floating widget. No hover shadows.

### 3. Icons

- lucide only. The carousel's tabler arrows and close icon become lucide `ArrowLeft`, `ArrowRight` and `X`; `@tabler/icons-react` is dropped from `package.json`.
- 18px, stroke 1.5, muted text color (plaster at 72% on dark bands). Gap to label: 10px.
- No tinted circles. In Contact, the icon sits in a fixed 20px column so labels line up.
- Removed: icons before spec section titles, the 48px maximize icon on card hover, the scroll chevron
- Why Choose Us keeps its four icons at 20px in muted plaster

### 4. Copy

| Where | Now | New |
| --- | --- | --- |
| Hero headline | Creating Homes, Defining Skylines. | Homes in Dhaka, built since 2006 |
| Hero line | Discover luxury living spaces crafted with precision, elegance, and sustainable design principles. | Residential apartment buildings across Dhaka. See what's ongoing, completed and upcoming, or call us about a flat. |
| Hero buttons | Explore Projects / Learn More | See projects / About us |
| Nav button | Call Us | Call us |
| Projects heading | Featured Projects | Projects |
| Projects empty filter | (empty carousel) | No upcoming projects listed yet. Call us to hear about the next one. |
| Card hover / mobile pill | View Details | (removed; the whole card opens the details) |
| About heading | Our Head Office + Crafting Luxury Living Since 2006 | Building in Dhaka since 2006 |
| About photo caption | (none) | Our head office, Level 7, Grameen Banglar Akshay Tower |
| About subline | Discover our journey, expertise, and commitment to excellence in luxury real estate | (removed; the two paragraphs say it) |
| About figures | 25+ Completed Projects / 500+ Happy Residents / 20+ Years Experience | 25+ completed projects / 500+ happy residents / 20 years in Dhaka |
| Why Choose Us | Why Choose Shelter Housing | Why families choose Shelter |
| Customer-Centric line | …transparent processes for a seamless experience. | Dedicated support team and transparent processes at every step. |
| Testimonials | What Our Clients Say | What residents say |
| Contact heading | Get In Touch | Contact |
| Contact line | Have a question or ready to start your journey with us? We'd love to hear from you. | Ask about a project or a flat. We reply during business hours. |
| Form labels | Full Name * / Email Address * / Phone Number / Message * | Name / Email / Phone (optional) / Message |
| Submit | Send Message / Sending... | Send message / Sending… |
| Toasts | Message Sent! / Validation Error / One moment | Message sent / Check the form / One moment |
| Footer | Designed with excellence for luxury living. | (removed) |
| Floating widget | Call Hotline: … | Call … |
| Project page specs | Project Specifications / Available Flat Sizes / Project Location | Specifications / Flat sizes / Address |
| Brochure | Download Brochure / Get detailed floor plans and pricing information. | Download brochure / Floor plans and prices, as a PDF |

The About paragraphs stay as written, apart from "world-class amenities", which becomes "good amenities". `e2e/smoke.spec.ts` looks for "Message Sent!", so it is updated to "Message sent".

### 5. Type

- **Manrope** (400, 500) for headings and **Inter** (400, 500) for everything else, both self-hosted from `public/fonts` (copied from tsf-architects, OFL licences alongside) and loaded with `next/font/local` as `--font-display` and `--font-sans`. Done: the Google Fonts `<link>`, the "try these one by one" font list and the unused families are gone. No web font is fetched from anywhere else.
- Figures, spec lines and meta use Inter with `tabular-nums`; there is no mono family. `font-mono` falls back to the system monospace and is not used in the new design.
- Weights 400 and 500 only, with 600 for nothing. Hierarchy comes from size and color.
- Sentence case everywhere. No uppercase tracked labels and no italic.
- The global `p, a` size rule goes; each element sets its own size.

| Use | Size / line height | Weight | Tracking |
| --- | --- | --- | --- |
| Hero headline | 64/66 desktop, 40/44 mobile | 500 | -0.03em |
| Section heading (H2) | 40/44 desktop, 30/36 mobile | 500 | -0.02em |
| Project page title (H1) | 48/52 desktop, 34/40 mobile | 500 | -0.02em |
| Card title, H3 | 20/28 | 500 | 0 |
| Hero line, lead | 18/28 | 400 | 0 |
| Body | 16/26 | 400 | 0 |
| Nav, labels, buttons | 14/20 | 500 | 0 |
| Spec line, meta, counts | 13/20 Inter, tabular | 400 | 0 |
| About figures | 40/44, tabular | 500 | -0.02em |
| Testimonial quote | 28/40 desktop, 22/32 mobile | 400 | -0.01em |

### 6. Layout

- **Navbar.** 64px tall. Transparent over the hero and solid `#173d34` once scrolled past 80px (the `isScrolled` state already exists but is unused). No blur, no shadow, hairline underneath when solid. Logo at 36px tall, the existing five links at 14/500, one sand Call button 36px tall. On mobile the links collapse into the menu button, as now.
- **Hero.** Full-bleed video, `100dvh`. Text block on the left, at most 600px wide, in the calm space between the navbar and the bottom. Two buttons only. On mobile the line shows too (it is hidden today) and the text sits at the bottom third.
- **Projects.** Header row left-aligned: heading and line on the left, the Ongoing, Completed and Upcoming filter on the right as a segmented control with counts in tabular figures (`Ongoing 1`). The carousel starts at the content edge, not centered, so one card no longer floats in an empty band. Arrows sit next to the filter.
- **About.** Split: photo carousel at 7 of 12 columns, text at 5, vertically centered against each other. One heading. Figures in a row of three under the text, separated by hairlines, no tiles.
- **Why Choose Us.** Split on the dark band: heading and line on the left (4 of 12), the four points as a 2×2 list on the right (8 of 12), hairlines between them, no cards.
- **Testimonials.** Left-aligned heading; the quote is at most 880px wide; the author below; previous and next buttons with a tabular `2 / 3` counter instead of dots.
- **Contact.** Heading left-aligned. Details at 4 of 12 columns, form at 8, as now.
- **Footer.** White logo image, one line, social links; Company links in one column. The Resources column goes. The bottom bar has the copyright only.
- **Project page.** Back link, status as quiet text, title, then the spec line. Gallery full width. Details as a definition list in three columns, label over value, hairline between rows.

### 7. Details

- Radius: buttons and inputs 8; segmented control track 10 with 6 on its tabs (10 − 4 padding); cards, gallery and photos 16; modal 20; thumbnails 8. `--radius` becomes `0.625rem`, so Tailwind's `lg` is 10, `md` 8 and `sm` 6.
- No full pills: flat sizes become a plain tabular list (`2850 sft`); carousel arrows become 40px squares with radius 8
- Project card: photo at 4:5, 360px wide on desktop and 80vw on mobile, radius 16, a black-to-transparent scrim at the bottom for legibility. Title at 20/500 and the spec line below the photo, on the page, not on top of it.
- Spec line: Inter 13/20 with tabular figures, muted, with `│` rules in hairline color. Fields appear only when the project has them.
- About figures: Manrope 40/500 tabular, primary; labels 14 secondary under them
- Office carousel controls: 32px plaster buttons with radius 8, and progress marks as 16×2px lines (24px when active)
- Inputs: 44px tall, card background, hairline border, a 2px `#173d34` focus ring offset 2px
- Focus rings on every link and button: 2px, `#173d34` on light, `#cbb799` on dark
- Modal: plaster card, radius 20, 36px close button with a hairline, project title at 34/500 with the spec line under it

### 8. Visuals

- The hero video stays as the one rich moment. Before it loads, the hero shows the brand green with the headline already in place (no spinner), and the video fades in over 400ms once ready. A poster image from the video would be better still; that needs an export from the video, so it is noted, not built.
- The project photos are the second moment. The fake "blur until loaded" on card photos is replaced by a plain fade.
- Nothing is generated or added. Stripes, noise and washes go and nothing replaces them.

### 9. Motion

- One curve everywhere: `cubic-bezier(0.22, 1, 0.36, 1)`. Durations: 150ms for hover and press, 200ms for menus and tooltips, 400ms for entrances.
- Hovers change color or surface only. Press scales to 0.98. `transition-colors` or `transition-[transform,opacity]` instead of `transition-all`.
- One entrance on load: the hero text fades and rises 8px, 50ms apart. No scroll entrances anywhere else.
- Removed: GSAP parallax and every scroll-triggered animation (and `gsap` from `package.json` once unused), the clip-path reveal, the 3D card entrance, the icon rotation, `hover-spring`, `hover-lift`, `hover-bounce`, `shadow-brutal`, `animate-scroll-bounce`, `shimmer`, the stagger classes, the card `whileHover` scale, the per-card load stagger, the testimonial auto-rotation
- Kept: the modal fades in and out (`motion/react`), the office photos crossfade, and the mobile menu fades in
- `prefers-reduced-motion` turns off the hero entrance and the crossfades

## Files

- `src/index.css`, `tailwind.config.ts`, `src/app/layout.tsx`: tokens, fonts, removed utilities
- `src/components/`: `Navbar`, `Hero`, `FeaturedProjects`, `ui/apple-cards-carousel`, `ProjectDetailsContent`, `About`, `WhyChooseUs`, `Testimonials`, `Contact`, `Footer`, `FloatingContactWidget`, `ProjectGallery`, `ui/button`, `ui/input`, `ui/textarea`
- `src/constants/`: `whyChooseUs`, `footer`, `time` (copy only)
- `src/app/projects/[slug]/page.tsx`
- `e2e/smoke.spec.ts`: the toast text
- `package.json`: drops `gsap` and `@tabler/icons-react` if nothing else uses them

## Checks before it ships

- `npm run lint`, `npm run typecheck`, `npm test`
- Render the home page and a project page at 1440 and 390 wide and compare against the audit above
- Open the admin sign-in and overview to confirm they still render with the shared tokens
- Template check: swap "Shelter" for another developer's name. If the page still fits, push the copy and the spec line harder.
