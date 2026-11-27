// Learning from patient feedback. Each 👍 / 👎 is filed under the condition the answer
// was about; later answers for similar symptoms see what patients found useful and what
// they complained about. Safety rules always stay in charge (see assistant.js).
import AiFeedbackStat from "../models/AiFeedbackStat.js";
import { scrubPersonalData } from "./safety.js";
import { conditionKey } from "./symptoms.js";

const MIN_VOTES = 2;

const conditionOf = (assessment) => assessment?.possibleConditions?.[0]?.name || "";

// previousHelpful: the vote the message had before (true / false / undefined), so a changed
// vote moves from one count to the other and a repeated vote is not counted twice.
export const recordFeedback = async ({ message, previousHelpful }) => {
  const condition = conditionOf(message.assessment);
  if (!condition) return;
  const key = conditionKey(condition);
  const { helpful, comment } = message.feedback;
  const sameVote = previousHelpful === helpful;
  if (sameVote && (helpful || !comment)) return;

  const inc = {};
  if (!sameVote) {
    inc[helpful ? "helpful" : "notHelpful"] = 1;
    if (previousHelpful !== undefined) inc[previousHelpful ? "helpful" : "notHelpful"] = -1;
  }

  const reply = scrubPersonalData(message.text).slice(0, 600);
  const push = {};
  if (helpful) {
    push.goodExamples = {
      $each: [{
        symptoms: message.assessment.symptoms || [],
        triage: message.assessment.triage,
        medicines: (message.assessment.medicines || []).map((m) => m.name),
        reply,
        at: new Date(),
      }],
      $position: 0,
      $slice: 5,
    };
  } else if (comment) {
    push.complaints = { $each: [{ comment: scrubPersonalData(comment).slice(0, 300), reply: reply.slice(0, 300), at: new Date() }], $position: 0, $slice: 10 };
  }

  const stat = await AiFeedbackStat.findOneAndUpdate(
    { conditionKey: key },
    {
      $setOnInsert: { condition },
      ...(Object.keys(inc).length && { $inc: inc }),
      ...(Object.keys(push).length && { $push: push }),
    },
    { upsert: true, returnDocument: "after" },
  );

  // Keep a count of the symptoms these answers were about, for matching new questions.
  if (previousHelpful === undefined) {
    const counts = new Map((stat.symptoms || []).map((s) => [s.name, s.count]));
    for (const symptom of message.assessment.symptoms || []) counts.set(symptom, (counts.get(symptom) || 0) + 1);
    stat.symptoms = [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 20);
    await stat.save();
  }
};

// Feedback for conditions whose symptoms overlap with this patient's.
export const findRelevantFeedback = async ({ symptoms = [], limit = 3 }) => {
  if (!symptoms.length) return [];
  const stats = await AiFeedbackStat.find({ "symptoms.name": { $in: symptoms } }).limit(50).lean();
  return stats
    .filter((stat) => stat.helpful + stat.notHelpful >= MIN_VOTES)
    .map((stat) => ({ stat, overlap: stat.symptoms.filter((s) => symptoms.includes(s.name)).length }))
    .sort((a, b) => b.overlap - a.overlap || (b.stat.helpful + b.stat.notHelpful) - (a.stat.helpful + a.stat.notHelpful))
    .slice(0, limit)
    .map(({ stat }) => stat);
};

// Patients were mostly unhappy with answers for this condition.
export const isPoorlyRated = (stat) => stat.notHelpful >= 3 && stat.notHelpful > stat.helpful * 2;

export const describeFeedback = (stats) => stats.map((stat) => {
  const lines = [`- ${stat.condition}: ${stat.helpful} patients found answers helpful, ${stat.notHelpful} did not.`];
  if (stat.complaints?.length) lines.push(`  Complaints: ${stat.complaints.slice(0, 4).map((c) => `"${c.comment}"`).join("; ")}`);
  if (stat.goodExamples?.length) lines.push(`  An answer patients liked: "${stat.goodExamples[0].reply.slice(0, 400)}"`);
  if (isPoorlyRated(stat)) lines.push("  Patients were mostly unhappy here: be more careful, ask more, and point to a doctor sooner.");
  return lines.join("\n");
}).join("\n");
