# Kaeru: app review and marketing plan (2026-12-08)

How this was made: typecheck, lint and tests were run. The code was reviewed for bugs (Gemini) and for UX (Claude), and the competitors were researched (Gemini). Bugs marked **confirmed** were checked in the code by hand. The others are likely but unchecked. Nothing has been run on a device.

## 1. What works

- Typecheck, lint and all 1,012 tests (38 suites) pass.
- The data layer is careful: atomic SQLite writes, change tracking by trigger, and backups checked (schema, paths, SHA-256).
- Grammar reviews guard against double taps, undo restores the card's earlier state, and Japanese keyboard input and particle traps are handled.
- The dates in stats, the forecast and the queue are safe across daylight-saving changes.
- The design holds together: a real light and dark palette, labelled buttons, and consistent lesson, review and placement screens.
- The sentence checker scores about 98% on the validation set, and it works offline at no cost per check.

## 2. Bugs, ranked

| # | Bug | Status | Fix |
|---|---|---|---|
| 1 | **Sign out, then sign back in: old data on this phone overwrites newer cloud progress.** Signing out never clears `meta.syncedUserId` (only deleting the account does, `settings/account.tsx:84`). Signing back in then skips the check of which copy to keep (`sync/useCloudSync.ts:44`) and uploads this phone's older data. | **confirmed** | Clear `syncedUserId` and `lastCloudSync` on sign-out, the same way account deletion does. |
| 2 | **The sentence model (about 265 MB) may need downloading again after an app update.** The full file path is stored (`sentence/model.ts:117,180`), and iOS can change the app's folder path on update. If it does, the file isn't found and its record is wiped. | **confirmed** (path stored in full) | Store the path relative to `documentDirectory`. |
| 3 | **A false streak day at midnight.** Today and Progress update `now` but keep yesterday's data (`daily/useToday.ts:61`). Just after midnight, the plan can count as met for the new day and gets saved as a goal day. | **confirmed** | Add the day key to `load`'s dependencies, and don't mark a day whose data was loaded on an earlier day. |
| 4 | **App-time tracker plus restore.** If a backup or cloud restore happens while the app is open, the tracker can later update a restored entry with the same id and stretch it. | likely | Reset the tracker (`begin(now)`) after a restore. |
| 5 | Email sign-in during onboarding can leave the user on the email screen: `email-auth` isn't under either guard (`app/_layout.tsx:99`). | likely | Call `router.replace('/')` in `done()` when the user wasn't onboarded yet. |
| 6 | The password-reset link can't open `new-password` while signed out (it's behind `guard={onboarded}`). | likely | Move `new-password` outside the guard. |
| 7 | Anki study screen: double-tapping a grade or Undo has no lock, so it can log a review twice or skip a card (`anki/[deck].tsx`). | likely | Add the same `busy` lock that `ReviewSession` uses. |
| 8 | Large Anki decks: every sync uploads all the Anki tables (tens of MB), and exporting media builds the whole zip in memory. | likely | Later. This matters only for heavy Anki users. |
| 9 | Long ranges on the Progress Time tab show 0 beyond 120 days, and streak notifications look at only 60 days (milestones at 100 days and up never fire). | likely | Raise the windows, or query by the range the user picked. |
| 10 | The Anki "end of day" adds 24 hours, which is wrong on daylight-saving days (`anki/repo.ts:26`). | likely | Use the same local-date helper as `stats/dates.ts`. |

Fix 1–3 before any marketing push. Bug 1 loses real progress, and 2 and 3 make the app look broken.

## 3. What looks wrong or feels rough

