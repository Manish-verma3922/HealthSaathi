// Reminds patients two days before a monthly medicine refill is due (hourly job, see server.js).
import RepeatOrder from "../models/RepeatOrder.js";
import { notify } from "./notify.js";
import { addDays, istParts } from "./istTime.js";

const REMIND_DAYS_BEFORE = 2;

export const sendRepeatOrderReminders = async (now = new Date()) => {
  const horizon = addDays(istParts(now).date, REMIND_DAYS_BEFORE);
  const plans = await RepeatOrder.find({ isActive: true, nextDueOn: { $lte: horizon } }).limit(2000).lean();
  let sent = 0;
  for (const plan of plans) {
    if (plan.remindedFor === plan.nextDueOn) continue;
    const claimed = await RepeatOrder.updateOne({ _id: plan._id, remindedFor: plan.remindedFor }, { $set: { remindedFor: plan.nextDueOn } });
    if (!claimed.modifiedCount) continue;
    const names = plan.items.map((item) => item.name);
    await notify(plan.user, {
      type: "medicine.repeat_due",
      title: "Your monthly medicines are due",
      body: `${names.slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""}: refill due ${plan.nextDueOn}. Tap to reorder in one step.`,
      link: `/my-orders?refill=${plan._id}`,
      email: true,
    });
    sent += 1;
  }
  return sent;
};
