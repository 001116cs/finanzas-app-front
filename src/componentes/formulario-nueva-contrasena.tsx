'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { mensajeDeErrorAuth } from '@/lib/errores-auth';
import { crearClienteSupabase } from '@/lib/supabase/cliente';
import { mensajes } from '@/mensajes/es';

export function FormularioNuevaContrasena({
  onListo,
  textoBoton,
}: {
  onListo: () => void;
  textoBoton?: string;
}) {
  const [contrasena, setContrasena] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (contrasena.length < 8) return setError(mensajes.auth.contrasenaCorta);
    if (contrasena !== repetida) return setError(mensajes.auth.contrasenasNoCoinciden);

    setEnviando(true);
    try {
      const { error: errorAuth } = await crearClienteSupabase().auth.updateUser({
        password: contrasena,
      });
      if (errorAuth) {
        setError(mensajeDeErrorAuth(errorAuth));
        setEnviando(false);
        return;
      }
    } catch (err) {
      setError(mensajeDeErrorAuth(err));
      setEnviando(false);
      return;
    }
    setEnviando(false);
    onListo();
  }

  return (
    <form onSubmit={enviar} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="contrasena-nueva">{mensajes.auth.contrasenaNueva}</Label>
        <Input id="contrasena-nueva" type="password" autoComplete="new-password" required value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="contrasena-repetida">{mensajes.auth.repetirContrasena}</Label>
        <Input id="contrasena-repetida" type="password" autoComplete="new-password" required value={repetida} onChange={(e) => setRepetida(e.target.value)} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={enviando}>
        {enviando ? mensajes.auth.guardando : (textoBoton ?? mensajes.auth.guardarContrasena)}
      </Button>
    </form>
  );
}
