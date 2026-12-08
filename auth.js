import { getSupabase, requireUser } from './supabase-client.js';

export async function login(email, password) {
  const db = getSupabase();
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function registerTutor({ email, password, nome, cpf, login }) {
  const db = getSupabase();
  const { data, error } = await db.auth.signUp({ email, password, options: { data: { nome, cpf, login } } });
  if (error) throw error;
  if (!data.user) throw new Error('Confirme o e-mail antes de continuar.');
  const { error: profileError } = await db.from('tutor').insert({ user_id: data.user.id, email, nome, cpf, login, data_cadastro: new Date().toISOString().slice(0, 10) });
  if (profileError) throw profileError;
  return data.user;
}

export async function logout() {
  const db = getSupabase();
  const { error } = await db.auth.signOut();
  if (error) throw error;
  location.href = 'Login.html';
}

export { requireUser };
