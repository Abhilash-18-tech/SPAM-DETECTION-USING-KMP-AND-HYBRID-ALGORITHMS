# Advanced Spam / Wrong-word Detector (Starter Repo)

## What this repo contains
- `backend/` — Flask API that performs:
  - exact multi-pattern detection using Aho-Corasick
  - fuzzy suggestions using SymSpell
  - simple leetspeak normalization
- `frontend/` — minimal HTML + JS UI to test the API
- `backend/spamlist.txt` — sample tokens and weights
- `backend/requirements.txt` — Python requirements

## Quick start (local)
1. Create a virtualenv:
   ```bash
   python -m venv venv
   source venv/bin/activate   # or venv\Scripts\activate on Windows
   ```
2. Install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
3. Run the Flask app:
   ```bash
   cd backend
   python app.py
   ```
4. Open `http://127.0.0.1:5000` in your browser.

## How it works (brief)
- Backend loads `spamlist.txt` into an Aho-Corasick automaton for fast multi-pattern exact search.
- Normalization step tries to de-obfuscate simple leet substitutions.
- SymSpell provides fuzzy match suggestions for potential typos.
- Frontend sends the text to `/api/check` and highlights matches by indices returned from backend.

## Next improvements (suggested)
- Expand leetspeak mappings and remove inserted separators like `s.p.a.m`.
- Allow regex entries in `spamlist.txt`.
- Add an admin UI to manage the spamlist and whitelist.
- Integrate a lightweight transformer for context-aware false-positive reduction.
- Add Dockerfile for containerized deployment.

## Deliverables
This starter repo is ready to extend for instructor-level work. If you want, I can:
- add Dockerfile + make a runnable container
- add unit tests + benchmark scripts
- add a small evaluation dataset and script to compute precision/recall
- convert backend to Node.js / Express + add React front end
