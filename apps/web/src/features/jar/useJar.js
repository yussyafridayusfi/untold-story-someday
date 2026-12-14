import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

const JAR_KEY = ['jar'];

/** { total: notes you can pick, mine: your own notes, limit } */
export function useJar() {
  return useQuery({ queryKey: JAR_KEY, queryFn: ({ signal }) => api('/jar', { signal }) });
}

/** One note at random, never `avoid` (the one just read) while there's another. Not cached: every pick is new. */
export const pickNote = (avoid) => api(`/jar/pick${avoid ? `?avoid=${encodeURIComponent(avoid)}` : ''}`);

function useJarAction(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSettled: () => queryClient.invalidateQueries({ queryKey: JAR_KEY }) });
}

export const useAddNote = () => useJarAction((body) => api('/jar', { method: 'POST', body }));
export const useRemoveNote = () => useJarAction((id) => api(`/jar/${id}`, { method: 'DELETE' }));

/** How many folded notes to draw in the jar: one per note, up to a jar-full. */
export const notesShown = (total, max = 24) => Math.max(0, Math.min(max, total ?? 0));
