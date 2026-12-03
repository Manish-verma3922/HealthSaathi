import AccessLog from "../models/AccessLog.js";

// Records that req.user opened health data belonging to `subject`.
// A person opening their own data is not recorded. Never throws and never slows the request.
export const logAccess = (req, { subject, action, resourceId }) => {
  if (!req?.user || !subject || String(subject) === String(req.user._id)) return;
  AccessLog.create({
    actor: req.user._id,
    actorRole: req.user.role,
    subject,
    action,
    resourceId,
    ip: String(req.ip || "").slice(0, 64),
  }).catch((error) => console.error("Could not record data access:", error.message));
};
