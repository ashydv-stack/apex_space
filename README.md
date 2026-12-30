# Apex Space

**An offline-capable, local-first Student Web OS built and deployed on AWS Amplify.**

- **Live App:** https://apex-space.amplify.app
- **Source Code:** https://github.com/ashydv-stack/apex_space
- **Competition:** AWS Amplify your Ideas Competition (`#daily-life-enhancement`)
- **Demo Video:** <YOUTUBE_LINK_HERE>
- **License:** MIT (OSI-approved open source)

---

## Overview

Apex Space brings a student's daily workspace—personal markdown diary, college notes, study streak tracker, social chat rooms, and leaderboard—into a single fast web app that works even on spotty campus Wi-Fi.

Instead of forcing heavy frameworks or blocking users behind slow cloud spinners, Apex Space combines a **zero-framework Vanilla HTML5/CSS3/ES6+ frontend** with an **offline-first Service Worker (`apex-space-shell-v18`)**, browser storage (`IndexedDB` + `localStorage`), and a live **AWS Amplify Gen 3 backend** (Auth + PostgreSQL via PostgREST).

---

## Key Features

- **Offline-First Shell:** Cached via Service Worker (`apex-space-shell-v18`) with instant local hydration from `IndexedDB` and `localStorage`.
- **Personal Diary & Notes:** Date-keyed markdown journal with live editor/preview toggle and local persistence.
- **Social Hub & Leaderboard:** Live `global` and `general_lounge` chat channels and student leaderboard backed by AWS Amplify Gen 3 PostgreSQL (PostgREST).
- **Dynamic Role-Based UI:** Top-bar role badge (`ADMIN` / `GLOBAL USER`) hydrated dynamically from `public.user_profiles`—zero hardcoded admin email checks in the client.
- **Deduplicated Startup Hydration:** Centralized `gen3Fetch()` helper with in-flight request deduplication so `user_profiles`, `chat_messages`, and `leaderboard` each fire once per load (`200 OK`).
- **3D Mascot & Themes:** Lightweight custom `haunter-3d.bin` mascot and Obsidian dark theme.

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, CSS3, ES6+ JavaScript (zero framework) |
| **Offline Layer** | Service Worker (`apex-space-shell-v18`), IndexedDB, `localStorage`, Web Audio API |
| **Hosting** | AWS Amplify Hosting (Free Tier) |
| **Authentication** | AWS Amplify Gen 3 Auth (`x-amplifygen3-session`) |
| **Database / API** | AWS Amplify Gen 3 PostgreSQL exposed via PostgREST (`/rest/user_profiles`, `/rest/chat_messages`, `/rest/leaderboard`) |

---

## How to Run Locally

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/ashydv-stack/apex_space.git](https://github.com/ashydv-stack/apex_space.git)
   cd apex_space
