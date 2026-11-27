import { recordError } from "../utils/errorLog.js";

const errorHandler = (error, req, res, _next) => {
  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: "Request validation failed.",
      errors: Object.values(error.errors).map((item) => item.message),
    });
  }

  if (error.code === 11000) {
    const fields = Object.keys(error.keyPattern || {});
    return res.status(409).json({
      message: `An account or record already exists for: ${fields.join(", ")}.`,
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({ message: "A supplied identifier is invalid." });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body must be valid JSON." });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large." });
  }

  const status = error.status || error.statusCode || 500;
  if (status >= 500) {
    console.error(error);
    recordError({
      source: "server",
      error,
      status,
      where: `${req.method} ${req.originalUrl.split("?")[0]}`,
      userAgent: req.get("user-agent") || "",
      userId: req.user?._id,
    });
  }
  return res.status(status).json({
    message: status < 500 ? error.message : "An unexpected server error occurred.",
  });
};

export default errorHandler;
