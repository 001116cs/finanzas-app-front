'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { CamposMoneda } from '@/componentes/campos-moneda';
import { MONEDAS, OTRA, crearPerfil, resolverMoneda } from '@/lib/perfil';
import { mensajes } from '@/mensajes/es';

const ISO = /^[A-Z]{3}$/;

export function FormularioPerfil({
  monedaInicial,
  zonaInicial,
}: {
  monedaInicial?: string;
  zonaInicial?: string;
} = {}) {
  const router = useRouter();
  const auto = monedaInicial !== undefined && ISO.test(monedaInicial);
  const enLista = monedaInicial !== undefined && (MONEDAS as readonly string[]).includes(monedaInicial);
  const [moneda, setMoneda] = useState(auto ? (enLista ? monedaInicial : OTRA) : 'PEN');
  const [otra, setOtra] = useState(auto && !enLista ? monedaInicial : '');
  const [preparando, setPreparando] = useState(auto);
  const intentado = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!auto || intentado.current) return;
    intentado.current = true;
    let activo = true;
    crearPerfil(monedaInicial, zonaInicial)
      .then(() => {
        if (!activo) return;
        router.push('/');
        router.refresh();
      })
      .catch(() => {
        if (!activo) return;
        setError(mensajes.errores.generico);
        setPreparando(false);
      });
    return () => {
      activo = false;
    };
  }, [auto, monedaInicial, zonaInicial, router]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const codigo = resolverMoneda(moneda, otra);
    if (!codigo) return setError(mensajes.perfil.codigoIsoInvalido);
    setEnviando(true);
    try {
      await crearPerfil(codigo);
      router.push('/');
      router.refresh();
    } catch {
      setError(mensajes.errores.generico);
      setEnviando(false);
    }
  }

  if (preparando) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {mensajes.perfil.preparando}
      </p>
    );
  }

  return (
    <form onSubmit={enviar} className="grid gap-4">
      <CamposMoneda moneda={moneda} otra={otra} onMoneda={setMoneda} onOtra={setOtra} />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={enviando}>
        {enviando ? mensajes.perfil.guardando : mensajes.acciones.guardar}
      </Button>
    </form>
  );
}
