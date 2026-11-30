import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChatAsistente } from '@/componentes/asistente/chat-asistente';
import { mensajes } from '@/mensajes/es';

export default function Asistente() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{mensajes.asistente.titulo}</CardTitle>
        <p className="text-sm text-muted-foreground">{mensajes.asistente.descripcion}</p>
      </CardHeader>
      <CardContent>
        <ChatAsistente className="h-[calc(100dvh-17rem)] min-h-80" />
      </CardContent>
    </Card>
  );
}
