import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let accessTokenMemory = null;
let refreshPromise = null;

export const setAccessToken = (token) => {
  accessTokenMemory = token || null;
};

export const getAccessToken = () => accessTokenMemory;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isAuthRefreshOrVerify =
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/verify-otp') ||
      originalRequest?.url?.includes('/auth/request-otp');

    if (status === 401 && !originalRequest?._retry && !isAuthRefreshOrVerify) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          const savedRefresh = window.sessionStorage.getItem('cc_rt');
          refreshPromise = apiClient
            .post('/auth/refresh', savedRefresh ? { refreshToken: savedRefresh } : {})
            .then((res) => {
              const { accessToken, refreshToken } = res.data.data;
              setAccessToken(accessToken);
              if (refreshToken) {
                window.sessionStorage.setItem('cc_rt', refreshToken);
              }
              return accessToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const newToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        window.sessionStorage.removeItem('cc_rt');
        return Promise.reject(refreshError);
      }
    }

    // Weak-network resilience: retry idempotent GET requests on network drop or 502/503/504
    const isIdempotentGet = originalRequest?.method?.toLowerCase() === 'get';
    const isTransient = !error.response || [502, 503, 504].includes(status);
    const retryCount = originalRequest?._networkRetryCount || 0;

    if (isIdempotentGet && isTransient && retryCount < 2) {
      originalRequest._networkRetryCount = retryCount + 1;
      await new Promise((r) => setTimeout(r, 600 * originalRequest._networkRetryCount));
      return apiClient(originalRequest);
    }

    return Promise.reject(error);
  }
);

export const extractApiErrorMessage = (err, fallback = 'Something went wrong') => {
  return err?.response?.data?.message || err?.message || fallback;
};

export const fetchHealthStatus = async () => {
  const response = await apiClient.get('/health');
  return response.data;
};

export const authApi = {
  registerEmail: (payload) => apiClient.post('/auth/email/register', payload).then((r) => r.data),
  loginEmail: (payload) => apiClient.post('/auth/email/login', payload).then((r) => r.data),
  requestOtp: (payload) => apiClient.post('/auth/request-otp', payload).then((r) => r.data),
  verifyOtp: (payload) => apiClient.post('/auth/verify-otp', payload).then((r) => r.data),
  refresh: (refreshToken) =>
    apiClient.post('/auth/refresh', refreshToken ? { refreshToken } : {}).then((r) => r.data),
  logout: (refreshToken) =>
    apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {}).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data),
  updateLanguage: (preferredLanguage) =>
    apiClient.patch('/auth/me/language', { preferredLanguage }).then((r) => r.data),
};