1. **Onboarding is 7 screens and about 13 taps before the first question.** Keep level, kana and account. Use defaults for the pace, time goal, Anki and model download, and add a "Customize" row on Today.
2. **The sentence-model download (100+ MB) is offered before the user has seen a lesson.** Offer it after the first finished lesson.
3. **Reminders are off, and the app never asks for them** (`state/settings.ts:52`; permission is asked only in Settings). For a daily-habit app this is the biggest retention loss. Ask once, right after the first lesson.
4. **The first lesson shows every section** (structure, how it works, nuance, mistakes, comparisons, examples). Show structure, a short explanation and 2 examples, with the rest behind "More".
5. **Nobody is told that romaji turns into kana.** Show a one-time line on the first typed question.
6. **Too many apps in one:** grammar, Anki flashcards, a time tracker with Shortcuts and Toggl import, kana, and sentence AI. The Timer is a full tab. Hide Timer (and maybe Cards) until the user turns it on, so the first week reads as "daily JLPT grammar".
7. **Different names for one thing:** the Cards tab, "Flashcards" on the screen and in Settings, and "Go to Cards". Pick one.
8. **Jargon:** "Stability", "Recall now", "Desired retention", "Suspended", and the "Learn / Due" column heads. Use plain words and put the memory stats under "Advanced".
9. **Settings uses kanji tiles as icons** (日, 札, 文, 鈴, 色, 人), which mean nothing to beginners. Use real icons.
10. **The profile says "Not signed in"**, which reads like an error. Say "Guest" and offer "Back up your progress".
11. **Hardcoded colours** in `progress.tsx:63` and `anki/[deck].tsx:34-39` have low contrast in dark mode. Use the palette.
12. **Large text isn't handled** (no `maxFontSizeMultiplier` anywhere). Pills and stats will clip at large Dynamic Type sizes.
13. **Tap targets under 44pt:** the deck gear (32), quiz undo (34), goals add (36) and timer chip (40).
14. **Actions hidden in plain system alerts:** the deck add menu, deck options, grammar unit options and the timer menu.
15. **Today shows the date three times.**
16. **A blank screen while fonts load** (`app/_layout.tsx:124` returns null). Keep the splash screen up until they're ready.
17. The tab bar was redone today as the native iOS 26 Liquid Glass bar (not yet checked on a device).

## 4. Features to add, in order

