import type { Lang } from '../i18n/index.ts';

/* Блок-ссылка на калькулятор: на главной и в разделе стройматериалов. Тексты самой
   страницы лежат отдельно (texts.ts), чтобы не грузиться вместе со ссылкой */
export const promo: Record<Lang, { title: string; text: string; button: string }> = {
	ru: { title: 'Сколько материалов нужно на комнату?', text: 'Введите размеры. Посчитаем ламинат, плитку, обои и краску и покажем, где дешевле', button: 'Посчитать' },
	uz: { title: 'Xonaga qancha material kerak?', text: 'O‘lchamlarni kiriting. Laminat, koshin, oboy va bo‘yoqni hisoblab, qayerda arzonligini ko‘rsatamiz', button: 'Hisoblash' },
	en: { title: 'How much material does a room need?', text: 'Enter the size. We will count laminate, tiles, wallpaper and paint and show where it costs less', button: 'Calculate' }
};
