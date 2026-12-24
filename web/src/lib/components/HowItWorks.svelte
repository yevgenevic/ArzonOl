<script lang="ts">
	import { HOW } from '#lib/home/how.ts';
	import { useI18n } from '#lib/i18n/context.svelte.ts';
	import Icon from './Icon.svelte';

	const i18n = useI18n();
	const { t } = i18n;
	const text = $derived(HOW[i18n.lang]);
	const steps = [
		{ icon: 'search', key: 'find' },
		{ icon: 'compare', key: 'compare' },
		{ icon: 'external', key: 'buy' }
	] as const;
</script>

<section class="how" id="how" aria-labelledby="how-title">
	<h2 class="section__title" id="how-title">{t('how.title')}</h2>
	<ol class="how__steps">
		{#each steps as step (step.key)}
			<li class="how__step">
				<span class="how__icon"><Icon name={step.icon} /></span>
				<h3 class="how__name">{text[step.key].title}</h3>
				<p class="how__text">{text[step.key].text}</p>
			</li>
		{/each}
	</ol>
	<p class="how__track"><Icon name="bell" /><span><b>{text.track.title}</b> {text.track.text}</span></p>
</section>