export const workerApi = {
  getMe: () => apiClient.get('/workers/me').then((r) => r.data),
  upsertMe: (payload) => apiClient.put('/workers/me', payload).then((r) => r.data),
  toggleAvailability: (isAvailable) =>
    apiClient.patch('/workers/me/availability', { isAvailable }).then((r) => r.data),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return apiClient
      .post('/workers/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  uploadIdentityDocument: ({ docType, docNumber, front, back }) => {
    const formData = new FormData();
    formData.append('docType', docType);
    formData.append('docNumber', docNumber);
    formData.append('front', front);
    if (back) formData.append('back', back);
    return apiClient
      .post('/workers/me/identity-document', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  getPublicById: (id) => apiClient.get(`/workers/${id}`).then((r) => r.data),
  getMyIdCard: () => apiClient.get('/workers/me/id-card').then((r) => r.data),
  verifyCard: (id) => apiClient.get(`/workers/${id}/verify-card`).then((r) => r.data),
  discover: (params) => apiClient.get('/workers/discover', { params }).then((r) => r.data),
};

export const jobsApi = {
  create: (payload) => apiClient.post('/jobs', payload).then((r) => r.data),
  getMine: (params = {}) => apiClient.get('/jobs/mine', { params }).then((r) => r.data),
  getNearby: (params = {}) => apiClient.get('/jobs/nearby', { params }).then((r) => r.data),
  getMyApplications: (params = {}) =>
    apiClient.get('/jobs/my-applications', { params }).then((r) => r.data),
  getById: (id) => apiClient.get(`/jobs/${id}`).then((r) => r.data),
  accept: (id) => apiClient.post(`/jobs/${id}/accept`).then((r) => r.data),
  apply: (id, payload) => apiClient.post(`/jobs/${id}/apply`, payload).then((r) => r.data),
  getApplicants: (id) => apiClient.get(`/jobs/${id}/applicants`).then((r) => r.data),
  selectApplicant: (id, workerId) =>
    apiClient.post(`/jobs/${id}/applicants/${workerId}/select`).then((r) => r.data),
  rejectApplicant: (id, workerId) =>
    apiClient.post(`/jobs/${id}/applicants/${workerId}/reject`).then((r) => r.data),
  cancel: (id, reason) =>
    apiClient.patch(`/jobs/${id}/cancel`, { reason }).then((r) => r.data),
  getWageGuide: () => apiClient.get('/jobs/wage-guide').then((r) => r.data),
};

export const notificationsApi = {
  list: (params = {}) => apiClient.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => apiClient.patch('/notifications/read-all').then((r) => r.data),
};

export const bookingsApi = {
  list: (params = {}) => apiClient.get('/bookings', { params }).then((r) => r.data),
  getById: (id) => apiClient.get(`/bookings/${id}`).then((r) => r.data),
  generateStartOtp: (id) => apiClient.post(`/bookings/${id}/start-otp`).then((r) => r.data),
  verifyStartOtp: (id, otp) =>
    apiClient.post(`/bookings/${id}/verify-start-otp`, { otp }).then((r) => r.data),
  generateEndOtp: (id) => apiClient.post(`/bookings/${id}/end-otp`).then((r) => r.data),
  verifyEndOtp: (id, otp) =>
    apiClient.post(`/bookings/${id}/verify-end-otp`, { otp }).then((r) => r.data),
  cancel: (id, reason) =>
    apiClient.patch(`/bookings/${id}/cancel`, { reason }).then((r) => r.data),
  addBonus: (id, payload) =>
    apiClient.patch(`/bookings/${id}/bonus`, payload).then((r) => r.data),
  logCheckIn: (id, payload) =>
    apiClient.post(`/bookings/${id}/check-in`, payload).then((r) => r.data),
  getReceipt: (id) => apiClient.get(`/bookings/${id}/receipt`).then((r) => r.data),
};

export const chatApi = {
  getContacts: (params = {}) => apiClient.get('/chat/contacts', { params }).then((r) => r.data),
  getConversations: () => apiClient.get('/chat/conversations').then((r) => r.data),
  startConversation: (recipientId, bookingId) =>
    apiClient
      .post('/chat/conversations', { recipientId, ...(bookingId ? { bookingId } : {}) })
      .then((r) => r.data),
  getMessages: (conversationId) =>
    apiClient.get(`/chat/conversations/${conversationId}/messages`).then((r) => r.data),
  sendMessage: (conversationId, body, isQuickReply = false) =>
    apiClient
      .post(`/chat/conversations/${conversationId}/messages`, { body, isQuickReply })
      .then((r) => r.data),
};

export const shopsApi = {
  getNearby: (params = {}) => apiClient.get('/shops/nearby', { params }).then((r) => r.data),
  compareProducts: (params = {}) =>
    apiClient.get('/shops/products/compare', { params }).then((r) => r.data),
  getById: (id) => apiClient.get(`/shops/${id}`).then((r) => r.data),
  createShop: (payload) => apiClient.post('/shops', payload).then((r) => r.data),
  addProduct: (shopId, payload) =>
    apiClient.post(`/shops/${shopId}/products`, payload).then((r) => r.data),
  updateProduct: (shopId, productId, payload) =>
    apiClient.patch(`/shops/${shopId}/products/${productId}`, payload).then((r) => r.data),
};

export const paymentsApi = {
  createLink: (bookingId) =>
    apiClient.post(`/payments/bookings/${bookingId}/create-link`).then((r) => r.data),
  mockComplete: (paymentLinkId) =>
    apiClient.post(`/payments/mock-complete/${paymentLinkId}`).then((r) => r.data),
  reconcile: (bookingId) =>
    apiClient.post(`/payments/bookings/${bookingId}/reconcile`).then((r) => r.data),
  getLedger: (params = {}) => apiClient.get('/payments/ledger', { params }).then((r) => r.data),
  getHistory: (params = {}) => apiClient.get('/payments/history', { params }).then((r) => r.data),
};

export const hirerApi = {
  getMe: () => apiClient.get('/hirers/me').then((r) => r.data),
  upsertMe: (payload) => apiClient.put('/hirers/me', payload).then((r) => r.data),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return apiClient
      .post('/hirers/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  getFavorites: () => apiClient.get('/hirers/favorites').then((r) => r.data),
  addFavorite: (workerId, note) =>
    apiClient.post(`/hirers/favorites/${workerId}`, note ? { note } : {}).then((r) => r.data),
  removeFavorite: (workerId) =>
    apiClient.delete(`/hirers/favorites/${workerId}`).then((r) => r.data),
};

export const adminApi = {
  listWorkers: (params = {}) => apiClient.get('/admin/workers', { params }).then((r) => r.data),
  verifyWorker: (id, payload) =>
    apiClient.patch(`/admin/workers/${id}/verify`, payload).then((r) => r.data),
  fetchIdentityDocumentBlob: async (id, side) => {
    const res = await apiClient.get(`/admin/workers/${id}/identity-document/${side}`, {
      responseType: 'blob',
    });
    const contentType = res.headers['content-type'] || '';
    if (contentType.includes('application/json')) {
      const text = await res.data.text();
      return { type: 'json', data: JSON.parse(text) };
    }
    return { type: 'blob', url: URL.createObjectURL(res.data), contentType };
  },
  getAnalytics: () => apiClient.get('/admin/analytics').then((r) => r.data),
  getSystemHealth: () => apiClient.get('/admin/system-health').then((r) => r.data),
  listUsers: (params = {}) => apiClient.get('/admin/users', { params }).then((r) => r.data),
  blockUser: (id, payload) =>
    apiClient.patch(`/admin/users/${id}/block`, payload).then((r) => r.data),
  listDisputes: (params = {}) => apiClient.get('/admin/disputes', { params }).then((r) => r.data),
  resolveDispute: (id, payload) =>
    apiClient.patch(`/admin/disputes/${id}/resolve`, payload).then((r) => r.data),
  listRatings: (params = {}) => apiClient.get('/admin/ratings', { params }).then((r) => r.data),
  moderateRating: (id, payload) =>
    apiClient.patch(`/admin/ratings/${id}/moderate`, payload).then((r) => r.data),
  listJobs: (params = {}) => apiClient.get('/admin/jobs', { params }).then((r) => r.data),
  listBookings: (params = {}) => apiClient.get('/admin/bookings', { params }).then((r) => r.data),
  listPayments: (params = {}) => apiClient.get('/admin/payments', { params }).then((r) => r.data),
  listAuditLogs: (params = {}) => apiClient.get('/admin/audit-logs', { params }).then((r) => r.data),
};

export const ratingsApi = {
  create: (payload) => apiClient.post('/ratings', payload).then((r) => r.data),
  getMine: () => apiClient.get('/ratings/mine').then((r) => r.data),
  getForUser: (userId) => apiClient.get(`/ratings/user/${userId}`).then((r) => r.data),
};

export const disputesApi = {
  create: (payload) => apiClient.post('/disputes', payload).then((r) => r.data),
  getMine: (params = {}) => apiClient.get('/disputes/mine', { params }).then((r) => r.data),
};

export const sosApi = {
  trigger: (payload) => apiClient.post('/sos', payload).then((r) => r.data),
  getMine: () => apiClient.get('/sos/mine').then((r) => r.data),
};
