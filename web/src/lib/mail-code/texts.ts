import type { Lang } from '#lib/i18n/index.ts';

/* Тексты регистрации с кодом и «Забыли пароль?» грузятся вместе с окном входа, а не с каждой страницей */
const ru = {
	link: 'Забыли пароль?',
	title: 'Новый пароль',
	emailSub: 'Пришлём код на почту, с которой вы регистрировались',
	send: 'Получить код',
	sending: 'Отправляем…',
	haveCode: 'У меня уже есть код',
	codeSub: 'Если аккаунт {email} есть, код уже в письме. Он действует 15 минут. Письма нет — загляните в «Спам».',
	code: 'Код из письма',
	password: 'Новый пароль (минимум 6 символов)',
	save: 'Сохранить и войти',
	saving: 'Сохраняем…',
	again: 'Отправить ещё раз',
	againIn: 'Отправить ещё раз через {n} с',
	back: 'Вернуться ко входу',
	done: 'Пароль изменён, вы вошли',
	confirmTitle: 'Подтвердите почту',
	confirmSub: 'Мы отправили код на {email}. Он действует 15 минут. Письма нет — загляните в «Спам».',
	confirm: 'Подтвердить',
	confirming: 'Проверяем…',
	change: 'Изменить почту',
	wrongCode: 'Код не подошёл или устарел. Проверьте цифры или запросите новый',
	notSent: 'Письмо не отправилось. Попробуйте чуть позже'
};

const uz: typeof ru = {
	link: 'Parolni unutdingizmi?',
	title: 'Yangi parol',
	emailSub: 'Ro‘yxatdan o‘tgan emailingizga kod yuboramiz',
	send: 'Kod olish',
	sending: 'Yuborilmoqda…',
	haveCode: 'Menda kod bor',
	codeSub: '{email} akkaunti mavjud bo‘lsa, kod xatda. U 15 daqiqa amal qiladi. Xat kelmasa, «Spam»ni tekshiring.',
	code: 'Xatdagi kod',
	password: 'Yangi parol (kamida 6 belgi)',
	save: 'Saqlash va kirish',
	saving: 'Saqlanmoqda…',
	again: 'Yana yuborish',
	againIn: '{n} soniyadan keyin yana yuborish',
	back: 'Kirishga qaytish',
	done: 'Parol o‘zgardi, tizimga kirdingiz',
	confirmTitle: 'Emailni tasdiqlang',
	confirmSub: '{email} manziliga kod yubordik. U 15 daqiqa amal qiladi. Xat kelmasa, «Spam»ni tekshiring.',
	confirm: 'Tasdiqlash',
	confirming: 'Tekshirilmoqda…',
	change: 'Emailni o‘zgartirish',
	wrongCode: 'Kod mos kelmadi yoki eskirgan. Raqamlarni tekshiring yoki yangi kod so‘rang',
	notSent: 'Xat yuborilmadi. Birozdan keyin urinib ko‘ring'
};

const en: typeof ru = {
	link: 'Forgot your password?',
	title: 'New password',
	emailSub: 'We’ll send a code to the email you signed up with',
	send: 'Get a code',
	sending: 'Sending…',
	haveCode: 'I already have a code',
	codeSub: 'If there is an account for {email}, the code is in your inbox. It works for 15 minutes. No email? Check your spam folder.',
	code: 'Code from the email',
	password: 'New password (at least 6 characters)',
	save: 'Save and log in',
	saving: 'Saving…',
	again: 'Send again',
	againIn: 'Send again in {n} s',
	back: 'Back to log in',
	done: 'Password changed, you’re logged in',
	confirmTitle: 'Confirm your email',
	confirmSub: 'We sent a code to {email}. It works for 15 minutes. No email? Check your spam folder.',
	confirm: 'Confirm',
	confirming: 'Checking…',
	change: 'Change email',
	wrongCode: 'The code is wrong or has expired. Check the digits or ask for a new one',
	notSent: 'The email wasn’t sent. Try again a little later'
};

export const mailTexts = { ru, uz, en } satisfies Record<Lang, typeof ru>;
