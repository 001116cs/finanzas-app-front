const RUTAS_PUBLICAS = ['/login', '/registro', '/recuperar'];
/** /salir cierra la sesión del servidor y /auth/confirmar canjea el enlace del correo; deben ser alcanzables con o sin sesión. */
const RUTAS_LIBRES = ['/salir', '/auth/confirmar'];

/** Destino de redirección para una ruta según haya sesión, o null si se deja pasar. */
export function decidirRedireccion(ruta: string, haySesion: boolean): string | null {
  if (RUTAS_LIBRES.includes(ruta)) return null;
  const esPublica = RUTAS_PUBLICAS.includes(ruta);
  if (!haySesion && !esPublica) return '/login';
  if (haySesion && esPublica) return '/';
  return null;
}
