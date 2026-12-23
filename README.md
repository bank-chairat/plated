# Plated

Tinder for recipes: swipe right to save a dish, left to pass. It knows what is in your kitchen, so every dish shows how much of it you already have.

![Discover, explore and groceries](docs/screens.webp)

It started as a friend's idea. He kept brainstorming what the app should have and tested that everything worked, while I built the whole app in the summer of 2026. In December 2026 I redesigned the main screens around one idea: the food is on a plate, and everything else is quiet.

## What it does

- Discover: swipe through dishes. The filters read as one sentence, and you tap a word to change it.
- Explore: pick a mood, like a quick weeknight or date night, or search.
- Groceries: plan a meal and what you are missing shows up next to it. Buy it and it moves to what you have at home.
- Saved: everything you swiped right on, with folders.
- You: a calendar of what you cooked, your recipes and your activity.
- Add a recipe: fill in a page that already looks like the finished recipe, with swaps for ingredients and nutrition worked out as you type.

## Try it

Download [`demo/plated.html`](demo/plated.html) and open it. It is these same screens with a pretend database and sample data, all in one file. No account needed, and it forgets everything when you reload.

To build that file yourself you need Node.js 22.13 or newer and pnpm:

```
pnpm install
pnpm run demo
```

## Run the real app

The real app needs a Supabase project, and Stripe for the paid plan. Copy `.env.example` to `.env.local`, fill it in, then:

```
pnpm dev
```

The full database setup is not in this repo. `supabase/migrations` only has two later changes: more than one owner for a recipe, and `add_plate_image.sql`, which has to run before you can share a recipe with this version.

## Good to know

- Allergies and diets leave recipes out completely. Filters like time and cuisine only change the order. Recipes are labelled by the people who write them, so always check the ingredients yourself.
- Nutrition is an estimate from the ingredients. If one is unknown, it is left out and the page says so.
- Clubs are switched off for now, in `lib/features.ts`.
- The sign-in and first-time screens still have the older look.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Framer Motion, Supabase and Stripe. The demo runs on Preact and Vite. Fonts are Fraunces and Inter. Photo credits are in [`demo/PHOTOS.md`](demo/PHOTOS.md).
