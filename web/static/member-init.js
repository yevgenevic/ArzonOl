/* Прошлый раз человек был вошедшим: пока браузер проверяет сессию, приглашения
   войти не показываем (класс снимает session.init). Без ошибок в приватном режиме */
try {
	if (localStorage.getItem('arzonol:member') === '1') document.documentElement.classList.add('is-member-pending');
} catch (e) {}
