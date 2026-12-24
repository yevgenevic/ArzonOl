<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { ApiError, api } from '#lib/api.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { mailTexts } from '#lib/mail-code/texts.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* Шаги с письмом внутри окна входа. Регистрация: confirm — код из письма.
	   «Забыли пароль?»: email — почта, потом code — код и новый пароль.
	   Заголовок рисует AuthModal: шаг у них общий */
	type Props = { step: 'confirm' | 'email' | 'code'; email: string; signup: () => Record<string, string>; onback: () => void };
	let { step = $bindable(), email = $bindable(), signup, onback }: Props = $props();
	const i18n = useI18n();
	const { t } = i18n;
	const text = $derived(mailTexts[i18n.lang]);

	let form = $state<HTMLFormElement>();
	let code = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let busy = $state(false);
	let error = $state('');
	/* Сколько секунд ждать до повторного письма */
	let wait = $state(0);
	let timer: ReturnType<typeof setInterval> | undefined;
	function pause() {
		wait = 60;
		clearInterval(timer);
		timer = setInterval(() => --wait <= 0 && clearInterval(timer), 1000);
	}
	// Код регистрации окно уже отправило
	onMount(() => {
		if (step === 'confirm') pause();
	});
	onDestroy(() => clearInterval(timer));

	const explain = (ex: unknown) => {
		if (!(ex instanceof ApiError)) return t('error.generic');
		if (ex.status === 400) return text.wrongCode;
		if (ex.status === 502 || ex.status === 503) return text.notSent;
		return t(ex.key);
	};

	async function toCode() {
		if (step === 'email') step = 'code';
		error = '';
		await tick();
		document.getElementById('mail-code')?.focus();
	}

	async function send() {
		if (busy) return;
		error = '';
		busy = true;
		try {
			if (step === 'confirm') await session.auth('register', signup());
			else await api('/api/auth/forgot', { method: 'POST', body: { email: email.trim(), lang: i18n.lang } });
			pause();
			await toCode();
		} catch (ex) {
			error = explain(ex);
		} finally {
			busy = false;
		}
	}

	async function save() {
		if (busy) return;
		error = '';
		busy = true;
		try {
			const joining = step === 'confirm';
			await (joining ? session.auth('register', { ...signup(), code }) : session.auth('reset', { email: email.trim(), code, password }));
			dialogs.closeAuth();
			toast(joining ? t('auth.registered') : text.done);
		} catch (ex) {
			error = explain(ex);
		} finally {
			busy = false;
		}
	}

	const label = $derived.by(() => {
		if (step === 'email') return busy ? text.sending : text.send;
		if (step === 'confirm') return busy ? text.confirming : text.confirm;
		return busy ? text.saving : text.save;
	});

	function submit(e: SubmitEvent) {
		e.preventDefault();
		void (step === 'email' ? send() : save());
	}
</script>

<form class="auth-card__form" id="mail-form" aria-labelledby="auth-title" aria-busy={busy} bind:this={form} onsubmit={submit}>
	{#if step === 'email'}
		<div class="auth-field">
			<label class="auth-field__label" for="mail-email">{t('auth.emailLabel')}</label>
			<div class="auth-field__wrap">
				<svg class="auth-field__icon" aria-hidden="true"><use href="#i-mail" /></svg>
				<input class="auth-field__input" id="mail-email" type="email" required autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="name@example.com" bind:value={email} />
			</div>
		</div>
	{:else}
		<!-- Менеджеру паролей: чей пароль сохранить -->
		<input type="email" autocomplete="username" value={email} readonly hidden />
		<div class="auth-field">
			<label class="auth-field__label" for="mail-code">{text.code}</label>
			<div class="auth-field__wrap">
				<svg class="auth-field__icon" aria-hidden="true"><use href="#i-mail" /></svg>
				<!-- Код могли скопировать с пробелами: лишнее убирается при вводе -->
				<input class="auth-field__input auth-field__input--code" id="mail-code" type="text" required inputmode="numeric" pattern="[0-9]{'{6}'}" autocomplete="one-time-code" enterkeyhint={step === 'confirm' ? 'go' : 'next'} placeholder="000000" bind:value={() => code, (typed) => (code = typed.replace(/\D/g, '').slice(0, 6))} />
			</div>
		</div>
		{#if step === 'code'}
			<div class="auth-field">
				<label class="auth-field__label" for="mail-password">{text.password}</label>
				<div class="auth-field__wrap">
					<svg class="auth-field__icon" aria-hidden="true"><use href="#i-lock" /></svg>
					<input class="auth-field__input" id="mail-password" type={showPassword ? 'text' : 'password'} required minlength="6" maxlength="128" autocomplete="new-password" enterkeyhint="go" placeholder="••••••••" bind:value={password} />
					<button class="auth-field__eye" type="button" aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')} onclick={() => (showPassword = !showPassword)}>
						<svg aria-hidden="true"><use href={showPassword ? '#i-eye-off' : '#i-eye'} /></svg>
					</button>
				</div>
			</div>
		{/if}
	{/if}

	<div class="auth-card__error" id="mail-error" hidden={!error} role="alert">{error}</div>

	<button class={['auth-card__submit', busy && 'is-busy']} type="submit" id="mail-submit" disabled={busy}>
		<span>{label}</span>
		<svg class="auth-card__submit-arrow" aria-hidden="true"><use href="#i-arrow-right" /></svg>
	</button>

	<div class="auth-links">
		{#if step === 'email'}
			<!-- Письмо открыли, а страница на телефоне перезагрузилась: второй код не нужен -->
			<button type="button" class="link-btn" id="mail-have-code" onclick={() => form?.reportValidity() && toCode()}>{text.haveCode}</button>
		{:else}
			<button type="button" class="link-btn" id="mail-again" disabled={busy || wait > 0} onclick={send}>{wait > 0 ? text.againIn.replace('{n}', String(wait)) : text.again}</button>
		{/if}
		<button type="button" class="link-btn" id="mail-back" onclick={onback}>{step === 'confirm' ? text.change : text.back}</button>
	</div>
</form>
