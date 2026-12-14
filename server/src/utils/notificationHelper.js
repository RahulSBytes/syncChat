import Notification from "../models/Notification.js";
import UserPreferences from "../models/UserPreferences.js";
import { emitEvent } from "./socketHelpers.js";
import { NEW_NOTIFICATION } from "../../constants/events.js";

export async function createAndEmitNotification({
  req,
  recipientId,
  senderId = null,
  type,
  message,
  chatId = null,
  storyId = null,
}) {
  try {
    if (!recipientId) return null;
    if (senderId && String(recipientId) === String(senderId)) return null;

    if (type === "new_message") {
      const prefs = await UserPreferences.findOne({ userId: recipientId })
        .select("notifications")
        .lean();
      if (prefs && prefs.notifications === false) {
        return null;
      }
    }

    const doc = await Notification.create({
      recipient: recipientId,
      sender: senderId,
      type,
      message,
      chatId,
      storyId,
    });

    const populated = await Notification.findById(doc._id)
      .populate("sender", "fullName username avatar")
      .lean();

    emitEvent(req, NEW_NOTIFICATION, [recipientId], populated);
    return populated;
  } catch (err) {
    console.error("createAndEmitNotification error:", err);
    return null;
  }
}
