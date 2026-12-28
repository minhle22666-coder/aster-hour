const { createClient } = window.supabase;

export const SUPABASE_URL = 'https://pgblojbjyekkbfzqgluq.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_wYckWYid1IE3owKgY2mzPg_HvJKwBls';

// "Keep me signed in" decides whether the session lives in localStorage (survives restarts)
// or sessionStorage (ends with the tab).
const remember = () => localStorage.getItem('ah_remember') !== '0';
const storage = {
  getItem: (k) => localStorage.getItem(k) ?? sessionStorage.getItem(k),
  setItem: (k, v) => { if (remember()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); } else { sessionStorage.setItem(k, v); localStorage.removeItem(k); } },
  removeItem: (k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); },
};

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'aster-hour-auth' },
});

export async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args);
  if (error) throw error;
  return data;
}

const urlCache = new Map();
export async function signedUrl(bucket, path, ttl = 3600) {
  if (!path) return null;
  const key = bucket + ':' + path;
  const hit = urlCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.url;
  const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, ttl);
  if (error) return null;
  urlCache.set(key, { url: data.signedUrl, exp: Date.now() + (ttl - 60) * 1000 });
  return data.signedUrl;
}
export const clearUrlCache = () => urlCache.clear();

// a book downloaded for its cover is kept here so the reader opens it without a second download
export const bookCache = new Map();
