import { NextResponse, type NextRequest } from 'next/server';
import { confirmarEnlace } from '@/lib/confirmar-enlace';
import { crearClienteSupabaseServidor } from '@/lib/supabase/servidor';

export async function GET(request: NextRequest) {
  const supabase = await crearClienteSupabaseServidor();
  const destino = await confirmarEnlace(request.nextUrl.searchParams, supabase.auth);
  return NextResponse.redirect(new URL(destino, request.url));
}
