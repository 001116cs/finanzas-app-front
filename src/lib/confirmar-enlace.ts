import type { EmailOtpType } from '@supabase/supabase-js';
import { destinoSeguro } from './destino-seguro';

const TIPOS_VALIDOS: readonly EmailOtpType[] = [
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
];

const RUTA_ERROR = '/login?error=enlace';

type AuthOtp = {
  verifyOtp(params: {
    type: EmailOtpType;
    token_hash: string;
  }): Promise<{ error: unknown }>;
};

/** Canjea el enlace del correo y devuelve la ruta a la que redirigir. */
export async function confirmarEnlace(params: URLSearchParams, auth: AuthOtp): Promise<string> {
  const tokenHash = params.get('token_hash');
  const type = params.get('type');
  if (!tokenHash || !type || !TIPOS_VALIDOS.includes(type)) return RUTA_ERROR;

  const { error } = await auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return RUTA_ERROR;
  return destinoSeguro(params.get('next'));
}
