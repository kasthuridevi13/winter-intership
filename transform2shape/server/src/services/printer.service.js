import dns from 'node:dns/promises';
import net from 'node:net';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { decrypt } from '../utils/crypto.js';

const v4 = (ip) => ip.split('.').map(Number);

function classify(ipRaw) {
  let ip = ipRaw.toLowerCase();
  if (ip.startsWith('::ffff:') && net.isIPv4(ip.slice(7))) ip = ip.slice(7);
  if (net.isIPv4(ip)) {
    const [a, b] = v4(ip);
    if (a === 0 || (a === 169 && b === 254)) return 'forbidden'; // unspecified + link-local (cloud metadata)
    if (a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return 'private';
    return 'public';
  }
  if (ip === '::' || ip.startsWith('fe80')) return 'forbidden';
  if (ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd')) return 'private';
  return 'public';
}

/** SSRF guard for user supplied printer URLs. */
export async function assertSafeUrl(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    throw new ApiError(400, 'Invalid printer URL', 'BAD_URL');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new ApiError(400, 'Printer URL must be http(s)', 'BAD_URL');
  if (url.username || url.password) throw new ApiError(400, 'Credentials in URL are not allowed', 'BAD_URL');
  let addrs;
  try {
    addrs = net.isIP(url.hostname) ? [{ address: url.hostname }] : await dns.lookup(url.hostname, { all: true });
  } catch {
    throw new ApiError(400, 'Printer host could not be resolved', 'BAD_URL');
  }
  for (const { address } of addrs) {
    const kind = classify(address);
    if (kind === 'forbidden') throw new ApiError(400, 'That address is not allowed', 'BAD_URL');
    if (kind === 'private' && !env.allowPrivatePrinters) {
      throw new ApiError(400, 'Private-network printers are disabled on this server (set ALLOW_PRIVATE_PRINTER_HOSTS=true)', 'BAD_URL');
    }
  }
  return url;
}

function authHeaders(printer) {
  const key = printer.apiKeyEnc ? decrypt(printer.apiKeyEnc) : '';
  return key ? { 'X-Api-Key': key } : {};
}

async function request(printer, relPath, init = {}, timeout = 20000) {
  const root = printer.baseUrl.endsWith('/') ? printer.baseUrl : `${printer.baseUrl}/`;
  const url = new URL(relPath, root);
  await assertSafeUrl(url.href);
  try {
    return await fetch(url, {
      ...init,
      headers: { ...authHeaders(printer), ...(init.headers || {}) },
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new ApiError(502, `Could not reach the printer at ${printer.baseUrl}`, 'PRINTER_UNREACHABLE');
  }
}

export async function testPrinter(printer) {
  const path = printer.type === 'octoprint' ? 'api/version' : 'server/info';
  const res = await request(printer, path, {}, 8000);
  if (res.status === 401 || res.status === 403) throw new ApiError(400, 'Printer rejected the API key', 'PRINTER_AUTH');
  if (!res.ok) throw new ApiError(502, `Printer responded with ${res.status}`, 'PRINTER_ERROR');
  const body = await res.json().catch(() => ({}));
  return {
    ok: true,
    info: printer.type === 'octoprint' ? `OctoPrint ${body.server || ''}`.trim() : `Klipper/Moonraker ${body.result?.moonraker_version || ''}`.trim(),
  };
}

export async function sendToPrinter(printer, { buffer, filename, start }) {
  const fd = new FormData();
  fd.append('file', new Blob([buffer]), filename);
  let path;
  if (printer.type === 'octoprint') {
    path = 'api/files/local';
    fd.append('select', 'true');
    fd.append('print', String(Boolean(start)));
  } else {
    path = 'server/files/upload';
    fd.append('root', 'gcodes');
    fd.append('print', String(Boolean(start)));
  }
  const res = await request(printer, path, { method: 'POST', body: fd }, 120000);
  if (res.status === 401 || res.status === 403) throw new ApiError(400, 'Printer rejected the API key', 'PRINTER_AUTH');
  if (!res.ok) throw new ApiError(502, `Printer upload failed (${res.status})`, 'PRINTER_ERROR');
  return { ok: true };
}
