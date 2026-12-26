import { getLocalDateString } from '../utils/metabolicEngine.js';

export const getApiBaseUrl = () => {
  // Use environment variable if provided
  if (import.meta.env?.VITE_API_URL) return import.meta.env.VITE_API_URL;
  
  // Auto-detect production vs local
  if (typeof window !== 'undefined') {
    if (window.location.hostname === 'localhost' || window.location.hostname.startsWith('192.168.') || window.location.hostname.startsWith('10.') || window.location.hostname.startsWith('172.')) {
      return `http://${window.location.hostname}:5000/api`;
    }
  }
  
  // Production fallback
  return 'https://fitkartt.onrender.com/api';
};

const getAuthToken = () => {
  try {
    return localStorage.getItem('fitkart_token') || '';
  } catch {
    return '';
  }
};

let lastWarmupAt = 0;

/**
 * Quietly pings /api/health to wake up sleeping cloud hosts (e.g. Render Free Tier)
 * while the user is filling out Login / Signup / Forgot Password forms.
 */
export const warmUpServer = () => {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastWarmupAt < 30000) return;
  lastWarmupAt = now;
  fetch(`${getApiBaseUrl()}/health`, { method: 'GET', mode: 'cors' }).catch(() => {});
};

const isTransientNetworkFailure = (err) => {
  const msg = String(err?.message || '').toLowerCase();
  return (
    err?.name === 'TypeError' ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('network request failed')
  );
};

const customFetch = async (endpoint, options = {}) => {
  const url = `${getApiBaseUrl()}${endpoint}`;
  const token = getAuthToken();

  const headers = {
    'Content-Type': 'application/json',
    'x-client-date': getLocalDateString(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const maxAttempts = 3; // Initial attempt + up to 2 cold-start / network retries
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const fetchOptions = { ...options, headers };
      if (!fetchOptions.signal && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        fetchOptions.signal = AbortSignal.timeout(30000);
      }

      const res = await fetch(url, fetchOptions);

      // Retry transient 502/503/504 responses while Render container finishes booting
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 2000));
        continue;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Request failed with status ${res.status}`);
      }
      return data;
    } catch (err) {
      lastError = err;
      const shouldRetry = isTransientNetworkFailure(err) && attempt < maxAttempts;
      if (shouldRetry) {
        await new Promise((r) => setTimeout(r, attempt * 1800));
        continue;
      }
      break;
    }
  }

  console.warn(`[API Fetch Error]: ${endpoint}`, lastError?.message);
  if (isTransientNetworkFailure(lastError) || lastError?.name === 'TimeoutError') {
    throw new Error('Unable to reach FitKart server right now. The server may be waking up or your network dropped — please wait a few seconds and try again.');
  }
  throw lastError;
};

// Auth API
export const authApi = {
  sendOtp: (data) => customFetch('/auth/send-otp', { method: 'POST', body: JSON.stringify(data) }),
  verifyOtp: (data) => customFetch('/auth/verify-otp', { method: 'POST', body: JSON.stringify(data) }),
  register: (data) => customFetch('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) => customFetch('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  googleLogin: (data) => customFetch('/auth/google', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => customFetch('/auth/me', { headers: { 'Cache-Control': 'no-cache', 'Pragma': 'no-cache' } }),
  updateProfile: (data) => customFetch('/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),
  addAddress: (data) => customFetch('/auth/addresses', { method: 'POST', body: JSON.stringify(data) }),
  updateAddress: (id, data) => customFetch(`/auth/addresses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAddress: (id) => customFetch(`/auth/addresses/${id}`, { method: 'DELETE' }),
  toggleWishlist: (productId) => customFetch('/auth/wishlist/toggle', { method: 'POST', body: JSON.stringify({ productId }) }),
  resetPassword: (data) => customFetch('/auth/reset-password', { method: 'POST', body: JSON.stringify(data) }),
  redeemReward: (rewardId) => customFetch('/auth/redeem-reward', { method: 'POST', body: JSON.stringify({ rewardId }) }),
  subscribe: (plan) => customFetch('/auth/subscribe', { method: 'POST', body: JSON.stringify({ plan }) }),
  getActivityLog: () => customFetch('/auth/activity-log'),
};

