// Display names shared by the ambulance pages.
export const AMBULANCE_TYPES = {
  bls: {
    label: "Basic Life Support (BLS)",
    short: "Basic",
    description: "Oxygen, stretcher and first aid with a trained attendant. For most emergencies.",
  },
  als: {
    label: "Advanced Life Support (ALS)",
    short: "Advanced",
    description: "Cardiac monitor, defibrillator and ventilator support with a paramedic. For heart, breathing or critical cases.",
  },
  neonatal: {
    label: "Neonatal ambulance",
    short: "Newborn",
    description: "Incubator and newborn care equipment for babies.",
  },
  patient_transport: {
    label: "Patient transport",
    short: "Transport",
    description: "Non-emergency trips: discharge, dialysis, check-ups, wheelchair users.",
  },
  any: { label: "Nearest available", short: "Any", description: "The nearest ambulance of any type." },
};

export const STATUS_LABELS = {
  searching: "Finding the nearest ambulance",
  accepted: "Ambulance is on the way",
  arrived: "Ambulance has arrived",
  on_trip: "On the way to hospital",
  completed: "Trip completed",
  cancelled: "Cancelled",
  no_ambulance: "No ambulance available",
};

export const DOCUMENT_LABELS = {
  rc: "Registration certificate (RC)",
  insurance: "Vehicle insurance",
  fitness: "Fitness certificate",
  permit: "Permit",
  driver_license: "Driver's licence",
  police_verification: "Driver's police verification",
  driver_photo: "Driver's photo",
};

export const EQUIPMENT_LABELS = {
  oxygen: "Oxygen",
  stretcher: "Stretcher",
  first_aid: "First aid",
  suction: "Suction",
  ventilator: "Ventilator",
  defibrillator: "Defibrillator",
  cardiac_monitor: "Cardiac monitor",
  infusion_pump: "Infusion pump",
  incubator: "Incubator",
  wheelchair: "Wheelchair access",
};

export const VEHICLE_STATUS_LABELS = {
  pending: "Waiting for verification",
  approved: "Verified",
  rejected: "Rejected",
  suspended: "Suspended",
};

export const rupees = (amount) => `₹${Number(amount ?? 0).toLocaleString("en-IN")}`;

export const isLiveStatus = (status) => ["searching", "accepted", "arrived", "on_trip"].includes(status);
