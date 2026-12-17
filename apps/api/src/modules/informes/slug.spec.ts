import { armarSlug, slugLibre } from './slug';

describe('armarSlug', () => {
  it('saca acentos, signos y espacios', () => {
    expect(armarSlug('¿Qué pasa con el dólar?')).toBe('que-pasa-con-el-dolar');
    expect(armarSlug('  Inflación   de  noviembre: 2,4%  ')).toBe('inflacion-de-noviembre-2-4');
    expect(armarSlug('Año ñandú')).toBe('ano-nandu');
  });

  it('corta en 80 caracteres sin guion al final', () => {
    const s = armarSlug(`${'a'.repeat(79)} bbb`);
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s.endsWith('-')).toBe(false);
  });

  it('sin letras ni números queda "informe"', () => {
    expect(armarSlug('¿¿??')).toBe('informe');
  });
});

describe('slugLibre', () => {
  it('suma un número si ya existe', () => {
    expect(slugLibre('dolar', new Set())).toBe('dolar');
    expect(slugLibre('dolar', new Set(['dolar']))).toBe('dolar-2');
    expect(slugLibre('dolar', new Set(['dolar', 'dolar-2']))).toBe('dolar-3');
  });
});
