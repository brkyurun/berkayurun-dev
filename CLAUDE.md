# Berkay's website

A personal website for berkayurun.dev: mostly a place of their own on the internet, partly a showcase of frontend work, with a blog later. A small blocky bear with a "c:" smile types at a laptop and swings his feet.

It's live at berkayurun.dev (and www), hosted on Cloudflare. It's separate from Groove Tools. Don't change that project from here.

## Commands

- `pnpm dev` starts the site
- `pnpm test` runs the tests, `pnpm build` checks types and builds
- `pnpm deploy:staging` updates the test copy on workers.dev. It never happens by itself
- A push to `main` that passes the tests goes live on berkayurun.dev by itself (`.github/workflows/release.yml`), so only push when asked

## Agreed direction

- The page is the bear's room: content on the left, him on the right, no edge between them.
- Light mode is a sunny window. Dark mode is stars and a lit desk lamp. The window follows Istanbul's seasons, and sunrise and sunset by the visitor's clock. Now and then a bird lands on the sill, a star falls, or, very rarely, a UFO passes.
- The background is phthalo green: a pale tint by day, very deep at night.
- Pointing at a project makes him turn his laptop round to show it: Groove Tools (he pushes his chair back and plays guitar; from back to front it goes bear, guitar, desk), Relay (he checks a tiny phone, marked as in progress) and this website (he waves). Tapping him goes through them too, which is how phones do it.
- The typeface is Monaspace Xenon, for easy reading.
- The words are dry and a little silly, never salesy. Berkay is a frontend developer, metalhead, gym person and cat person.
- When nobody touches the page for five seconds he looks both ways and sneaks in some curls, one paw still on the keyboard. Any movement and he's back to typing. Pressing him reaches the curls too.
- The bottle of Mooscle Water looks like a kelp shake from SpongeBob on purpose.
- When somebody arrives he stops typing, turns to face them, waves, and turns back to work. Following the pointer was tried and taken out: it left no room for everything else he does.
- "Try things", beside "Switch to night", plays whatever the room can do. It shows up after a visitor's first discovery (Marmot, the bear, the lamp, catching the curls, or something turning up outside), and after 30 seconds at the latest. Curls, Marmot's exit, the shooting star and the UFO are "???" there until they've been seen. The room has to stay in view while the menu is open.
- Marmot has patience for three presses: one eye, then angry eyes (eyebrow and eye are one shape, and no mouth), then flat ears and a tail slapping the floor. The fourth time he gets up, stretches, stares and walks out, and the bear's smile turns into `:c`. Until Marmot is back, the bear mopes: he leans in, pulls the lid down by its top edge with both paws as he sits back, and stays there: laptop shut, paws laced together on it, head down, like SpongeBob alone at his table. Every 11 seconds or so his eyes fill up, a tear runs down each cheek, and he wipes them with his right paw. He does nothing else in that time, whatever is pointed at or pressed. This one is personal, so keep it sincere. Saying sorry brings him back to sulk with his back to us. Otherwise he strolls in by himself after two minutes. Left alone for 20 seconds, he forgets. He also opens one eye while the bear says hello.
- A small label above Marmot says what pressing him does. It shows when pointed at, for a moment after the hello, after a tap on a phone, and all the time he's away.
- He nods to music while he works. Headphones and glasses were tried and taken out: his plain face is what makes him cute.
- Posts are .mdx files. No CMS.
- Work goes step by step, with feedback after each one.

## Layout

