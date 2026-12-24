/* Прошлый раз человек был вошедшим: пока браузер проверяет сессию, приглашения
   войти не показываем (класс снимает session.init). Без ошибок в приватном режиме */
try {
	if (localStorage.getItem('arzonol:member') === '1') document.documentElement.classList.add('is-member-pending');
	/* Есть что показать в «Недавно смотрели»: место под блок занято сразу, страница потом не прыгает */
	if (localStorage.getItem('arzonol:cookies') === '"accept"' && (localStorage.getItem('arzonol:viewed') || '').length > 2) document.documentElement.classList.add('has-viewed');
} catch (e) {}
