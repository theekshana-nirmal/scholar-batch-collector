# Libroo brand

Every file in `docs/branding/libroo/`, `extension/images/`, `extension/icons/` and both `tokens.css` files is written by `node scripts/build-brand.mjs`. Change the source in `scripts/brand/`, never the output.

## Brief

- **Product:** a browser side panel that runs your list of searches on Google Scholar and Dataset Search, one at a time, then filters and exports the results.
- **User:** students and researchers with many sources to check.
- **Feel:** calm, clear, friendly. **Never:** cold, pushy, childish.
- **Promise:** your list of searches becomes one tidy list of results.

## Names

- **Libroo** is the otter. **Libroo Research Collector** is the product. The credit is **by theenix**, in lower case.
- Do not put "Google", "Scholar" or "Chrome" in the name or the art. The official Chrome Web Store badge is the only Google mark we use.

## Character

A chubby lavender otter with round navy glasses, small ears, whiskers and a curved tail. The full figure may hold a magnifying glass. The icon is the head only: glasses, never a magnifying glass.

1. One construction for every mood: same body, same arm length, same face parts.
   Arms grow from the sides of the body and end in a plain rounded tip: no fingers or paws.
   To hold something, draw the thing, then lay the end of the arm over its edge.
2. One navy outline, 4.5 units, round ends. Flat fills, no gradients or shadows.
3. Eyes, brows and mouth show the feeling. At most one prop and one mark beside the body.
4. Yellow is for the prop or the mark only.
5. A pale rim sits behind the figure, so it stays clear on dark backgrounds.

| File | Mood | Use |
| --- | --- | --- |
| `libroo-full` | Holding the glass and a page | Website, posts, banners |
| `libroo-float` | Leaning back in the water, feet up, holding a page | Website hero |
| `libroo-ready` | Calm | Neutral moments |
| `libroo-welcome` | Waving | First use |
| `libroo-searching` | Looking through the glass | No results yet, page not found |
| `libroo-working` | Reading pages | Collecting |
| `libroo-waiting` | Resting with a warm drink | The pause between pages |
| `libroo-needs-you` | Raised hand and a mark | Google shows a check |
| `libroo-success` | Happy, page with a tick | A finished run |
| `libroo-confused` | Puzzled, with a question mark | Nothing matches |
| `libroo-sorry` | Hands together | Something failed |

Show Libroo only for a real state or in a main banner. The text beside it must say the same thing.

## Logo

| File | Use |
| --- | --- |
| `libroo-lockup`, `libroo-lockup-dark` | Wide places, on light and dark |
| `libroo-icon` | 96 px and up (store, app icon) |
| `libroo-icon-small` | 32 to 95 px, no whiskers |
| `libroo-icon-16` | 16 px, drawn for that size |
| `libroo-mono` | One-colour print, uses `currentColor` |

## Colour

| Token | Light | Dark | Job |
| --- | --- | --- | --- |
| `--page` | `#FAF8FF` | `#191A2E` | Page |
| `--surface` | `#FFFFFF` | `#23243D` | Cards |
| `--soft` | `#EEEAFF` | `#30304F` | Quiet panels, hovers |
| `--body` | `#C9BFFF` | `#C9BFFF` | Libroo, soft fills |
| `--action` | `#AB9CFF` | `#AB9CFF` | The main button, with navy text |
| `--ink` | `#1E293B` | `#F5F2FF` | Text |
| `--violet` | `#5443B8` | `#C9BFFF` | Links, focus, active marks |
| `--sun` | `#FFD166` | `#FFD166` | Small highlights only |
| `--coral` | `#FF6B6B` | `#FF8A8A` | Errors |

- Never put white text on lavender.
- One main button per screen. It has a solid darker bottom edge that moves down when pressed.
- Colour never carries meaning alone: add a word or an icon.
- The build stops if a listed text or edge pair fails its contrast limit.

## Type

Nunito 700 to 800 for the wordmark and headings. Plus Jakarta Sans 400 to 700 for everything else. Figures in lists and counters are tabular. Sentence case.

## Icons

`icons.svg` holds the set: 24 px grid, one 2.2 px round line, `currentColor`. One icon per meaning, next to a word where there is room. No emojis.

## Words

Short, kind and plain. Say what happened, then one next step. No hype and no long dashes. Say "runs your list of searches, one at a time". Avoid "automate", "scrape", "bulk", "bypass" and "unlimited". Always keep "not affiliated with Google".
