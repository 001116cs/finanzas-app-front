import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormularioPerfil } from '@/componentes/formulario-perfil';
import { crearClienteSupabaseServidor } from '@/lib/supabase/servidor';
import { mensajes } from '@/mensajes/es';

function texto(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

export default async function CompletarPerfil() {
  const supabase = await crearClienteSupabaseServidor();
  const { data } = await supabase.auth.getUser();
  const meta = data.user?.user_metadata;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{mensajes.perfil.titulo}</CardTitle>
        <CardDescription>{mensajes.perfil.descripcion}</CardDescription>
      </CardHeader>
      <CardContent>
        <FormularioPerfil
          monedaInicial={texto(meta?.moneda)}
          zonaInicial={texto(meta?.zona_horaria)}
        />
      </CardContent>
    </Card>
  );
}
