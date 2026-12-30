# ▲ Apex Space — Personal Intelligence & Productivity Sanctuary

**A privacy-first, local-first Student Web OS hosted on AWS Amplify Hosting for $0.00/month.**  
Built for the **AWS Amplify your Ideas Competition** (`#daily-life-enhancement`).

- **Live App:** https://apex-space.amplify.app
- **Source Code:** https://github.com/ashydv-stack/apex_space
- **Demo Video:** <YOUTUBE_LINK_HERE>
- **License:** MIT (OSI-approved open source)

---

## 🎯 Why Apex Space?

Students juggle too many disconnected apps: one for daily journaling, another for class notes, a separate Pomodoro timer, a lo-fi browser tab, and spreadsheets for tracking goals and courses—most of them locked behind accounts, ads, or monthly subscriptions.

**Apex Space** brings everything into one sleek, distraction-free Student Web OS that:
- Launches instantly in **Guest Mode** with zero login walls.
- Runs **100% locally in the browser** using `IndexedDB`, `localStorage`, and an offline-first Service Worker (`sw.js` — `apex-space-shell-v18`).
- Syncs social and academic hubs cleanly with an **AWS Amplify Gen 3 backend** (Auth + PostgreSQL via PostgREST) returning single, deduplicated `200 OK` calls.
- Keeps hosting costs at **$0.00/month** on **AWS Amplify Hosting (Free Tier)**.

---

## ✨ Core Features

### 1. Daily Productivity Loop
- **Personal Diary (One Page Per Day):** Date-keyed Markdown journal with Editor/Preview toggle, word count, and automatic local persistence. Includes a one-time past-date demo seeding flag (`apex_demo_seeded`) so first-time visitors see realistic entries (*Graph BFS & System Design Prep*, *Operating Systems & Memory Paging*, *Weekly Goal Reset & Sprint Plan*) while today's page remains completely blank.
- **Songs & Audio (Web Audio API Vinyl Player):** Built-in ambient audio player powered natively by the browser's Web Audio API—zero external iframes, zero ads, and completely offline-capable.
- **Custom Pomodoro Focus Timer:** Embedded inside the Vinyl Player panel with `Focus 25m` / `Break 5m` presets, custom durations (1–180 minutes saved in `apex_pomodoro_prefs`), and automatic completion actions: plays a Web Audio triad chime, shows a toast notification, calls `streakModule.recordActivity()`, and refreshes the Study Streak heatmap immediately.
- **Study Streak Heatmap:** Visual daily consistency tracker that updates automatically from Pomodoro sessions and study activity.

