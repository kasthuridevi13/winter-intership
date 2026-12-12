import { api } from './client.js';

export const authApi = {
  register: (d) => api.post('/auth/register', d).then((r) => r.data),
  login: (d) => api.post('/auth/login', d).then((r) => r.data),
  refresh: () => api.post('/auth/refresh').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  logoutAll: () => api.post('/auth/logout-all').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  profile: (d) => api.patch('/auth/profile', d).then((r) => r.data),
  changePassword: (d) => api.post('/auth/change-password', d).then((r) => r.data),
};

export const modelApi = {
  list: (params) => api.get('/models', { params }).then((r) => r.data),
  get: (id) => api.get(`/models/${id}`).then((r) => r.data.model),
  createImages: (formData) => api.post('/models', formData, { timeout: 180000 }).then((r) => r.data.model),
  createText: (d) => api.post('/models/text', d).then((r) => r.data.model),
  patch: (id, d) => api.patch(`/models/${id}`, d).then((r) => r.data.model),
  remove: (id) => api.delete(`/models/${id}`).then((r) => r.data),
  printSettings: (id, d) => api.post(`/models/${id}/print-settings`, d, { timeout: 300000 }).then((r) => r.data.model),
  rotateShare: (id) => api.post(`/models/${id}/share/rotate`).then((r) => r.data.model),
  print: (id, d) => api.post(`/models/${id}/print`, d, { timeout: 400000 }).then((r) => r.data),
  fileBuffer: (id, fmt) => api.get(`/models/${id}/files/${fmt}`, { responseType: 'arraybuffer' }).then((r) => r.data),
  stats: () => api.get('/stats').then((r) => r.data.stats),
  sourceUrl: (id, i = 0) => `${api.defaults.baseURL}/models/${id}/source/${i}`,
  downloadUrl: (id, fmt) => `${api.defaults.baseURL}/models/${id}/files/${fmt}?download=1`,
};

export const shareApi = {
  get: (token) => api.get(`/share/${token}`).then((r) => r.data.model),
  fileBuffer: (token, fmt) => api.get(`/share/${token}/files/${fmt}`, { responseType: 'arraybuffer' }).then((r) => r.data),
  sourceUrl: (token) => `${api.defaults.baseURL}/share/${token}/source`,
  downloadUrl: (token, fmt) => `${api.defaults.baseURL}/share/${token}/files/${fmt}?download=1`,
};

export const printerApi = {
  list: () => api.get('/printers').then((r) => r.data.items),
  create: (d) => api.post('/printers', d).then((r) => r.data.printer),
  test: (id) => api.post(`/printers/${id}/test`).then((r) => r.data),
  remove: (id) => api.delete(`/printers/${id}`).then((r) => r.data),
};
