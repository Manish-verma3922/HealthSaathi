---
name: learn-books
description: Read the medical PDFs in Backend/ai-assistant/data/books/ and turn what they teach into the Health Saathi assistant's training files, then train. Use when the user asks to read/learn books, PDFs, ebooks or research papers for the AI assistant.
---

# Learn from books

The user drops medical PDFs in `Backend/ai-assistant/data/books/`. You read them like a student taking notes and
write the knowledge, **in your own words**, into the assistant's training CSVs. The books are never copied into the
database or the repo. Talk to the user in simple Hinglish and keep updates short.

## Steps

1. In `Backend/`, run `npm run ai:books`. It splits every new PDF into text parts of about 10 pages and lists
   each book's key, how many parts are learned and the next part file. Tell the user about scanned PDFs (no text)
   and skip them.
2. Before writing, read `Backend/ai-assistant/data/training/README.md` (column formats) and collect the disease
   names that already exist: the `disease` column of `data/training/diseases/*.csv`, and
   `zcat Backend/ai-assistant/data/raw/disease_symptoms_precautions.csv.gz | cut -d, -f1 | sort -u` if that file exists.
   If a book covers one of these diseases, use **exactly the same name**.
3. For each book, read the parts one by one (Read the `part-NNN.txt` file). After each part:
   - Add what you learned to the book's own files. `<key>` is the book key from step 1. Create a file with its
     header line if it doesn't exist, and append rows to it if it does:
     - `data/training/diseases/book_<key>.csv`: `disease,symptoms,precautions,specialist,triage`
     - `data/training/disease_medicines/book_<key>.csv`: `disease,medicine,dose,how_to_take,duration,prescription,caution`
     - `data/training/qa/book_<key>.csv`: `question,answer,answer_en`
     - `data/training/synonyms/book_<key>.csv`: `word,means`
   - Mark the part learned: `npm run ai:books -- --done <key> <part>`.
   - Parts with nothing useful for patients (preface, index, references, statistics tables) are still marked done.
4. When the books are done (or after a big batch), check the files and train on the **local** database first:
   `npm run ai:train -- --uri mongodb://127.0.0.1:27017/healthsathi`. Fix every warning it prints (wrong disease
   names, missing columns). If it says `0 from the dataset`, the local database has no dataset yet: run
   `npm run ai:import-data -- --uri mongodb://127.0.0.1:27017/healthsathi` once and train again. Then run `npm test`.
5. Tell the user in a few lines: which books you read, how many diseases, Q&A and medicine rows you added, and that
   they should run `npm run ai:train` to train the live (Atlas) model. Don't run it on Atlas yourself unless they ask.

## How to write the rows

- **Patient language.** Symptoms in plain words, Hinglish and English both, comma-separated:
  `bukhar, sardi lagna, kaanpna, fever, chills`. One disease can have several rows, one per typical presentation,
  each with 3-8 symptoms. More varied rows make the model recognise the disease better.
- **Own words, short.** Never copy sentences or paragraphs from a book. Precautions and answers are 1-3 short
  sentences of practical advice for a patient at home.
- **Triage:** `self_care` only for clearly minor things. When in doubt choose `see_doctor_soon`; danger signs
  mean `see_doctor_today`. Mention red-flag signs ("turant hospital jaayein agar ...") in precautions or answers.
- **Specialist:** a normal specialty name (General Physician, Dermatologist, Pediatrician, Gynecologist, ENT,
  Cardiologist, Orthopedic, Neurologist, Gastroenterologist, Psychiatrist, Dentist, Ophthalmologist...).
- **Medicines:** antibiotics, steroids, antivirals, injections, controlled drugs, BP/diabetes/heart/thyroid drugs and
  anything needing a prescription in India get `prescription=yes` and an empty dose. Doses only for common OTC
  medicines and only standard adult doses that the book states clearly. Add the book's important cautions.
- **Q&A:** questions patients really ask, with 3-5 ways of asking joined by `|` (Hinglish and English). The answer is
  in Hinglish and `answer_en` in English. Good topics: what to eat or avoid, how a test works, when to worry,
  prevention, how long recovery takes.
- **Synonyms:** everyday words that patients use, mapped to a symptom name the model already knows (one in the
  diseases files or the dataset, with spaces instead of underscores).
- **Research papers:** take only conclusions that are well established and useful to patients. Skip experimental
  treatments, dosing studies and anything that applies to only one study.
- If a book disagrees with an existing row, keep the safer advice and mention it to the user.
- Quote values that contain commas. Keep every CSV valid UTF-8 with the header line first.
