# Assistant ko apne data se train karna

Is folder mein CSV files daalo, phir `Backend` folder mein ye command chalao:

```
npm run ai:train
```

Server ko restart karne ki zaroorat nahi hai. Chal raha server 1 minute ke andar naya model le leta hai.
Koi API key ya internet nahi chahiye (sirf MongoDB).

Model in jagahon se seekhta hai:
1. Public disease dataset (41 bimariyan, pehle se database mein)
2. **Aapki files** (is folder mein). Agar wahi bimari dataset mein bhi hai, toh aapki file wali jaankari jeetegi.
3. App ke doctors ki consultations. Ye apne aap hota hai: har 30 minute mein, ya admin panel mein *AI assistant → Learn now* dabane par.

Har file ki pehli line mein column ke naam hone chahiye. Aap ek folder mein jitni chahe utni files rakh sakte ho
(jaise `diseases/skin.csv`, `diseases/bacche.csv`). Agar kisi value mein comma hai, toh use `"double quotes"` mein likho.

## 1. `diseases/*.csv`: bimari aur uske symptoms

| Column | Zaroori? | Kya likhna hai |
|---|---|---|
| `disease` | haan | Bimari ka naam |
| `symptoms` | haan | Symptoms, comma se alag. Hinglish ya English dono chalega (`sir dard, bukhar` ya `headache, fever`) |
| `precautions` | nahi | Salah, comma se alag. Patient ko "gharelu dekhbhaal" mein dikhegi |
| `specialist` | nahi | Kis doctor ko dikhana hai (jaise `Dermatologist`). Isi specialty ke doctors suggest honge |
| `triage` | nahi | `self_care`, `see_doctor_soon` ya `see_doctor_today` |

```
disease,symptoms,precautions,specialist,triage
Dandruff,"rusi, sir mein khujli, safed papdi","Anti-dandruff shampoo hafte mein 2 baar, Baal saaf rakhein",Dermatologist,self_care
Dandruff,"rusi, baal jhadna",,,
```

Ek bimari ki kai lines ho sakti hain. Har line ek example hai, aur jitne zyada examples, model utna behtar pehchanega.
Patient ke **kam se kam 2 symptoms** match hone chahiye (agar bimari ka sirf 1 symptom likha hai toh 1 kaafi hai).

## 1b. `disease_medicines/*.csv`: kaunsi bimari mein kaunsi dawa

| Column | Zaroori? | Kya likhna hai |
|---|---|---|
| `disease` | haan | Bimari ka naam, bilkul waisa jaisa `diseases/*.csv` ya dataset mein hai |
| `medicine` | haan | Dawa ka naam aur strength (jaise `Paracetamol 500 mg`) |
| `dose`, `how_to_take`, `duration` | nahi | Adult ki dose, kaise leni hai, kitne din |
| `prescription` | nahi | `yes` ho toh dose kabhi nahi dikhegi, sirf "Doctor will decide" |
| `caution` | nahi | Savdhani |

```
disease,medicine,dose,how_to_take,duration,prescription,caution
Dandruff,Ketoconazole 2% shampoo,Hafte mein 2 baar,"Geele baalon par lagayein, 3-5 minute baad dho dein",2-4 hafte,no,Aankhon mein na jaane dein.
Typhoid,Antibiotic course,,,,yes,Antibiotic khud se shuru na karein.
```

Bacchon, pregnancy aur 65+ umar ke patients ko adult dose nahi dikhti. Pregnancy mein ibuprofen/diclofenac jaisi dawa
apne aap hat jaati hai. Bimari ka naam na mile toh `npm run ai:train` warning dikhata hai.

## 2. `qa/*.csv`: sawaal aur jawab

| Column | Zaroori? | Kya likhna hai |
|---|---|---|
| `question` | haan | Sawaal. Ek hi sawaal ko poochne ke kai tareeke `\|` se alag karke likho |
| `answer` | haan | Jawab (Hinglish) |
| `answer_en` | nahi | English jawab, jo English mein poochne walon ko milega |

```
question,answer,answer_en
bukhar mein kya khayein|fever me kya khana chahiye,"Khichdi, daliya, soup aur khoob paani piyein.","Eat light food like khichdi and soup, and drink plenty of fluids."
```

Jawab tab milta hai jab patient ka message sawaal se kaafi milta ho. Agar message mein symptoms hain (jaise
"bukhar hai"), toh bahut kareebi match chahiye, warna normal check-up shuru hota hai. Matching kitni sakht ho, ye
`.env` mein `AI_ANSWER_MIN_MATCH` se badal sakte ho (default `0.6`).

Emergency (seene mein dard, saans ki dikkat...) hamesha sabse pehle pakdi jaati hai. Q&A use kabhi nahi rokta.

## 3. `synonyms.csv`: aapke shabd, model ke shabd

