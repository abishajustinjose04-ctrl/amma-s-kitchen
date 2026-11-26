# Amma's Kitchen

**Every recipe has a story. Every story deserves to be saved.**

Amma's Kitchen is an AI-powered family cookbook and cooking community built with React, TypeScript, Tailwind CSS, Express, SQLite, and the Google Gemini API (`@google/genai`).

## Core Features

- **Editorial Homepage & Cookbooks**: Curated horizontal carousels, rotating sample inspiration ("A Taste of Home"), and light/dark theme persistence.
- **Global Search & Discover**: Full-text search across dish names, Tamil titles, ingredients, cuisines, and cookbooks with meal, dietary, difficulty, and time filters.
- **"What Can I Cook Today?" AI Ingredient Assistant**: Select pantry ingredients, meal preferences, and allergies to generate structured Gemini recipe suggestions separating available vs. missing ingredients.
- **AI Recipe Creator (Voice & Text)**: Capture family recipes by Web Speech API voice (English, Tamil, Tamil-English mixed) or natural text, structure them with Gemini AI for review, or enter recipes manually with family memory fields.
- **Plate It Beautifully**: Interactive visual plating diagram (Banana Leaf, Brass Thali, Ceramic Plate) with optional Gemini plating customization.
- **Interactive Cooking Mode**: Distraction-free step-by-step cooking screen with countdown timers, ingredient checklist, voice readout (Web Speech Synthesis), and Screen Wake Lock support.
- **Smart Serving Calculator & Shopping List**: Proportional quantity scaling with manual overrides and categorized pantry shopping checklists.
- **Community & Family Stories**: Public/private recipe visibility, favourites, likes, ratings, threaded comments & replies, public cook profiles, sharing cards, and content reporting.

## Environment Variables

Copy `.env.example` and set:

- `GEMINI_API_KEY`: Server-side Google Gemini API key (configured via Settings > Secrets in AI Studio).
- `APP_URL`: Public application URL.
- `SESSION_SECRET`: Optional session signing secret (falls back to a random in-memory secret).

## Development & Production

```bash
# Install dependencies
npm install

# Run unit tests
npx --yes tsx --test src/utils/recipeMath.test.ts

# Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# Build frontend & run production server
npm run build
npm start
```
