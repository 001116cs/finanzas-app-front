// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { borrarConversacion, listarMensajes, preguntar } from './asistente';
import { crearClienteApi, ErrorApi } from './cliente';

function json(status: number, cuerpo?: unknown) {
  return new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), {
    status,
    headers: cuerpo === undefined ? {} : { 'content-type': 'application/json' },
  });
}

function pedido(fetchMock: ReturnType<typeof vi.fn>): Request {
  return fetchMock.mock.calls[0][0] as Request;
}

describe('asistente', () => {
  it('listarMensajes hace GET /asistente/mensajes', async () => {
    const lista = [{ id: 'm1', rol: 'user', contenido: 'Hola', createdAt: '2026-11-29T10:00:00Z' }];
    const fetchMock = vi.fn().mockResolvedValue(json(200, lista));
    const api = crearClienteApi(async () => 'tok', fetchMock);
    expect(await listarMensajes(api)).toEqual(lista);
    const req = pedido(fetchMock);
    expect(req.method).toBe('GET');
    expect(new URL(req.url).pathname).toBe('/asistente/mensajes');
    expect(req.headers.get('Authorization')).toBe('Bearer tok');
  });

  it('preguntar hace POST /asistente/preguntas con { pregunta }', async () => {
    const r = {
      pregunta: { id: 'm1', rol: 'user', contenido: 'Hola', createdAt: 'x' },
      respuesta: { id: 'm2', rol: 'assistant', contenido: 'Qué tal', createdAt: 'y' },
    };
    const fetchMock = vi.fn().mockResolvedValue(json(201, r));
    const api = crearClienteApi(async () => 'tok', fetchMock);
    expect(await preguntar(api, 'Hola')).toEqual(r);
    const req = pedido(fetchMock);
    expect(req.method).toBe('POST');
    expect(new URL(req.url).pathname).toBe('/asistente/preguntas');
    expect(await req.json()).toEqual({ pregunta: 'Hola' });
  });

  it('borrarConversacion hace DELETE /asistente/mensajes', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(204));
    const api = crearClienteApi(async () => 'tok', fetchMock);
    await borrarConversacion(api);
    expect(pedido(fetchMock).method).toBe('DELETE');
    expect(new URL(pedido(fetchMock).url).pathname).toBe('/asistente/mensajes');
  });

  it('un 409 LIMITE_PREGUNTAS lanza ErrorApi con codigo', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json(409, { codigo: 'LIMITE_PREGUNTAS', mensaje: 'x' }));
    const api = crearClienteApi(async () => 'tok', fetchMock);
    const error = await preguntar(api, 'Hola').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorApi);
    expect((error as ErrorApi).codigo).toBe('LIMITE_PREGUNTAS');
  });
});
