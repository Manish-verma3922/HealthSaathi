// Trains the assistant's own model and saves it in MongoDB. Running servers pick it up within a minute.
//
//   npm run ai:train                     # diseases, Q&A and synonyms from data/training/ + doctors' patterns
//   npm run ai:train:all                 # also rebuilds the medicine library (data/training/medicines/)
//   npm run ai:train -- --uri <uri>      # another database
import "dotenv/config";
import mongoose from "mongoose";
import { retrain, TRAINING_DIR } from "../services/training.js";

const argument = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
};

const main = async () => {
  const uri = argument("uri") || process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI in .env or pass --uri <uri>.");
  await mongoose.connect(uri);
  console.log(`Training from ${TRAINING_DIR} and the database…`);
  const { stats, warnings } = await retrain();
  for (const warning of warnings) console.warn(`  ! ${warning}`);
  console.log(`  Diseases: ${stats.diseases} (${stats.fromYourFiles} from your files, ${stats.fromDoctors} from doctors, ${stats.fromDataset} from the dataset)`);
  console.log(`  Disease medicines: ${stats.medicines}   Answers: ${stats.answers}   Synonyms: ${stats.synonyms}   Examples: ${stats.examples}`);
  console.log("Done. The running server uses the new model within a minute.");
};

main()
  .catch((error) => {
    console.error("Training failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
