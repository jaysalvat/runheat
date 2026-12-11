<script>
  // Volume: distance per year → per month → per day. Clicking a bar drills down.
  // Adds selection.transition(): imported for its side effect, which the production bundle would drop
  import 'd3-transition';
  import {
    scaleBand,
    scaleLinear,
    axisLeft,
    axisBottom,
    select,
    sum,
    max as d3max,
    interpolateNumber,
  } from 'd3';
  import { app } from '../../lib/app.svelte.js';
  import { LOCALE } from '../../lib/config.js';
  import { nf, plural, daysIn, monthName, yearRange, monthRange, runTip } from '../../lib/format.js';
  import { scopeOf } from '../../lib/period.js';
  import { css, shade, mix } from '../../lib/colors.js';
  import { showTip, hideTip } from '../../lib/tooltip.svelte.js';
  import { reduced, springOut } from '../../lib/motion.svelte.js';

  let el;
  let W = $state(0),
    H = $state(0);

  const setRange = (a, b) => {
    app.dFrom = a;
    app.dTo = b;
  };
  const sc = $derived(scopeOf(...app.range));

  // Breadcrumbs: 2011–2026 › 2024 › March
  const crumbs = $derived.by(() => {
    const items = [];
    const multi = app.yMin !== app.yMax;
    if (multi) items.push([`${app.yMin}–${app.yMax}`, () => setRange(null, null)]);
    if (sc.level !== 'year')
      items.push([String(sc.y), () => (multi ? setRange(...yearRange(sc.y)) : setRange(null, null))]);
    if (sc.level === 'day') items.push([monthName(sc.m), null]);
    return items;
  });
  const titles = { year: 'Distance per year', month: 'Distance per month', day: 'Distance per day' };

  $effect(() => {
    const sel = app.statSel,
      s = sc;
    app.settings.accent; // redraw when the interface colour changes
    if (!el || !W || !H) return;
    let bins;
    if (s.level === 'year') {
      bins = [];
      for (let y = app.yMin; y <= app.yMax; y++)
        bins.push({ key: y, label: String(y), long: String(y), runs: [] });
      sel.forEach((r) => bins[r.year - app.yMin]?.runs.push(r));
    } else if (s.level === 'month') {
      bins = Array.from({ length: 12 }, (_, i) => ({
        key: i + 1,
        label: monthName(i + 1, 'short'),
        long: `${monthName(i + 1)} ${s.y}`,
        runs: [],
      }));
      sel.forEach((r) => bins[(Math.floor(r.d / 100) % 100) - 1].runs.push(r));
    } else {
      bins = Array.from({ length: daysIn(s.y, s.m) }, (_, i) => ({
        key: i + 1,
        label: String(i + 1),
        long: new Date(s.y, s.m - 1, i + 1).toLocaleDateString(LOCALE, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }),
        runs: [],
      }));
      sel.forEach((r) => bins[(r.d % 100) - 1].runs.push(r));
    }
    bins.forEach((b) => {
      b.km = sum(b.runs, (r) => r.km);
    });
    draw(bins, s);
  });

  // The chart is built once, then updated: bars move from where they are to their new height.
  // A new level (drill down / up) brings its bars in one after the other; a resize doesn't animate.
  const DUR = 550;
  let svg,
    lastLevel = null,
    lastSize = '';

  function draw(bins, s) {
    const m = { t: 14, r: 4, b: 18, l: 34 };
    const x = scaleBand()
      .domain(bins.map((b) => b.key))
      .range([m.l, W - m.r])
      .padding(s.level === 'day' ? 0.25 : 0.2);
    const y = scaleLinear()
      .domain([0, d3max(bins, (b) => b.km) || 1])
      .nice(4)
      .range([H - m.b, m.t]);

    const first = !svg;
    const level = [s.level, s.y, s.m].join(),
      size = `${W}x${H}`;
    const fresh = level !== lastLevel;
    const still = reduced() || (!fresh && size !== lastSize);
    lastLevel = level;
    lastSize = size;
    const move = (sel) => (still ? sel.interrupt() : sel.transition().duration(DUR).ease(springOut));
    const muted = css('--muted');

    if (first) {
      svg = select(el).append('svg');
      for (const c of ['grid', 'axis y', 'axis x', 'bars', 'vals', 'hits']) svg.append('g').attr('class', c);
      const grad = svg
        .append('defs')
        .append('linearGradient')
        .attr('id', 'vol-grad')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', 0)
        .attr('y2', 1);
      grad.append('stop').attr('offset', 0);
      grad.append('stop').attr('offset', 1);
      svg.append('text').attr('class', 'unit').attr('text-anchor', 'end').attr('font-size', 9).text('km');
    }
    svg.attr('width', W).attr('height', H);
    // bar gradient: the interface colour on top, deepening towards the base (--grad-depth, app.css)
    const c = shade(app.settings.accent, '--g2');
    svg
      .selectAll('#vol-grad stop')
      .data([c, mix(c, '#000000', (+css('--grad-depth') || 0) / 100)])
      .attr('stop-color', (v) => v);
    svg
      .select('.unit')
      .attr('x', m.l - 6)
      .attr('y', m.t - 4)
      .attr('fill', muted);

    // axes follow the bars, except on a new level where the scale means something else.
    // Set at once, their ticks must be stopped too: d3-axis runs its transitions on them.
    const axis = (sel) => {
      if (!fresh && !still) return move(sel);
      sel.selectAll('*').interrupt();
      return sel.interrupt();
    };
    axis(svg.select('.grid').attr('transform', `translate(${m.l},0)`)).call(
      axisLeft(y)
        .ticks(4)
        .tickSize(-(W - m.l - m.r))
        .tickFormat(''),
    );
    axis(svg.select('.axis.y').attr('transform', `translate(${m.l},0)`)).call(
      axisLeft(y)
        .ticks(4)
        .tickSize(0)
        .tickPadding(6)
        .tickFormat((v) => (v ? nf(v) : '')),
    );
    // labels: one in `every` when they don't all fit (~28 px for a day, ~34 px for a year or a month)
    const every = Math.ceil(bins.length / Math.max(1, Math.floor((W - m.l) / (s.level === 'day' ? 28 : 34))));
    svg
      .select('.axis.x')
      .attr('transform', `translate(0,${H - m.b})`)
      .call(
        axisBottom(x)
          .tickSize(0)
          .tickPadding(6)
          .tickFormat((_, i) => (i % every === 0 ? bins[i].label : '')),
      );

    const bw = x.bandwidth(),
      base = y(0);
    const data = bins.filter((b) => b.km > 0);
    // the bars of the previous level fade away under the new ones
    if (fresh) {
      svg.selectAll('.vals > *').interrupt().remove();
      const old = svg.selectAll('rect.bar').interrupt().attr('class', 'old');
      (still ? old : old.transition().duration(140).style('opacity', 0)).remove();
    }
    // stagger: the whole wave lasts 300 ms at most, and waits for the card when the drawer opens
    const gap = fresh ? Math.min(28, 300 / data.length) : 0,
      wait = first ? 140 : 0;
    const later = (t) => (still ? t : t.delay((b, i) => wait + i * gap));

    const bars = svg
      .select('.bars')
      .selectAll('rect.bar')
      .data(data, (b) => b.key)
      .join(
        (enter) =>
          enter
            .append('rect')
            .attr('class', 'bar')
            .attr('x', (b) => x(b.key))
            .attr('width', bw)
            .attr('y', base)
            .attr('height', 0),
        (update) => update,
        (exit) => move(exit).attr('y', base).attr('height', 0).remove(),
      )
      .attr('rx', Math.min(4, bw / 2))
      .attr('fill', 'url(#vol-grad)');
    later(move(bars))
      .attr('x', (b) => x(b.key))
      .attr('width', bw)
      .attr('y', (b) => y(b.km))
      .attr('height', (b) => Math.max(1, base - y(b.km)));

    // value above the bars when there is room: it rides its bar and counts up with it
    const small = s.level === 'day';
    const fmt = (v) => (small ? nf(v, v < 10 ? 1 : 0) : nf(v));
    const vals = svg
      .select('.vals')
      .selectAll('text.v')
      .data(bw > (small ? 11 : 22) ? data : [], (b) => b.key)
      .join((enter) =>
        enter
          .append('text')
          .attr('class', 'v')
          .attr('text-anchor', 'middle')
          .attr('x', (b) => x(b.key) + bw / 2)
          .attr('y', base - 4)
          .attr('opacity', 0)
          .property('_km', 0),
      )
      .attr('fill', muted)
      .attr('font-size', small ? 9 : 10);
    const tv = later(move(vals))
      .attr('x', (b) => x(b.key) + bw / 2)
      .attr('y', (b) => y(b.km) - 4)
      .attr('opacity', 1);
    if (still) tv.property('_km', (b) => b.km).text((b) => fmt(b.km));
    else
      tv.tween('text', function (b) {
        const km = interpolateNumber(this._km, b.km);
        return (t) => (this.textContent = fmt((this._km = km(t))));
      });

    // full-height click areas (even for short bars)
    svg
      .select('.hits')
      .selectAll('rect.hit')
      .data(bins, (b) => b.key)
      .join('rect')
      .attr('class', 'hit')
      .attr('x', (b) => x(b.key) - (x.step() * x.paddingInner()) / 2)
      .attr('width', x.step())
      .attr('y', m.t)
      .attr('height', H - m.t - m.b)
      .attr('fill', 'transparent')
      .style('cursor', (b) => (b.runs.length ? 'pointer' : 'default'))
      .on('mouseenter', function () {
        select(this).attr('fill', 'rgba(255,255,255,.04)');
      })
      .on('mousemove', (ev, b) => {
        if (s.level === 'day' && b.runs.length) return showTip(ev, b.runs.flatMap(runTip));
        showTip(ev, [
          [{ b: b.long }],
          b.runs.length ? [`${nf(b.km)} km · ${plural(b.runs.length, 'run')}`] : [{ m: 'No run' }],
        ]);
      })
      .on('mouseleave', function () {
        select(this).attr('fill', 'transparent');
        hideTip();
      })
      .on('click', (ev, b) => {
        if (!b.runs.length) return;
        hideTip();
        if (s.level === 'year') setRange(...yearRange(b.key));
        else if (s.level === 'month') setRange(...monthRange(s.y, b.key));
        else app.highlighted = b.runs[0];
      });
  }
