import { io, Socket } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const SOCKET_URL = API_URL.replace('/api', '');

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    const accessToken = localStorage.getItem('accessToken');
    const devTenantSlug = localStorage.getItem('dev_tenant_slug');
    const devTenantId = localStorage.getItem('dev_tenant_id');

    const hostname = window.location.hostname;
    const parts = hostname.split('.');
    let tenantSlug = '';
    if (parts.length > 2 && parts[0] !== 'www') {
      tenantSlug = parts[0];
    } else if (devTenantSlug) {
      tenantSlug = devTenantSlug;
    }

    socket = io(SOCKET_URL, {
      auth: {
        token: accessToken ? `Bearer ${accessToken}` : '',
      },
      extraHeaders: {
        'x-tenant-slug': tenantSlug,
        'x-tenant-id': devTenantId || '',
      },
      autoConnect: false,
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
