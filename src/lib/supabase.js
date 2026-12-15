
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const rememberSessionKey = 'e-vote-remember-session';

function getAuthStorage() {
  return localStorage.getItem(rememberSessionKey) !== 'false' ? localStorage : sessionStorage;
}

const authStorage = {
  getItem(key) {
    return getAuthStorage().getItem(key);
  },
  setItem(key, value) {
    getAuthStorage().setItem(key, value);
  },
  removeItem(key) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  },
};

export function getRememberSession() {
  return localStorage.getItem(rememberSessionKey) === 'true';
}

export function setRememberSession(remember) {
  localStorage.setItem(rememberSessionKey, String(remember));
}

export const supabase = createClient(
  supabaseUrl,
  supabaseKey,
  { auth: { storage: authStorage } }
);
