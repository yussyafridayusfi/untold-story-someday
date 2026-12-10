import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

export const HOME_KEY = ['home'];
export const PROGRESS_KEY = ['progress'];

/** The island's story context, today's mood and quests, recent memories and decorations. */
export function useHome() {
  return useQuery({
    queryKey: HOME_KEY,
    queryFn: ({ signal }) => api('/home', { signal }),
    staleTime: 15_000,
  });
}

/** Quests, every achievement (earned or not) and totals. */
export function useProgress() {
  return useQuery({
    queryKey: PROGRESS_KEY,
    queryFn: ({ signal }) => api('/progress', { signal }),
    staleTime: 15_000,
  });
}

export function useRefreshProgress() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: HOME_KEY });
    queryClient.invalidateQueries({ queryKey: PROGRESS_KEY });
  };
}

/** POST /checkins → { checkin, earned }. */
export function useCheckin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/checkins', { method: 'POST', body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: HOME_KEY });
      queryClient.invalidateQueries({ queryKey: PROGRESS_KEY });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['moods'] });
    },
  });
}

export function useMarkSeen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keys) => api('/progress/achievements/seen', { method: 'POST', body: { keys } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: HOME_KEY });
      queryClient.invalidateQueries({ queryKey: PROGRESS_KEY });
    },
  });
}
