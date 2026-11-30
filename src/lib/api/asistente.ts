import type { crearClienteApi } from './cliente';
import type { components } from './esquema';

type ClienteApi = ReturnType<typeof crearClienteApi>;

export type MensajeAsistente = components['schemas']['MensajeRespuesta'];
export type RespuestaPregunta = components['schemas']['RespuestaPregunta'];

export async function listarMensajes(api: ClienteApi): Promise<MensajeAsistente[]> {
  const { data } = await api.GET('/asistente/mensajes');
  return data as MensajeAsistente[];
}

export async function preguntar(api: ClienteApi, pregunta: string): Promise<RespuestaPregunta> {
  const { data } = await api.POST('/asistente/preguntas', { body: { pregunta } });
  return data as RespuestaPregunta;
}

export async function borrarConversacion(api: ClienteApi): Promise<void> {
  await api.DELETE('/asistente/mensajes');
}
