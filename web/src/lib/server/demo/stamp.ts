import panel from './panel.json';

// Время в снимке постоянное. Сдвигаем так, чтобы «2 часа назад» оставалось двумя часами
export const stamp = (value: string, now: number) =>
	new Date(now - (Date.parse(`${panel.now.replace(' ', 'T')}Z`) - Date.parse(`${value.replace(' ', 'T')}Z`))).toISOString().slice(0, 19).replace('T', ' ');
