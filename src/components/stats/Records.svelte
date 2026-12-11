<script>
  // Records, adapted to the activity type picked with the icons in the card header
  import { onMount } from 'svelte';
  import { sum } from 'd3';
  import { app } from '../../lib/app.svelte.js';
  import { SPORTS, EVEREST_M, LOCALE } from '../../lib/config.js';
  import { nf, plural, toDate, fmtDur, fmtPace, fmtSpeed, fmtPer100 } from '../../lib/format.js';
  import IconButton from '../ui/IconButton.svelte';
  import SportIcon from '../ui/SportIcon.svelte';
  import Count from '../ui/Count.svelte';

  let picked = $state('run');
  const present = $derived(new Set(app.runs.map((r) => r.sp)));
  const sport = $derived(
    present.has(picked) ? picked : Object.keys(SPORTS).find((sp) => present.has(sp)) || 'run',
  );

  // Formats take the raw number, so the values can count up (see Count.svelte)
  const pace = (s) => fmtPace(Math.max(1, s), 1),
    per100 = (s) => fmtPer100(Math.max(1, s), 0.1),
    speed = (v) => fmtSpeed(3600, v);
  const rec = (label, n, fmt, run = null, extra = '') => ({ label, n: n ?? null, fmt, run, extra });

  // { label, n: value (null: none), fmt, run: activity (clickable) or null, extra: caption }
  const items = $derived.by(() => {
    const sp = sport,
      word = SPORTS[sp].word;
    const P = app.statSel.filter((r) => r.sp === sp);
    const best = (key, dir = 1) => P.filter((r) => r[key]).sort((a, b) => dir * (a[key] - b[key]))[0];
    const fastest = (minKm) =>
      P.filter((r) => r.dur && r.km >= minKm).sort((a, b) => b.km / b.dur - a.km / a.dur)[0];
    const timed = P.filter((r) => r.dur && r.km);
    const totDur = sum(timed, (r) => r.dur),
      totKm = sum(timed, (r) => r.km);
    const totDp = sum(P, (r) => r.dp || 0),
      allKm = sum(P, (r) => r.km);
    const longest = best('km', -1),
      longTime = best('dur', -1),
      dp = best('dp', -1);
    const any = timed.length > 0;
    const dist = (km) => (sp === 'swim' && km < 10 ? nf(km * 1000) + ' m' : nf(km, 1) + ' km');
    const kmh = (r) => r.km / (r.dur / 3600);
    const climbRec = rec('Biggest climb', dp?.dp, (v) => nf(v) + ' m', dp);
    const climb = rec(
      'Total climb',
      totDp ? totDp / EVEREST_M : null,
      (v) => nf(v, 1) + ' × Everest',
      null,
      totDp ? nf(totDp) + ' m' : '',
    );
    const total = rec(
      'Total distance',
      P.length ? allKm : null,
      dist,
      null,
      P.length ? plural(P.length, word) : '',
    );
    const longTimeRec = rec('Longest time', longTime?.dur, fmtDur, longTime);
    const avgPace = (doing) =>
      rec('Average pace', any ? totDur / totKm : null, pace, null, any ? fmtDur(totDur) + doing : '');
    const avgSpeed = (doing) =>
      rec(
        'Average speed',
        any ? totKm / (totDur / 3600) : null,
        speed,
        null,
        any ? fmtDur(totDur) + doing : '',
      );
    if (sp === 'run') {
      const b5 = best('b5'),
        b10 = best('b10');
      return [
        rec('Longest run', longest?.km, dist, longest),
        rec('Best 5 km', b5?.b5, fmtDur, b5),
        rec('Best 10 km', b10?.b10, fmtDur, b10),
        climbRec,
        avgPace(' of running'),
        climb,
      ];
    }
    if (sp === 'ride') {
      const fast = fastest(10); // short rides are too noisy
      return [
        rec('Longest ride', longest?.km, dist, longest),
        rec('Fastest ride', fast && kmh(fast), speed, fast),
        longTimeRec,
        climbRec,
        avgSpeed(' riding'),
        climb,
      ];
    }
    if (sp === 'swim') {
      const fast = fastest(0.4);
      return [
        rec('Longest swim', longest?.km, dist, longest),
        rec('Best pace', fast && fast.dur / (fast.km * 10), per100, fast),
        longTimeRec,
        rec(
          'Average pace',
          any ? totDur / (totKm * 10) : null,
          per100,
          null,
          any ? fmtDur(totDur) + ' swimming' : '',
        ),
        total,
        rec('Time in the water', any ? totDur : null, fmtDur),
      ];
    }
    return [
      // walk / hike, other
      rec(sp === 'walk' ? 'Longest walk' : 'Longest activity', longest?.km, dist, longest),
      longTimeRec,
      climbRec,
      sp === 'walk' ? avgPace(' in total') : avgSpeed(' in total'),
      total,
      climb,
    ];
  });
  // Tiles rise one after the other; when the drawer opens, they wait for their card
  const intro = { wait: 220 };
  onMount(() => {
    const t = setTimeout(() => (intro.wait = 0), 400);
    return () => clearTimeout(t);
  });
  const STEP = 40;
  const day = (r) =>
    toDate(r.d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<article class="card records-card rise" style="--d: 220ms">
  <div class="card-h">
    <h3>Records</h3>
    <span class="sports" role="group" aria-label="Records for">
      {#each Object.keys(SPORTS) as sp (sp)}
        <IconButton
          size={24}
          on={sp === sport}
          disabled={!present.has(sp)}
          onclick={() => (picked = sp)}
          label={present.has(sp) ? `${SPORTS[sp].label} records` : `${SPORTS[sp].label} · none in your data`}
        >
          <SportIcon {sp} size={16} />
        </IconButton>
      {/each}
    </span>
  </div>
  <ul class="records">
    {#each items as { label, n, fmt, run, extra }, i (label)}
      {@const d = intro.wait + i * STEP}
      <li class="rise" style:--d="{d}ms">
        {#if run}
          <button class="rec" title="Show on the map" onclick={() => (app.highlighted = run)}>
            <span class="rv"><Count value={n} format={fmt} delay={d} /></span><span class="rl">{label}</span
            ><span class="rd">{day(run)}</span>
          </button>
        {:else}
          <div class="rec">
            <span class="rv"><Count value={n} format={fmt} delay={d} /></span><span class="rl">{label}</span
            ><span class="rd">{extra || ''}</span>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
</article>

<style>
  .card-h {
    align-items: center;
  }
  .sports {
    display: inline-flex;
    gap: 1px;
    margin: -6px -5px -6px auto;
  }
  .sports :global(button.on) {
    color: var(--accent);
  }
  .sports :global(button:disabled) {
    opacity: 0.25;
  }
  .records {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .rec {
    display: block;
    width: 100%;
    height: 100%;
    padding: 7px 9px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.03);
    border: 0;
    color: inherit;
    font: inherit;
    text-align: left;
  }
  button.rec {
    cursor: pointer;
  }
  button.rec:hover {
    background: rgba(255, 255, 255, 0.07);
  }
  .rv {
    display: block;
    font-size: 17px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--g2);
  }
  .rl {
    display: block;
    font-size: 11px;
    color: var(--muted);
  }
  .rd {
    display: block;
    font-size: 10px;
    color: var(--muted);
    opacity: 0.7;
  }
</style>
