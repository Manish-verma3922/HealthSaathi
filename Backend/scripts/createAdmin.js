// Creates the single OWNER admin of Health Saathi. It refuses to run once an owner exists:
// every other admin is created by the owner from the Admin Panel ("Admins" tab).
//   npm run create-admin -- --email you@example.com --name "Your Name" --mobile 9876543210
// Lost the owner access code? On the server, issue a new one (the old one stops working):
//   npm run create-admin -- --reset-code --email you@example.com
// Replace the owner (deletes the old owner account, then creates the new one):
//   npm run create-admin -- --replace --email new@example.com --name "New Name" --mobile 9876543210
// The password is asked for interactively so it never lands in shell history.
import "dotenv/config";
import readline from "node:readline";
import { parseArgs } from "node:util";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";
import { validateCredentials } from "../utils/auth.js";
import { generateAdminCode, hashAdminCode } from "../utils/adminCode.js";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    mobile: { type: "string" },
    "reset-code": { type: "boolean" },
    replace: { type: "boolean" },
  },
});

const ask = (question, { hidden = false } = {}) => new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) {
    // Echo nothing while the password is typed.
    rl._writeToOutput = (text) => {
      if (text.includes(question)) rl.output.write(text);
    };
  }
  rl.question(question, (answer) => {
    rl.close();
    if (hidden) process.stdout.write("\n");
    resolve(answer.trim());
  });
});

const printCode = (code) => {
  console.log("\n  Owner admin access code (shown only once — save it somewhere safe):");
  console.log(`\n      ${code}\n`);
  console.log("  Sign in at /admin/login with your email, password and this code.\n");
};

const resetOwnerCode = async () => {
  const email = (values.email || await ask("Owner email: ")).toLowerCase();
  await connectDB();
  const owner = await User.findOne({ email, role: "admin", isOwner: true }).select("+tokenVersion");
  if (!owner) throw new Error("No owner admin uses this email.");
  const code = generateAdminCode();
  owner.adminCodeHash = await hashAdminCode(code);
  owner.tokenVersion = (owner.tokenVersion ?? 0) + 1; // sign out old sessions
  await owner.save();
  printCode(code);
};

const createOwner = async () => {
  await connectDB();
  const oldOwner = await User.findOne({ role: "admin", isOwner: true }).select("_id email fullName").lean();
  if (oldOwner && !values.replace) {
    throw new Error("An owner admin already exists. Create other admins from the Admin Panel > Admins tab, or use --replace.");
  }

  const email = (values.email || await ask("Owner email: ")).toLowerCase();
  const fullName = values.name || await ask("Full name: ");
  const mobile = values.mobile || await ask("Mobile number: ");
  const password = process.env.ADMIN_PASSWORD || await ask("Password (min 8 characters): ", { hidden: true });
  if (!process.env.ADMIN_PASSWORD && password !== await ask("Repeat password: ", { hidden: true })) {
    throw new Error("Passwords do not match.");
  }

  // Reuse the registration rules; "patient" stands in for the role check.
  const errors = validateCredentials({ fullName, email, mobile, password, role: "patient" });
  if (errors.length) throw new Error(errors.join(" "));

  const existing = await User.findOne({ $or: [{ email }, { mobile }], ...(oldOwner && { _id: { $ne: oldOwner._id } }) });
  if (existing) {
    throw new Error(`An account already uses this ${existing.email === email ? "email" : "mobile number"}.`);
  }
  if (oldOwner) {
    // Check the new account against the schema first, so a bad value never leaves the site without an owner.
    await new User({ fullName, email, mobile, password, role: "admin", isOwner: true, isVerified: true, adminCodeHash: "x" }).validate();
    const confirm = await ask(`Old owner ${oldOwner.fullName} <${oldOwner.email}> will be DELETED. Type DELETE to continue: `);
    if (confirm !== "DELETE") throw new Error("Cancelled. Nothing was changed.");
    await User.deleteOne({ _id: oldOwner._id });
    console.log(`Old owner ${oldOwner.email} deleted.`);
  }
  const code = generateAdminCode();
  await User.create({
    fullName, email, mobile, password,
    role: "admin", isOwner: true, isVerified: true,
    adminCodeHash: await hashAdminCode(code),
  });
  console.log(`Owner admin account created for ${email}.`);
  printCode(code);
};

(values["reset-code"] ? resetOwnerCode() : createOwner())
  .catch((error) => {
    console.error("Could not complete:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
