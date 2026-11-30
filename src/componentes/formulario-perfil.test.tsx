import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: push, refresh: vi.fn() }),
}));
vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) },
  }),
}));
const post = vi.fn();
vi.mock('@/lib/api/cliente', () => ({
  crearClienteApi: () => ({ POST: post }),
}));

import { FormularioPerfil } from './formulario-perfil';

describe('FormularioPerfil', () => {
  beforeEach(() => vi.clearAllMocks());

  it('envía POST /perfil y navega a /', async () => {
    post.mockResolvedValue({ data: { id: '1' } });
    render(<FormularioPerfil />);
    const u = userEvent.setup();
    await u.selectOptions(screen.getByLabelText(mensajes.perfil.moneda), 'USD');
    await u.click(screen.getByRole('button', { name: mensajes.acciones.guardar }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(post).toHaveBeenCalledWith('/perfil', {
      body: {
        moneda: 'USD',
        zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    });
  });

  it('si falla muestra error y no navega', async () => {
    post.mockRejectedValue(new Error('x'));
    render(<FormularioPerfil />);
    await userEvent.setup().click(screen.getByRole('button', { name: mensajes.acciones.guardar }));
    expect(await screen.findByText(mensajes.errores.generico)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
  describe('creación automática', () => {
    it('con monedaInicial válida crea el perfil sin pulsar y navega una sola vez', async () => {
      post.mockResolvedValue({ data: { id: '1' } });
      render(<FormularioPerfil monedaInicial="USD" zonaInicial="America/Lima" />);
      expect(screen.getByRole('status')).toHaveTextContent(mensajes.perfil.preparando);
      await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
      expect(post).toHaveBeenCalledTimes(1);
      expect(post).toHaveBeenCalledWith('/perfil', {
        body: { moneda: 'USD', zonaHoraria: 'America/Lima' },
      });
      expect(push).toHaveBeenCalledTimes(1);
    });

    it('si el POST falla muestra el formulario con la moneda y la alerta', async () => {
      post.mockRejectedValue(new Error('x'));
      render(<FormularioPerfil monedaInicial="USD" zonaInicial="America/Lima" />);
      expect(await screen.findByRole('alert')).toHaveTextContent(mensajes.errores.generico);
      expect(screen.getByLabelText(mensajes.perfil.moneda)).toHaveValue('USD');
      expect(push).not.toHaveBeenCalled();
    });

    it('con monedaInicial inválida muestra el formulario sin llamada automática', async () => {
      render(<FormularioPerfil monedaInicial="xx" />);
      expect(screen.getByRole('button', { name: mensajes.acciones.guardar })).toBeInTheDocument();
      await Promise.resolve();
      expect(post).not.toHaveBeenCalled();
    });
  });
});
