import { Fragment, type ReactNode } from 'react';

/**
 * Formato mínimo para las respuestas del asistente: **negrita**, listas con "- " o "* "
 * y párrafos. Construye elementos de React a partir del texto (nunca HTML), así que
 * cualquier etiqueta que venga en el texto se muestra literal.
 */

const LISTA = /^\s*[-*•]\s+/;

/** `**texto**` → <strong>; los asteriscos sin cerrar se dejan como están. */
function enLinea(texto: string): ReactNode[] {
  const partes = texto.split(/(\*\*[^*\n]+?\*\*)/g);
  return partes.map((p, i) =>
    p.length > 4 && p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p,
  );
}

function conSaltos(lineas: string[]): ReactNode[] {
  return lineas.map((l, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {enLinea(l)}
    </Fragment>
  ));
}

export function TextoFormateado({ texto }: { texto: string }) {
  const bloques = texto.split(/\n\s*\n/);
  return (
    <div className="grid gap-2">
      {bloques.map((bloque, b) => {
        const lineas = bloque.split('\n');
        const items = lineas.filter((l) => LISTA.test(l));
        const resto = lineas.filter((l) => !LISTA.test(l) && l.trim() !== '');
        return (
          <Fragment key={b}>
            {resto.length > 0 && <p>{conSaltos(resto)}</p>}
            {items.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-5">
                {items.map((l, i) => (
                  <li key={i}>{enLinea(l.replace(LISTA, ''))}</li>
                ))}
              </ul>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
