import { hashKey, QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/errors';
import { projectSelection } from '../projects/selection';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      // Retrying cannot fix a missing session or permission.
      retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 2,
      // The selected project is part of every key: the requests carry it
      // (ProjectSelection.scope), so the cached data of one project never
      // shows in another.
      queryKeyHashFn: (queryKey) => hashKey([projectSelection.current, ...queryKey]),
    },
  },
});
