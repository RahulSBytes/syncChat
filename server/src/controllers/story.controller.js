import Story from "../models/Story.js";
import Chat from "../models/chat.model.js";
import Message from "../models/msg.model.js";
import UserChat from "../models/UserChat.js";
import User from "../models/user.model.js";
import { customError } from "../middleware/error.js";
import { uploadFilesToCloudinary } from "../utils/helpers.js";
import { deleteFromCloudinary } from "../utils/cloudinary.js";
import { emitEvent } from "../utils/socketHelpers.js";
import { createAndEmitNotification } from "../utils/notificationHelper.js";
import {
  NEW_MESSAGE,
  NEW_STORY,
  REFETCH_CHATS,
  UPDATE_LAST_MESSAGE,
  UPDATE_UNREAD_COUNT,
} from "../../constants/events.js";

export async function createStory(req, res, next) {
  try {
    const { text = "", bgColor = "#248f60" } = req.body || {};

    if (!req.file && !text.trim()) {
      return next(new customError("Story must have text or media", 400));
    }

    let media = { public_id: null, url: null, mediaType: "text" };
    if (req.file) {
      const uploaded = (await uploadFilesToCloudinary([req.file]))[0];
      const isVideo = req.file.mimetype?.startsWith("video/");
      media = {
        public_id: uploaded.public_id,
        url: uploaded.url,
        mediaType: isVideo ? "video" : "image",
      };
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const story = await Story.create({
      userId: req.user,
      media,
      text: text.trim(),
      bgColor,
      expiresAt,
    });

    const populated = await Story.findById(story._id)
      .populate("userId", "fullName username avatar")
      .lean();

    // Notify contacts about the new story
    const chats = await Chat.find({ members: req.user }).select("members").lean();
    const contactIds = Array.from(
      new Set(
        chats.flatMap((c) =>
          c.members.map((m) => String(m)).filter((id) => id !== String(req.user))
        )
      )
    );

    if (contactIds.length > 0) {
      emitEvent(req, NEW_STORY, contactIds, { userId: req.user });
    }

    return res.status(201).json({
      success: true,
      story: populated,
    });
  } catch (error) {
    console.error("Create story error:", error);
    return next(error);
  }
}

export async function getStories(req, res, next) {
  try {
    const chats = await Chat.find({ members: req.user }).select("members").lean();
    const allowedUserIds = Array.from(
      new Set([
        String(req.user),
        ...chats.flatMap((c) => c.members.map((m) => String(m))),
      ])
    );

    const stories = await Story.find({
      userId: { $in: allowedUserIds },
      expiresAt: { $gt: new Date() },
    })
      .populate("userId", "fullName username avatar")
      .populate("viewers.userId", "fullName username avatar")
      .populate("reactions.userId", "fullName username avatar")
      .sort({ createdAt: 1 })
      .lean();

    const groupedMap = new Map();
    for (const s of stories) {
      const uid = String(s.userId?._id);
      if (!groupedMap.has(uid)) {
        groupedMap.set(uid, {
          user: s.userId,
          stories: [],
          hasUnviewed: false,
          isMine: uid === String(req.user),
        });
      }
      const group = groupedMap.get(uid);
      const viewedByMe = s.viewers?.some(
        (v) => String(v.userId?._id || v.userId) === String(req.user)
      );
      if (!group.isMine && !viewedByMe) {
        group.hasUnviewed = true;
      }
      group.stories.push(s);
    }

    // Put current user's story group first if present, then unviewed, then viewed
    const grouped = Array.from(groupedMap.values()).sort((a, b) => {
      if (a.isMine !== b.isMine) return a.isMine ? -1 : 1;
      if (a.hasUnviewed !== b.hasUnviewed) return a.hasUnviewed ? -1 : 1;
      return 0;
    });

    return res.status(200).json({
      success: true,
      stories: grouped,
    });
  } catch (error) {
    console.error("Get stories error:", error);
    return next(error);
  }
}

export async function viewStory(req, res, next) {
  try {
    const { storyId } = req.params;
    const story = await Story.findById(storyId);
    if (!story) return next(new customError("Story not found", 404));

    if (String(story.userId) !== String(req.user)) {
      const alreadyViewed = story.viewers.some(
        (v) => String(v.userId) === String(req.user)
      );
      if (!alreadyViewed) {
        story.viewers.push({ userId: req.user, viewedAt: new Date() });
        await story.save();
      }
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("View story error:", error);
    return next(error);
  }
}

export async function deleteStory(req, res, next) {
  try {
    const { storyId } = req.params;
    const story = await Story.findById(storyId);
    if (!story) return next(new customError("Story not found", 404));

    if (String(story.userId) !== String(req.user)) {
      return next(new customError("Not authorized to delete this story", 403));
    }

    if (story.media?.public_id) {
      await deleteFromCloudinary(story.media.public_id);
    }

    await Story.deleteOne({ _id: storyId });
    return res.status(200).json({ success: true, message: "Story deleted" });
  } catch (error) {
    console.error("Delete story error:", error);
    return next(error);
  }
}

export async function reactToStory(req, res, next) {
  try {
    const { storyId } = req.params;
    const { emoji } = req.body || {};
    if (!emoji) return next(new customError("Emoji is required", 400));

    const story = await Story.findById(storyId);
    if (!story) return next(new customError("Story not found", 404));

    const existingIdx = story.reactions.findIndex(
      (r) => String(r.userId) === String(req.user)
    );

    if (existingIdx !== -1) {
      if (story.reactions[existingIdx].emoji === emoji) {
        story.reactions.splice(existingIdx, 1);
      } else {
        story.reactions[existingIdx].emoji = emoji;
      }
    } else {
      story.reactions.push({ emoji, userId: req.user });
    }

    await story.save();
    await story.populate("reactions.userId", "fullName username avatar");

    if (String(story.userId) !== String(req.user)) {
      const actor = await User.findById(req.user).select("username").lean();
      await createAndEmitNotification({
        req,
        recipientId: story.userId,
        senderId: req.user,
        type: "story_reaction",
        message: `${actor?.username || "Someone"} reacted ${emoji} to your story`,
        storyId: story._id,
      });
    }

    return res.status(200).json({
      success: true,
      reactions: story.reactions,
    });
  } catch (error) {
    console.error("React to story error:", error);
    return next(error);
  }
}

export async function replyToStory(req, res, next) {
  try {
    const { storyId } = req.params;
    const { text = "" } = req.body || {};
    if (!text.trim()) return next(new customError("Reply text is required", 400));

    const story = await Story.findById(storyId);
    if (!story) return next(new customError("Story not found", 404));

    let chat = await Chat.findOne({
      groupChat: false,
      members: { $all: [req.user, story.userId], $size: 2 },
    });

    let isNewChat = false;
    if (!chat) {
      chat = await Chat.create({
        groupChat: false,
        members: [req.user, story.userId],
        creator: req.user,
      });
      isNewChat = true;
    }

    const replyTrimmed = text.trim();
    const storyReplyData = {
      storyId: story._id,
      text: story.text || "",
      mediaUrl: story.media?.url || null,
      mediaType: story.media?.mediaType || "text",
      bgColor: story.bgColor || "#248f60",
    };

    const messageDoc = await Message.create({
      chat: chat._id,
      sender: req.user,
      text: replyTrimmed,
      storyReply: storyReplyData,
      messageType: "text",
      status: "sent",
    });

    const sender = await User.findById(req.user).select("username fullName avatar").lean();

    await Promise.all(
      chat.members.map((memberId) =>
        UserChat.findOneAndUpdate(
          { userId: memberId, chatId: chat._id },
          {
            lastMessage: { message: replyTrimmed, messageId: messageDoc._id },
            lastMessageTime: messageDoc.createdAt,
            isActive: true,
            ...(String(memberId) === String(req.user)
              ? {}
              : { $inc: { unreadCount: 1 } }),
          },
          { upsert: true }
        )
      )
    );

    if (isNewChat) {
      emitEvent(req, REFETCH_CHATS, chat.members);
    }

    emitEvent(req, NEW_MESSAGE, chat.members, {
      ...messageDoc.toObject(),
      sender: {
        _id: sender._id,
        name: sender.username,
        username: sender.username,
        fullName: sender.fullName,
        avatar: sender.avatar,
      },
    });

    emitEvent(req, UPDATE_LAST_MESSAGE, chat.members, {
      chatId: chat._id,
      lastMessageObj: { message: replyTrimmed, messageId: messageDoc._id },
      lastMessageTime: messageDoc.createdAt,
    });

    if (String(story.userId) !== String(req.user)) {
      emitEvent(req, UPDATE_UNREAD_COUNT, [story.userId], {
        chatId: chat._id,
        increment: 1,
      });
      await createAndEmitNotification({
        req,
        recipientId: story.userId,
        senderId: req.user,
        type: "story_reply",
        message: `${sender?.username || "Someone"} replied to your story: ${replyTrimmed.slice(0, 60)}`,
        chatId: chat._id,
        storyId: story._id,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Reply sent",
    });
  } catch (error) {
    console.error("Reply to story error:", error);
    return next(error);
  }
}