Jo shabd patient bolte hain, unka matlab English symptom mein batao, taaki dataset ki bimariyan bhi pehchani jaayein.

```
word,means
peela peshab,dark urine
aankhen peeli,yellowing of eyes
```

`means` mein dataset wale symptom naam likho. Wo `data/raw/disease_symptoms_precautions.csv.gz` mein milte hain
(underscore ki jagah space likho, jaise `dark_urine` ko `dark urine` likho), ya `diseases/*.csv` mein jo symptoms aapne khud likhe hain.
Aam symptoms (bukhar, khansi, sir dard, ulti, dast, khujli...) pehle se samjhe jaate hain.

## 4. `medicines/*.csv`: dawaiyan

| Column | Zaroori? |
|---|---|
| `name` | haan (brand naam, jaise `Dolo 650 Tablet`) |
| `composition` | haan (jaise `Paracetamol (650mg)`, kai salt ho toh `A (500mg) + B (125mg)`) |
| `uses`, `side_effects`, `price`, `manufacturer`, `category` | nahi |

Dawaiyon ke baad ye command chalao (ye poori medicine library dobara banata hai, isliye thoda time lagta hai):

```
npm run ai:train:all
```

Iske liye `data/raw/` mein original datasets hone chahiye (wo git mein nahi jaate).

## Kya ye "asli AI" hai?

Ye ek chhota machine-learning model hai (Naive Bayes + TF-IDF). Ye symptoms se bimari ka andaza lagata hai aur
sawaalon ka sabse milta-julta jawab dhoondhta hai. Ye ChatGPT ki tarah naye vaakya nahi banata. Jawab aapke data aur
built-in templates se aate hain. Jitna zyada aur saaf data doge, utna behtar chalega. Medical salah ki zimmedari aapki
files par hai, isliye inhe kisi doctor se check karwa lena.

## Bahar se liye gaye datasets

- `diseases/dataset_symptom2disease.csv`: Symptom2Disease (Hugging Face `gretelai/symptom_to_diagnosis`, Apache-2.0). Isme 1065 patient sentences hain, jinke symptoms dataset wale naamon mein badle gaye hain.
- `qa/dataset_medquad.csv`: MedQuAD (Ben Abacha & Demner-Fushman, 2019, github.com/abachaa/MedQuAD, CC BY 4.0). Isme MedlinePlus, NIDDK, NHLBI, CDC, NIH SeniorHealth, NINDS aur Cancer.gov ke sawaal-jawab hain. Jawab chhote kiye gaye hain aur Hinglish sawaal bhi jode gaye hain.
- `synonyms/dataset_english.csv`: aam English shabd, jaise "burning urination" ko "burning micturition" samjhna.
- `qa/dataset_cdc.csv`: CDC (USA) ke bimari wale pages, unki official content syndication API (tools.cdc.gov) se liye gaye. US government ka content public domain hota hai, isliye ise commercial app mein bhi use kar sakte hain.
- `qa/who_factsheets_noncommercial.csv`: WHO fact sheets (who.int/news-room/fact-sheets), © World Health Organization, licence CC BY-NC-SA 3.0 IGO. **Ise sirf non-commercial use ke liye le sakte hain.** Agar app se kamai hoti hai (paid consultation, wallet, coupons), toh ye file hata kar `npm run ai:train` chala do. Baaki files par iska koi asar nahi padega.
- `diseases/dataset_ddxplus.csv`: DDXPlus (Mila, figshare.com/articles/dataset/DDXPlus_Dataset/20043374, CC-BY). Isme 48 bimariyan hain, har bimari ke 60 tak synthetic mareez. Symptom codes ko aasaan naamon mein badla gaya hai, aur specialist aur triage dataset ki severity se rakhe gaye hain.
- `diseases/dataset_wikidata.csv`: Wikidata (CC0), har bimari ki "symptoms and signs" (P780) property se. Isme sirf India mein kaam ki bimariyan aur patient ke bataye ja sakne wale symptoms rakhe gaye hain. Nayi bimariyon ke chhote symptom sets bhi banaye gaye hain, aur har set mein us bimari ka sabse khaas symptom zaroor hai.
- `qa/dataset_medlineplus.csv`: MedlinePlus health topics XML (medlineplus.gov/xml.html, US government, public domain). Isme naye topics hain, aur un topics ke doosre naam bhi jinka jawab pehle se maujood hai (jaise "piles" se "hemorrhoids").
- `qa/hinglish_common.csv`: sugar aur BP ke aam Hinglish sawaal, haath se likhe gaye.
- `diseases/gastro_food_poisoning.csv` aur `disease_medicines/gastro_food_poisoning.csv`: Food poisoning aur Gastroenteritis ke Hinglish examples, salah aur dawa, haath se likhe gaye.
- `synonyms/hindi_devanagari.csv`: Hindi (Devanagari) mein likhe aam symptoms aur unka English matlab, jaise "बुखार" ka matlab "fever".
