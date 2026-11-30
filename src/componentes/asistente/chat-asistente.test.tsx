import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) },
  }),
}));
const get = vi.fn();
const post = vi.fn();
const del = vi.fn();
vi.mock('@/lib/api/cliente', async (orig) => ({
  ...(await orig<typeof import('@/lib/api/cliente')>()),
  crearClienteApi: () => ({ GET: get, POST: post, DELETE: del }),
}));

import { ErrorApi } from '@/lib/api/cliente';
import { ChatAsistente } from './chat-asistente';

const uso = (o: Record<string, unknown> = {}) => ({
  mes: '2026-11',
  boletas: { usadas: 0, limite: 20 },
  intentosFallidos: { usados: 0, limite: 5 },
  preguntas: { usadas: 3, limite: 50 },
  globalAgotado: false,
  ...o,
});
const msg = (id: string, rol: 'user' | 'assistant', contenido: string) => ({
  id,
  rol,
  contenido,
  createdAt: '2026-11-29T10:00:00Z',
});

let historial: ReturnType<typeof msg>[];
let usoActual: ReturnType<typeof uso>;

beforeEach(() => {
  vi.clearAllMocks();
  historial = [];
  usoActual = uso();
  get.mockImplementation(async (ruta: string) =>
    ruta === '/uso-ia' ? { data: usoActual } : { data: historial },
  );
  del.mockResolvedValue({});
  Element.prototype.scrollIntoView = vi.fn();
});

const campo = () => screen.getByRole('textbox', { name: mensajes.asistente.campo });

describe('ChatAsistente', () => {
  it('carga e imprime el historial y el contador', async () => {
    historial = [msg('1', 'user', 'Hola'), msg('2', 'assistant', 'Gastaste 10')];
    render(<ChatAsistente />);
    expect(await screen.findByText('Gastaste 10')).toBeInTheDocument();
    expect(screen.getByText('Hola')).toBeInTheDocument();
    expect(await screen.findByText('3/50 preguntas este mes')).toBeInTheDocument();
    expect(screen.getByRole('log')).toHaveAttribute('aria-live', 'polite');
  });

  it('los ejemplos del estado vacío son preguntas que las herramientas pueden responder', async () => {
    render(<ChatAsistente />);
    expect(
      await screen.findByRole('button', { name: '¿Cuánto gasté en comida la semana pasada?' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/mayor ingreso/)).not.toBeInTheDocument();
  });

  it('el estado vacío ofrece ejemplos que rellenan el campo', async () => {
    const user = userEvent.setup();
    render(<ChatAsistente />);
    const ejemplo = await screen.findByRole('button', { name: mensajes.asistente.ejemplos[1] });
    expect(screen.getAllByRole('button', { name: /\?$/ })).toHaveLength(mensajes.asistente.ejemplos.length);
    await user.click(ejemplo);
    expect(campo()).toHaveValue(mensajes.asistente.ejemplos[1]);
  });

  it('enviar muestra la pregunta y "Pensando…", luego la respuesta', async () => {
    const user = userEvent.setup();
    let resolver!: (v: unknown) => void;
    post.mockReturnValue(new Promise((r) => (resolver = r)));
    render(<ChatAsistente />);
    await screen.findByText('3/50 preguntas este mes');
    await user.type(campo(), '¿Cuánto?');
    await user.click(screen.getByRole('button', { name: mensajes.asistente.enviar }));
    expect(post).toHaveBeenCalledWith('/asistente/preguntas', { body: { pregunta: '¿Cuánto?' } });
    expect(screen.getByText('¿Cuánto?')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(mensajes.asistente.pensando);
    expect(campo()).toHaveValue('');
    resolver({
      data: { pregunta: msg('1', 'user', '¿Cuánto?'), respuesta: msg('2', 'assistant', 'Diez') },
    });
    expect(await screen.findByText('Diez')).toBeInTheDocument();
    expect(screen.getAllByText('¿Cuánto?')).toHaveLength(1);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('Enter envía y Shift+Enter no', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({
      data: { pregunta: msg('1', 'user', 'a'), respuesta: msg('2', 'assistant', 'b') },
    });
    render(<ChatAsistente />);
    await screen.findByText('3/50 preguntas este mes');
    await user.type(campo(), 'a{Shift>}{Enter}{/Shift}b');
    expect(post).not.toHaveBeenCalled();
    expect(campo()).toHaveValue('a\nb');
    await user.type(campo(), '{Enter}');
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });

  it('un error 503 muestra alerta, restaura el texto y quita la burbuja optimista', async () => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ErrorApi(503, 'x', 'IA_NO_DISPONIBLE'));
    render(<ChatAsistente />);
    await screen.findByText('3/50 preguntas este mes');
    await user.type(campo(), 'Hola');
    await user.click(screen.getByRole('button', { name: mensajes.asistente.enviar }));
    expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.asistente.iaNoDisponible);
    expect(campo()).toHaveValue('Hola');
    expect(within_log()).not.toHaveTextContent('Hola');
  });

  it('LIMITE_GLOBAL_IA muestra el texto del asistente', async () => {
    const user = userEvent.setup();
    post.mockRejectedValue(new ErrorApi(409, 'x', 'LIMITE_GLOBAL_IA'));
    render(<ChatAsistente />);
    await screen.findByText('3/50 preguntas este mes');
    await user.type(campo(), 'Hola');
    await user.click(screen.getByRole('button', { name: mensajes.asistente.enviar }));
    expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.asistente.limiteGlobal);
  });

  it('con 50/50 el envío está deshabilitado', async () => {
    usoActual = uso({ preguntas: { usadas: 50, limite: 50 } });
    const user = userEvent.setup();
    render(<ChatAsistente />);
    await screen.findByText('50/50 preguntas este mes');
    await user.type(campo(), 'Hola');
    expect(screen.getByRole('button', { name: mensajes.asistente.enviar })).toBeDisabled();
    expect(screen.getByText(mensajes.errores.LIMITE_PREGUNTAS)).toBeInTheDocument();
  });

  it('con globalAgotado el envío está deshabilitado con su aviso', async () => {
    usoActual = uso({ globalAgotado: true });
    const user = userEvent.setup();
    render(<ChatAsistente />);
    expect(await screen.findByText(mensajes.asistente.limiteGlobal)).toBeInTheDocument();
    await user.type(campo(), 'Hola');
    expect(screen.getByRole('button', { name: mensajes.asistente.enviar })).toBeDisabled();
  });

  it('"Nueva conversación" pide confirmación y vacía la lista', async () => {
    const user = userEvent.setup();
    historial = [msg('1', 'user', 'Hola'), msg('2', 'assistant', 'Qué tal')];
    render(<ChatAsistente />);
    await screen.findByText('Qué tal');
    await user.click(screen.getByRole('button', { name: mensajes.asistente.nuevaConversacion }));
    expect(await screen.findByText(mensajes.asistente.confirmarBorrar)).toBeInTheDocument();
    expect(del).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: mensajes.asistente.confirmar }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/asistente/mensajes'));
    await waitFor(() => expect(screen.queryByText('Qué tal')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: mensajes.asistente.ejemplos[0] })).toBeInTheDocument();
  });

  it('muestra el contenido con HTML como texto literal', async () => {
    historial = [msg('1', 'assistant', 'Eso es <b>negrita</b>')];
    render(<ChatAsistente />);
    expect(await screen.findByText('Eso es <b>negrita</b>')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });
});

function within_log() {
  return screen.getByRole('log');
}
