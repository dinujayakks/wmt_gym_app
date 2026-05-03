import { API_BASE_URL } from './auth-api';

export type TutorialCategory = {
  id: string;
  name: string;
  description: string;
  thumbnailImageUrl: string;
  videoCount: number;
};

export type TutorialVideo = {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  youtubeUrl: string;
  thumbnailImageUrl: string;
  durationSeconds: number;
  watchedSeconds?: number;
  completed?: boolean;
  lastWatchedAt?: string | null;
  progressPercent?: number;
};

export type TutorialProgress = {
  watchedSeconds: number;
  completed: boolean;
  lastWatchedAt: string | null;
  progressPercent: number;
};

export type TutorialProgressEntryWithUser = {
  id: string;
  userId: string | null;
  userName: string;
  userEmail: string;
  watchedSeconds: number;
  completed: boolean;
  lastWatchedAt: string | null;
  progressPercent: number;
};

export type TutorialVideoDetail = {
  video: TutorialVideo;
  progress: TutorialProgress;
};

export type TutorialCategoryInput = {
  name: string;
  description?: string;
  thumbnailImageUrl?: string;
};

export type TutorialVideoInput = {
  title: string;
  description?: string;
  categoryId: string;
  youtubeUrl: string;
  thumbnailImageUrl?: string;
  durationSeconds?: number;
};

function requireApiBaseUrl() {
  if (!API_BASE_URL) {
    throw new Error('Missing EXPO_PUBLIC_API_URL. Set it in frontend/.env and restart Expo with --clear.');
  }
}

async function apiRequest<T>(path: string, options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; token: string }): Promise<T> {
  const { method = 'GET', body, token } = options;
  requireApiBaseUrl();

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(`Cannot connect to backend at ${API_BASE_URL}. Start backend server and set EXPO_PUBLIC_API_URL if needed.`);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = (data as any)?.message || (data as any)?.error || response.statusText || 'Request failed.';
    throw new Error(message);
  }

  return data as T;
}

export const tutorialApi = {
  listCategories: (token: string) =>
    apiRequest<{ message: string; categories: TutorialCategory[] }>('/api/tutorials/categories', {
      method: 'GET',
      token,
    }),

  createCategory: (
    input: TutorialCategoryInput,
    token: string
  ) =>
    apiRequest<{ message: string; category: TutorialCategory }>('/api/tutorials/categories', {
      method: 'POST',
      body: input,
      token,
    }),

  listVideos: (token: string, categoryId?: string) => {
    const url = new URL(`${API_BASE_URL}/api/tutorials/videos`);
    if (categoryId) url.searchParams.append('categoryId', categoryId);
    return (async () => {
      requireApiBaseUrl();
      const response = await fetch(url.toString(), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = (data as any)?.message || 'Request failed.';
        throw new Error(message);
      }
      return data as { message: string; videos: TutorialVideo[] };
    })();
  },

  getVideo: (videoId: string, token: string) =>
    apiRequest<TutorialVideoDetail>(`/api/tutorials/videos/${videoId}`, {
      method: 'GET',
      token,
    }),

  createVideo: (
    input: TutorialVideoInput,
    token: string
  ) =>
    apiRequest<{ message: string; video: TutorialVideo }>(`/api/tutorials/videos`, {
      method: 'POST',
      body: input,
      token,
    }),

  updateProgress: (
    videoId: string,
    body: { watchedSeconds: number; durationSeconds?: number },
    token: string
  ) =>
    apiRequest<{ message: string; progress: TutorialProgress }>(`/api/tutorials/videos/${videoId}/progress`, {
      method: 'PATCH',
      body,
      token,
    }),

  getVideoProgressAdmin: (videoId: string, token: string) =>
    apiRequest<{
      message: string;
      video: { id: string; title: string; durationSeconds: number };
      entries: TutorialProgressEntryWithUser[];
      summary: { totalMembers: number; completedCount: number };
    }>(`/api/tutorials/videos/${videoId}/progress`, {
      method: 'GET',
      token,
    }),

  updateCategory: (categoryId: string, input: Partial<TutorialCategoryInput>, token: string) =>
    apiRequest<{ message: string; category: TutorialCategory }>(`/api/tutorials/categories/${categoryId}`, {
      method: 'PATCH',
      body: input,
      token,
    }),

  deleteCategory: (categoryId: string, token: string) =>
    apiRequest<{ message: string }>(`/api/tutorials/categories/${categoryId}`, {
      method: 'DELETE',
      token,
    }),

  updateVideo: (videoId: string, input: Partial<TutorialVideoInput>, token: string) =>
    apiRequest<{ message: string; video: TutorialVideo }>(`/api/tutorials/videos/${videoId}`, {
      method: 'PATCH',
      body: input,
      token,
    }),

  deleteVideo: (videoId: string, token: string) =>
    apiRequest<{ message: string }>(`/api/tutorials/videos/${videoId}`, {
      method: 'DELETE',
      token,
    }),
};
