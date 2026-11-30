/** Devuelve `next` sólo si es una ruta interna segura; si no, '/'. Evita redirecciones abiertas. */
export function destinoSeguro(next: string | null): string {
  if (!next) return '/';
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  if (next.includes('://')) return '/';
  return next;
}