### 2. Keyboard-First Web OS Craft
- **`Ctrl+K` / `Cmd+K` Command Palette:** Fuzzy-search launcher with full keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`) to jump across tabs, switch themes (*Obsidian*, *Gold Horizon*, *Velvet Pink*), toggle the Vinyl Player or Pomodoro timer, and trigger Export/Import backups.
- **Installable PWA & Offline Support:** Configured with `manifest.json` (standalone obsidian app shell) and `sw.js` (cache-first / network-fallback caching via `apex-space-shell-v18`). Installs directly on Chrome, Edge, and mobile devices and works with zero internet connection.
- **True Data Ownership (Export & Import JSON Backup):** One-click `IndexedDB` + `localStorage` backup export and validated JSON restore with confirmation checks so users can move their entire workspace between devices without cloud lock-in.

### 3. Academic & Social Workspace
- **Courses & Skill Tracks:** Curated free and recommended engineering roadmaps with local bookmarking (`apex_bookmarked_courses`).
- **Digital Library & Textbooks:** Open-access academic references with local bookmarking (`apex_bookmarked_books`) alongside a *Notes & Papers (Demo)* preview illustrating how peer-uploaded question papers are gated behind College Email Verification.
- **College Notes, Work Log, Timetable, Goals, Social Hub & Competition Hub:** Clean, focused navigation with live `global` and `general_lounge` chat channels, student leaderboard, and dynamic role-based badges (`ADMIN` / `GLOBAL USER` hydrated from `public.user_profiles`).

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    Browser["Student /<br/>Judge Browser"] --> Amplify["AWS Amplify<br/>Hosting - Free Tier"]
    Amplify --> Shell

    subgraph OfflineLayer["Offline-First Layer"]
        Shell["Apex Space App Shell<br/>Vanilla HTML / CSS / JS"]
        SW["Service Worker<br/>sw.js - apex-space-shell-v18"]
        Manifest["Web App Manifest<br/>manifest.json"]
        Shell --> SW
        Shell --> Manifest
    end

    subgraph LocalLayer["Local-First Workspace ($0/month)"]
        IDB[("IndexedDB<br/>Diary, Notes, Logs")]
        LS[("localStorage<br/>Bookmarks, Prefs,<br/>apex_demo_seeded")]
        Audio["Web Audio API<br/>Vinyl Player & Chime"]
        Cmd["Command Palette<br/>Ctrl+K / Cmd+K"]
    end

    subgraph BackendLayer["Live Backend (AWS Amplify Gen 3)"]
        Fetch["js/amplify-config.js<br/>gen3Fetch() + Dedup"]
        Auth["Amplify Gen 3 Auth<br/>x-amplifygen3-session"]
        DB[("PostgreSQL / PostgREST<br/>user_profiles, chat_messages,<br/>leaderboard")]
        Fetch --> Auth
        Fetch --> DB
    end

    subgraph Phase2["Phase 2 Roadmap (Hardening & Scale)"]
        Cognito["Amazon Cognito / 3-Segment JWT<br/>College Email Verification"]
        Lockdown["security_lockdown.sql<br/>Revoke anon -> Strict RLS"]
        AppSync["AWS AppSync & S3<br/>Peer Notes, Chat & Domain Filters"]
        Cognito --> Lockdown --> AppSync
    end

    Shell --> IDB
    Shell --> LS
    Shell --> Audio
    Shell --> Cmd
    Shell --> Fetch
    Shell -.-> Cognito

```
---
    
### 3.🛡️ Auth & Security Status (v18)
Dynamic Role Badge: js/auth.js renders ADMIN vs. GLOBAL USER strictly from profile.role in public.user_profiles—zero hardcoded email checks.

Deduplicated Startup Calls: gen3Fetch() in js/amplify-config.js coalesces concurrent startup fetches so user_profiles, chat_messages (global and general_lounge), and leaderboard each fire once (200 OK).

Session & RLS Note: Because Amplify Gen 3 /auth/ currently returns an opaque session token (x-amplifygen3-session) instead of a 3-segment JWT (eyJ...), PostgREST uses scoped anon read/write policies for the demo (200 OK). security_lockdown.sql is ready to run as soon as 3-segment JWT / Cognito auth is enabled in Phase 2.

🚀 How to Run Locally
Bash
git clone [https://github.com/ashydv-stack/apex_space.git](https://github.com/ashydv-stack/apex_space.git)
cd apex_space
npm install
node --check js/amplify-config.js
node --check js/auth.js
node --check sw.js
npm run build
Serve the static folder with any HTTP server (e.g., npx serve .) and open the printed http://localhost:<port> URL.

### 4.🗺️ Future Enhancements & Business Model
Apex Space is built to remain $0.00/month for core individual productivity while scaling cleanly into a sustainable campus platform via AWS Amplify Gen 2:

Campus-Domain & Global Course Discovery (Amplify Gen 2): Using Amazon Cognito email-domain verification, students will be able to filter the Courses tab to see which skill tracks and certifications peers within their own college domain are taking—or switch to a Global View comparing trending courses across all universities.

Peer Notes & Question Paper Exchange: Unlocking the Notes & Papers tab with Cognito + Amazon S3 so verified seniors can upload past exam papers and notes accessible strictly to their campus domain.

Real-Time Student Chat & Live Coding Leaderboards: Wiring Social Hub and Competition Hub to live LeetCode/GitHub stats and authenticated campus channels.

Managed B2B Campus Instances: Offering colleges turnkey, private Amplify Gen 2 deployments with campus branding, analytics, and verified academic hubs.
