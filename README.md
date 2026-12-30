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

Instead of forcing heavy SPA frameworks or blocking users behind slow cloud spinners, Apex Space combines a **zero-framework Vanilla HTML5/CSS3/ES6+ frontend** with an **offline-first Service Worker (`apex-space-shell-v18`)**, browser storage (`IndexedDB` + `localStorage`), and a live **AWS Amplify Gen 3 backend** (Auth + PostgreSQL via PostgREST).

---

## Key Features

- **Offline-First Shell:** Cached via Service Worker (`apex-space-shell-v18`) with instant local hydration from `IndexedDB` and `localStorage`.
- **Personal Diary & Notes:** Date-keyed markdown journal with live editor/preview toggle and local persistence.
- **Social Hub & Leaderboard:** Live `global` and `general_lounge` chat channels and student leaderboard backed by AWS Amplify Gen 3 PostgreSQL (PostgREST).
- **Dynamic Role-Based UI:** Top-bar role badge (`ADMIN` / `GLOBAL USER`) hydrated dynamically from `public.user_profiles`—zero hardcoded admin email checks in the client.
- **Deduplicated Startup Hydration:** Centralized `gen3Fetch()` helper with in-flight request deduplication so `user_profiles`, `chat_messages`, and `leaderboard` each fire once per load (`200 OK`).
- **3D Mascot & Themes:** Lightweight custom `haunter-3d.bin` mascot and Obsidian dark theme.

---

## System Architecture

### High-Level Architecture Diagram

```text
+-----------------------------------------------------------------------+
|                        CLIENT (Browser / Incognito)                   |
|                                                                       |
|  +-----------------------------------------------------------------+  |
|  | UI & Modules: Diary, Notes, Streak, Social Hub, Leaderboard,    |  |
|  | 3D Mascot (haunter-3d.bin), Obsidian Theme                      |  |
|  +---------------------------------+-------------------------------+  |
|                                    |                                  |
|         +--------------------------+--------------------------+       |
|         | (Instant Local State)                               |       |
|         v                                                     v       |
|  +-------------+                                 +-----------------+  |
|  | IndexedDB / |                                 | js/auth.js      |  |
|  | localStorage|                                 | (UI Hydration & |  |
|  +------+------+                                 |  Role Badge)    |  |
|         ^                                        +--------+--------+  |
|         | (Cache-First Shell)                               |           |
|  +------+------------------------+                        |           |
|  | sw.js (apex-space-shell-v18)  |                        |           |
|  +---------------+---------------+                        |           |
|                  |                                        v           |
|                  |                         +--------------+--------+  |
|                  |                         | js/amplify-config.js|  |
|                  |                         | gen3Fetch() +       |  |
|                  |                         | In-Flight Dedup     |  |
|                  |                         +--------------+--------+  |
+------------------|----------------------------------------|-----------+
                   | Static Assets                           | HTTPS REST
                   v                                         v
+-----------------------------------+     +-----------------------------+
| AWS Amplify Hosting (Free Tier) |     | Amazon CloudFront (CDN)     |
| Public App Delivery               |     | Edge Routing & TLS          |
+-----------------------------------+     +--------------+--------------+
                                                         |
                                                         v
                                          +-----------------------------+
                                          | AWS Amplify Gen 3 Backend   |
                                          | - /auth/ (Session issued)   |
                                          | - PostgREST Gateway         |
                                          +--------------+--------------+
                                                         |
                                                         v
                                          +-----------------------------+
                                          | PostgreSQL Database         |
                                          | - public.user_profiles      |
                                          | - public.chat_messages      |
                                          | - public.leaderboard        |
                                          +-----------------------------+
