# Apex Space

**A local-first productivity and academic web OS built with Vanilla HTML5, CSS3, ES6+ JavaScript, IndexedDB, Web Audio API, and deployed on AWS Amplify Hosting.**

🚀 **Live Demo:** [https://apex-space.amplify.app](https://apex-space.amplify.app)  
📦 **Repository:** [https://github.com/ashydv-stack/apex_space](https://github.com/ashydv-stack/apex_space)

---

## Why Apex Space?

Most productivity apps lock you behind a login wall and send your personal diary, college notes, and study logs straight to a third-party cloud. **Apex Space** flips that around:

- **Zero-Friction Guest Mode:** Opens directly into a working workspace (12-day streak, notes, leaderboard, Social Hub) with no sign-up required.
- **Local-First by Default:** Your diary entries, college notes, work logs, and courses stay in your browser via **IndexedDB**, with built-in **Export Backup**.
- **Built-in AI Companion (Local Smart Mode + BYOK):** Chat with three themed AI companions (**Obsidian**, **Gold Horizon**, and **Velvet Pink**) right out of the box—no mandatory API keys, plus an optional Bring Your Own Key (BYOK) drawer with a clear-key control.

---

## Key Features

- **Personal Diary:** Date-keyed journal entries with Markdown support (`# Title`, `**bold**`, `*italic*`, lists, quotes) and live Preview mode, auto-saved locally.
- **Study Streak:** Visual streak tracking and heatmap to keep daily momentum visible.
- **College Notes, Courses, Library & Work Log:** Unified academic and productivity tabs in one fast sidebar.
- **Competition Hub:** Coding leaderboard aggregating stats across GitHub, LeetCode, HackerRank, and TryHackMe.
- **Social Hub:** Collaborative lounge interface designed to stay lightweight and responsive.
- **Web Audio API Vinyl Player:** Built-in ambient music playback for deep focus sessions.
- **Themed AI Companions:** Switch between **Obsidian**, **Gold Horizon**, and **Velvet Pink** with instant Local Smart Mode replies and optional BYOK Gemini integration.
- **One-Click Backup:** Export your local workspace data anytime.

---

## Tech Stack

- **Frontend:** Vanilla HTML5, CSS3, ES6+ JavaScript (zero heavy framework overhead)
- **Local Persistence:** IndexedDB & `localStorage`
- **Audio:** Web Audio API
- **Hosting & CI/CD:** AWS Amplify Hosting (automated GitHub deploys from `main` to `dist/`)
- **Backend Architecture (Prepared):** AWS Amplify Gen 2 (`amplify/backend.ts`, `auth`, `data`, `storage`) ready for optional cloud sync

---

## Run Locally

```bash
git clone [https://github.com/ashydv-stack/apex_space.git](https://github.com/ashydv-stack/apex_space.git)
cd apex_space
npx serve .
