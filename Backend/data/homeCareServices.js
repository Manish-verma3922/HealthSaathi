// Starter services (admins can change prices or add more in Admin → Home care).
export const STARTER_HOME_CARE_SERVICES = [
  { slug: "nursing-visit", name: "Nurse visit (1 hour)", category: "nursing", price: 499, durationMinutes: 60, description: "A trained nurse checks vitals, gives medicines as prescribed and guides the family." },
  { slug: "injection-at-home", name: "Injection at home", category: "nursing", price: 249, durationMinutes: 30, description: "Injection or IV given at home as per your doctor's prescription. Keep the prescription and medicine ready." },
  { slug: "wound-dressing", name: "Wound dressing", category: "nursing", price: 399, durationMinutes: 45, description: "Cleaning and dressing of wounds, bed sores or surgical stitches." },
  { slug: "catheter-care", name: "Catheter / Ryles tube care", category: "nursing", price: 699, durationMinutes: 45, description: "Insertion, change or care of urinary catheter or feeding tube by a trained nurse." },
  { slug: "physio-session", name: "Physiotherapy session", category: "physiotherapy", price: 599, durationMinutes: 45, description: "Home session for back and joint pain, stroke recovery or after surgery." },
  { slug: "elder-care-12h", name: "Elder care attendant (12 hours)", category: "elder_care", price: 1199, durationMinutes: 720, description: "Help with bathing, feeding, walking and medicines for elderly or bed-ridden patients." },
  { slug: "newborn-care", name: "Mother & newborn care visit", category: "mother_baby", price: 699, durationMinutes: 60, description: "Baby bath, massage, feeding support and the mother's check-up after delivery." },
  { slug: "sample-help", name: "Elderly check-up at home", category: "elder_care", price: 349, durationMinutes: 30, description: "BP, sugar, oxygen and weight check with a short health report for the family." },
];
