import { create } from "zustand";
import axios from "axios";
import { server } from "../constants/config.js";
import { apiRequest } from "../helpers/helpers.js";

export const useStoryStore = create((set, get) => ({
  storyGroups: [],
  loadingStories: false,

  fetchStories: async () => {
    set({ loadingStories: true });
    const [data, error] = await apiRequest(
      axios.get(`${server}/api/v1/stories`, { withCredentials: true })
    );
    set({ loadingStories: false });
    if (error || !data?.success) return false;
    set({ storyGroups: data.stories || [] });
    return true;
  },

  createStory: async (formData) => {
    const [data, error] = await apiRequest(
      axios.post(`${server}/api/v1/stories`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" },
      })
    );
    if (error || !data?.success) return false;
    await get().fetchStories();
    return true;
  },

  markStoryViewed: async (storyId) => {
    const [data, error] = await apiRequest(
      axios.post(`${server}/api/v1/stories/${storyId}/view`, {}, { withCredentials: true })
    );
    if (!error && data?.success) {
      set((state) => ({
        storyGroups: state.storyGroups.map((group) => ({
          ...group,
          stories: group.stories.map((s) => s),
        })),
      }));
    }
  },

  deleteStory: async (storyId) => {
    const [data, error] = await apiRequest(
      axios.delete(`${server}/api/v1/stories/${storyId}`, {
        withCredentials: true,
      })
    );
    if (error || !data?.success) return false;
    await get().fetchStories();
    return true;
  },

  reactToStory: async (storyId, emoji) => {
    const [data, error] = await apiRequest(
      axios.post(
        `${server}/api/v1/stories/${storyId}/react`,
        { emoji },
        { withCredentials: true }
      )
    );
    if (error || !data?.success) return false;
    set((state) => ({
      storyGroups: state.storyGroups.map((group) => ({
        ...group,
        stories: group.stories.map((s) =>
          s._id === storyId ? { ...s, reactions: data.reactions } : s
        ),
      })),
    }));
    return true;
  },

  replyToStory: async (storyId, text) => {
    const [data, error] = await apiRequest(
      axios.post(
        `${server}/api/v1/stories/${storyId}/reply`,
        { text },
        { withCredentials: true }
      )
    );
    if (error || !data?.success) return false;
    return true;
  },
}));
