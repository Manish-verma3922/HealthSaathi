// Understands searches typed or spoken in Hindi / Hinglish ("बुखार की दवा", "sir dard ki goli")
// by adding the English words the catalogue uses ("fever", "paracetamol").

// Words that only say "medicine" and never help a search.
const STOP_WORDS = new Set(`
  ki ka ke ko se me mein mai hai hain wali wala dawa dawai dawaai goli tablet tablets medicine medicines syrup capsule
  liye lie chahiye chaiye do dena de for the of a an and with please
  की का के को से में मे है हैं वाली वाला दवा दवाई दवाइयाँ गोली टैबलेट सिरप लिए चाहिए दो दे दीजिए
`.split(/\s+/).filter(Boolean));

// [words that may appear in the search, English words to search for]
const TERMS = [
  [["bukhar", "bukhaar", "बुखार", "ज्वर", "taap", "ताप"], ["fever", "paracetamol"]],
  [["sir dard", "sar dard", "sirdard", "सिर दर्द", "सिरदर्द", "माइग्रेन"], ["headache", "paracetamol", "pain relief"]],
  [["dard", "दर्द", "peeda", "पीड़ा"], ["pain", "pain relief", "ibuprofen"]],
  [["badan dard", "बदन दर्द"], ["body pain", "pain relief"]],
  [["khansi", "khasi", "खांसी", "खाँसी", "कफ"], ["cough", "cough syrup"]],
  [["zukam", "jukam", "sardi", "जुकाम", "सर्दी", "नाक बहना"], ["cold", "cetirizine", "allergy"]],
  [["gala", "गला", "gale"], ["sore throat", "lozenges"]],
  [["acidity", "gas", "jalan", "एसिडिटी", "गैस", "जलन", "khatti dakar", "खट्टी डकार"], ["acidity", "antacid", "pantoprazole", "digestive"]],
  [["dast", "loose motion", "दस्त", "पतले दस्त"], ["diarrhoea", "diarrhea", "ors"]],
  [["ulti", "उल्टी", "जी मिचलाना", "ji michlana"], ["vomiting", "nausea", "ondansetron"]],
  [["kabz", "qabz", "कब्ज"], ["constipation", "laxative"]],
  [["khujli", "खुजली", "chakatte", "चकत्ते"], ["itching", "allergy", "cetirizine", "skin"]],
  [["allergy", "एलर्जी"], ["allergy", "cetirizine"]],
  [["sugar", "madhumeh", "शुगर", "मधुमेह", "diabetes", "डायबिटीज"], ["diabetes", "metformin"]],
  [["bp", "blood pressure", "ब्लड प्रेशर", "बीपी", "रक्तचाप"], ["blood pressure", "hypertension", "amlodipine"]],
  [["vitamin", "विटामिन", "kamzori", "कमजोरी", "takat", "ताकत"], ["vitamin", "multivitamin", "supplement"]],
  [["neend", "नींद", "anidra", "अनिद्रा"], ["sleep"]],
  [["aankh", "आंख", "आँख"], ["eye", "eye drops"]],
  [["kaan", "कान"], ["ear", "ear drops"]],
  [["daant", "दांत", "दाँत"], ["tooth", "dental"]],
  [["chot", "चोट", "ghav", "घाव", "zakhm", "ज़ख्म"], ["wound", "antiseptic", "first aid"]],
  [["mahwari", "periods", "माहवारी", "पीरियड"], ["period pain", "menstrual"]],
  [["thyroid", "थायराइड"], ["thyroid", "levothyroxine"]],
  [["paracetamol", "पैरासिटामोल", "पेरासिटामोल"], ["paracetamol"]],
  [["dolo", "डोलो"], ["dolo"]],
  [["crocin", "क्रोसिन"], ["crocin"]],
  [["combiflam", "कॉम्बिफ्लेम", "कॉम्बीफ्लेम"], ["combiflam"]],
  [["ors", "ओआरएस"], ["ors"]],
];

const normalise = (text) => String(text || "").toLowerCase().replace(/[।,.!?]/g, " ").replace(/\s+/g, " ").trim();

// Returns the search words to try: the original search plus any English equivalents.
export const expandSearch = (query) => {
  const text = normalise(query);
  if (!text) return [];
  const padded = ` ${text} `;
  const terms = new Set();
  for (const [words, english] of TERMS) {
    if (words.some((word) => padded.includes(` ${word} `) || (word.includes(" ") && text.includes(word)))) {
      english.forEach((term) => terms.add(term));
    }
  }
  const meaningful = text.split(" ").filter((word) => word && !STOP_WORDS.has(word)).join(" ");
  if (meaningful && (/[a-z0-9]/.test(meaningful) || !terms.size)) terms.add(meaningful);
  if (!terms.size) terms.add(text);
  return [...terms].slice(0, 8);
};
