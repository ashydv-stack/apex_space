# Apex Space

> A local-first, privacy-focused academic and productivity web OS built for students — deployed globally on **AWS Amplify Hosting**.

[![Live Demo](https://img.shields.io/badge/Live_Demo-apex--space.amplify.app-black?style=for-the-badge)](https://apex-space.amplify.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](./LICENSE)
[![AWS Amplify](https://img.shields.io/badge/Hosted_on-AWS_Amplify-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white)](https://aws.amazon.com/amplify/)

**Competition:** AWS Amplify your Ideas Competition  
**Category:** Daily Life Enhancement (`#daily-life-enhancement`)  
**Live App:** [https://apex-space.amplify.app](https://apex-space.amplify.app)

---

## Overview

Most student productivity apps lock you behind a sign-up wall, slow down with heavy frameworks, and store personal journal entries and study logs on third-party servers. **Apex Space** flips that model around.

Open the live URL and you are immediately inside **Guest Mode**—no account creation, no email verification, and no mandatory API keys. Everything persists locally in your browser using **IndexedDB** and `localStorage`, giving students an instant daily command center with full data ownership.

---

## Key Features

- **Personal Diary:** Date-keyed journal entries with Markdown support (`# Title`, `**bold**`, `*italic*`, lists, quotes) and live Preview mode, auto-saved locally.
- **Study Streak Tracker:** Visual daily streak tracking and activity heatmap to keep study momentum visible.
- **Academic & Productivity Hub:** Unified sidebar tabs for **College Notes**, **Courses**, **Library**, and **Work Log**.
- **Social Hub:** Lightweight **General Lounge** running in Guest Demo Mode with local persistence and optional cloud sync when connected to an Amplify backend.
- **Gamified Competition Hub:** Coding leaderboard aggregating stats across **GitHub**, **LeetCode**, **HackerRank**, and **TryHackMe**.
- **Focus Audio:** Built-in **Web Audio API Vinyl Player** for distraction-free study sessions.
- **Themed AI Companions:** Switch between **Obsidian**, **Gold Horizon**, and **Velvet Pink** themes—each paired with a companion that works out of the box in Local Smart Mode, with optional Bring Your Own Key (BYOK) Gemini support.
- **One-Click Backup:** Export your local IndexedDB workspace anytime.

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, CSS3, ES6+ JavaScript |
| **Local Storage** | IndexedDB & `localStorage` (offline-capable) |
| **Audio** | Native Web Audio API |
| **Hosting & CI/CD** | AWS Amplify Hosting (Free Tier — `$0.00/month`) |
| **Cloud Backend (Prepared)** | AWS Amplify Gen 2 definitions (`amplify/`) ready for optional Cognito, AppSync & S3 sync |

### System Architecture

```mermaid
flowchart TB
    User["User Browser\n(Guest Mode — No Login Required)"]

    subgraph Frontend["Apex Space Web OS (Vanilla HTML/CSS/JS)"]
        UI["Diary • Study Streak • Notes\nSocial Hub • Competition Hub"]
        Audio["Web Audio API\nVinyl Player"]
        AI["Themed AI Companions\n(Local Smart Mode / Optional BYOK)"]
    end

    subgraph Local["Local-First Persistence (Zero Cost)"]
        IDB[("IndexedDB\nEntries, Notes, Backups")]
        LS[("localStorage\nThemes, Streak, Lounge")]
    end

    subgraph AWS["AWS Cloud (Amplify Hosting — $0/mo)"]
        GH["GitHub Repo\n(main branch)"] --> Build["AWS Amplify CI/CD\n(npm ci && npm run build)"]
        Build --> CDN["Amplify Global Hosting\n(apex-space.amplify.app)"]
    end

    subgraph Future["Prepared Amplify Gen 2 Backend (Optional Sync)"]
        Auth["Amazon Cognito\n(Auth)"]
        API["AWS AppSync\n(GraphQL Data)"]
        S3["Amazon S3\n(Storage)"]
    end

    CDN -->|Serves Static Bundle| User
    User --> UI & Audio & AI
    UI <--> IDB & LS
    UI -.->|Optional Cloud Sync| Auth & API & S3

```

---

## Future Enhancements & Business Model


## Future Enhancements & Business Model

While **Apex Space** runs at **$0.00/month** in local-first Guest Mode today, the architecture is built to scale sustainably without putting a paywall in front of students:

### Technical Roadmap
- **Optional Cloud Sync (AWS Amplify Gen 2):** Wire up Amazon Cognito, AWS AppSync, and Amazon S3 so users can optionally sync their Diary, Study Streak, and Social Hub across devices.
- **PWA / Offline-First Install:** Package Apex Space as an installable Progressive Web App for mobile and desktop.
- **Real-Time Verified Stats:** Automated API integrations for live GitHub, LeetCode, HackerRank, and TryHackMe leaderboard updates.

### Monetization & B2B Strategy
- **Course Commissions (Affiliate Partnerships):** Curate structured learning tracks inside the **Courses** tab (cloud, DSA, backend, cybersecurity) using affiliate/partner links—generating commission revenue whenever students enroll in paid courses, keeping the core OS free.
- **B2B Campus & Club Editions:** Partner with universities, departments, and student coding clubs to deploy managed private instances on AWS Amplify with campus-wide leaderboards, assignment/course hubs, and cohort streak tracking.
- **Optional Sync Tier:** Keep local-first Guest Mode free forever, with an optional managed cloud-backup and hosted-AI tier for power users who prefer not to use Bring Your Own Key (BYOK).
