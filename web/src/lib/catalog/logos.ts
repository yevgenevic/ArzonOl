/* Логотипы компаний лежат в static/logos: `<id>.webp` — квадратный значок магазина,
   `<id>-word.webp` — вывеска 122×42 на прозрачном фоне. Площадку без значка
   рисуем буквой на её цвете: её могли только что завести в админке */
const SHOPS = new Set(['uzum', 'olcha', 'texnomart', 'mediapark', 'asaxiy', 'idea', 'elmakon', 'zoodmall']);

export const shopIcon = (id: string): string | null => (SHOPS.has(id) ? `/logos/${id}.webp` : null);
export const wordmark = (id: string): string => `/logos/${id}-word.webp`;
