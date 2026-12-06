import { pageCount, pageWindow, paginate } from './paginate';

describe('pagination', () => {
  const items = Array.from({ length: 12 }, (_, i) => i + 1);

  it('calcule le nombre de pages (au moins 1)', () => {
    expect(pageCount(0, 5)).toBe(1);
    expect(pageCount(5, 5)).toBe(1);
    expect(pageCount(6, 5)).toBe(2);
  });

  it('découpe la liste en pages', () => {
    expect(paginate(items, 1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(paginate(items, 3, 5)).toEqual([11, 12]);
  });

  it('ramène une page trop grande à la dernière page', () => {
    expect(paginate(items, 9, 5)).toEqual([11, 12]);
    expect(paginate(items, 0, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(paginate([], 4, 5)).toEqual([]);
  });

  it('affiche des points de suspension quand il y a beaucoup de pages', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(1, 10)).toEqual([1, 2, null, 10]);
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pageWindow(10, 10)).toEqual([1, null, 9, 10]);
  });
});
