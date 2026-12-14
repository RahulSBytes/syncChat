import express from "express";
import isAuthenticated from "../middleware/isAuthenticated.js";
import { singleAvatar } from "../middleware/multer.js";
import {
  createStory,
  deleteStory,
  getStories,
  reactToStory,
  replyToStory,
  viewStory,
} from "../controllers/story.controller.js";

const router = express.Router();

router.use(isAuthenticated);

router.get("/", getStories);
router.post("/", singleAvatar, createStory);
router.post("/:storyId/view", viewStory);
router.post("/:storyId/react", reactToStory);
router.post("/:storyId/reply", replyToStory);
router.delete("/:storyId", deleteStory);

export default router;
