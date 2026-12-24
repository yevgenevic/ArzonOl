<script lang="ts">
	import { tick } from 'svelte';
	import { ApiError } from '#lib/api.ts';
	import { useCatalog } from '#lib/catalog/context.svelte.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import { createOverlay } from '#lib/overlay.svelte.ts';
	import { mailTexts } from '#lib/mail-code/texts.ts';
	import { dialogs, type AuthMode } from '#lib/state/dialogs.svelte.ts';
	import { region } from '#lib/state/region.svelte.ts';
	import { session } from '#lib/state/session.svelte.ts';
	import { toast } from '#lib/state/toast.svelte.ts';
	import MailCode from './MailCode.svelte';

	/* Окно входа и регистрации — #auth-modal и setAuthMode/submitAuth старой витрины */
	const i18n = useI18n();
	const { t } = i18n;
	/* Демо без сервера: регистрироваться негде, поэтому вместо формы одна кнопка */
	const { standalone, passwordReset } = useCatalog().refs;
	const demo = Boolean(standalone);
	const mail = $derived(mailTexts[i18n.lang]);
	const overlay = createOverlay({ lockScroll: true, onEscape: () => dialogs.closeAuth() });

	let node = $state<HTMLElement>();
	let mode = $state<AuthMode>('register');
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let busy = $state(false);
	let error = $state('');
	/* Шаг с письмом: confirm — код при регистрации, email и code — «Забыли пароль?»;
	   null — обычные вход и регистрация */
	let step = $state<'confirm' | 'email' | 'code' | null>(null);

	$effect(() => {
		if (!node) return;
		overlay.attach(node);
		const wanted = dialogs.auth;
		if (wanted) {
			mode = wanted;
			// open ещё true, пока окно уходит; открыть заново нужно и тогда
			if (!overlay.active) {
				// Каждое открытие — с чистой формой
				name = email = password = error = '';
				showPassword = false;
				step = null;
				const { trigger, byPointer } = dialogs.takeOpener();
				overlay.show(trigger, byPointer);
			}
		} else {
			overlay.hide();
		}
	});

	const isReg = $derived(mode === 'register');

	/* Вкладки и ссылка-переключатель меняют режим, не переоткрывая окно:
	   введённая почта остаётся */
	async function switchTo(next: AuthMode, focusTab = false) {
		dialogs.setAuthMode(next);
		error = '';
		if (focusTab) {
			await tick();
			document.getElementById(`tab-auth-${next}`)?.focus();
		}
	}

	async function go(to: typeof step) {
		step = to;
		error = '';
		await tick();
		document.getElementById(to === 'confirm' ? 'mail-code' : to ? 'mail-email' : 'auth-email')?.focus();
	}

	const signup = () => ({ email: email.trim(), password, lang: i18n.lang, region: region.id, name: name.trim() });

	function tabKeys(e: KeyboardEvent) {
		const to = ({ ArrowRight: 1, ArrowLeft: -1, Home: 0, End: 1 } as Record<string, number>)[e.key];
		if (to === undefined) return;
		e.preventDefault();
		const order: AuthMode[] = ['login', 'register'];
		const next = e.key === 'Home' ? 'login' : e.key === 'End' ? 'register' : order[(order.indexOf(mode) + to + 2) % 2];
		void switchTo(next, true);
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		error = '';
		busy = true;
		try {
			const done = demo
				? await session.auth('login', { lang: i18n.lang, region: region.id })
				: await session.auth(mode, isReg ? signup() : { email: email.trim(), password });
			if (!done) return void go('confirm');
			dialogs.closeAuth();
			toast(t(isReg && !demo ? 'auth.registered' : 'auth.loggedIn'));
		} catch (ex) {
			const status = ex instanceof ApiError ? ex.status : 0;
			error = isReg && status === 502 ? mail.notSent : t(ex instanceof ApiError ? ex.key : 'error.generic');
		} finally {
			busy = false;
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (клавиатура: Esc закрывает окно в overlay.svelte.ts) -->
<div class="overlay overlay--auth" id="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" tabindex="-1" hidden bind:this={node} onclick={(e) => e.target === node && dialogs.closeAuth()}>
	<div class="auth-card">
		<button class="auth-card__close" type="button" data-close-auth aria-label={t('sheet.close')} title={t('sheet.close')} onclick={() => dialogs.closeAuth()}>
			<svg aria-hidden="true"><use href="#i-close" /></svg>
		</button>

		<div class="auth-card__head">
			<div class="auth-card__brand">
				<img src="/logo-turquoise.webp" alt="ArzonOL" class="auth-card__logo-img" />
				<span class="auth-card__brand-name">Arzon<span class="brand-green">OL</span></span>
			</div>
			<h2 class="auth-card__title" id="auth-title">{step ? (step === 'confirm' ? mail.confirmTitle : mail.title) : t(demo ? 'auth.demoTitle' : isReg ? 'auth.registerTitle' : 'auth.loginTitle')}</h2>
			<p class="auth-card__subtitle" id="auth-subtitle">{step === 'email' ? mail.emailSub : step ? (step === 'confirm' ? mail.confirmSub : mail.codeSub).replace('{email}', () => email.trim()) : t(demo ? 'auth.demoSub' : isReg ? 'auth.registerSub' : 'auth.loginSub')}</p>
		</div>

		{#if demo}
			<form class="auth-card__form" id="auth-form" aria-busy={busy} onsubmit={submit}>
				<div class="auth-card__error" id="auth-error" hidden={!error} role="alert">{error}</div>
				<button class={['auth-card__submit', busy && 'is-busy']} type="submit" id="auth-submit" disabled={busy}>
					<span id="auth-submit-label">{t(busy ? 'auth.busyLogin' : 'auth.demoEnter')}</span>
					<svg class="auth-card__submit-arrow" aria-hidden="true"><use href="#i-arrow-right" /></svg>
				</button>
				<!-- Входить не нужно: панель в демо открыта всем и только для просмотра -->
				<a class="auth-card__admin" href="/admin?lang={i18n.lang}#analytics" data-sveltekit-reload>{t('auth.demoAdmin')}</a>
				<div class="auth-card__security">
					<svg aria-hidden="true"><use href="#i-shield" /></svg>
					<span>{t('auth.demoNote')}</span>
				</div>
			</form>
		{:else if step}
			<MailCode bind:step bind:email {signup} onback={() => go(null)} />
		{:else}
		<!-- Плашка активной вкладки (.auth-tabs::before) едет к выбранной -->
		<div class="auth-tabs" role="tablist" data-mode={mode} aria-label={t('auth.modeAria')} tabindex="-1" onkeydown={tabKeys}>
			<button class={['auth-tab', !isReg && 'is-active']} type="button" role="tab" id="tab-auth-login" data-auth="login" aria-selected={!isReg} aria-controls="auth-form" tabindex={isReg ? -1 : 0} onclick={() => switchTo('login')}>{t('auth.login')}</button>
			<button class={['auth-tab', isReg && 'is-active']} type="button" role="tab" id="tab-auth-register" data-auth="register" aria-selected={isReg} aria-controls="auth-form" tabindex={isReg ? 0 : -1} onclick={() => switchTo('register')}>{t('auth.register')}</button>
		</div>

		<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role (разметка старой витрины: форма — панель вкладок) -->
		<form class="auth-card__form" id="auth-form" autocomplete="on" role="tabpanel" aria-labelledby={isReg ? 'tab-auth-register' : 'tab-auth-login'} aria-busy={busy} onsubmit={submit}>
			<!-- Поле имени разворачивается, а не появляется рывком. Свёрнутое — visibility: hidden -->
			<div class={['auth-collapse', !isReg && 'is-collapsed']} id="auth-name-row">
				<div class="auth-field auth-collapse__inner">
					<label class="auth-field__label" for="auth-name">{t('auth.nameLabel')}</label>
					<div class="auth-field__wrap">
						<svg class="auth-field__icon" aria-hidden="true"><use href="#i-user" /></svg>
						<input class="auth-field__input" id="auth-name" type="text" autocomplete="name" maxlength="80" enterkeyhint="next" placeholder="Алишер" bind:value={name} />
					</div>
				</div>
			</div>

			<div class="auth-field">
				<label class="auth-field__label" for="auth-email">{t('auth.emailLabel')}</label>
				<div class="auth-field__wrap">
					<svg class="auth-field__icon" aria-hidden="true"><use href="#i-mail" /></svg>
					<input class="auth-field__input" id="auth-email" type="email" required autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="name@example.com" bind:value={email} />
				</div>
			</div>

			<div class="auth-field">
				<label class="auth-field__label" for="auth-password">{t('auth.passwordLabel')}</label>
				<div class="auth-field__wrap">
					<svg class="auth-field__icon" aria-hidden="true"><use href="#i-lock" /></svg>
					<!-- Менеджер паролей предлагает новый пароль только при регистрации -->
					<input class="auth-field__input" id="auth-password" type={showPassword ? 'text' : 'password'} required minlength="6" autocomplete={isReg ? 'new-password' : 'current-password'} enterkeyhint="go" placeholder="••••••••" bind:value={password} />
					<button class="auth-field__eye" type="button" id="toggle-auth-pw" aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')} onclick={() => (showPassword = !showPassword)}>
						<svg aria-hidden="true"><use href={showPassword ? '#i-eye-off' : '#i-eye'} /></svg>
					</button>
				</div>
			</div>

			{#if passwordReset && !isReg}
				<button type="button" class="link-btn auth-forgot" id="auth-forgot" onclick={() => go('email')}>{mail.link}</button>
			{/if}

			<div class="auth-card__error" id="auth-error" hidden={!error} role="alert">{error}</div>

			<button class={['auth-card__submit', busy && 'is-busy']} type="submit" id="auth-submit" disabled={busy}>
				<span id="auth-submit-label">{t(busy ? (isReg ? 'auth.busyRegister' : 'auth.busyLogin') : isReg ? 'auth.register' : 'auth.login')}</span>
				<svg class="auth-card__submit-arrow" aria-hidden="true"><use href="#i-arrow-right" /></svg>
			</button>

			<p class="auth-card__switch" id="auth-switch">
				{#if isReg}
					{t('auth.haveAccount')} <button type="button" class="link-btn" data-auth="login" onclick={() => switchTo('login', true)}>{t('auth.login')}</button>
				{:else}
					{t('auth.noAccount')} <button type="button" class="link-btn" data-auth="register" onclick={() => switchTo('register', true)}>{t('auth.register')}</button>
				{/if}
			</p>

			<div class="auth-card__security">
				<svg aria-hidden="true"><use href="#i-shield" /></svg>
				<span>{t('auth.secureNote')}</span>
			</div>
		</form>
		{/if}
	</div>
</div>
