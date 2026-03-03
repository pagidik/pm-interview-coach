# 🎯 AI PM Interview Coach

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Demo-Live-green.svg)](https://2026-02-25-ai-pm-interview-prep.vercel.app)
[![No Backend](https://img.shields.io/badge/Backend-None-orange.svg)](#)

> 20 curated PM interview questions · Real-time AI feedback · Custom question generator — runs entirely in your browser.

---

## What It Does

AI PM Interview Coach helps product managers prepare for senior/staff AI PM interviews with:

- **20 curated questions** across 4 categories: Product Sense, Technical/AI, Behavioral, Strategy & Metrics
- **Real-time AI feedback** from Claude — scores your answer, highlights gaps, gives STAR framework analysis
- **Custom question generator** — enter a target company + role and get 3 tailored questions
- **Progress tracking** — mark questions as practiced, track your prep completion
- **Personalized feedback** — paste your background once and every AI response references your specific experience

All AI calls go directly from your browser to Anthropic's API. No data is collected, no backend involved.

---

## Who It's For

- AI Product Managers preparing for senior/staff PM interviews
- PMs transitioning into AI-focused roles
- Anyone practicing PM interview skills who wants honest, specific AI feedback
- TPMs, Engineering Managers moving into PM roles

---

## Quick Start

### Option 1: Use the Live Demo
👉 [2026-02-25-ai-pm-interview-prep.vercel.app](https://2026-02-25-ai-pm-interview-prep.vercel.app)

Get an Anthropic API key at [console.anthropic.com](https://console.anthropic.com) (takes 2 minutes), then click **Setup** to add your background + key.

### Option 2: Run Locally

```bash
# Clone the repo
git clone https://github.com/pagidik/pm-interview-coach.git
cd pm-interview-coach

# Just open index.html — no server needed
open index.html
# or on Windows:
start index.html
```

That's it. Pure static HTML, zero dependencies, zero build step.

---

## Usage

1. **Click "Setup"** in the top right — paste your background (2–5 sentences) and your Anthropic API key
2. **Browse questions** by category in the left sidebar
3. **Click any question** to expand it and write your answer
4. **Click "Get AI Feedback"** — Claude scores your answer and gives specific, actionable notes
5. **Use the Custom Generator** to create company-specific questions for your target role

### Tips
- Write answers as if speaking aloud — aim for 2–4 minutes of content
- Don't skip the STAR structure — the feedback will catch you
- Use the custom generator to simulate your actual target interviews

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Pure HTML/CSS/JS — zero frameworks |
| AI | Anthropic Claude (claude-opus-4-5) |
| API calls | Direct browser → Anthropic API |
| Storage | localStorage (nothing leaves your machine) |
| Hosting | Vercel (static) |

No Node.js, no Python, no build step. Open `index.html` and it works.

---

## Question Categories

| Category | Questions | Focus |
|----------|-----------|-------|
| **Product Sense** | 5 | Diagnosis, design, trade-off decisions |
| **Technical / AI** | 5 | ML concepts, engineering partnership, AI product quality |
| **Behavioral** | 5 | Leadership, influence, handling failure |
| **Strategy & Metrics** | 5 | North star metrics, ROI, prioritization |

---

## Privacy

- Your background and answers are stored only in **your browser's localStorage**
- API calls go directly from your browser to Anthropic — nothing passes through any server
- The Anthropic API key is stored in localStorage — treat it like a password

---

## Contributing

PRs welcome. Ideas for improvement:

- [ ] Export session as PDF practice report
- [ ] Timer mode (simulate real interview pressure)
- [ ] Spaced repetition for weak questions
- [ ] OpenAI API support as alternative
- [ ] Mobile-friendly layout improvements

```bash
git clone https://github.com/pagidik/pm-interview-coach.git
cd pm-interview-coach
# edit index.html
# open in browser to test
# submit PR
```

---

## License

MIT © Kishore Reddy Pagidi 2026

Built overnight with ❤️ and Claude.
