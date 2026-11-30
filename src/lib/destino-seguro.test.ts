import { describe, expect, it } from 'vitest';
import { destinoSeguro } from './destino-seguro';

describe('destinoSeguro', () => {
  it('acepta rutas internas', () => {
    expect(destinoSeguro('/')).toBe('/');
    expect(destinoSeguro('/nueva-contrasena')).toBe('/nueva-contrasena');
  });
  it.each([
    '//evil.com',
    'https://evil.com',
    '/\\evil.com',
    '/a://evil.com',
    'javascript:alert(1)',
    'nueva-contrasena',
    '',
    null,
  ])('rechaza %j', (valor) => {
    expect(destinoSeguro(valor)).toBe('/');
  });
});
