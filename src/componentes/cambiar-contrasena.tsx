'use client';

import { useState } from 'react';
import { FormularioNuevaContrasena } from '@/componentes/formulario-nueva-contrasena';
import { mensajes } from '@/mensajes/es';

export function CambiarContrasena() {
  const [version, setVersion] = useState(0);
  const [listo, setListo] = useState(false);

  return (
    <div className="grid gap-4">
      <FormularioNuevaContrasena
        key={version}
        textoBoton={mensajes.ajustes.cambiarContrasena}
        onListo={() => {
          setListo(true);
          setVersion((v) => v + 1);
        }}
      />
      {listo && (
        <p role="status" className="text-sm text-muted-foreground">
          {mensajes.ajustes.contrasenaActualizada}
        </p>
      )}
    </div>
  );
}
