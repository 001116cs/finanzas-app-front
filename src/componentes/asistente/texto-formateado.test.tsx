import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TextoFormateado } from './texto-formateado';

describe('TextoFormateado', () => {
  it('convierte **texto** en negrita sin mostrar los asteriscos', () => {
    const { container } = render(
      <TextoFormateado texto="El mayor gasto está en **Sin categoría**, con S/ 604.10." />,
    );
    expect(screen.getByText('Sin categoría').tagName).toBe('STRONG');
    expect(container.textContent).toBe('El mayor gasto está en Sin categoría, con S/ 604.10.');
  });

  it('separa párrafos por líneas en blanco y conserva los saltos de línea simples', () => {
    const { container } = render(<TextoFormateado texto={'Uno\ndos\n\nTres'} />);
    const parrafos = container.querySelectorAll('p');
    expect(parrafos).toHaveLength(2);
    expect(parrafos[0].querySelector('br')).not.toBeNull();
    expect(parrafos[1].textContent).toBe('Tres');
  });

  it('convierte líneas que empiezan con "- " o "* " en una lista', () => {
    render(<TextoFormateado texto={'Gastos:\n- **Comida**: S/ 25.00\n* Ocio: S/ 12.90'} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toBe('Comida: S/ 25.00');
    expect(items[0].querySelector('strong')?.textContent).toBe('Comida');
    expect(items[1].textContent).toBe('Ocio: S/ 12.90');
  });

  it('no interpreta HTML: lo muestra como texto literal', () => {
    const { container } = render(<TextoFormateado texto={'<b>hola</b> **<img src=x onerror=alert(1)>**'} />);
    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<b>hola</b>');
    expect(container.querySelector('strong')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('deja tal cual los asteriscos sin cerrar', () => {
    const { container } = render(<TextoFormateado texto="Precio **sin cerrar" />);
    expect(container.textContent).toBe('Precio **sin cerrar');
    expect(container.querySelector('strong')).toBeNull();
  });
});
