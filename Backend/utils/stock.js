import Medicine from "../models/Medicine.js";

// Adds (or with a negative sign, removes) stock for each order line.
export const adjustStock = (lines, sign) =>
  Promise.all(lines.map(({ medicine, quantity }) =>
    Medicine.updateOne({ _id: medicine }, { $inc: { stockQuantity: sign * quantity } })));

// Atomically takes stock for every line, undoing earlier lines if one is short.
// Returns the first line that could not be reserved, or null on success.
export const reserveStock = async (lines) => {
  const reserved = [];
  for (const line of lines) {
    const { modifiedCount } = await Medicine.updateOne(
      { _id: line.medicine, isActive: true, stockQuantity: { $gte: line.quantity } },
      { $inc: { stockQuantity: -line.quantity } },
    );
    if (modifiedCount !== 1) {
      await adjustStock(reserved, 1);
      return line;
    }
    reserved.push(line);
  }
  return null;
};
