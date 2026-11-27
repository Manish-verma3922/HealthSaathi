import crypto from "node:crypto";
import mongoose from "mongoose";

// When the API runs as several copies (MULTI_INSTANCE=true), only one copy may run
// the background jobs, or an ambulance request would be offered twice. The copies
// share a lease in MongoDB; the holder renews it, and if it dies another copy takes
// over within LEASE_MS. A single copy always holds the lease.
const LEASE_MS = 20_000;
const RENEW_MS = 5_000;
const LOCK_ID = "background-jobs";
const instanceId = `${process.pid}-${crypto.randomBytes(4).toString("hex")}`;

let leader = process.env.MULTI_INSTANCE !== "true";
let timer = null;

const collection = () => mongoose.connection.collection("joblocks");

const renew = async () => {
  const now = new Date();
  try {
    await collection().updateOne(
      { _id: LOCK_ID, $or: [{ owner: instanceId }, { expiresAt: { $lt: now } }] },
      { $set: { owner: instanceId, expiresAt: new Date(now.getTime() + LEASE_MS) } },
      { upsert: true },
    );
    leader = true;
  } catch (error) {
    // A duplicate key means another copy holds a live lease.
    leader = false;
    if (error.code !== 11000) console.error("Job lock renewal failed:", error.message);
  }
};

export const startJobLock = async () => {
  if (process.env.MULTI_INSTANCE !== "true") return;
  await renew();
  timer = setInterval(renew, RENEW_MS);
  timer.unref();
};

export const stopJobLock = async () => {
  if (timer) clearInterval(timer);
  timer = null;
  if (process.env.MULTI_INSTANCE === "true" && leader) {
    await collection().deleteOne({ _id: LOCK_ID, owner: instanceId }).catch(() => {});
  }
  leader = false;
};

export const isJobLeader = () => leader;
