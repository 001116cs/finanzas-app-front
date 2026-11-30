'use client';

import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FormularioNuevaContrasena } from '@/componentes/formulario-nueva-contrasena';
import { mensajes } from '@/mensajes/es';

export default function NuevaContrasena() {
  const router = useRouter();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{mensajes.auth.tituloNuevaContrasena}</CardTitle>
      </CardHeader>
      <CardContent>
        <FormularioNuevaContrasena
          onListo={() => {
            router.push('/');
            router.refresh();
          }}
        />
      </CardContent>
    </Card>
  );
}
