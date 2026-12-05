// Who can give blood to whom (red cells / whole blood).
export const COMPATIBLE_DONORS = {
  "O-": ["O-"],
  "O+": ["O+", "O-"],
  "A-": ["A-", "O-"],
  "A+": ["A+", "A-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "AB+": ["AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-"],
};

// Blood groups a donor of `group` can give to.
export const canGiveTo = (group) => Object.keys(COMPATIBLE_DONORS).filter((recipient) => COMPATIBLE_DONORS[recipient].includes(group));

export const DONATION_GAP_DAYS = 90;
export const NOTIFY_RADIUS_KM = 25;

// Whether a donor may give again today (90 days after the last donation).
export const isEligible = (lastDonatedOn, today) => {
  if (!lastDonatedOn) return true;
  const gap = (new Date(`${today}T00:00:00Z`) - new Date(`${lastDonatedOn}T00:00:00Z`)) / 86_400_000;
  return gap >= DONATION_GAP_DAYS;
};

// A rough bounding box first (cheap Mongo filter), then exact distance in code.
export const boxAround = ({ latitude, longitude }, km) => {
  const latDelta = km / 111;
  const lngDelta = km / (111 * Math.max(0.2, Math.cos((latitude * Math.PI) / 180)));
  return {
    latitude: { $gte: latitude - latDelta, $lte: latitude + latDelta },
    longitude: { $gte: longitude - lngDelta, $lte: longitude + lngDelta },
  };
};
