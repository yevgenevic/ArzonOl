/* Графики админки. Вид, геометрия и анимация перенесены из Bklit UI
   (https://bklit.com, github.com/bklit/bklit-ui): там это компоненты React,
   здесь — обычный JavaScript без сборки, как вся админка. Что откуда:
   area — Area Chart, spark — Sparkline, funnel — Funnel Chart, rings — Ring Chart,
   heat — Heatmap Chart, подсказка — Chart Tooltip.

   Bklit UI распространяется по лицензии MIT, её условие — сохранить этот текст:

   MIT License. Copyright (c) 2026 uixmat

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE. */

export const Charts = (() => {
  const safe = value => String(value ?? '').replace(/[&<>'"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c]);
  const num = n => Number(n || 0).toLocaleString('ru-RU');
  const px = n => Math.round(n * 100) / 100;
  let uid = 0;

  /* Плавная линия, которая не выскакивает выше и ниже точек (curveMonotoneX) */
  function monotone(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M${px(points[0].x)},${px(points[0].y)}`;
    const n = points.length;
    const slope = i => (points[i + 1].y - points[i].y) / ((points[i + 1].x - points[i].x) || 1);
    const tangent = points.map((_, i) => {
      if (i === 0 || i === n - 1) return 0;
      const h0 = points[i].x - points[i - 1].x;
      const h1 = points[i + 1].x - points[i].x;
      const s0 = slope(i - 1);
      const s1 = slope(i);
      const p = (s0 * h1 + s1 * h0) / (h0 + h1);
      return (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
    });
    tangent[0] = n > 2 ? (3 * slope(0) - tangent[1]) / 2 : slope(0);
    tangent[n - 1] = n > 2 ? (3 * slope(n - 2) - tangent[n - 2]) / 2 : slope(0);
    let d = `M${px(points[0].x)},${px(points[0].y)}`;
    for (let i = 0; i < n - 1; i++) {
      const dx = (points[i + 1].x - points[i].x) / 3;
      d += `C${px(points[i].x + dx)},${px(points[i].y + dx * tangent[i])},`
        + `${px(points[i + 1].x - dx)},${px(points[i + 1].y - dx * tangent[i + 1])},`
        + `${px(points[i + 1].x)},${px(points[i + 1].y)}`;
    }
    return d;
  }

  /* Круглые деления оси: 0, 5, 10… Счётчики целые, поэтому шаг не меньше единицы */
  function ticks(max, count = 4) {
    const raw = Math.max(max, 1) / count;
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = Math.max(1, [1, 2, 5, 10].map(k => k * power).find(s => s >= raw));
    const list = [];
    for (let v = 0; v < max + step; v += step) list.push(v);
    return list;
  }

  /* ---------- Подсказка: одна на страницу ---------- */
  let tipBox = null;

  function showTip(x, y, title, rows) {
    if (!tipBox) {
      tipBox = document.createElement('div');
      tipBox.className = 'ch-tip';
      tipBox.setAttribute('role', 'status');
      document.body.append(tipBox);
    }
    // Названия приходят из базы и из запросов покупателей: только текстом
    const parts = [];
    if (title) {
      const head = document.createElement('div');
      head.className = 'ch-tip__title';
      head.textContent = title;
      parts.push(head);
    }
    for (const row of rows) {
      const line = document.createElement('div');
      line.className = 'ch-tip__row';
      if (row.color) {
        const key = document.createElement('i');
        key.style.background = row.color;
        line.append(key);
      }
      const label = document.createElement('span');
      label.textContent = row.label;
      const value = document.createElement('b');
      value.textContent = row.value;
      line.append(label, value);
      parts.push(line);
    }
    tipBox.replaceChildren(...parts);
    const { width, height } = tipBox.getBoundingClientRect();
    const left = x + 16 + width > innerWidth - 8 ? x - 16 - width : x + 16;
    tipBox.style.transform = `translate(${Math.max(8, left)}px, ${Math.min(Math.max(8, y - height / 2), innerHeight - height - 8)}px)`;
    tipBox.classList.add('is-on');
  }

  const hideTip = () => tipBox?.classList.remove('is-on');
  // Страницу витрины сначала собирает сервер, там окна нет
  globalThis.addEventListener?.('scroll', hideTip, { passive: true });

  /* Подсказка у отметки: мышь, палец и клавиатура */
  function bindTip(el, content, onChange = () => {}) {
    const at = event => {
      const { title, rows } = content();
      showTip(event.clientX, event.clientY, title, rows);
    };
    el.addEventListener('pointerenter', event => { onChange(true); at(event); });
    el.addEventListener('pointermove', at);
    el.addEventListener('pointerleave', () => { onChange(false); hideTip(); });
    el.addEventListener('focus', () => {
      if (!el.matches(':focus-visible')) return;
      const box = el.getBoundingClientRect();
      onChange(true);
      at({ clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 });
    });
    el.addEventListener('blur', () => { onChange(false); hideTip(); });
  }

  /* Перерисовка при смене ширины — без повторной анимации */
  const watched = new WeakMap();
  const observer = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      const item = watched.get(target);
      const width = Math.round(contentRect.width);
      // Скрытая вкладка (0) и окно, сжатое почти в ноль: рисовать негде
      if (!item || width < 80 || item.width === width) continue;
      const first = item.width === 0;
      item.width = width;
      item.draw(width, first);
    }
  });
  function responsive(el, draw) {
    const width = el.clientWidth < 80 ? 0 : Math.round(el.clientWidth);
    watched.set(el, { width, draw });
    if (width) draw(width, true);
    observer.observe(el);
  }

  /* ---------- Область: события по дням ----------
     points: [{ label, title, values: { key: n } }], series: [{ key, label, color }].
     Последняя точка — период, который ещё идёт: отрезок к ней пунктиром */
  function area(el, { points, series, summary }) {
    responsive(el, (width, animate) => {
      const height = width < 560 ? 220 : 280;
      const left = 36;
      const right = 12;
      const top = 12;
      const floor = height - 28;
      const marks = ticks(Math.max(...points.flatMap(p => series.map(s => p.values[s.key]))));
      const maxY = marks.at(-1);
      const x = i => left + (points.length > 1 ? (i / (points.length - 1)) * (width - left - right) : 0);
      const y = v => floor - (v / maxY) * (floor - top);
      const id = `ch${++uid}`;

      const every = Math.ceil(points.length / Math.max(2, Math.floor((width - left) / 92)));
      const labels = points.map((p, i) => ({ i, text: p.label })).filter(({ i }) => (points.length - 1 - i) % every === 0);

      el.innerHTML = `
        <svg class="ch-area${animate ? ' is-in' : ''}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"
             role="img" tabindex="0" aria-label="${safe(summary)}">
          <defs>
            ${series.map((s, k) => `<linearGradient id="${id}f${k}" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stop-color="${s.color}" stop-opacity="${k ? 0.14 : 0.4}"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/>
            </linearGradient>`).join('')}
            <linearGradient id="${id}g" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.08" stop-color="#fff"/>
              <stop offset="0.92" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="${id}c" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" class="ch-cross__stop" stop-opacity="0"/><stop offset="0.25" class="ch-cross__stop"/>
              <stop offset="0.75" class="ch-cross__stop"/><stop offset="1" class="ch-cross__stop" stop-opacity="0"/>
            </linearGradient>
            <mask id="${id}m"><rect x="${left}" y="0" width="${width - left}" height="${height}" fill="url(#${id}g)"/></mask>
          </defs>
          <g mask="url(#${id}m)">
            ${marks.map(v => `<line class="ch-grid" x1="${left}" x2="${width}" y1="${px(y(v))}" y2="${px(y(v))}"/>`).join('')}
          </g>
          ${marks.map(v => `<text class="ch-axis" x="${left - 10}" y="${px(y(v)) + 4}" text-anchor="end">${num(v)}</text>`).join('')}
          ${labels.map(({ i, text }) => `<text class="ch-axis" x="${px(x(i))}" y="${height - 6}"
              text-anchor="${i === points.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'}">${safe(text)}</text>`).join('')}
          <g class="ch-area__plot">
            ${series.map((s, k) => {
              const line = monotone(points.map((p, i) => ({ x: x(i), y: y(p.values[s.key]) })));
              const cut = line.lastIndexOf('C');
              const done = cut > 0 ? line.slice(0, cut) : line;
              const before = Math.max(0, points.length - 2);
              return `<path d="${line}L${px(x(points.length - 1))},${floor}L${px(x(0))},${floor}Z" fill="url(#${id}f${k})"/>
                <path class="ch-line" d="${done}" stroke="${s.color}"/>${cut > 0
                  ? `<path class="ch-line ch-line--open" d="M${px(x(before))},${px(y(points[before].values[s.key]))}${line.slice(cut)}" stroke="${s.color}"/>` : ''}`;
            }).reverse().join('')}
          </g>
          <g class="ch-cross" visibility="hidden">
            <rect class="ch-cross__line" x="-0.5" y="${top}" width="1" height="${floor - top}" fill="url(#${id}c)"/>
            ${series.map(s => `<circle r="5" fill="${s.color}"/>`).join('')}
          </g>
        </svg>`;

      const svg = el.firstElementChild;
      const cross = svg.querySelector('.ch-cross');
      const dots = cross.querySelectorAll('circle');
      let current = -1;

      const select = (i, clientY) => {
        current = Math.min(points.length - 1, Math.max(0, i));
        const box = svg.getBoundingClientRect();
        cross.setAttribute('visibility', 'visible');
        cross.setAttribute('transform', `translate(${px(x(current))},0)`);
        dots.forEach((dot, k) => dot.setAttribute('cy', px(y(points[current].values[series[k].key]))));
        showTip(box.left + x(current), clientY ?? box.top + height / 2, points[current].title,
          series.map(s => ({ color: s.color, label: s.label, value: num(points[current].values[s.key]) })));
      };
      const leave = () => {
        current = -1;
        cross.setAttribute('visibility', 'hidden');
        hideTip();
      };
      const move = event => {
        const pos = event.clientX - svg.getBoundingClientRect().left - left;
        select(Math.round((pos / (width - left - right)) * (points.length - 1)), event.clientY);
      };
      svg.addEventListener('pointermove', move);
      svg.addEventListener('pointerdown', move);
      svg.addEventListener('pointerleave', leave);
      svg.addEventListener('blur', leave);
      svg.addEventListener('keydown', event => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (event.key === 'Escape') leave();
        if (!step) return;
        event.preventDefault();
        select(current < 0 ? points.length - 1 : current + step);
      });
    });
  }

  /* ---------- Мини-график в карточке показателя ----------
     Тянется по ширине карточки, поэтому без подписей и точек */
  function spark(values, color = 'var(--ch-1)') {
    const max = Math.max(...values, 1);
    const id = `ch${++uid}`;
    const line = monotone(values.map((v, i) => ({ x: (i / Math.max(1, values.length - 1)) * 100, y: 34 - (v / max) * 30 })));
    return `<svg class="ch-spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="${color}" stop-opacity="0.28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
      </linearGradient></defs>
      <path d="${line}L100,36L0,36Z" fill="url(#${id})"/><path class="ch-line" d="${line}" stroke="${color}"/></svg>`;
  }

  /* ---------- Воронка: шаги с ореолом ----------
     stages: [{ label, value }]. Подписи — строкой под рисунком */
  function funnel(el, { stages, summary, share }) {
    const max = Math.max(stages[0].value, 1);
    const part = value => `${Math.round((value / max) * 100)}%`;
    el.innerHTML = `<div class="ch-funnel__plot" role="img" aria-label="${safe(summary)}"></div>
      <ol class="ch-funnel__steps">${stages.map(s => `
        <li><span>${safe(s.label)}</span><b>${num(s.value)}</b><small>${part(s.value)}</small></li>`).join('')}</ol>`;
    const steps = el.querySelectorAll('li');

    responsive(el.firstElementChild, (width, animate) => {
      const plot = el.firstElementChild;
      const height = width < 560 ? 168 : 232;
      const gap = 3;
      const step = (width - gap * (stages.length - 1)) / stages.length;
      const layers = 3;
      const shape = (from, to, scale) => {
        const mid = height / 2;
        // Ноль — тонкой чертой: видно, что шаг есть, а людей на нём нет
        const a = Math.max(0.75, (from / max) * height * 0.48 * scale);
        const b = Math.max(0.75, (to / max) * height * 0.48 * scale);
        const c = step * 0.55;
        return `M0 ${px(mid - a)}C${px(c)} ${px(mid - a)},${px(step - c)} ${px(mid - b)},${px(step)} ${px(mid - b)}`
          + `L${px(step)} ${px(mid + b)}C${px(step - c)} ${px(mid + b)},${px(c)} ${px(mid + a)},0 ${px(mid + a)}Z`;
      };
      plot.innerHTML = `<svg class="ch-funnel${animate ? ' is-in' : ''}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        ${stages.map((s, i) => `<g transform="translate(${px(i * (step + gap))},0)"><g class="ch-funnel__part" style="--i:${i}">
          ${Array.from({ length: layers }, (_, l) => `<path d="${shape(s.value, (stages[i + 1] ?? s).value, 1 - (l / layers) * 0.35)}"
            fill="var(--ch-1)" opacity="${px(0.18 + (l / (layers - 1)) * 0.65)}"/>`).join('')}
          <rect width="${px(step)}" height="${height}" fill="transparent"/></g></g>`).join('')}
      </svg>`;
      const parts = [...plot.querySelectorAll('.ch-funnel__part')];
      parts.forEach((g, i) => bindTip(g, () => ({
        title: stages[i].label,
        rows: [
          { label: share.people, value: num(stages[i].value) },
          { label: share.ofFirst, value: part(stages[i].value) },
          ...(i ? [{ label: share.ofPrevious, value: `${stages[i - 1].value ? Math.round((stages[i].value / stages[i - 1].value) * 100) : 0}%` }] : []),
        ],
      }), on => {
        parts.forEach((other, k) => other.classList.toggle('is-dim', on && k !== i));
        steps.forEach((other, k) => other.classList.toggle('is-dim', on && k !== i));
      }));
    });
  }

  /* ---------- Кольца: доля от целого, каждое кольцо считает своё ----------
     items: [{ label, note, percent, color }]. В центре — кольцо под указателем */
  function rings(el, items, summary) {
    const size = 220;
    const stroke = 14;
    const gap = 6;
    const radius = i => size / 2 - stroke / 2 - i * (stroke + gap);
    el.innerHTML = `
      <div class="ch-rings__plot">
        <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${safe(summary)}">
          <g transform="rotate(-90 ${size / 2} ${size / 2})" fill="none" stroke-width="${stroke}" stroke-linecap="round">
            ${items.map((item, i) => {
              const length = 2 * Math.PI * radius(i);
              const filled = (Math.min(100, item.percent) / 100) * length;
              return `<g class="ch-ring"><circle class="ch-ring__track" cx="${size / 2}" cy="${size / 2}" r="${radius(i)}"/>
                ${item.percent > 0 ? `<circle class="ch-ring__value" cx="${size / 2}" cy="${size / 2}" r="${radius(i)}" stroke="${item.color}"
                  stroke-dasharray="${px(filled)} ${px(length + stroke)}" style="--from:${px(filled)};--i:${i}"/>` : ''}</g>`;
            }).join('')}
          </g>
        </svg>
        <div class="ch-rings__center" aria-hidden="true"><b></b></div>
      </div>
      <ul class="ch-rings__legend">${items.map(item => `
        <li><i style="background:${item.color}"></i><span>${safe(item.label)}<small>${safe(item.note)}</small></span><b>${item.percent}%</b></li>`).join('')}</ul>`;
    const center = el.querySelector('.ch-rings__center b');
    const arcs = [...el.querySelectorAll('.ch-ring')];
    const rows = [...el.querySelectorAll('li')];
    const focus = (i, on) => {
      center.textContent = `${items[on ? i : 0].percent}%`;
      for (const list of [arcs, rows]) list.forEach((node, k) => node.classList.toggle('is-dim', on && k !== i));
    };
    focus(0, false);
    [arcs, rows].forEach(list => list.forEach((node, i) => {
      node.addEventListener('pointerenter', () => focus(i, true));
      node.addEventListener('pointerleave', () => focus(i, false));
    }));
  }

  /* ---------- Столбцы лёжа: рейтинг ----------
     rows: [{ label, count, icon }]. Значение подписано, доля — в подсказке */
  function bars(el, rows, { valueLabel, shareLabel, total }) {
    const max = Math.max(1, ...rows.map(r => r.count));
    el.innerHTML = rows.map((r, i) => `
      <li class="ch-bar" style="--i:${i}">
        <span class="ch-bar__label">${r.icon || ''}<span>${safe(r.label)}</span></span>
        <b class="ch-bar__count">${num(r.count)}</b>
        <span class="ch-bar__track"><span style="width:${px((r.count / max) * 100)}%"></span></span>
      </li>`).join('');
    [...el.children].forEach((li, i) => bindTip(li, () => ({
      title: rows[i].label,
      rows: [
        { label: valueLabel, value: num(rows[i].count) },
        ...(total ? [{ label: shareLabel, value: `${Math.round((rows[i].count / total) * 100)}%` }] : []),
      ],
    })));
  }

  /* ---------- Тепловая карта: день недели × час ----------
     grid: 7 строк по 24 числа, понедельник первый */
  function heat(el, { grid, days, fullDays, valueLabel, less, more, summary }) {
    const max = Math.max(1, ...grid.flat());
    const level = n => (n ? Math.min(4, Math.ceil((n / max) * 4)) : 0);
    el.innerHTML = `
      <div class="ch-heat__grid" role="img" aria-label="${safe(summary)}">
        ${grid.map((row, d) => `<span class="ch-heat__day">${safe(days[d])}</span>${row.map((n, h) =>
          `<i data-level="${level(n)}" data-d="${d}" data-h="${h}" style="--i:${d + h}"></i>`).join('')}`).join('')}
        <span></span>${Array.from({ length: 8 }, (_, i) => `<span class="ch-heat__hour">${i * 3}:00</span>`).join('')}
      </div>
      <div class="ch-heat__legend" aria-hidden="true"><span>${safe(less)}</span>${[0, 1, 2, 3, 4].map(l =>
        `<i data-level="${l}"></i>`).join('')}<span>${safe(more)}</span></div>`;
    const plot = el.firstElementChild;
    const at = event => {
      const cell = event.target.closest('i[data-d]');
      if (!cell) return hideTip();
      const d = Number(cell.dataset.d);
      const h = Number(cell.dataset.h);
      showTip(event.clientX, event.clientY, `${fullDays[d]}, ${h}:00–${h + 1}:00`, [{ label: valueLabel, value: num(grid[d][h]) }]);
    };
    plot.addEventListener('pointermove', at);
    plot.addEventListener('pointerdown', at);
    plot.addEventListener('pointerleave', hideTip);
  }

  return { area, spark, funnel, rings, bars, heat, hideTip };
})();
