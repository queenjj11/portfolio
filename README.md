# Jia Jadhav, portfolio

The site opens on a river at dusk with a paper boat already under way. Anyone can take over the steering. Below it, the site is a darkroom that the outdoors has got into. A tray of developer ripples under the pointer, water and leaves move behind the text, flowers grow as you scroll, and the cursor is a white light. Pull the cord (or use the switch in the header) to turn the room lights on.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run content:check` | Lists every placeholder still to fill in |
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks code style |
| `npm run build` | Builds for production |
| `npm start` | Serves the production build |

## Make it yours

Everything personal is in **`src/content/site.ts`**. Nothing else needs editing.

- `todo("…")` marks a placeholder, shown on the site as a dashed slot. Replace the whole call with a plain string.
- **Your headshot:** put a square picture with its background removed in `public/` (PNG or WebP, at least 1200 px, facing forward, head and shoulders) and set `person.photo`. On a Mac, Preview removes a background under Tools, Remove Background. Then set `person.face` to where your face is, so the skeleton lines up with it.
- **Start page:** the big sentence is `person.pitch` and the smaller one is `person.now`. It comes right after your name.
- **GitHub:** set `links.githubUsername` (username only). The section then shows your live profile, languages and repositories, refreshed hourly.
- **LinkedIn:** set `links.linkedin` to the full URL.
- **Email:** `links.email`.
- **Hackathons:** `hackathons`. Pictures are 16:9 in `public/hackathons/`; a YouTube `video` id adds the play button. Say "Entered" unless there was a placing.
- **Résumé:** `/resume.pdf` and the editable `/resume.docx` are both generated from the same file, so they never disagree with the site. Their bullets are the `bullets` of each project and hackathon; the summary, education, publication and certificates are in `resume`. To use your own, put it in `public/` and set `links.resumeFile`, for example `"/jia-jadhav.pdf"`.
- **Project pictures:** put a 3:2 image in `public/projects/` and set the project's `image`. Without one, the site draws a photogram. The six there now are drawn from each project's own data (SignLingo's hand is an illustration), so real screenshots can replace them at any time.

The section order and menu labels are in `nav`, in the same file.

## Change the look

- **Colours:** plum, wasabi, persimmon, salmon and teal. The page takes them from the variables at the top of `src/app/globals.css`, one set for lights off and one for lights on. The WebGL scenes take them from `src/lib/palette.ts`, so change both together.
- **Background:** each section picks its water with `data-mood`: `pond`, `fall` (the code waterfall), `wind`, `deep` or `shore`.
- **Opening and High tide:** remove `<Opening />` or `<HighTide />` from `src/app/page.tsx` to take them out. If you remove the opening, also take out the links to `#river` in `HighTide.tsx` and `Contact.tsx`.
- **Flowers:** the species, their shapes and colours are in `src/components/flora`.

In the game, arrow keys or A and D steer, space jumps, P pauses. On a phone, drag to steer and tap to jump. Each new stretch of river shows the name of a project, taken from `src/content/site.ts`. A lotus mends the boat and only grows on the narrow side of an island. The best score stays in the visitor's own browser.

## Deploy

Any host that runs Next.js works. Set these environment variables:

| Name | Needed? | What for |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Not on Vercel, which fills it in | Your real address, such as `https://example.com`. Used for search engines, link previews and the sitemap |
| `GITHUB_TOKEN` | No | Raises GitHub's request limit. A token with no permissions is enough |

## Where things are

```
src/content/site.ts     all the words and links
src/components/hero     the developer tray (water simulation and name)
src/components/film     the bent film strip for projects
src/components/lens     the lens that comes apart for skills
src/components/living   the moving background: water, code waterfall, leaves, ink trail
src/components/flora    lilies, hibiscus, orchids and the rest: shapes, petals and light
src/components/garden   the beds they grow in
src/components/real     sky, water, reflections and the camera lens shared by river and sea
src/components/sea      the great wave
src/components/game     the start page layout, its river and Paper boat (rules.ts is how it plays, scene.ts how it looks)
src/components/start    the headshot in the river and the skeleton made of code
src/components/sections one file per section
src/components/ui       cursor light, navigation, WebGL host, buttons
src/lib                 palette, shared motion, room state, GitHub, résumé (PDF and Word)
```

Each WebGL scene loads shortly before it scrolls into view, stops when off screen, and lowers its resolution on slow devices. With reduced motion switched on, scenes hold still and the lens no longer opens over the film. Without WebGL, the opening shows a still sky and the name is set in plain type.
