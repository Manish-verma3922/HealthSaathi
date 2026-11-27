# Health Saathi AI assistant

Everything for the AI health assistant lives in this folder (frontend: `Frontend/src/ai-assistant/`).
It is mounted at `/api/ai-assistant` in `app.js`, and `server.js` starts the background learner.

## How an answer is made

1. **Emergency check** (`services/safety.js`) — runs first on every message, in English and Hinglish
   (chest pain, breathing trouble, fainting, stroke signs, self-harm…). If it matches, the patient is told
   to call 112/108 or go to hospital, with first-aid steps. No AI model is involved.
2. **Claude** (`services/claudeEngine.js`) — when `ANTHROPIC_API_KEY` is set. Claude first asks the
   questions it needs (duration, age, other symptoms, medicines, allergies, pregnancy), then gives a
   structured assessment: triage level, likely conditions, tests, medicines (OTC with dose; prescription-only
   ones are marked and given no dose), home remedies, warning signs and the specialist to see.
   Signed-in patients' saved health profile (allergies, conditions, medicines) is included.
3. **Own trained model + built-in engine** (`services/basicEngine.js`, `services/model.js`, `services/knowledgeBase.js`)
   — used without a key, or if Claude fails. Answers from your Q&A files when the question matches, otherwise
   checks symptoms against ~18 built-in conditions and the trained disease model (see below).
4. **Platform links** (`services/platform.js`) — suggested medicines are matched to in-stock products,
   and listed doctors of the suggested specialty are shown.

## How it learns ("day by day")

`services/learner.js` runs every `AI_LEARN_EVERY_MINUTES` (and from the admin panel → *AI assistant* → *Learn now*):

- Picks completed consultations not seen yet (with a diagnosis or doctor's note).
- Reads the reason for visit, the consultation chat, the doctor's diagnosis, e-prescription and advice.
  With a Claude key, Claude extracts symptoms, the standard condition name and reusable advice;
  otherwise keyword rules are used.
- Saves an **anonymised** `AiLearningCase` (no names, phone numbers, emails or full chats).
- Rebuilds the `AiInsight` for that condition: common symptoms, medicines doctors chose (with usual dose),
  and advice.
- An insight is used for patients only when it is **trusted** (at least `AI_TRUST_MIN_DOCTORS` different
  doctors and `AI_TRUST_MIN_CASES` cases) or an admin **approves** it. Admins can also **reject** one.

Patients' 👍/👎 on answers appear in the admin tab so poor answers can be reviewed.

## Own trained model (no API key)

`services/model.js` holds a Naive Bayes disease classifier (symptoms → disease, Hinglish understood) and a
TF-IDF question–answer index. `services/training.js` trains it from:

- the disease dataset (`AiDisease`),
- your files in `data/training/` — diseases, Q&A, synonyms, medicines (format: [data/training/README.md](data/training/README.md)),
- trusted or approved doctor patterns (`AiInsight`).

The model is saved in MongoDB (`AiModel`); servers reload it within a minute. It is retrained by
`npm run ai:train`, after the learner finds new consultations, when an admin approves/rejects a pattern,
and by *Learn now* in the admin panel. If none is saved yet, the first chat message trains one.

| Command | What |
|---|---|
| `npm run ai:train` | Retrain from diseases, Q&A, synonyms and doctors' patterns (seconds) |
| `npm run ai:train:all` | Also rebuild and reload the medicine library with `data/training/medicines/` (needs `data/raw/`) |

## Reference data (medicines and diseases)

| Collection | Records | What |
|---|---|---|
| `AiMedicine` | 16,386 | Indian medicine brands: name, price, manufacturer, review %, which salt combination |
| `AiComposition` | 4,561 | Salt combinations: uses, description, side effects, drug interactions (with severity) |
| `AiDisease` | 41 | Diseases with how often each symptom appears, and precautions |

Sources:
- `medicine_data.csv` and `Medicine_Details.csv` — Kaggle medicine datasets (downloaded by the project owner).
- `disease_symptoms_precautions.csv` — [shanover/disease_symptoms_prec_full](https://huggingface.co/datasets/shanover/disease_symptoms_prec_full) on Hugging Face (MIT licence).

Folders:
- `data/raw/` — the source files, de-duplicated and gzipped (`*.csv.gz`, ~1.5 MB; the original 359 MB
  were ~96% exact duplicate rows). Git-ignored.
- `data/compact/` — cleaned output (`*.jsonl.gz`, ~0.6 MB). Brand rows point to a shared salt
  combination, so descriptions, side effects and interactions are stored once instead of per brand.

Commands:
- `npm run ai:build-data` — clean `data/raw/` into `data/compact/` (only needed when the raw data changes).
- `npm run ai:import-data` — load `data/compact/` into MongoDB (`MONGODB_URI`, or `-- --uri <uri>`).
  Replaces the three collections, so it is safe to run again. Takes ~7 MB of database space.

The disease precautions come from an unreviewed public dataset (e.g. "papaya leaf juice" for dengue) —
treat them as background, not medical advice.

## Files

| Path | What |
|---|---|
| `config.js` | Settings from `.env` |
| `routes/assistant.routes.js` | API routes (patient + admin) |
| `controllers/chat.controller.js` | Conversations, messages, feedback |
| `controllers/learning.controller.js` | Admin: insights, approve/reject, stats, learn now |
| `models/` | `AiChatSession`, `AiLearningCase`, `AiInsight` |
| `services/` | Safety, engines, Claude client, learner, platform links |

## API

| Method | Path | Who |
|---|---|---|
| GET | `/status` | anyone |
| POST | `/sessions` | anyone (visitors get a `guestToken`, sent back as `x-ai-guest-token`) |
| GET | `/sessions` | signed in |
| GET/DELETE | `/sessions/:id` | owner |
| PATCH | `/sessions/:id/patient` | owner |
| POST | `/sessions/:id/messages` `{ text }` | owner |
| POST | `/sessions/:id/messages/:messageId/feedback` `{ helpful, comment? }` | owner |
| GET | `/admin/stats`, `/admin/insights?status=` | admin |
| PATCH | `/admin/insights/:id` `{ status: approved \| rejected \| auto }` | admin |
| POST | `/admin/learn` | admin |

## Settings (`Backend/.env`)

See the *AI health assistant* block in `.env.example`. Only `ANTHROPIC_API_KEY` is needed to switch on Claude.

## Tests

`node --test tests/aiAssistant.test.js tests/aiModel.test.js` (rule and model tests), and with MongoDB:
`TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test`.
