import axios, { InternalAxiosRequestConfig } from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Crucial for refresh token HttpOnly cookie
});

// Flag to track token refreshing state
let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });
  failedQueue = [];
};

// Request Interceptor: Attach Auth & Tenant info
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // 1. Resolve Tenant
    const hostname = window.location.hostname;
    const parts = hostname.split('.');
    
    // If it's a subdomain (e.g. abc.visacrm.com or abc.localhost)
    if (parts.length > 2 && parts[0] !== 'www') {
      config.headers['x-tenant-slug'] = parts[0];
    } else {
      // Dev mode fallback: manual tenant ID or slug from localStorage
      const devTenantSlug = localStorage.getItem('dev_tenant_slug');
      const devTenantId = localStorage.getItem('dev_tenant_id');
      if (devTenantSlug) config.headers['x-tenant-slug'] = devTenantSlug;
      if (devTenantId) config.headers['x-tenant-id'] = devTenantId;
    }

    // 2. Attach Auth Token
    const accessToken = localStorage.getItem('accessToken');
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Format output and handle token rotation
api.interceptors.response.use(
  (response) => {
    // Unwrap the standard response wrap { success: true, data: T }
    return response.data;
  },
  async (error) => {
    const originalRequest = error.config;

    // Skip refresh token logic if auth endpoint or already retried
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url.includes('/auth/login') &&
      !originalRequest.url.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Send request to rotation endpoint (refresh cookie is attached automatically)
        const refreshResponse: any = await api.post('/auth/refresh');
        const { accessToken } = refreshResponse.data;

        localStorage.setItem('accessToken', accessToken);
        api.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;

        processQueue(null, accessToken);
        isRefreshing = false;

        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;

        // Refresh failed (token expired/revoked) -> clear auth state & redirect
        localStorage.removeItem('accessToken');
        window.dispatchEvent(new Event('auth:logout'));
        return Promise.reject(refreshError);
      }
    }

    // Format error to match our API standard
    const apiError = error.response?.data?.error || {
      code: 'NETWORK_ERROR',
      message: error.message || 'A network error occurred. Please try again.',
    };

    return Promise.reject(apiError);
  }
);
