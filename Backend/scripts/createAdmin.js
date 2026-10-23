// Creates a Health Saathi admin account. Admins cannot sign up through the website.
//   npm run create-admin -- --email you@example.com --name "Your Name" --mobile 9876543210
// The password is asked for interactively so it never lands in shell history.
import "dotenv/config";
import readline from "node:readline";
import { parseArgs } from "node:util";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";
import { validateCredentials } from "../utils/auth.js";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    mobile: { type: "string" },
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

const createAdmin = async () => {
  const email = (values.email || await ask("Admin email: ")).toLowerCase();
  const fullName = values.name || await ask("Full name: ");
  const mobile = values.mobile || await ask("Mobile number: ");
  const password = process.env.ADMIN_PASSWORD || await ask("Password (min 8 characters): ", { hidden: true });
  if (!process.env.ADMIN_PASSWORD && password !== await ask("Repeat password: ", { hidden: true })) {
    throw new Error("Passwords do not match.");
  }

  // Reuse the registration rules; "patient" stands in for the role check.
  const errors = validateCredentials({ fullName, email, mobile, password, role: "patient" });
  if (errors.length) throw new Error(errors.join(" "));

  await connectDB();
  const existing = await User.findOne({ $or: [{ email }, { mobile }] });
  if (existing) {
    throw new Error(`An account already uses this ${existing.email === email ? "email" : "mobile number"}.`);
  }
  await User.create({ fullName, email, mobile, password, role: "admin", isVerified: true });
  console.log(`Admin account created for ${email}. Sign in on the website and open "Admin Panel".`);
};

createAdmin()
  .catch((error) => {
    console.error("Could not create admin:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
