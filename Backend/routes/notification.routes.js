import express from "express";
import {
  getMyNotifications,
  getPushConfig,
  markAllNotificationsRead,
  markNotificationRead,
  subscribePush,
  unsubscribePush,
} from "../controllers/notification.controller.js";
import { registerMobilePush, unregisterMobilePush } from "../controllers/mobilePush.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.get("/push/config", getPushConfig);
router.use(requireAuth);
router.get("/", getMyNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.post("/push/subscribe", subscribePush);
router.post("/push/unsubscribe", unsubscribePush);
// Mobile app (Expo push tokens); separate from the website's browser push above.
router.post("/mobile-push/register", registerMobilePush);
router.post("/mobile-push/unregister", unregisterMobilePush);
router.patch("/:notificationId/read", markNotificationRead);

export default router;