1. **Ask for reminders and add a review prompt** after early wins (Apple's `SKStoreReviewController`, via `expo-store-review`). Low cost, high payoff.
2. **Audio for example sentences**, with offline system voices (`expo-speech`). Every competitor has audio, so it's the most expected missing feature.
3. **Home and lock-screen widgets**: streak, and reviews due. They help retention and look good in App Store screenshots.
4. **A share card** for streaks, finished levels and the first correct sentence. Free word of mouth.
5. **JLPT-style mini mock tests** per level (grammar section format), timed around July and December.
6. Later: short reading passages, Android (most Discord and Reddit learners aren't on iPhone, which limits word of mouth), and the LLM "Why was this wrong?" from the earlier note.

## 5. Marketing plan

### Positioning
**"JLPT grammar, one station at a time."** The full N5→N1 grammar as a train map, daily spaced-repetition reviews, and a sentence checker that runs privately on your phone. Free, offline, no ads.

Who it's for: N5–N3 learners who find Bunpro rigid or web-like, Duolingo too shallow, and Anki too much work. Anki users are a second group: the import plus a modern iOS app is a real draw, since AnkiMobile costs $24.99.

What makes it different, in order: (1) **writing your own sentences, checked offline by AI, free**; (2) the train map; (3) all 421 points free; (4) it imports your Anki decks.

### ⚠️ The name
Another paid Japanese-learning app called **Kaeru** is already on the App Store (id 6740145807, kaeru-jp.app). App Store search, reviews and word of mouth will mix the two up. Decide this first:
- At least, use a distinct listing name and subtitle, such as "Kaeru: JLPT Grammar Map", and always say "JLPT grammar" next to the name.
- Check for trademark risk before spending on brand. If you'd rather rename, do it now, while nobody knows either name yet.

### Phase 0: get ready (Dec–Jan, about 3 weeks)
- Fix bugs 1–3 and do UX items 1–5 above.
- **App Store page:**
  - 6 screenshots: the map, the lesson, the sentence check, the streak and widgets, Anki import, dark mode.
  - A 15–20 second preview video.
  - Keywords: JLPT, N5, N4, N3, Japanese grammar, SRS, kana, Anki, particles.
- **A one-page website** with a privacy section. It also gives Reddit and creators a link to share. You could host it on your existing server.
- **Measure with App Store Connect only:** downloads, sessions and retention. No analytics SDK, which keeps the privacy promise.
- **TestFlight beta with 20–50 real learners**, from small Discord servers and your circle. This is also the planned beta for the sentence checker (P6).

### Phase 1: soft launch (late Jan–Feb)
- **r/LearnJapanese:** read the self-promotion rules, then use the resources/self-promo thread or message the mods first. Be open that you're the developer. Answer every comment and ship fixes visibly ("you asked, it's in 1.3").
- Also post in r/JLPT and r/LearnJapaneseNovice, plus the Discord servers TheMoeWay and EJLX. Take part there before you post the app.
- **Build in public:** 2–3 short videos a week on TikTok, Reels and Shorts. Ideas: "Can you spot the mistake? (N3)" quizzes, the frog reacting, the train map filling up, "AI grading my Japanese on airplane mode".

### Phase 2: the JLPT season (Mar–Apr, registration for the July test)
- Run a "July JLPT plan" campaign: pick your level, and the app sets a daily pace that finishes the level by the test.
- Contact **10–20 small creators** (5k–100k followers) who teach Japanese grammar, rather than the big names. Offer the app, plus a feature request they can name.
- Launch on Product Hunt for backlinks and press, and write one Japanese-learning blog post a month: for example "Every N3 grammar point, in a map", or "ばかりに vs おかげで".

### Phase 3: cram season (May–Jun, and again Oct–Nov for December)
- Run a 30-day streak challenge before the test, with the share card.
- Release the mock tests here.
- Ask satisfied users for App Store reviews right after a good session.

### Money
Stay free until you have about 1,000 monthly active users and good retention (day 30 above 10%). Then add **Kaeru Plus**:
- About $4.99 a month or $39.99 a year, plus a lifetime option around $99. Learners in this niche expect a lifetime option and November–December sales.
- Plus would cover audio, mock tests, widgets and themes, and later LLM explanations.
- All lessons, reviews and the sentence checker stay free, because that's the hook and it costs you nothing to run.
- Precedents: Bunpro ($5 a month, $150 lifetime), Renshuu (generous free tier plus Pro), Wagotabi ($4.99 one-time).

### Budget
About $0–200. Apple's developer fee is already paid. Optional extras: about $100 of creator gifts or a small Apple Search Ads test on "JLPT grammar" around March.

### Targets to watch
- Monthly: downloads, day-1 / day-7 / day-30 retention, lessons finished per user, sentences written, and the App Store rating (aim for 4.6 or higher, with 50+ reviews before paid marketing).
- One clear goal for the July 2027 JLPT: **1,000 monthly active users, with day-30 retention at 10% or more.**

## Sources
- Competitor pricing (gathered by Gemini, unchecked):
  - [Bunpro](https://bunpro.jp/pricing)
  - [Renshuu Pro](https://www.renshuu.org/pro)
  - [WaniKani](https://www.wanikani.com)
  - [Migaku](https://migaku.com/pricing)
  - [LingoDeer](https://www.lingodeer.com/pricing)
  - [Satori Reader](https://www.satorireader.com)
  - [MaruMori](https://marumori.io/pricing)
  - [Wagotabi](https://www.wagotabi.com)
  - [AnkiMobile](https://apps.ankiweb.net)
- JLPT dates: [jlpt.jp](https://www.jlpt.jp/e/)
- The other app named Kaeru: [App Store listing](https://apps.apple.com/us/app/id6740145807)
