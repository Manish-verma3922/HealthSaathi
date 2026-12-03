// Common tests and packages an admin can import in one click (Admin → Lab tests).
// Descriptions are general information for patients; labs set their own prices.
// Packages list the slugs of the tests they include.
export const STARTER_TESTS = [
  {
    slug: "cbc", name: "Complete Blood Count (CBC)", aliases: ["CBC", "Hemogram", "Haemogram"], category: "blood",
    description: "Counts red cells, white cells and platelets and measures haemoglobin. Used to check for anaemia, infection and many other conditions.",
    sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "esr", name: "Erythrocyte Sedimentation Rate (ESR)", aliases: ["ESR"], category: "blood",
    description: "A general marker of inflammation in the body.", sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "blood-group", name: "Blood Group & Rh Typing", aliases: ["Blood group", "ABO"], category: "blood",
    description: "Finds your blood group (A, B, AB or O) and Rh type.", sampleType: "blood", reportTimeHours: 6,
  },
  {
    slug: "fasting-blood-sugar", name: "Fasting Blood Sugar (FBS)", aliases: ["FBS", "Fasting sugar", "Glucose fasting"], category: "diabetes",
    description: "Measures blood glucose after an overnight fast. Used to screen for and monitor diabetes.",
    sampleType: "blood", fastingRequired: true, fastingHours: 10,
    preparation: "Do not eat or drink anything except water for 8–12 hours before the test.", reportTimeHours: 6,
  },
  {
    slug: "pp-blood-sugar", name: "Post Prandial Blood Sugar (PPBS)", aliases: ["PPBS", "PP sugar"], category: "diabetes",
    description: "Blood glucose measured 2 hours after a meal.", sampleType: "blood",
    preparation: "Give the sample exactly 2 hours after starting your meal.", reportTimeHours: 6,
  },
  {
    slug: "hba1c", name: "HbA1c (Glycated Haemoglobin)", aliases: ["HbA1c", "A1c", "3 month sugar"], category: "diabetes",
    description: "Shows your average blood sugar over the last 2–3 months.", sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "thyroid-profile", name: "Thyroid Profile (T3, T4, TSH)", aliases: ["Thyroid", "T3 T4 TSH"], category: "thyroid",
    description: "Checks how well your thyroid gland is working.", sampleType: "blood", reportTimeHours: 24,
  },
  {
    slug: "tsh", name: "TSH (Thyroid Stimulating Hormone)", aliases: ["TSH"], category: "thyroid",
    description: "The main screening test for thyroid problems.", sampleType: "blood", reportTimeHours: 24,
  },
  {
    slug: "lipid-profile", name: "Lipid Profile", aliases: ["Cholesterol", "Lipid"], category: "heart",
    description: "Measures total cholesterol, HDL, LDL and triglycerides to assess heart risk.",
    sampleType: "blood", fastingRequired: true, fastingHours: 12,
    preparation: "Fast for 10–12 hours. Water is allowed. Avoid alcohol for 24 hours.", reportTimeHours: 12,
  },
  {
    slug: "lft", name: "Liver Function Test (LFT)", aliases: ["LFT", "Liver test"], category: "liver",
    description: "Checks liver enzymes, bilirubin and proteins.", sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "kft", name: "Kidney Function Test (KFT)", aliases: ["KFT", "RFT", "Renal function"], category: "kidney",
    description: "Measures urea, creatinine, uric acid and electrolytes to check kidney health.", sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "vitamin-d", name: "Vitamin D (25-OH)", aliases: ["Vitamin D", "Vit D"], category: "vitamin",
    description: "Measures your vitamin D level.", sampleType: "blood", reportTimeHours: 24,
  },
  {
    slug: "vitamin-b12", name: "Vitamin B12", aliases: ["B12", "Vit B12"], category: "vitamin",
    description: "Measures vitamin B12, which is needed for nerves and blood cells.", sampleType: "blood", reportTimeHours: 24,
  },
  {
    slug: "urine-routine", name: "Urine Routine & Microscopy", aliases: ["Urine R/M", "Urine test"], category: "urine",
    description: "Checks urine for infection, sugar, protein and other signs.", sampleType: "urine",
    preparation: "Give a clean-catch midstream sample, preferably the first urine of the morning.", reportTimeHours: 6,
  },
  {
    slug: "dengue-ns1", name: "Dengue NS1 Antigen", aliases: ["Dengue", "NS1"], category: "infection",
    description: "Detects dengue infection in the first days of fever.", sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "malaria-antigen", name: "Malaria Antigen (Rapid)", aliases: ["Malaria", "MP"], category: "infection",
    description: "Detects malaria parasites in the blood.", sampleType: "blood", reportTimeHours: 6,
  },
  {
    slug: "widal", name: "Widal Test", aliases: ["Typhoid", "Widal"], category: "infection",
    description: "An antibody test used in suspected typhoid fever.", sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "crp", name: "C-Reactive Protein (CRP)", aliases: ["CRP"], category: "infection",
    description: "A marker of infection and inflammation.", sampleType: "blood", reportTimeHours: 12,
  },
  {
    slug: "diabetes-package", name: "Diabetes Care Package", aliases: ["Sugar package"], category: "diabetes",
    description: "Fasting sugar, HbA1c and kidney function for people with or at risk of diabetes.",
    sampleType: "blood", fastingRequired: true, fastingHours: 10,
    preparation: "Fast for 8–12 hours before the sample. Water is allowed.", reportTimeHours: 24,
    isPackage: true, includes: ["fasting-blood-sugar", "hba1c", "kft"],
  },
  {
    slug: "basic-health-checkup", name: "Basic Health Checkup", aliases: ["Basic checkup"], category: "blood",
    description: "CBC, thyroid and sugar: a simple yearly check.",
    sampleType: "blood", fastingRequired: true, fastingHours: 10,
    preparation: "Fast for 8–12 hours before the sample. Water is allowed.", reportTimeHours: 24,
    isPackage: true, includes: ["cbc", "thyroid-profile", "fasting-blood-sugar"],
  },
  {
    slug: "full-body-checkup", name: "Full Body Checkup", aliases: ["Full body", "Master health checkup"], category: "blood",
    description: "A complete yearly check of blood, sugar, thyroid, heart, liver, kidney, vitamins and urine.",
    sampleType: "blood", fastingRequired: true, fastingHours: 12,
    preparation: "Fast for 10–12 hours. Water is allowed. Bring a morning urine sample if asked.", reportTimeHours: 36,
    isPackage: true,
    includes: ["cbc", "esr", "fasting-blood-sugar", "hba1c", "thyroid-profile", "lipid-profile", "lft", "kft", "vitamin-d", "vitamin-b12", "urine-routine"],
  },
  {
    slug: "fever-panel", name: "Fever Panel", aliases: ["Fever package", "Bukhar test"], category: "infection",
    description: "CBC, dengue, malaria, typhoid and CRP: the usual tests when a fever lasts more than 2–3 days.",
    sampleType: "blood", reportTimeHours: 24,
    isPackage: true, includes: ["cbc", "dengue-ns1", "malaria-antigen", "widal", "crp"],
  },
  {
    slug: "heart-care-package", name: "Heart Care Package", aliases: ["Cardiac package"], category: "heart",
    description: "Cholesterol, sugar, HbA1c, kidney function and CRP to check heart-disease risk.",
    sampleType: "blood", fastingRequired: true, fastingHours: 12,
    preparation: "Fast for 10–12 hours before the sample. Water is allowed.", reportTimeHours: 24,
    isPackage: true, includes: ["lipid-profile", "fasting-blood-sugar", "hba1c", "kft", "crp"],
  },
  {
    slug: "senior-citizen-package", name: "Senior Citizen Health Package", aliases: ["Elderly checkup", "Senior checkup"], category: "blood",
    description: "A yearly check for people above 60: blood count, sugar, thyroid, heart, liver, kidney, vitamins and urine.",
    sampleType: "blood", fastingRequired: true, fastingHours: 10,
    preparation: "Fast for 8–12 hours. Water and regular BP medicines are allowed.", reportTimeHours: 36,
    isPackage: true, includes: ["cbc", "fasting-blood-sugar", "hba1c", "thyroid-profile", "lipid-profile", "lft", "kft", "vitamin-d", "vitamin-b12", "urine-routine"],
  },
  {
    slug: "women-wellness-package", name: "Women Wellness Package", aliases: ["Women health checkup"], category: "hormone",
    description: "Blood count, thyroid, sugar, vitamin D and B12, common causes of tiredness in women.",
    sampleType: "blood", fastingRequired: true, fastingHours: 10,
    preparation: "Fast for 8–12 hours before the sample. Water is allowed.", reportTimeHours: 24,
    isPackage: true, includes: ["cbc", "thyroid-profile", "fasting-blood-sugar", "vitamin-d", "vitamin-b12"],
  },
  {
    slug: "vitamin-package", name: "Vitamin Check Package", aliases: ["Vitamin test"], category: "vitamin",
    description: "Vitamin D and B12, the two vitamins most often low in India.",
    sampleType: "blood", reportTimeHours: 24,
    isPackage: true, includes: ["vitamin-d", "vitamin-b12"],
  },
];
