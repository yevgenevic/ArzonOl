/* Контакты сервиса для подвала. Пустая строка — строки на сайте нет;
   пока пусто всё, нет и самой колонки «Контакты» */
export interface Contacts {
	/* В международном виде: +998 … */
	phone: string;
	/* Имя без @ */
	telegram: string;
	email: string;
}

export const CONTACTS: Contacts = { phone: '', telegram: '', email: '' };

export function contactLinks({ phone, telegram, email }: Contacts): { href: string; text: string }[] {
	const name = telegram.trim().replace(/^@/, '');
	return [
		phone.trim() && { href: `tel:${phone.replace(/[^\d+]/g, '')}`, text: phone.trim() },
		name && { href: `https://t.me/${name}`, text: `Telegram: @${name}` },
		email.trim() && { href: `mailto:${email.trim()}`, text: email.trim() }
	].filter((link) => !!link);
}
