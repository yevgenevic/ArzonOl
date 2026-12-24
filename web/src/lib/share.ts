import { toast } from './state/toast.svelte.ts';

/* С телефона — в мессенджер, с компьютера — ссылка в буфер обмена */
export async function shareLink(path: string, title: string, copied: string): Promise<void> {
	const url = location.origin + path;
	if (navigator.share && matchMedia('(pointer: coarse)').matches) {
		await navigator.share({ title, url }).catch(() => {}); // передумал делиться
		return;
	}
	try {
		await navigator.clipboard.writeText(url);
		toast(copied);
	} catch {
		toast(url); // буфер закрыт настройками браузера: пусть скопируют сами
	}
}
