<div align="center">

# 🌐 CCNA 200-301 v2.0 — Interactive Course

**A free, open-source course that takes you from zero networking knowledge to ready for the Cisco CCNA 200-301 exam.**

Lessons · animated packet simulations · a simulated Cisco IOS terminal · troubleshooting labs · quizzes · a timed exam simulator

[**▶ Open the live course**](https://YOUR-USERNAME.github.io/ccna-200-301-interactive-course/) · [How to run it](#-how-to-run-it) · [What's inside](#-whats-inside) · [Contributing](CONTRIBUTING.md)

![Dashboard](docs/screenshots/dashboard.png)

</div>

> **Exam version:** CCNA 200-301 **v2.0** blueprint (in effect from **3 February 2027**).  
> **Not affiliated with Cisco.** See the [disclaimer](#%EF%B8%8F-disclaimer).

---

## 📚 What's inside

| | |
|---|---|
| **53 lessons** | Foundations → Subnetting masterclass → all 5 exam domains. Every lesson has the same 13 parts: objectives, intuition, technical explanation, visual, real-world example, packet-level view, Cisco configuration, verification, troubleshooting, exam traps, quiz, practical lab, summary. |
| **10 packet simulations** | Watch packets move hop by hop: MAC learning, ARP, VLANs & 802.1Q, Spanning Tree, EtherChannel, routing & OSPF, NAT/PAT, DHCP & DNS, TCP vs UDP, HSRP. Click any packet to see its MACs, IPs, VLAN, TTL and ports. |
| **19 terminal labs** | A simulated Cisco IOS device that understands real commands (`conf t`, `sh ip int br`, `?`, Tab, `do`, `no`…). Your tasks are checked live. |
| **13 troubleshooting labs** | Real-style faults (duplex mismatch, trunk missing a VLAN, OSPF stuck in EXSTART, NAT not working…). Investigate, diagnose, then see the fix. |
| **236 questions** | Every answer option is explained. Plus drag-and-drop exercises, flashcards and a glossary. |
| **Exam simulator** | Timed exams (20 / 50 / 100 questions) weighted like the real blueprint, with a full review at the end. |
| **Study tools** | Progress tracking, weak-topic detection with revision suggestions, bookmarks, personal notes, dark/light mode. |
| **Coverage checklist** | Every official v2.0 objective mapped to its lesson and lab. |

### Screenshots

| Animated simulations | Spanning Tree election |
|---|---|
| ![Packet simulation](docs/screenshots/simulation.png) | ![STP simulation](docs/screenshots/stp.png) |
| **Simulated IOS terminal labs** | **Troubleshooting labs** |
| ![Terminal lab](docs/screenshots/terminal-lab.png) | ![Troubleshooting lab](docs/screenshots/troubleshooting-lab.png) |
| **Lessons** | **Exam simulator** |
| ![Lesson](docs/screenshots/lesson.png) | ![Exam](docs/screenshots/exam.png) |

<p align="center"><img src="docs/screenshots/mobile.png" width="260" alt="Works on mobile"><br><em>Works on phones too</em></p>

---

## 🚀 How to run it

You have **three options**. Pick the one that suits you.

### Option 1 — Just use it online (no installation)

Open the live version: **https://YOUR-USERNAME.github.io/ccna-200-301-interactive-course/**

That's it. Your progress is saved in your browser.

### Option 2 — Download one file and open it (works offline)

1. Go to the [**Releases**](../../releases) page.
2. Download **`ccna-course.html`**.
3. Double-click it. It opens in your browser — no internet or installation needed.

### Option 3 — Run it on your computer from the source code

Use this if you want to change the content or contribute.

#### Step 1: Install Node.js (one time only)

Node.js is the program that runs the project.

1. Go to **https://nodejs.org**
2. Download the **LTS** version (the button on the left) and install it with the default options.
3. Check it worked — open a terminal and type:
   ```bash
   node -v
   ```
   You should see something like `v20.x.x` or `v22.x.x` (version **18 or newer** is required).

> **Where is "the terminal"?**  
> • **Windows:** press `Win`, type `PowerShell`, press Enter.  
> • **macOS:** press `Cmd + Space`, type `Terminal`, press Enter.  
> • **Linux:** press `Ctrl + Alt + T`.

#### Step 2: Get the code

**With Git:**
```bash
git clone https://github.com/YOUR-USERNAME/ccna-200-301-interactive-course.git
cd ccna-200-301-interactive-course
```

**Without Git:** click the green **Code** button on this page → **Download ZIP**, unzip it, then open a terminal *inside* the unzipped folder.

#### Step 3: Install and start

```bash
npm install
npm run dev
```

`npm install` downloads the libraries (takes about 1 minute the first time).  
`npm run dev` starts the course. You will see:

```
  VITE v5.x  ready in 300 ms
  ➜  Local:   http://localhost:5173/
```

#### Step 4: Open it

Open **http://localhost:5173** in your browser. 🎉

To stop it, go back to the terminal and press `Ctrl + C`.  
Next time, you only need `npm run dev` (no need to run `npm install` again).

---

## 🛠 All commands

| Command | What it does |
|---|---|
| `npm install` | Downloads dependencies (run once) |
| `npm run dev` | Starts the course at http://localhost:5173 with live reload |
| `npm run build` | Builds the website into the `dist/` folder |
| `npm run build:single` | Builds **one self-contained HTML file** in `dist-single/index.html` (easy to share / use offline) |
| `npm run preview` | Serves the built `dist/` folder to test it |
| `npm run typecheck` | Checks the TypeScript code for errors |

## ❓ Problems?

| Problem | Fix |
|---|---|
| `'npm' is not recognized` / `command not found: npm` | Node.js isn't installed or the terminal was opened before installing it. Install Node.js, then **close and reopen** the terminal. |
| `npm install` fails with permission errors | Don't use `sudo`. Make sure you're inside the project folder (`ls` / `dir` should show `package.json`). |
| Port 5173 is already in use | Vite automatically picks another port (e.g. 5174) — use the URL it prints. |
| Blank page | Make sure you opened the URL printed by `npm run dev`, not the `index.html` file at the root of the source folder. (Opening the **built** single file from Option 2 works fine.) |
| My progress disappeared | Progress is stored in your browser. Different browsers, private windows or clearing site data start fresh. |

---

## 🧱 How it's built

React 18 · TypeScript · Vite · Tailwind CSS · SVG animations (no backend, no tracking).

```
src/
├── engine/
│   ├── ip.ts            IPv4 maths (subnetting, wildcards, classes)
│   └── ios.ts           the simulated Cisco IOS device (parser, modes, show output)
├── components/          topology drawing, simulation player, terminal, quizzes, widgets
├── data/
│   ├── lessons/         all lesson content, one file per domain
│   ├── sims1.ts, sims2.ts   packet simulation scenarios
│   ├── labs.ts          troubleshooting labs
│   ├── challenges.ts    terminal labs and their live task checks
│   ├── glossary.ts, examExtra.ts, coverage.ts
├── pages/               dashboard, lessons, labs, exam, flashcards…
└── store.ts             progress saved in the browser (localStorage)
```

Want to fix a mistake or add a lesson? See [CONTRIBUTING.md](CONTRIBUTING.md).

---

## ⚠️ Disclaimer

- This is an **independent, community study resource**. It is **not affiliated with, endorsed by, or sponsored by Cisco Systems, Inc.** Cisco, CCNA and Cisco IOS are trademarks of Cisco Systems, Inc.
- The terminal is a **teaching simulator**, not real Cisco software. It supports the commands listed in its *Supported commands* panel.
- SCP/SFTP transfers and running Ansible are taught but not executed inside the app.
- All practice questions are **original** and written for this course — they are **not** real Cisco exam questions.
- Always confirm commands in Cisco's official documentation before using them on real equipment.
- Official exam topics: [CCNA 200-301 v2.0 exam topics (PDF)](https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf)

## 📄 License

[MIT](LICENSE) — free to use, share and modify. A ⭐ on the repo is appreciated if it helped you pass!
