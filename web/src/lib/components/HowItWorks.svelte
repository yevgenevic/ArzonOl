<script lang="ts">
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import Icon from './Icon.svelte';

	const { t } = useI18n();
	const steps = [
		{ icon: 'search', key: 'how.find' },
		{ icon: 'compare', key: 'how.compare' },
		{ icon: 'external', key: 'how.buy' }
	];
</script>

<section class="how" id="how" aria-labelledby="how-title">
	<h2 class="section__title" id="how-title">{t('how.title')}</h2>
	<ol class="how__steps">
		{#each steps as step (step.key)}
			<li class="how__step">
				<span class="how__icon"><Icon name={step.icon} /></span>
				<h3 class="how__name">{t(`${step.key}.title`)}</h3>
				<p class="how__text">{t(`${step.key}.text`)}</p>
			</li>
		{/each}
	</ol>
	<p class="how__track"><Icon name="bell" /><span><b>{t('how.track.title')}</b> {t('how.track.text')}</span></p>
</section>
