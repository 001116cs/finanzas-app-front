'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { mensajeDeErrorAuth } from '@/lib/errores-auth';
import { crearClienteSupabase } from '@/lib/supabase/cliente';
import { mensajes } from '@/mensajes/es';

export default function Recuperar() {
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const { error: errorAuth } = await crearClienteSupabase().auth.resetPasswordForEmail(
        correo,
        { redirectTo: `${window.location.origin}/auth/confirmar?next=/nueva-contrasena` },
      );
      // Respuesta neutra: no revelar si la cuenta existe. Sólo se muestran fallos de red.
      if (errorAuth && mensajeDeErrorAuth(errorAuth) === mensajes.errores.red) {
        setError(mensajes.errores.red);
      } else if (errorAuth?.code === 'over_email_send_rate_limit') {
        setError(mensajeDeErrorAuth(errorAuth));
      } else {
        setEnviado(true);
      }
    } catch (err) {
      setError(mensajeDeErrorAuth(err));
    }
    setEnviando(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{mensajes.auth.tituloRecuperar}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {enviado ? (
          <p role="status" className="text-sm">
            {mensajes.auth.recuperarEnviado}
          </p>
        ) : (
          <form onSubmit={enviar} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="correo">{mensajes.auth.correo}</Label>
              <Input id="correo" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={enviando}>
              {enviando ? mensajes.auth.enviando : mensajes.auth.enviarEnlace}
            </Button>
          </form>
        )}
        <Link href="/login" className="text-sm underline">
          {mensajes.auth.volverAIniciarSesion}
        </Link>
      </CardContent>
    </Card>
  );
}
