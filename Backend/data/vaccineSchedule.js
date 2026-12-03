// Childhood vaccines by age, following the Indian Academy of Pediatrics (IAP) schedule and the
// government Universal Immunisation Programme. `dueDay` is days after birth.
// Shown as a guide only: the child's doctor may change the timing.
export const VACCINE_SCHEDULE = [
  { key: "bcg", name: "BCG", dueDay: 0, age: "At birth", protectsAgainst: "Tuberculosis" },
  { key: "opv-0", name: "OPV 0 (polio drops)", dueDay: 0, age: "At birth", protectsAgainst: "Polio" },
  { key: "hepb-1", name: "Hepatitis B – 1", dueDay: 0, age: "At birth", protectsAgainst: "Hepatitis B" },
  { key: "dtp-1", name: "DTwP/DTaP – 1", dueDay: 42, age: "6 weeks", protectsAgainst: "Diphtheria, tetanus, whooping cough" },
  { key: "ipv-1", name: "IPV – 1", dueDay: 42, age: "6 weeks", protectsAgainst: "Polio" },
  { key: "hepb-2", name: "Hepatitis B – 2", dueDay: 42, age: "6 weeks", protectsAgainst: "Hepatitis B" },
  { key: "hib-1", name: "Hib – 1", dueDay: 42, age: "6 weeks", protectsAgainst: "Hib (meningitis, pneumonia)" },
  { key: "rota-1", name: "Rotavirus – 1", dueDay: 42, age: "6 weeks", protectsAgainst: "Rotavirus diarrhoea" },
  { key: "pcv-1", name: "PCV – 1", dueDay: 42, age: "6 weeks", protectsAgainst: "Pneumococcal pneumonia" },
  { key: "dtp-2", name: "DTwP/DTaP – 2", dueDay: 70, age: "10 weeks", protectsAgainst: "Diphtheria, tetanus, whooping cough" },
  { key: "ipv-2", name: "IPV – 2", dueDay: 70, age: "10 weeks", protectsAgainst: "Polio" },
  { key: "hib-2", name: "Hib – 2", dueDay: 70, age: "10 weeks", protectsAgainst: "Hib" },
  { key: "rota-2", name: "Rotavirus – 2", dueDay: 70, age: "10 weeks", protectsAgainst: "Rotavirus diarrhoea" },
  { key: "pcv-2", name: "PCV – 2", dueDay: 70, age: "10 weeks", protectsAgainst: "Pneumococcal pneumonia" },
  { key: "dtp-3", name: "DTwP/DTaP – 3", dueDay: 98, age: "14 weeks", protectsAgainst: "Diphtheria, tetanus, whooping cough" },
  { key: "ipv-3", name: "IPV – 3", dueDay: 98, age: "14 weeks", protectsAgainst: "Polio" },
  { key: "hepb-3", name: "Hepatitis B – 3", dueDay: 98, age: "14 weeks", protectsAgainst: "Hepatitis B" },
  { key: "hib-3", name: "Hib – 3", dueDay: 98, age: "14 weeks", protectsAgainst: "Hib" },
  { key: "rota-3", name: "Rotavirus – 3", dueDay: 98, age: "14 weeks", protectsAgainst: "Rotavirus diarrhoea" },
  { key: "pcv-3", name: "PCV – 3", dueDay: 98, age: "14 weeks", protectsAgainst: "Pneumococcal pneumonia" },
  { key: "flu-1", name: "Influenza – 1", dueDay: 182, age: "6 months", protectsAgainst: "Flu" },
  { key: "flu-2", name: "Influenza – 2", dueDay: 213, age: "7 months", protectsAgainst: "Flu" },
  { key: "mmr-1", name: "MMR – 1", dueDay: 274, age: "9 months", protectsAgainst: "Measles, mumps, rubella" },
  { key: "tcv", name: "Typhoid conjugate vaccine", dueDay: 274, age: "9 months", protectsAgainst: "Typhoid" },
  { key: "hepa-1", name: "Hepatitis A – 1", dueDay: 365, age: "12 months", protectsAgainst: "Hepatitis A" },
  { key: "mmr-2", name: "MMR – 2", dueDay: 456, age: "15 months", protectsAgainst: "Measles, mumps, rubella" },
  { key: "varicella-1", name: "Varicella – 1", dueDay: 456, age: "15 months", protectsAgainst: "Chickenpox" },
  { key: "pcv-booster", name: "PCV booster", dueDay: 456, age: "15 months", protectsAgainst: "Pneumococcal pneumonia" },
  { key: "dtp-b1", name: "DTwP/DTaP booster – 1", dueDay: 487, age: "16–18 months", protectsAgainst: "Diphtheria, tetanus, whooping cough" },
  { key: "ipv-b1", name: "IPV booster", dueDay: 487, age: "16–18 months", protectsAgainst: "Polio" },
  { key: "hib-b1", name: "Hib booster", dueDay: 487, age: "16–18 months", protectsAgainst: "Hib" },
  { key: "hepa-2", name: "Hepatitis A – 2", dueDay: 548, age: "18 months", protectsAgainst: "Hepatitis A" },
  { key: "varicella-2", name: "Varicella – 2", dueDay: 548, age: "18 months", protectsAgainst: "Chickenpox" },
  { key: "dtp-b2", name: "DTwP/DTaP booster – 2", dueDay: 1461, age: "4–6 years", protectsAgainst: "Diphtheria, tetanus, whooping cough" },
  { key: "mmr-3", name: "MMR – 3", dueDay: 1461, age: "4–6 years", protectsAgainst: "Measles, mumps, rubella" },
  { key: "hpv-1", name: "HPV – 1", dueDay: 3287, age: "9 years", protectsAgainst: "Cervical cancer (HPV)" },
  { key: "hpv-2", name: "HPV – 2", dueDay: 3470, age: "9.5 years", protectsAgainst: "Cervical cancer (HPV)" },
  { key: "tdap", name: "Tdap", dueDay: 3652, age: "10 years", protectsAgainst: "Tetanus, diphtheria, whooping cough" },
  { key: "td", name: "Td", dueDay: 5844, age: "16 years", protectsAgainst: "Tetanus, diphtheria" },
];

export const VACCINE_BY_KEY = new Map(VACCINE_SCHEDULE.map((vaccine) => [vaccine.key, vaccine]));
// Children only: the schedule ends at 18.
export const MAX_SCHEDULE_AGE_DAYS = 18 * 365;