- `src/pages/index.astro` the page's words, `src/styles/page.css` its colours, type and layout. On phones the order is name, bear, work.
- `src/bear/motion.ts` every movement as a plain function of time. No three.js, nothing remembered between frames.
- `src/bear/model.ts` his shape, the desk and chair. `blocks.ts` makes the square blocks and their pixel surface, `face.ts` the pixel face.
- `src/bear/shaker.ts` the bottle, with its own tiny pixel letters.
- `src/bear/cat.ts` Marmot's shape. `marmot.ts` his patience, every pose on his way out and back, and what the bear makes of it. No three.js in that one.
- `src/found.ts` what a visitor has discovered, kept on their own device. `src/bear/menu.ts` the "Try things" menu, and `connect.ts` decides what its buttons do.
- `src/calm.ts` whether things should move. `src/bear/quality.ts` how finely he's drawn.
- `src/theme.ts` day or night: follows the device until the visitor chooses, with the lamp or the button.
- `src/bear/stage.ts` the order things happen in when he changes what he's doing: put down, turn the laptop, pick up. Before a set of curls it also has him look around.
- `src/bear/tears.ts` when he tears up and wipes his eyes.
- `src/bear/stealth.ts` his guitar: a black Stealth like Chuck Schuldiner's, whose band Death Berkay loves. It's an easter egg, so nothing on the page explains it. No logos. It hangs low and is a bit too big for him. Smaller and higher, it looked like a balalaika. His arm goes between the two wings at the back.
- `src/bear/props.ts` the laptop, guitar and phone. `screens.ts` draws what's on the laptop, `places.ts` says where things are, `connect.ts` joins the project list to him.
- `src/bear/room.ts` the window and desk lamp. `view.ts` draws what's outside the window, `outside.ts` decides what that is: season, sunset and rare moments.
- `src/bear/scene.ts` camera, light, day and night, resizing, pausing and cleaning up. The floor and wall only catch shadows; their colour is the page's own background.
- `src/bear/settings.ts` what can be adjusted by feel. `panel.ts` has sliders, only while developing ("Sliders", top right).
- `future-ideas.md` things to come back to later.

## Conventions

- `public/share.png`, `still-day.webp` and `still-night.webp` are pictures of the scene. Make them again when the room or his looks change.
- The `google-site-verification` record on berkayurun.dev, and the records for `groove-tools` and `groove-tools-staging`, must stay: Groove Tools' sign-in needs them.

- Everything is made from square blocks in code, in the spirit of Minecraft but drawn from scratch. No downloaded models, and never textures from the game.
- Nothing may cut through anything else, also halfway through a change. `clearance.test.ts` and `changes.test.ts` check every moment, `arms.test.ts` checks his arms and their speed. After moving anything, run it, then look: things can be clear of each other and still hide each other.
- He moves calmly: an elbow travels along with its paw instead of snapping ahead, and changes take their time (`stage.ts`). The pace was tuned by feel with Berkay, between a rushed and a sleepy version, so don't change it unasked. Marmot's time runs a little slower whenever he's on his way somewhere.
- Berkay notices every detail, so look at new movements frame by frame and up close, not only at full size. His arms always have the same length: `ARMS` in `motion.ts` says which way an elbow points, and `model.ts` works out where that puts it. Both halves share the same twist. In a curl only his forearm moves. When nothing on the desk has to move, his paws go straight from one thing to the next, the short way round.
- Every pixel is the same size (`PIXEL`), except the face and ears, which use half of it (`FINE`). The bear as a whole is then scaled down (`CUB` in `model.ts`), so his pixels are slightly smaller than the furniture's.
- Anyone can stop the movement with "Hold still", which stays outside the menu so it can be found right away. He also holds still for people whose device asks for less motion, and pauses when he can't be seen. Everything new has to work while he holds still.
- Text never waits for him to load. When he can't be loaded or drawn, his picture takes his place, and nothing that needs him can be reached before he's there.
- The room adapts: at most about 60 pictures a second, no more pixels than a 4K screen, and up to two steps down (shadows first, then sharpness) on devices that can't keep up. Shadows are the expensive part, not shapes. "Quality" in the sliders shows each step.
- Contrast is at least 4.5 for text and 3 for the edges of buttons. High contrast mode takes backgrounds away, so check that what's on can still be told apart.
- Phones matter as much as desktops. Check 320 px wide, and a phone on its side.
- The repository is public. Commit with the GitHub noreply address, and keep private details out. The email address and phone number never go on the site, and neither does the CV, which has both.
- TypeScript stays on version 6 until `@astrojs/check` supports 7.
