import { QueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (failureCount, error: any) => {
        // Do not retry on validation, auth, or client errors (4xx)
        if (error.status && error.status < 500) return false;
        return failureCount < 2;
      },
      staleTime: 3 * 60 * 1000, // 3 minutes
    },
    mutations: {
      onError: (error: any) => {
        const message = error.message || 'An unexpected error occurred. Please try again.';
        toast.error(message);
      },
    },
  },
});
