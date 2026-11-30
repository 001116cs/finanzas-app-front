import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('@/lib/supabase/cliente', () => ({
  crearClienteSupabase: () => ({ auth: { updateUser: async () => ({ data: {}, error: null }) } }),
}));

import NuevaContrasena from './page';

describe('NuevaContrasena', () => {
  it('al guardar navega a / y refresca', async () => {
    render(<NuevaContrasena />);
    expect(screen.getByText(mensajes.auth.tituloNuevaContrasena)).toBeInTheDocument();
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(mensajes.auth.contrasenaNueva), 'secreta123');
    await u.type(screen.getByLabelText(mensajes.auth.repetirContrasena), 'secreta123');
    await u.click(screen.getByRole('button', { name: mensajes.auth.guardarContrasena }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(refresh).toHaveBeenCalled();
  });
});
