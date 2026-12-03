// Tells each store which medicines are about to expire (30 days, 7 days) or have expired.
// Runs from the hourly job in server.js; each stage is sent once per batch.
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import { notify } from "./notify.js";

const DAY = 86_400_000;
const STAGES = [
  { stage: "expired", within: 0, title: (n) => `${n} medicine${n > 1 ? "s have" : " has"} expired`, body: "Patients can no longer order them. Remove them from the shelf and update the batch in Inventory." },
  { stage: "7d", within: 7, title: (n) => `${n} medicine${n > 1 ? "s expire" : " expires"} within 7 days`, body: "Sell or return these batches soon." },
  { stage: "30d", within: 30, title: (n) => `${n} medicine${n > 1 ? "s expire" : " expires"} within 30 days`, body: "Plan returns to your distributor." },
];
const ORDER = ["", "30d", "7d", "expired"];

export const sendExpiryAlerts = async (now = new Date()) => {
  let sent = 0;
  for (const { stage, within, title, body } of STAGES) {
    const before = ORDER.slice(0, ORDER.indexOf(stage)); // stages already passed are earlier in the list
    const medicines = await Medicine.find({
      isActive: true,
      expiryDate: { $ne: null, $lte: new Date(now.getTime() + within * DAY) },
      expiryAlert: { $in: before },
    }).select("_id name pharmacy").limit(1000).lean();
    if (!medicines.length) continue;
    await Medicine.updateMany({ _id: { $in: medicines.map((item) => item._id) } }, { $set: { expiryAlert: stage } });

    const byPharmacy = new Map();
    for (const medicine of medicines) {
      const key = String(medicine.pharmacy);
      byPharmacy.set(key, [...(byPharmacy.get(key) ?? []), medicine.name]);
    }
    const owners = await Pharmacy.find({ _id: { $in: [...byPharmacy.keys()] } }).select("owner").lean();
    for (const pharmacy of owners) {
      const names = byPharmacy.get(String(pharmacy._id)) ?? [];
      if (!pharmacy.owner || !names.length) continue;
      await notify(pharmacy.owner, {
        type: "inventory.expiry",
        title: title(names.length),
        body: `${names.slice(0, 5).join(", ")}${names.length > 5 ? ` and ${names.length - 5} more` : ""}. ${body}`,
        link: "/store/inventory",
        email: stage !== "30d",
      });
      sent += 1;
    }
  }
  return sent;
};
