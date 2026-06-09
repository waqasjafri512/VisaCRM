import React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { queryClient } from '../lib/queryClient';
import { AuthProvider } from '../features/auth/hooks/useAuth';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              fontFamily: 'var(--font-sans)',
              fontSize: '14px',
              borderRadius: 'var(--border-radius-md)',
              boxShadow: 'var(--shadow-md)',
            },
          }}
        />
      </AuthProvider>
    </QueryClientProvider>
  );
}
