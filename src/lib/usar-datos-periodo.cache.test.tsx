import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) },
  }),
}));

const resumen = {
  desde: '2026-11-01', hasta: '2026-11-30', moneda: 'PEN', totalGastos: '0.00', totalIngresos: '0.00', balance: '0.00', porCategoria: [],
};
const tx = (id: string) => ({
  id, tipo: 'gasto', monto: '1.00', fecha: '2026-11-01', descripcion: id,
  categoriaId: null, categoriaNombre: null, origen: 'manual', createdAt: 'x',
});
let llamadas = 0;
// Si se asigna, la siguiente petición a /transacciones queda pendiente y se resuelve a mano.
let retener: { resolver: (v: unknown) => void } | null = null;
const get = vi.fn((ruta: string, opts: { params: { query: Record<string, unknown> } }) => {
  const q = opts.params.query;
  if (ruta === '/resumen') return Promise.resolve({ data: resumen });
  if (retener) {
    const r = retener;
    retener = null;
    return new Promise((res) => { r.resolver = res; });
  }
  llamadas++;
  return Promise.resolve({ data: { items: [tx(`${q.tipo}-p${q.pagina}-n${llamadas}`)], total: 40 } });
});
vi.mock('@/lib/api/cliente', async (orig) => ({
  ...(await orig<typeof import('@/lib/api/cliente')>()),
  crearClienteApi: () => ({ GET: get }),
}));

import type { TipoVista } from './tipo-vista';
import { useDatosPeriodo } from './usar-datos-periodo';

let t = 0;
const ahora = () => t;
const periodo = { clave: 'este_mes' } as const;
const montar = () =>
  renderHook(({ tipo }: { tipo: TipoVista }) => useDatosPeriodo(periodo, tipo, 'reciente', ahora), {
    initialProps: { tipo: 'gasto' as TipoVista },
  });
type Hook = ReturnType<typeof montar>;
const ids = (h: Hook) => h.result.current.items.map((i) => i.id);
const esperarCarga = (h: Hook) =>
  waitFor(() => {
    expect(h.result.current.cargando).toBe(false);
    expect(h.result.current.items.length).toBeGreaterThan(0);
  });
const rutas = (ruta: string) => get.mock.calls.filter((c) => c[0] === ruta).length;

beforeEach(() => {
  t = 0;
  llamadas = 0;
  retener = null;
  get.mockClear();
});

describe('useDatosPeriodo: caché', () => {
  it('volver a una clave fresca (<60 s) muestra la lista al instante sin llamar a la API', async () => {
    const h = montar();
    await esperarCarga(h);
    const gasto = ids(h);
    h.rerender({ tipo: 'ingreso' });
    await waitFor(() => expect(ids(h)[0]).toMatch(/^ingreso/));
    t = 59_000;
    get.mockClear();
    h.rerender({ tipo: 'gasto' });
    expect(ids(h)).toEqual(gasto);
    expect(h.result.current.cargando).toBe(false);
    expect(h.result.current.actualizando).toBe(false);
    await act(async () => {});
    expect(get).not.toHaveBeenCalled();
  });

  it('con >60 s muestra la caché, revalida en segundo plano y sustituye la lista', async () => {
    const h = montar();
    await esperarCarga(h);
    const gasto = ids(h);
    h.rerender({ tipo: 'ingreso' });
    await waitFor(() => expect(ids(h)[0]).toMatch(/^ingreso/));
    t = 61_000;
    get.mockClear();
    h.rerender({ tipo: 'gasto' });
    expect(ids(h)).toEqual(gasto);
    expect(h.result.current.cargando).toBe(false);
    expect(h.result.current.actualizando).toBe(true);
    await waitFor(() => expect(h.result.current.actualizando).toBe(false));
    expect(ids(h)).not.toEqual(gasto);
    expect(ids(h)[0]).toMatch(/^gasto-p1/);
    expect(rutas('/transacciones')).toBe(1);
    // El resumen también superó el TTL, así que se vuelve a pedir una vez.
    expect(rutas('/resumen')).toBe(1);
    expect(get).toHaveBeenCalledWith('/transacciones', {
      params: { query: expect.objectContaining({ tipo: 'gasto', pagina: 1, tamano: 20 }) },
    });
  });

  it('cambiar sólo el tipo con el resumen fresco no llama a /resumen', async () => {
    const h = montar();
    await esperarCarga(h);
    get.mockClear();
    h.rerender({ tipo: 'ingreso' });
    await waitFor(() => expect(ids(h)[0]).toMatch(/^ingreso/));
    expect(rutas('/resumen')).toBe(0);
    expect(rutas('/transacciones')).toBe(1);
  });

  it('refrescar() vacía la caché: volver a una clave antes vista vuelve a pedir', async () => {
    const h = montar();
    await esperarCarga(h);
    h.rerender({ tipo: 'ingreso' });
    await waitFor(() => expect(ids(h)[0]).toMatch(/^ingreso/));
    act(() => h.result.current.refrescar());
    await waitFor(() => expect(h.result.current.cargando).toBe(false));
    get.mockClear();
    h.rerender({ tipo: 'gasto' });
    expect(h.result.current.cargando).toBe(true);
    expect(ids(h)).toEqual([]);
    await waitFor(() => expect(h.result.current.cargando).toBe(false));
    expect(rutas('/transacciones')).toBe(1);
    expect(ids(h)[0]).toMatch(/^gasto/);
  });

  it('una respuesta tardía de la clave anterior no cambia la vista y queda en su caché', async () => {
    const h = montar();
    await esperarCarga(h);
    const gasto = ids(h);
    const pendiente: { resolver: (v: unknown) => void } = { resolver: () => {} };
    retener = pendiente;
    h.rerender({ tipo: 'ingreso' });
    await waitFor(() => expect(retener).toBeNull());
    h.rerender({ tipo: 'gasto' });
    expect(ids(h)).toEqual(gasto);
    await act(async () => {
      pendiente.resolver({ data: { items: [tx('ingreso-tardio')], total: 1 } });
    });
    expect(ids(h)).toEqual(gasto);
    expect(h.result.current.cargando).toBe(false);
    get.mockClear();
    h.rerender({ tipo: 'ingreso' });
    expect(ids(h)).toEqual(['ingreso-tardio']);
    expect(h.result.current.cargando).toBe(false);
    await act(async () => {});
    expect(get).not.toHaveBeenCalled();
  });

  it('cargarMas y luego cambiar de tipo y volver conserva las dos páginas', async () => {
    const h = montar();
    await esperarCarga(h);
    await act(async () => { await h.result.current.cargarMas(); });
    expect(h.result.current.items).toHaveLength(2);
    const dos = ids(h);
    h.rerender({ tipo: 'ingreso' });
    await waitFor(() => expect(ids(h)[0]).toMatch(/^ingreso/));
    get.mockClear();
    h.rerender({ tipo: 'gasto' });
    expect(ids(h)).toEqual(dos);
    await act(async () => {});
    expect(get).not.toHaveBeenCalled();
  });
});
