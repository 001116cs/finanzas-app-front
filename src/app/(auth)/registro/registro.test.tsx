import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: push, refresh }),
}));

const signUp = vi.fn();
const resend = vi.fn();
vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({
    auth: {
      signUp,
      resend,
      getSession: async () => ({ data: { session: { access_token: 'tok' } } }),
    },
  }),
}));

const post = vi.fn();
vi.mock('@/lib/api/cliente', () => ({
  crearClienteApi: () => ({ POST: post }),
}));

import Registro from './page';

async function llenar(email = 'a@b.com', clave = 'secreta123') {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(mensajes.auth.correo), email);
  await u.type(screen.getByLabelText(mensajes.auth.contrasena), clave);
  return u;
}

describe('Registro', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signUp.mockResolvedValue({ data: { session: { access_token: 'tok' } }, error: null });
    resend.mockResolvedValue({ data: {}, error: null });
    post.mockResolvedValue({ data: { id: '1' } });
  });

  it('exige contraseña de al menos 8 caracteres', async () => {
    render(<Registro />);
    const u = await llenar('a@b.com', 'corta');
    await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
    expect(await screen.findByText(mensajes.auth.contrasenaCorta)).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it('preselecciona PEN', () => {
    render(<Registro />);
    expect(screen.getByLabelText(mensajes.perfil.moneda)).toHaveValue('PEN');
  });

  it('registra, crea el perfil con la zona del navegador y va a /', async () => {
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
    render(<Registro />);
    const u = await llenar();
    await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(signUp).toHaveBeenCalledWith({
      email: 'a@b.com',
      password: 'secreta123',
      options: {
        emailRedirectTo: expect.stringMatching(/\/auth\/confirmar\?next=\/$/),
        data: { moneda: 'PEN', zona_horaria: zona },
      },
    });
    expect(post).toHaveBeenCalledWith('/perfil', {
      body: { moneda: 'PEN', zonaHoraria: zona },
    });
  });

  it('si signUp falla muestra el error y no llama a /perfil', async () => {
    signUp.mockResolvedValue({
      data: {},
      error: { code: 'user_already_exists', message: 'User already registered' },
    });
    render(<Registro />);
    const u = await llenar();
    await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
    expect(await screen.findByText(mensajes.auth.errores.user_already_exists)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('si /perfil falla navega a /completar-perfil', async () => {
    post.mockRejectedValue(new Error('x'));
    render(<Registro />);
    const u = await llenar();
    await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/completar-perfil'));
  });

  it('con "Otra" envía el código ISO escrito', async () => {
    render(<Registro />);
    const u = await llenar();
    await u.selectOptions(screen.getByLabelText(mensajes.perfil.moneda), 'OTRA');
    await u.type(screen.getByLabelText(mensajes.perfil.codigoIso), 'brl');
    await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1].body.moneda).toBe('BRL');
  });

  describe('con confirmación de email', () => {
    beforeEach(() => {
      signUp.mockResolvedValue({ data: { session: null, user: { id: 'u' } }, error: null });
    });

    it('envía moneda, zona y emailRedirectTo en signUp', async () => {
      render(<Registro />);
      const u = await llenar();
      await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
      await screen.findByRole('status');
      const arg = signUp.mock.calls[0][0];
      expect(arg.options.data).toEqual({
        moneda: 'PEN',
        zona_horaria: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      expect(arg.options.emailRedirectTo).toBe(`${window.location.origin}/auth/confirmar?next=/`);
    });

    it('sin sesión muestra "Revisa tu correo" con el email y no crea el perfil', async () => {
      render(<Registro />);
      const u = await llenar();
      await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
      const estado = await screen.findByRole('status');
      expect(estado).toHaveTextContent(mensajes.auth.revisaCorreoTitulo);
      expect(estado).toHaveTextContent('a@b.com');
      expect(post).not.toHaveBeenCalled();
      expect(push).not.toHaveBeenCalled();
    });

    it('"Reenviar email" llama a resend y queda deshabilitado', async () => {
      render(<Registro />);
      const u = await llenar();
      await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
      await u.click(await screen.findByRole('button', { name: mensajes.auth.reenviarEmail }));
      expect(resend).toHaveBeenCalledWith({
        type: 'signup',
        email: 'a@b.com',
        options: { emailRedirectTo: `${window.location.origin}/auth/confirmar?next=/` },
      });
      expect(await screen.findByText(mensajes.auth.emailReenviado)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: mensajes.auth.reenviarEmail })).toBeDisabled();
    });

    it('si resend falla muestra el error', async () => {
      resend.mockResolvedValue({
        data: null,
        error: { code: 'over_email_send_rate_limit', message: 'x' },
      });
      render(<Registro />);
      const u = await llenar();
      await u.click(screen.getByRole('button', { name: mensajes.auth.crearCuenta }));
      await u.click(await screen.findByRole('button', { name: mensajes.auth.reenviarEmail }));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        mensajes.auth.errores.over_email_send_rate_limit,
      );
    });
  });
});