// Product API
export const productApi = {
  getProducts: (params = {}) => {
    const searchParams = new URLSearchParams(params).toString();
    return customFetch(`/products${searchParams ? `?${searchParams}` : ''}`);
  },
  getProductById: (id) => customFetch(`/products/${id}`),
  searchProducts: (q) => customFetch(`/products/search?q=${encodeURIComponent(q)}`),
};

// Order API
export const orderApi = {
  createOrder: (data) => customFetch('/orders', { method: 'POST', body: JSON.stringify(data) }),
  getMyOrders: () => customFetch('/orders/my-orders'),
  getOrderById: (id) => customFetch(`/orders/${id}`),
  cancelOrder: (id) => customFetch(`/orders/${id}/cancel`, { method: 'PUT' }),
};

// Review API
export const reviewApi = {
  getProductReviews: (productId) => customFetch(`/reviews/product/${productId}`),
  createReview: (data) => customFetch('/reviews', { method: 'POST', body: JSON.stringify(data) }),
  voteReview: (id) => customFetch(`/reviews/${id}/vote`, { method: 'POST' }),
};

// Workout API
export const workoutApi = {
  getWorkouts: () => customFetch('/workouts'),
  getWorkoutById: (id) => customFetch(`/workouts/${id}`),
  generateAIPlan: (data) => customFetch('/workouts/generate-plan', { method: 'POST', body: JSON.stringify(data) }),
  resetAIPlan: () => customFetch('/workouts/plan', { method: 'DELETE' }),
  saveSession: (data) => customFetch('/workouts/sessions', { method: 'POST', body: JSON.stringify(data) }),
  getActiveSession: () => customFetch('/workouts/sessions/active'),
  saveActiveSession: (data) => customFetch('/workouts/sessions/active', { method: 'POST', body: JSON.stringify(data) }),
  clearActiveSession: () => customFetch('/workouts/sessions/active', { method: 'DELETE' }),
  getSessions: () => customFetch('/workouts/sessions'),
  saveCustomRoutine: (data) => customFetch('/workouts/custom-routines', { method: 'POST', body: JSON.stringify(data) }),
  getCustomRoutines: () => customFetch('/workouts/custom-routines'),
  deleteCustomRoutine: (id) => customFetch(`/workouts/custom-routines/${id}`, { method: 'DELETE' }),
};

// Admin API
export const adminApi = {
  getStats: () => customFetch('/admin/stats'),
  getAllOrders: () => customFetch('/admin/orders'),
  updateOrderStatus: (id, status, description) =>
    customFetch(`/admin/orders/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, description })
    }),
  createProduct: (data) => customFetch('/admin/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id, data) => customFetch(`/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: (id) => customFetch(`/admin/products/${id}`, { method: 'DELETE' }),
  getAuditLogs: (params = {}) => {
    const sp = new URLSearchParams(params).toString();
    return customFetch(`/admin/audit-logs${sp ? `?${sp}` : ''}`);
  },
};

// Nutrition API (Open Food Facts Backend Fallback)
export const nutritionApi = {
  searchFood: (query, limit = 10) =>
    customFetch(`/nutrition/search?query=${encodeURIComponent(query)}&limit=${limit}`),
};

// Exercise API (MongoDB 124 Exercise Library)
export const exerciseApi = {
  getExercises: (params = {}) => {
    const searchParams = new URLSearchParams(params).toString();
    return customFetch(`/exercises${searchParams ? `?${searchParams}` : ''}`);
  },
  getExerciseById: (id) => customFetch(`/exercises/${id}`),
};

// AI API
export const aiApi = {
  generatePlan: (data) => customFetch('/ai/diet-plan', { method: 'POST', body: JSON.stringify(data) }),
  quickEval: (data) => customFetch('/ai/quick-eval', { method: 'POST', body: JSON.stringify(data) }),
  chat: (data) => customFetch('/ai/chat', { method: 'POST', body: JSON.stringify(data) }),
};

// BodyCare AI API
export const bodyCareApi = {
  assess: (data) => customFetch('/bodycare/assess', { method: 'POST', body: JSON.stringify(data) }),
  chat: (data) => customFetch('/bodycare/chat', { method: 'POST', body: JSON.stringify(data) }),
  getHistory: () => customFetch('/bodycare/history'),
  deleteHistory: (id) => customFetch(`/bodycare/history/${id}`, { method: 'DELETE' }),
};
