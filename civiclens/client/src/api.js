import { io } from 'socket.io-client';
export const API = import.meta.env.VITE_API || 'http://localhost:5000';
export const socket = io(API);
export async function api(path, { method = 'GET', body, form } = {}) {
  const token = localStorage.getItem('token');
  const r = await fetch(API + '/api' + path, { method,
    headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(body && { 'Content-Type': 'application/json' }) },
    body: form || (body && JSON.stringify(body)) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Request failed'); return j;
}
