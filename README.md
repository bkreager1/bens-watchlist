# Ben's Watchlist

A personal, hand-curated collection of movies, TV shows, and pop culture picks. Built as a multi-page static site with a cinematic dark theme — no movie posters or stock photos, just typography, gradients, and motion doing the work.

**Live site:** https://btcsoftware.pro/bkreager1/AI/project2/

## Features

- Three pages: Home, Watchlist, and Pop Culture Picks
- Cinematic dark theme with gold/amber accents and a subtle film-grain overlay
- Sticky header styled as a film strip — sprocket perforations along the top and bottom edges
- Hero section with animated glow effects, scroll-revealed content, and counting stat numbers
- 15 hand-tagged titles filterable by genre (Comedy, Action, Sci-Fi, Drama, Fantasy, Horror, Animation, Superhero, Comfort Shows, Nostalgia Picks) and by type (Movies / TV Shows)
- Live search that combines with the active filter
- "Pick Your Vibe" shelf with curated mood-based filters (Comedy Night, Something Intense, Comfort Rewatch, Big Movie Night, Nostalgic Pick, Superhero Mood, Easy Background Watch, Worth the Hype)
- Staggered slide-up animation when filters change
- Mouse-tracked gold glow on each card hover
- Empty state when filters or search return zero matches
- Scroll progress bar at the top of every page
- Custom 404 page in the same theme
- Fully responsive — desktop, tablet, and mobile (sliding hamburger menu under 880px)
- Accessibility touches: `aria-current` on nav, `prefers-reduced-motion` support, focusable cards, keyboard-friendly controls

## Tech stack

Plain HTML, CSS, and JavaScript. No frameworks, no build step, no runtime dependencies.

## Project structure

```
.
├── index.html       Home page (hero, featured picks, vibe shelf, mood grid)
├── watchlist.html   Full watchlist with filter bar, search, and grid
├── picks.html       Pop Culture Picks (the Awards, Watch Next, Quick Opinions)
├── 404.html         Not-found page in the same theme
├── styles.css       Single stylesheet, organized in commented sections
├── script.js        Single script — nav, animations, filters, search, progress bar
└── .gitignore
```

## Local development

No build step. Open any of the HTML files directly in a browser, or serve the folder with a static server:

```bash
# Python
python -m http.server 8000

# Node
npx serve
```

Then visit `http://localhost:8000`.

## Design notes

- **Typography:** Inter for body text, Playfair Display for display headings.
- **Color palette:** Deep black, charcoal, and dark navy backgrounds with a warm amber gold accent (`#d4a24c`) and a subtle warm red (`#b1361f`) used sparingly for highlights.
- **No images.** Every visual element is generated from CSS gradients, SVG, or unicode. Keeps the page weight low and the aesthetic consistent across pages.

## License

Personal project. All recommendations are personal opinions.
