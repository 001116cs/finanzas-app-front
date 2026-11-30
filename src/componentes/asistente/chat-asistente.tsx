'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  borrarConversacion,
  listarMensajes,
  preguntar,
  type MensajeAsistente,
} from '@/lib/api/asistente';
import { obtenerUsoIa, type UsoIa } from '@/lib/api/boletas';
import { ErrorApi } from '@/lib/api/cliente';
import { mensajeDeError, useApi } from '@/lib/api/usar-api';
import { cn } from '@/lib/utils';
import { TextoFormateado } from './texto-formateado';
import { mensajes } from '@/mensajes/es';

const MAX_PREGUNTA = 1000;
const ID_OPTIMISTA = 'optimista';

function textoDeError(e: unknown): string {
  if (e instanceof ErrorApi) {
    if (e.codigo === 'LIMITE_GLOBAL_IA') return mensajes.asistente.limiteGlobal;
    if (e.codigo === 'IA_NO_DISPONIBLE') return mensajes.asistente.iaNoDisponible;
  }
  return mensajeDeError(e);
}

function avisoDeLimite(uso: UsoIa | null): string | null {
  if (!uso) return null;
  if (uso.globalAgotado) return mensajes.asistente.limiteGlobal;
  if (uso.preguntas.usadas >= uso.preguntas.limite) return mensajes.errores.LIMITE_PREGUNTAS;
  return null;
}

export function ChatAsistente({
  className,
  compacto = false,
}: {
  className?: string;
  compacto?: boolean;
}) {
  const api = useApi();
  const [lista, setLista] = useState<MensajeAsistente[]>([]);
  const [uso, setUso] = useState<UsoIa | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  // `version` cambia tras cada envío para volver a consultar el uso.
  const [version, setVersion] = useState(0);
  const final = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let activo = true;
    listarMensajes(api)
      .then((m) => {
        if (activo) setLista(m);
      })
      .catch((e) => {
        if (activo) setError(mensajeDeError(e));
      });
    return () => {
      activo = false;
    };
  }, [api]);

  useEffect(() => {
    let activo = true;
    obtenerUsoIa(api)
      .then((u) => {
        if (activo) setUso(u);
      })
      .catch(() => {
        // El contador es informativo: si falla, el servidor sigue aplicando el límite.
      });
    return () => {
      activo = false;
    };
  }, [api, version]);

  useEffect(() => {
    final.current?.scrollIntoView?.({ block: 'end' });
  }, [lista, enviando]);

  const aviso = avisoDeLimite(uso);
  const vacio = texto.trim() === '';
  const deshabilitado = vacio || enviando || aviso !== null;

  async function enviar() {
    const pregunta = texto.trim();
    if (!pregunta || enviando || aviso !== null) return;
    setError(null);
    setTexto('');
    setEnviando(true);
    setLista((l) => [
      ...l,
      { id: ID_OPTIMISTA, rol: 'user', contenido: pregunta, createdAt: new Date().toISOString() },
    ]);
    try {
      const r = await preguntar(api, pregunta);
      setLista((l) => [...l.filter((m) => m.id !== ID_OPTIMISTA), r.pregunta, r.respuesta]);
    } catch (e) {
      setLista((l) => l.filter((m) => m.id !== ID_OPTIMISTA));
      setTexto(pregunta);
      setError(textoDeError(e));
    } finally {
      setEnviando(false);
      setVersion((v) => v + 1);
    }
  }

  function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    void enviar();
  }

  function alTeclear(evento: KeyboardEvent<HTMLTextAreaElement>) {
    if (evento.key === 'Enter' && !evento.shiftKey && !evento.nativeEvent.isComposing) {
      evento.preventDefault();
      void enviar();
    }
  }

  async function borrar() {
    setBorrando(true);
    setError(null);
    try {
      await borrarConversacion(api);
      setLista([]);
      setConfirmando(false);
    } catch (e) {
      setConfirmando(false);
      setError(mensajeDeError(e));
    } finally {
      setBorrando(false);
    }
  }

  return (
    <div className={cn('flex min-h-0 flex-col gap-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {uso ? mensajes.asistente.contador(uso.preguntas.usadas, uso.preguntas.limite) : ''}
        </p>
        {lista.length > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmando(true)}>
            {mensajes.asistente.nuevaConversacion}
          </Button>
        )}
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-label={mensajes.asistente.conversacion}
        className="min-h-0 flex-1 overflow-y-auto rounded-md border p-3"
      >
        {lista.length === 0 && !enviando ? (
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">{mensajes.asistente.vacio}</p>
            <div className="flex flex-wrap gap-2">
              {mensajes.asistente.ejemplos.map((ejemplo) => (
                <Button
                  key={ejemplo}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-auto whitespace-normal py-1.5 text-left"
                  onClick={() => setTexto(ejemplo)}
                >
                  {ejemplo}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <ul className="grid gap-2">
            {lista.map((m) => (
              <li
                key={m.id}
                className={cn(
                  'max-w-[85%] break-words rounded-lg px-3 py-2 text-sm',
                  compacto && 'max-w-[92%] px-2.5 py-1.5',
                  m.rol === 'user'
                    ? 'ml-auto whitespace-pre-wrap bg-primary text-primary-foreground'
                    : 'mr-auto bg-muted text-foreground',
                )}
              >
                {m.rol === 'assistant' ? <TextoFormateado texto={m.contenido} /> : m.contenido}
              </li>
            ))}
          </ul>
        )}
        {enviando && (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            {mensajes.asistente.pensando}
          </p>
        )}
        <div ref={final} />
      </div>

      {aviso && <p className="text-sm text-muted-foreground">{aviso}</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <form onSubmit={alEnviar} className="flex items-end gap-2">
        <textarea
          aria-label={mensajes.asistente.campo}
          placeholder={mensajes.asistente.placeholder}
          value={texto}
          maxLength={MAX_PREGUNTA}
          rows={compacto ? 1 : 2}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={alTeclear}
          className="min-h-9 flex-1 resize-none rounded-md border bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
        />
        <Button type="submit" disabled={deshabilitado}>
          {mensajes.asistente.enviar}
        </Button>
      </form>

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{mensajes.asistente.nuevaConversacion}</AlertDialogTitle>
            <AlertDialogDescription>{mensajes.asistente.confirmarBorrar}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{mensajes.asistente.cancelar}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={borrando} onClick={() => void borrar()}>
              {mensajes.asistente.confirmar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
