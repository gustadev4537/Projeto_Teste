import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

export const supabaseConfigured = !SUPABASE_URL.includes('https://hfbuqnemyzwvqbgnzaof.supabase.co';) && !SUPABASE_ANON_KEY.includes('sb_publishable_roZ2hH-aXwn4g4EnpV83Ow_-bRSDp6j');

let client = null;
export function getSupabase() {
  if (!supabaseConfigured) throw new Error('Configure a URL e a chave anon do Supabase em js/migration/supabase-config.js.');
  if (!window.supabase) throw new Error('Biblioteca Supabase não carregada.');
  client ||= window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}

export async function currentUser() {
  const db = getSupabase();
  const { data, error } = await db.auth.getSession();
  if (error) throw error;
  return data.session?.user || null;
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) {
    location.href = 'Login.html';
    throw new Error('Sessão não encontrada');
  }
  return user;
}
