import { useCallback } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

export const entryKeys = {
  all: ['entries'],
  list: (filters) => ['entries', 'list', filters],
  detail: (id) => ['entries', 'detail', id],
};

export const TAGS_KEY = ['tags'];

const toQueryString = (filters) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
};

/** { items, page, pageSize, total, totalPages }. Keeps the previous page on screen while the next loads. */
export function useEntryList(filters) {
  return useQuery({
    queryKey: entryKeys.list(filters),
    queryFn: ({ signal }) => api(`/entries${toQueryString(filters)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useEntry(id, { enabled = true } = {}) {
  return useQuery({
    queryKey: entryKeys.detail(id),
    queryFn: ({ signal }) => api(`/entries/${id}`, { signal }),
    enabled,
    // The editor owns this data while open; don't refetch it from under the user's typing.
    staleTime: Infinity,
  });
}

export function useTags() {
  return useQuery({
    queryKey: TAGS_KEY,
    queryFn: ({ signal }) => api('/tags', { signal }).then((data) => data.items),
    staleTime: 60_000,
  });
}

/** After an entry is saved or deleted: lists, tag counts and mood counts are stale. */
export function useRefreshAfterEntryChange() {
  const queryClient = useQueryClient();
  // Stable identity: the editor uses it inside effects that must not re-run on every render.
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['entries', 'list'] });
    queryClient.invalidateQueries({ queryKey: TAGS_KEY });
    queryClient.invalidateQueries({ queryKey: ['moods'] });
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
    // Writing moves quests, achievements and the island along.
    queryClient.invalidateQueries({ queryKey: ['home'] });
    queryClient.invalidateQueries({ queryKey: ['progress'] });
  }, [queryClient]);
}
