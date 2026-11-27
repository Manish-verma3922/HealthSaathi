// Emergency detection that runs on every patient message before any AI model.
// It is deliberately cautious: a false alarm costs a hospital visit, a miss can cost a life.

const EMERGENCY_RULES = [
  { reason: "Chest pain or pressure", pattern: /chest\s*(pain|pressure|tight)|seen[ea]\s*(m[ea]i?n?|me)?\s*(dard|dabav|dabaav|jakdan)|heart\s*attack|dil\s*ka\s*dora/ },
  { reason: "Severe breathing difficulty", pattern: /(can'?t|cannot|unable to|difficulty|trouble|hard to)\s*breath|breathless|short(ness)?\s*of\s*breath|saa?ns?\s*(nahi|nhi|lene\s*m[ea]i?n?\s*(dikkat|taklee?f|pareshani)|phool|ruk|fool)|dam\s*ghut/ },
  { reason: "Fainting or unconsciousness", pattern: /unconscious|faint(ed|ing)?|passed\s*out|not\s*waking|beho?sh|hosh\s*nahi/ },
  { reason: "Seizure / fits", pattern: /seizure|convulsion|\bfits\b|mirgi|daura\s*(pad|aa)/ },
  { reason: "Possible stroke (face, arm or speech problem)", pattern: /stroke|face\s*(droop|tedha)|slurred\s*speech|one\s*side\s*(of\s*(the\s*)?body\s*)?(weak|numb|paraly)|lakwa|laqwa|paralys|munh\s*tedha|bolne\s*m[ea]i?n?\s*(dikkat|taklee?f)/ },
  { reason: "Heavy bleeding", pattern: /(heavy|severe|lot of|non[-\s]?stop|not stopping)\s*bleed|khoon\s*(nahi\s*ruk|bah|bahut)|bleeding\s*(won'?t|not)\s*stop/ },
  { reason: "Vomiting or coughing blood", pattern: /(vomit|cough)(ing)?\s*(up\s*)?blood|blood\s*(in\s*)?(vomit|ulti)|khoon\s*ki\s*(ulti|khansi)|ulti\s*m[ea]i?n?\s*khoon/ },
  { reason: "Thoughts of self-harm", pattern: /suicid|kill\s*my\s*self|end\s*my\s*life|want\s*to\s*die|marna\s*chaht|jaan\s*de\s*(dun|doon)|khud\s*ko\s*(maar|khatam)/ },
  { reason: "Poisoning or overdose", pattern: /poison|overdose|zeh?e?r\s*(kha|pi)|too\s*many\s*(pills|tablets)/ },
  { reason: "Snake or animal bite", pattern: /snake\s*bite|saa?n?p\s*ne\s*kaat|dog\s*bite|kutt[ea]\s*ne\s*kaat/ },
  { reason: "Severe burn or major injury", pattern: /severe\s*burn|badly\s*burn|\b(road\s*)?accident\b|head\s*injury|sir\s*m[ea]i?n?\s*chot|bone\s*(broken|sticking)|haddi\s*toot/ },
  { reason: "High fever with stiff neck, confusion or rash", pattern: /stiff\s*neck|gardan\s*(akad|jakad)|confus(ed|ion)|bebo?sh?i|purple\s*(rash|spots)/ },
  { reason: "Bleeding or severe pain in pregnancy", pattern: /(pregnan|garbh)[\s\S]{0,40}(bleed|khoon|severe\s*pain|tez\s*dard)|(bleed|khoon)[\s\S]{0,40}(pregnan|garbh)/ },
  { reason: "Severe allergic reaction", pattern: /(face|lips?|tongue|throat|hont|jeebh|gala)\s*(swell|soojan|sooj)|anaphyla/ },
  { reason: "Sudden severe headache", pattern: /(worst|sudden|thunderclap)\s*(headache|head\s*pain)|achanak\s*(tez\s*)?sir\s*dard/ },
  { reason: "Infant with fever or not feeding", pattern: /(newborn|infant|baby|navjat|\d\s*(month|mahine)\s*(ka|ki)?\s*(baby|bacch))[\s\S]{0,60}(fever|bukhar|not\s*feeding|doodh\s*nahi)/ },
];

const normalise = (text) => String(text || "").toLowerCase().replace(/\s+/g, " ");

// Returns { emergency: boolean, reasons: string[] } for the given patient text.
export const detectEmergency = (text) => {
  const value = normalise(text);
  const reasons = EMERGENCY_RULES.filter((rule) => rule.pattern.test(value)).map((rule) => rule.reason);
  return { emergency: reasons.length > 0, reasons };
};

export const EMERGENCY_NUMBERS = [
  { label: "National emergency", number: "112" },
  { label: "Ambulance", number: "108" },
  { label: "Tele-MANAS (mental health, 24×7)", number: "14416" },
];

// Remove phone numbers, emails and long ID-like numbers before text leaves the server
// or is stored as a learning example.
export const scrubPersonalData = (text) => String(text || "")
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
  .replace(/(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/g, "[phone]")
  .replace(/\b\d{9,}\b/g, "[number]");
