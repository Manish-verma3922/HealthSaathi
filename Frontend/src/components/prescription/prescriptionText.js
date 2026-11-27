// "1 tablet · 1-0-1 · 5 days · after food"
export const describeItem = (item) =>
  [item.dosage, item.frequency, item.durationDays && `${item.durationDays} day${item.durationDays === 1 ? "" : "s"}`, item.instructions]
    .filter(Boolean)
    .join(" · ");
