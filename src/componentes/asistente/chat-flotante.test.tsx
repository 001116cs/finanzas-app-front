import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { mensajes } from '@/mensajes/es';

vi.mock('./chat-asistente', () => ({
  ChatAsistente: () => <div data-testid="chat">chat</div>,
}));

import { ChatFlotante } from './chat-flotante';

describe('ChatFlotante', () => {
  it('al inicio sólo muestra el botón, sin chat', () => {
    render(<ChatFlotante />);
    expect(screen.getByRole('button', { name: mensajes.asistente.abrir })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('chat')).not.toBeInTheDocument();
  });

  it('al pulsarlo abre el diálogo con el chat y oculta el botón', async () => {
    render(<ChatFlotante />);
    await userEvent.click(screen.getByRole('button', { name: mensajes.asistente.abrir }));
    expect(screen.getByRole('dialog', { name: mensajes.asistente.titulo })).toBeInTheDocument();
    expect(screen.getByTestId('chat')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: mensajes.asistente.abrir })).not.toBeInTheDocument();
  });

  it('el enlace de pantalla completa apunta a /asistente', async () => {
    render(<ChatFlotante />);
    await userEvent.click(screen.getByRole('button', { name: mensajes.asistente.abrir }));
    expect(screen.getByRole('link', { name: mensajes.asistente.pantallaCompleta })).toHaveAttribute(
      'href',
      '/asistente',
    );
  });

  it('Cerrar lo cierra y vuelve el botón', async () => {
    render(<ChatFlotante />);
    await userEvent.click(screen.getByRole('button', { name: mensajes.asistente.abrir }));
    await userEvent.click(screen.getByRole('button', { name: mensajes.acciones.cerrar }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('chat')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: mensajes.asistente.abrir })).toBeInTheDocument();
  });

  it('Escape lo cierra y vuelve el botón', async () => {
    render(<ChatFlotante />);
    await userEvent.click(screen.getByRole('button', { name: mensajes.asistente.abrir }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: mensajes.asistente.abrir })).toBeInTheDocument();
  });

  it('Escape con un alertdialog presente no cierra el panel', async () => {
    render(<ChatFlotante />);
    await userEvent.click(screen.getByRole('button', { name: mensajes.asistente.abrir }));
    const confirmacion = document.createElement('div');
    confirmacion.setAttribute('role', 'alertdialog');
    document.body.appendChild(confirmacion);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: mensajes.asistente.titulo })).toBeInTheDocument();
    confirmacion.remove();
  });

  it('al abrir mueve el foco dentro del panel', async () => {
    render(<ChatFlotante />);
    await userEvent.click(screen.getByRole('button', { name: mensajes.asistente.abrir }));
    expect(screen.getByRole('button', { name: mensajes.acciones.cerrar })).toHaveFocus();
  });

  it('al cerrar devuelve el foco al botón flotante', async () => {
    render(<ChatFlotante />);
    await userEvent.click(screen.getByRole('button', { name: mensajes.asistente.abrir }));
    await userEvent.click(screen.getByRole('button', { name: mensajes.acciones.cerrar }));
    expect(screen.getByRole('button', { name: mensajes.asistente.abrir })).toHaveFocus();
  });
});
