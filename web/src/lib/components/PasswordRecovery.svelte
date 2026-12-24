<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { ApiError, api } from '#lib/api.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { recoveryTexts } from '#lib/recovery/texts.ts';
	import { dialogs } from '#lib/state/dialogs.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';

	/* «Забыли пароль?» внутри окна входа: почта → код из письма и новый пароль.
	   Заголовок рисует AuthModal: шаг у них общий */
	let { step = $bindable(), email = $bindable(), onback }: { step: 'email' | 'code'; email: string; onback: () => void } = $props();
	const i18n = useI18n();
	const { t } = i18n;
	const text = $derived(recoveryTexts[i18n.lang]);

	let form = $state<HTMLFormElement>();
	let code = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let busy = $state(false);
	let error = $state('');
	/* Сколько секунд ждать до повторного письма */
	let wait = $state(0);
	let timer: ReturnType<typeof setInterval> | undefined;
	onDestroy(() => clearInterval(timer));

	const explain = (ex: unknown) => {
		if (!(ex instanceof ApiError)) return t('error.generic');
		if (ex.status === 400) return text.wrongCode;
		if (ex.status === 502 || ex.status === 503) return text.notSent;
		return t(ex.key);
	};

	async function toCode() {
		step = 'code';
		error = '';
		await tick();
		document.getElementById('recovery-code')?.focus();
	}

	async function send() {
		if (busy) return;
		error = '';
		busy = true;
		try {
			await api('/api/auth/forgot', { method: 'POST', body: { email: email.trim(), lang: i18n.lang } });
			wait = 60;
			clearInterval(timer);
			timer = setInterval(() => --wait <= 0 && clearInterval(timer), 1000);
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
			await session.auth('reset', { email: email.trim(), code, password });
			dialogs.closeAuth();
			toast(text.done);
		} catch (ex) {
			error = explain(ex);
		} finally {
			busy = false;
		}
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		void (step === 'email' ? send() : save());
	}
</script>

<form class="auth-card__form" id="recovery-form" aria-labelledby="auth-title" aria-busy={busy} bind:this={form} onsubmit={submit}>
	{#if step === 'email'}
		<div class="auth-field">
			<label class="auth-field__label" for="recovery-email">{t('auth.emailLabel')}</label>
			<div class="auth-field__wrap">
				<svg class="auth-field__icon" aria-hidden="true"><use href="#i-mail" /></svg>
				<input class="auth-field__input" id="recovery-email" type="email" required autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="name@example.com" bind:value={email} />
			</div>
		</div>
	{:else}
		<!-- Менеджеру паролей: чей пароль сохранить -->
		<input type="email" autocomplete="username" value={email} readonly hidden />
		<div class="auth-field">
			<label class="auth-field__label" for="recovery-code">{text.code}</label>
			<div class="auth-field__wrap">
				<svg class="auth-field__icon" aria-hidden="true"><use href="#i-mail" /></svg>
				<!-- Код могли скопировать с пробелами: лишнее убирается при вводе -->
				<input class="auth-field__input auth-field__input--code" id="recovery-code" type="text" required inputmode="numeric" pattern="[0-9]{'{6}'}" autocomplete="one-time-code" enterkeyhint="next" placeholder="000000" bind:value={() => code, (typed) => (code = typed.replace(/\D/g, '').slice(0, 6))} />
			</div>
		</div>
		<div class="auth-field">
			<label class="auth-field__label" for="recovery-password">{text.password}</label>
			<div class="auth-field__wrap">
				<svg class="auth-field__icon" aria-hidden="true"><use href="#i-lock" /></svg>
				<input class="auth-field__input" id="recovery-password" type={showPassword ? 'text' : 'password'} required minlength="6" maxlength="128" autocomplete="new-password" enterkeyhint="go" placeholder="••••••••" bind:value={password} />
				<button class="auth-field__eye" type="button" aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')} onclick={() => (showPassword = !showPassword)}>
					<svg aria-hidden="true"><use href={showPassword ? '#i-eye-off' : '#i-eye'} /></svg>
				</button>
			</div>
		</div>
	{/if}

	<div class="auth-card__error" id="recovery-error" hidden={!error} role="alert">{error}</div>

	<button class={['auth-card__submit', busy && 'is-busy']} type="submit" id="recovery-submit" disabled={busy}>
		<span>{step === 'email' ? (busy ? text.sending : text.send) : busy ? text.saving : text.save}</span>
		<svg class="auth-card__submit-arrow" aria-hidden="true"><use href="#i-arrow-right" /></svg>
	</button>

	<div class="auth-links">
		{#if step === 'email'}
			<!-- Письмо открыли, а страница на телефоне перезагрузилась: второй код не нужен -->
			<button type="button" class="link-btn" id="recovery-have-code" onclick={() => form?.reportValidity() && toCode()}>{text.haveCode}</button>
		{:else}
			<button type="button" class="link-btn" id="recovery-again" disabled={busy || wait > 0} onclick={send}>{wait > 0 ? text.againIn.replace('{n}', String(wait)) : text.again}</button>
		{/if}
		<button type="button" class="link-btn" id="recovery-back" onclick={onback}>{text.back}</button>
	</div>
</form>
