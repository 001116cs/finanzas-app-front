'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { components } from '@/lib/api/esquema';
import { mensajeDeError, useApi } from '@/lib/api/usar-api';
import { mensajes } from '@/mensajes/es';
import { periodoAParams, type Periodo } from '@/lib/periodos';
import type { OrdenVista } from '@/lib/orden-vista';
import type { TipoVista } from '@/lib/tipo-vista';

type Resumen = components['schemas']['ResumenRespuesta'];
type Transaccion = components['schemas']['TransaccionRespuesta'];
type Categoria = components['schemas']['CategoriaRespuesta'];

const TAMANO = 20;
const TTL = 60_000;
const TAMANO_MAX = 100;

type EntradaLista = { items: Transaccion[]; total: number; pagina: number; guardadoEn: number };
type EntradaResumen = { resumen: Resumen; guardadoEn: number };

/**
 * Carga /resumen con los parámetros del período y usa el desde/hasta que
 * devuelve para listar /transacciones, así totales y lista cubren el mismo rango.
 *
 * Caché stale-while-revalidate en memoria (se pierde al desmontar): al volver a una
 * clave ya vista se muestra su lista al instante; si tiene más de TTL se revalida en
 * segundo plano (`actualizando`). El resumen se reutiliza si tiene <= TTL.
 */
export function useDatosPeriodo(
  periodo: Periodo,
  tipo: TipoVista,
  orden: OrdenVista = 'reciente',
  ahora: () => number = Date.now,
) {
  const api = useApi();
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [items, setItems] = useState<Transaccion[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  // Tipo y orden van en la clave: cambiarlos recarga y descarta un "cargar más" pendiente.
  const clave = JSON.stringify({ periodo, tipo, orden });
  const generacion = useRef(0);
  const ultimaClave = useRef(clave);
  const cacheResumen = useRef(new Map<string, EntradaResumen>());
  const cacheLista = useRef(new Map<string, EntradaLista>());
  // Sube con cada refrescar(): una respuesta de antes no debe repoblar la caché vaciada.
  const epoca = useRef(0);
  const reloj = useRef(ahora);
  useEffect(() => {
    reloj.current = ahora;
  }, [ahora]);

  useEffect(() => {
    let activo = true;
    generacion.current++;
    // Al cambiar período, tipo u orden, la lista anterior ya no corresponde: se sustituye
    // por la de la caché o se vacía. Un simple refrescar (misma clave) la conserva mientras recarga.
    const cambioClave = ultimaClave.current !== clave;
    ultimaClave.current = clave;
    const miEpoca = epoca.current;
    const { periodo: p, tipo: t, orden: o } = JSON.parse(clave) as {
      periodo: Periodo;
      tipo: TipoVista;
      orden: OrdenVista;
    };
    const clavePeriodo = JSON.stringify(p);
    const ahoraMs = reloj.current();
    const resCache = cacheResumen.current.get(clavePeriodo);
    const resFresco = cambioClave && resCache !== undefined && ahoraMs - resCache.guardadoEn <= TTL;
    const entrada = cambioClave ? cacheLista.current.get(clave) : undefined;
    const enCache = entrada !== undefined && resCache !== undefined;
    (async () => {
      setCargandoMas(false);
      setError(null);
      if (enCache) {
        setResumen(resCache.resumen);
        setItems(entrada.items);
        setTotal(entrada.total);
        setPagina(entrada.pagina);
        setCargando(false);
        if (ahoraMs - entrada.guardadoEn <= TTL) {
          setActualizando(false);
          return;
        }
        setActualizando(true);
      } else {
        setActualizando(false);
        setCargando(true);
        if (cambioClave) {
          setItems([]);
          setTotal(0);
          if (resFresco) setResumen(resCache.resumen);
        }
      }
      try {
        let r: Resumen;
        if (resFresco) {
          r = resCache.resumen;
        } else {
          const { data } = await api.GET('/resumen', { params: { query: periodoAParams(p) } });
          if (!data) throw new Error('sin datos');
          r = data;
          if (miEpoca === epoca.current) {
            cacheResumen.current.set(clavePeriodo, { resumen: r, guardadoEn: reloj.current() });
          }
        }
        // Revalidar con las páginas ya cargadas (tope TAMANO_MAX) para no perderlas.
        const tamano = enCache ? Math.min(TAMANO_MAX, Math.max(TAMANO, entrada.items.length)) : TAMANO;
        const { data: l } = await api.GET('/transacciones', {
          params: { query: { desde: r.desde, hasta: r.hasta, tipo: t, orden: o, pagina: 1, tamano } },
        });
        if (!l) throw new Error('sin datos');
        // Páginas de TAMANO equivalentes a lo recibido: deja a cargarMas pedir la siguiente.
        const paginaNueva = Math.max(1, Math.ceil(l.items.length / TAMANO));
        // Una respuesta tardía (clave ya no actual) sólo alimenta la caché de su clave.
        if (miEpoca === epoca.current) {
          cacheLista.current.set(clave, { items: l.items, total: l.total, pagina: paginaNueva, guardadoEn: reloj.current() });
        }
        if (!activo) return;
        setResumen(r);
        setItems(l.items);
        setTotal(l.total);
        setPagina(paginaNueva);
      } catch (e) {
        if (activo) setError(mensajeDeError(e));
      } finally {
        if (activo) {
          setCargando(false);
          setActualizando(false);
        }
      }
    })();
    return () => {
      activo = false;
    };
  }, [api, clave, version]);

  const cargarMas = useCallback(async () => {
    if (!resumen || cargando || actualizando) return;
    const miGeneracion = generacion.current;
    const miEpoca = epoca.current;
    setCargandoMas(true);
    try {
      const { data: l } = await api.GET('/transacciones', {
        params: {
          query: { desde: resumen.desde, hasta: resumen.hasta, tipo, orden, pagina: pagina + 1, tamano: TAMANO },
        },
      });
      if (miGeneracion !== generacion.current) return;
      if (l) {
        const nuevos = [...items, ...l.items];
        setItems(nuevos);
        setTotal(l.total);
        setPagina(pagina + 1);
        if (miEpoca === epoca.current) {
          const previa = cacheLista.current.get(clave);
          cacheLista.current.set(clave, {
            items: nuevos,
            total: l.total,
            pagina: pagina + 1,
            guardadoEn: previa?.guardadoEn ?? reloj.current(),
          });
        }
      }
    } catch (e) {
      if (miGeneracion === generacion.current) setError(mensajeDeError(e));
    } finally {
      if (miGeneracion === generacion.current) setCargandoMas(false);
    }
  }, [api, resumen, items, pagina, tipo, orden, cargando, actualizando, clave]);

  const refrescar = useCallback(() => {
    epoca.current++;
    cacheResumen.current.clear();
    cacheLista.current.clear();
    setVersion((v) => v + 1);
  }, []);

  return { resumen, items, total, cargando, cargandoMas, actualizando, error, cargarMas, refrescar };
}

export function useCategorias() {
  const api = useApi();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargadas, setCargadas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let activo = true;
    api
      .GET('/categorias', { params: { query: {} } })
      .then(({ data }) => {
        if (activo && data) {
          setCategorias(data);
          setCargadas(true);
        }
      })
      .catch((e) => {
        if (activo) setError(mensajeDeError(e) === mensajes.errores.red ? mensajes.errores.red : mensajes.errores.categorias);
      });
    return () => {
      activo = false;
    };
  }, [api, version]);
  return { categorias, cargadas, error, recargar };
}
