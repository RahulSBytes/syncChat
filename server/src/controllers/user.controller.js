import { NEW_REQUEST, REFETCH_CHATS } from "../../constants/events.js";
import { customError } from "../middleware/error.js";
import Chat from "../models/chat.model.js";
import ChatRequest from "../models/chatrequest.model.js";
import Notification from "../models/Notification.js";
import { createAndEmitNotification } from "../utils/notificationHelper.js";
import User from "../models/user.model.js";
import UserChat from "../models/UserChat.js";
import { emitEvent } from "../utils/socketHelpers.js";

export function getSpecificUser(req, res) {
  res.send(`user ${req.params.id} data`);
}

export async function getMyProfile(req, res, next) {
  const user = await User.findById(req.user);
  return res.status(200).json({
    sucess: true,
    data: user,
  });
}

export async function searchUser(req, res, next) {
  const { name } = req.body || {};

  const chats = await Chat.find(
    {
      groupChat: false,
      members: req.user,
    },
    "members"
  ).lean();

  const chattedWithIds = chats
    .map((chat) =>
      chat.members.filter((id) => id.toString() !== req.user.toString())
    )
    .flat()
    .map((id) => id.toString());

  const uniqueChattedIds = [...new Set(chattedWithIds), req.user.toString()];

  const searchQuery = {
    _id: { $nin: uniqueChattedIds },
    ...(name && {
      $or: [
        { fullName: { $regex: name, $options: "i" } },
        { username: { $regex: name, $options: "i" } },
      ],
    }),
  };

  const availableUsers = await User.find(
    searchQuery,
    "fullName username avatar"
  ).limit(20);

  return res.status(200).json({
    success: true,
    data: availableUsers,
  });
}

export async function getAllFriendRequest(req, res, next) {
  const chats = await ChatRequest.findById(req.user);
  if (!chats)
    return next(
      new customError("error fetching sent friend requests ::", chats)
    );
  return res.status(200).json({
    success: true,
    data: chats,
  });
}

export async function sendFriendRequest(req, res, next) {
  const userId = req.query.q;
  if (!userId) return next(new customError("must provide reciever's id", 400));

  const request = await ChatRequest.findOne({
    $and: [
      {
        $or: [
          { receiver: userId, sender: req.user },
          { receiver: req.user, sender: userId },
        ],
      },
      {
        $or: [{ type: "friend" }, { type: { $exists: false } }],
      },
      { status: "pending" },
    ],
  });

  if (request) return next(new customError("request is already there", 400));

  const sendRequest = await ChatRequest.create({
    receiver: userId,
    sender: req.user,
  });

  if (!sendRequest)
    return next(new customError("something went wrong sending request", 200));

  emitEvent(req, NEW_REQUEST, [userId]);

  return res.status(200).json({
    success: true,
    data: sendRequest,
  });
}

export async function respondFriendRequest(req, res, next) {
  try {
    const { requestId, accept } = req.body || {};

    if (!requestId)
      return next(new customError("must provide reciever's id", 400));

    const request = await ChatRequest.findById(requestId);

    if (!request) return next(new customError("request not found", 400));

    if (request.receiver.toString() != req.user.toString())
      return next(
        new customError("you aren't allowed to accept/reject the request")
      );

    let message = "";
    const responder = await User.findById(req.user).select("username fullName").lean();
    const responderName = responder?.username || "Someone";

    if (request.type === "group") {
      const chat = await Chat.findById(request.chatId);
      if (!chat) return next(new customError("group not found", 404));

      if (accept) {
        if (!chat.members.some((m) => String(m) === String(req.user))) {
          chat.members.push(req.user);
          await chat.save();
        }
        await UserChat.findOneAndUpdate(
          { userId: req.user, chatId: chat._id },
          { userId: req.user, chatId: chat._id, isActive: true },
          { upsert: true }
        );
        request.status = "accepted";
        await request.save();
        message = "group invitation accepted";
        emitEvent(req, REFETCH_CHATS, chat.members);
        await createAndEmitNotification({
          req,
          recipientId: request.sender,
          senderId: req.user,
          type: "group_invite_accepted",
          message: `${responderName} accepted your invite to ${chat.name}`,
          chatId: chat._id,
        });
      } else {
        request.status = "rejected";
        await request.save();
        message = "group invitation rejected";
        emitEvent(req, REFETCH_CHATS, chat.members);
        await createAndEmitNotification({
          req,
          recipientId: request.sender,
          senderId: req.user,
          type: "group_invite_rejected",
          message: `${responderName} declined your invite to ${chat.name}`,
          chatId: chat._id,
        });
      }
    } else if (accept) {
      const [chat, _] = await Promise.all([
        Chat.create({ members: [request.sender, req.user] }),
        ChatRequest.deleteOne({ _id: request._id }),
      ]);

      const userChatPromises = chat.members.map((memberId) =>
        UserChat.create({
          userId: memberId,
          chatId: chat._id,
        })
      );
      const check = await Promise.all(userChatPromises);
      message = "friend request accepted";
      emitEvent(req, REFETCH_CHATS, [{ _id: request.sender }, { _id: req.user }]);
      await createAndEmitNotification({
        req,
        recipientId: request.sender,
        senderId: req.user,
        type: "friend_accepted",
        message: `${responderName} accepted your friend request`,
        chatId: chat._id,
      });
    } else {
      await ChatRequest.deleteOne({ _id: requestId });
      message = "friend request rejected";
      emitEvent(req, REFETCH_CHATS, [{ _id: request.sender }, { _id: req.user }]);
    }
  } catch (error) {
    console.log("error accepting friend request ::", error);
    return next(error);
  }

  return res.status(200).json({
    success: true,
    message: message,
  });
}

export async function notifications(req, res, next) {
  const [data, activities] = await Promise.all([
    ChatRequest.find({
      receiver: req.user,
      status: "pending",
    })
      .populate("sender", "fullName username avatar")
      .populate("chatId", "name avatar")
      .lean(),
    Notification.find({ recipient: req.user })
      .populate("sender", "fullName username avatar")
      .sort({ createdAt: -1 })
      .limit(40)
      .lean(),
  ]);

  if (!data) return next(new customError("error fetching notifications", 200));

  const unreadActivities = activities.filter((a) => !a.isRead).length;

  return res.status(200).json({
    message: "responded to the request",
    success: true,
    data: data,
    activities,
    unreadCount: data.length + unreadActivities,
  });
}

export async function markNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipient: req.user, isRead: false },
      { $set: { isRead: true } }
    );
    return res.status(200).json({ success: true });
  } catch (error) {
    return next(error);
  }
}

export async function clearActivityNotifications(req, res, next) {
  try {
    await Notification.deleteMany({ recipient: req.user });
    return res.status(200).json({ success: true });
  } catch (error) {
    return next(error);
  }
}
