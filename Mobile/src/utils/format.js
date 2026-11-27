// Display helpers shared by every screen. Dates are shown in India time, like the website.
const TIME_ZONE = "Asia/Kolkata";

export const rupees = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "₹0";
  return `₹${amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

const asDate = (value) => (value instanceof Date ? value : new Date(value));

export const formatDate = (value, options = {}) => {
  if (!value) return "";
  return asDate(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TIME_ZONE, ...options });
};

export const formatTime = (value) => {
  if (!value) return "";
  return asDate(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TIME_ZONE });
};

export const formatDateTime = (value) => (value ? `${formatDate(value)}, ${formatTime(value)}` : "");

export const relativeTime = (value) => {
  if (!value) return "";
  const seconds = Math.round((Date.now() - asDate(value).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(value);
};

// "YYYY-MM-DD" for a day in India time (what the slot APIs expect).
export const istDate = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

// The next `count` days as { iso, weekday, day } for date strips.
export const upcomingDays = (count = 14) =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.now() + index * 86_400_000);
    return {
      iso: istDate(date),
      weekday: index === 0 ? "Today" : date.toLocaleDateString("en-IN", { weekday: "short", timeZone: TIME_ZONE }),
      day: date.toLocaleDateString("en-IN", { day: "numeric", timeZone: TIME_ZONE }),
      month: date.toLocaleDateString("en-IN", { month: "short", timeZone: TIME_ZONE }),
    };
  });

export const distanceLabel = (km) => {
  if (km === null || km === undefined || !Number.isFinite(Number(km))) return "";
  const value = Number(km);
  return value < 1 ? `${Math.round(value * 1000)} m away` : `${value.toFixed(1)} km away`;
};

export const titleCase = (value = "") =>
  String(value).replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

export const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "HS";

export const idOf = (value) => String(value?._id ?? value?.id ?? value ?? "");

// Where an order goes: the address, or "Station handover · Train 15017, coach S1 · 27 Nov, 4:30 pm".
export const deliveryLabel = (delivery) => {
  if (!delivery) return "";
  if (delivery.mode !== "station") return delivery.address ?? "";
  const train = [delivery.trainNumber && `Train ${delivery.trainNumber}`, delivery.coachNumber && `coach ${delivery.coachNumber}`].filter(Boolean).join(", ");
  return ["Station handover", train, delivery.trainArrival && formatDateTime(delivery.trainArrival)].filter(Boolean).join(" · ");
};