</script>

<article class="card volume rise" style="--d: 40ms">
  <div class="card-h">
    <h3>{titles[sc.level]}</h3>
    <span class="hint">{sc.level === 'day' ? 'Click a day to see the run' : 'Click a bar to drill down'}</span
    >
  </div>
  <nav class="crumbs" aria-label="Chart level">
    {#each crumbs as [label, go], i (label)}
      {#if i}<span class="sep">›</span>{/if}
      {#if i === crumbs.length - 1}<span class="cur">{label}</span>{:else}<button onclick={go}>{label}</button
        >{/if}
    {/each}
  </nav>
  <div class="chart" bind:this={el} bind:clientWidth={W} bind:clientHeight={H}></div>
</article>

<style>
  .volume {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .chart {
    position: relative;
    flex: 1;
    min-height: 150px;
  }
  .chart :global(svg) {
    position: absolute;
    top: 0;
    left: 0;
    overflow: visible;
  }
  /* axis lines: only the labels are shown */
  .chart :global(.axis .domain) {
    display: none;
  }
  .crumbs {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 20px;
    margin: -2px 0 2px;
    font-size: 12px;
  }
  .crumbs button {
    background: none;
    border: 0;
    padding: 1px 4px;
    border-radius: 4px;
    color: var(--muted);
    font: inherit;
    cursor: pointer;
  }
  .crumbs button:hover {
    color: var(--text);
    background: var(--chip);
  }
  .crumbs .cur {
    color: var(--accent);
    font-weight: 600;
    padding: 1px 4px;
    text-transform: capitalize;
  }
  .crumbs .sep {
    color: var(--muted);
    opacity: 0.5;
  }
</style>
