# ▲ Apex Space — Personal Intelligence & Productivity Sanctuary

> **A privacy-first, local-first Student Web OS hosted on AWS Amplify Hosting for $0.00/month.**  
> Built for the **AWS Amplify your Ideas Competition** (*Daily Life Enhancement* category).

[![Hosted on AWS Amplify](https://img.shields.io/badge/Hosted%20on-AWS%20Amplify-FF9900?style=flat-square&logo=awsamplify&logoColor=white)](https://apex-space.amplify.app)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline%20Ready-10b981?style=flat-square)](./manifest.json)
[![Cost](https://img.shields.io/badge/Infra%20Cost-%240.00%2Fmonth-000000?style=flat-square)](#architecture--design-decisions)

---

## 🎯 Why Apex Space?

Students juggle too many disconnected apps: one for daily journaling, another for class notes, a separate Pomodoro timer, a lo-fi browser tab, and spreadsheets for tracking goals and courses—most of them locked behind accounts, ads, or monthly subscriptions.

**Apex Space** brings everything into one sleek, distraction-free **Student Web OS** that:
- Launches instantly in **Guest Mode** with zero login walls.
- Runs **100% locally** in the browser using **IndexedDB**, `localStorage`, and an offline-first **Service Worker (`sw.js`)**.
- Keeps hosting costs at **$0.00/month** on **AWS Amplify Hosting (Free Tier)**.

---

## ✨ Core Features

### 1. Daily Productivity Loop
- **Personal Diary (One Page Per Day):** Date-keyed Markdown journal with Editor/Preview toggle, word count, and automatic local persistence. Includes a one-time past-date demo seeding flag (`apex_demo_seeded`) so first-time visitors see realistic entries (`Graph BFS & System Design Prep`, `Operating Systems & Memory Paging`, `Weekly Goal Reset & Sprint Plan`) while today's page remains completely blank.
- **Songs & Audio (Web Audio API Vinyl Player):** Built-in ambient audio player powered natively by the browser's Web Audio API—zero external iframes, zero ads, and completely offline-capable.
- **Custom Pomodoro Focus Timer:** Embedded inside the Vinyl Player panel with `Focus 25m` / `Break 5m` presets, custom durations (1–180 minutes saved in `apex_pomodoro_prefs`), and automatic completion actions: plays a Web Audio triad chime, shows a toast notification, calls `streakModule.recordActivity()`, and refreshes the **Study Streak** heatmap immediately.
- **Study Streak Heatmap:** Visual daily consistency tracker that updates automatically from Pomodoro sessions and study activity.

### 2. Keyboard-First Web OS Craft
- **`Ctrl+K` / `Cmd+K` Command Palette:** Fuzzy-search launcher with full keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`) to jump across tabs, switch themes (**Obsidian**, **Gold Horizon**, **Velvet Pink**), toggle the Vinyl Player or Pomodoro timer, and trigger Export/Import backups.
- **Installable PWA & Offline Support:** Configured with `manifest.json` (standalone obsidian app shell) and `sw.js` (cache-first / network-fallback caching via `apex-space-shell-v2`). Installs directly on Chrome, Edge, and mobile devices and works with zero internet connection.
- **True Data Ownership (Export & Import JSON Backup):** One-click IndexedDB + `localStorage` backup export and validated JSON restore with confirmation checks so users can move their entire workspace between devices without cloud lock-in.

### 3. Academic & Social Workspace
- **Courses & Skill Tracks:** Curated free and recommended engineering roadmaps with local bookmarking (`apex_bookmarked_courses`).
- **Digital Library & Textbooks:** Open-access academic references with local bookmarking (`apex_bookmarked_books`) alongside a **Notes & Papers (Demo)** preview illustrating how peer-uploaded question papers are gated behind **College Email Verification**.
- **College Notes, Work Log, Timetable, Goals, Social Hub & Competition Hub:** Clean, focused navigation designed around student life without unnecessary storefront clutter.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    User[Student / Judge Browser] --> Amplify[AWS Amplify Hosting - Free Tier]
    Amplify --> AppShell[Apex Space App Shell<br/>Vanilla HTML / CSS / JS]

    subgraph PWA ["Offline-First Layer"]
        AppShell --> SW[Service Worker<br/>sw.js - apex-space-shell-v2]
        AppShell --> Manifest[Web App Manifest<br/>manifest.json]
    end

    subgraph LocalEngine ["Local-First Workspace ($0/month)"]
        AppShell --> IDB[(IndexedDB<br/>Diary, Notes, Logs)]
        AppShell --> LS[(localStorage<br/>Bookmarks, Prefs, apex_demo_seeded)]
        AppShell --> Audio[Web Audio API<br/>Vinyl Player & Chime]
        AppShell --> Cmd[Command Palette<br/>Ctrl+K / Cmd+K]
    end

    Audio --> Pomo[Custom Pomodoro Timer<br/>1–180 min]
    Pomo -->|Session Complete| Streak[Study Streak Heatmap]
    Streak --> IDB

    IDB --> Backup[Export / Import JSON Backup]
    LS --> Backup

    subgraph Roadmap ["Phase 2 Roadmap (AWS Amplify Gen 2)"]
        AppShell -.-> Cognito[Amazon Cognito<br/>College Email Verification]
        Cognito -.-> AppSync[AWS AppSync & S3<br/>Peer Notes, Chat & Domain Filters]
    end
```
---

## 🗺️ Future Enhancements & Business Model

Apex Space is built to remain **$0.00/month** for core individual productivity while scaling cleanly into a sustainable campus platform via **AWS Amplify Gen 2**:

- **Campus-Domain & Global Course Discovery (Amplify Gen 2):** Using **Amazon Cognito** email-domain verification, students will be able to filter the **Courses** tab to see which skill tracks and certifications peers within their own college domain are taking—or switch to a **Global View** comparing trending courses across all universities. This peer-validated discovery loop builds trust for students and drives organic affiliate course-commission revenue.
- **Peer Notes & Question Paper Exchange:** Unlocking the **Notes & Papers** tab with Cognito + **Amazon S3** so verified seniors can upload past exam papers and notes accessible strictly to their campus domain.
- **Real-Time Student Chat & Live Coding Leaderboards:** Wiring **Social Hub** and **Competition Hub** to live LeetCode/GitHub stats and authenticated campus channels.
- **Managed B2B Campus Instances:** Offering colleges turnkey, private Amplify Gen 2 deployments with campus branding, analytics, and verified academic hubs.
