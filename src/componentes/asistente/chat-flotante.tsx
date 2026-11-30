'use client';

import { Maximize2, MessageCircle, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { mensajes } from '@/mensajes/es';
import { ChatAsistente } from './chat-asistente';

/** Chat del asistente flotante: pantalla completa en celular, tarjeta junto al "+" en PC (sólo CSS). */
export function ChatFlotante() {
  const [abierto, setAbierto] = useState(false);
  const botonFlotante = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const botonCerrar = useRef<HTMLButtonElement>(null);
  const seAbrio = useRef(false);

  useEffect(() => {
    if (abierto) {
      seAbrio.current = true;
      const campo = panel.current?.querySelector<HTMLElement>('textarea');
      (campo ?? botonCerrar.current)?.focus();
    } else if (seAbrio.current) {
      botonFlotante.current?.focus();
    }
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Un diálogo de confirmación abierto (p. ej. "Nueva conversación") se cierra solo a sí mismo.
      if (document.querySelector('[role="alertdialog"]')) return;
      setAbierto(false);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto]);

  if (!abierto) {
    return (
      <Button
        ref={botonFlotante}
        variant="outline"
        size="icon-lg"
        aria-label={mensajes.asistente.abrir}
        onClick={() => setAbierto(true)}
        className="fixed right-4 bottom-20 z-40 size-12 rounded-full bg-background shadow-lg"
      >
        <MessageCircle className="size-5" />
      </Button>
    );
  }

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={mensajes.asistente.titulo}
      className="fixed inset-0 z-50 flex flex-col bg-background md:inset-auto md:right-4 md:bottom-20 md:h-[32rem] md:w-96 md:rounded-xl md:border md:shadow-xl"
    >
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <h2 className="flex-1 text-base font-medium">{mensajes.asistente.titulo}</h2>
        <Link
          href="/asistente"
          aria-label={mensajes.asistente.pantallaCompleta}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        >
          <Maximize2 />
        </Link>
        <Button
          ref={botonCerrar}
          variant="ghost"
          size="icon"
          aria-label={mensajes.acciones.cerrar}
          onClick={() => setAbierto(false)}
        >
          <X />
        </Button>
      </div>
      <ChatAsistente compacto className="min-h-0 flex-1" />
    </div>
  );
}
