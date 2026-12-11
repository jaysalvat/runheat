<script>
  // Side panel: totals, basemap, layers, period, activities, places, sources
  import { app } from '../lib/app.svelte.js';
  import { BASES, LAYERS, SPORTS } from '../lib/config.js';
  import { nf, plural } from '../lib/format.js';
  import { mapCtl } from '../lib/mapctl.js';
  import { sheet, isPhone } from '../lib/sheet.js';
  import IconButton from './ui/IconButton.svelte';
  import Upload from './icons/Upload.svelte';
  import Chart from './icons/Chart.svelte';
  import Gear from './icons/Gear.svelte';
  import Info from './icons/Info.svelte';
  import Toggle from './ui/Toggle.svelte';
  import Segmented from './ui/Segmented.svelte';
  import SportIcon from './ui/SportIcon.svelte';
  import PeriodNav from './PeriodNav.svelte';
  import Places from './Places.svelte';
  import Count from './ui/Count.svelte';

  const s = app.settings;
  // On phones the panel is a bottom sheet: collapsed it only shows its header, ready for the thumb
  let collapsed = $state(isPhone());

  const BASE_KEYS = Object.keys(BASES);
  const baseOptions = BASE_KEYS.map((value, i) => ({
    value,
    label: BASES[value].label,
    title: `${BASES[value].label} map`,
    key: String(i + 1),
  }));
  const km = $derived(Math.round(app.sel.reduce((t, r) => t + r.km, 0)));
  const nBySport = $derived.by(() => {
    const c = {};
    for (const r of app.runs) c[r.sp] = (c[r.sp] || 0) + 1;
    return c;
  });
  const sources = $derived([...new Set(app.runs.map((r) => r.src))]);

  // Set membership as a checkbox, for a function binding: bind:checked={get, set}
  const member = (set, key) => [() => set.has(key), (on) => (on ? set.add(key) : set.delete(key))];
  const togglePanel = (name) => (app.panel = app.panel === name ? null : name);

  // Keyboard shortcuts (shown in the tooltips through aria-keyshortcuts). Ignored with Cmd/Ctrl,
  // so browser shortcuts keep working, and while typing in a field. Checkboxes, sliders and colour
  // pickers don't count as fields: they keep the focus after a click.
  function shortcut(e) {
    if (e.metaKey || e.ctrlKey || e.isComposing) return;
    if (
      e.target.closest?.(
        'input:not([type=checkbox], [type=radio], [type=range], [type=color]), textarea, select, [contenteditable]',
      )
    )
      return;
    // Alt+digit toggles a layer. Read e.code: on a Mac, Alt changes the character in e.key.
    if (e.altKey) {
      const n = /^Digit([1-9])$/.exec(e.code)?.[1],
        l = n && LAYERS[n - 1];
      if (l) {
        s[l.key] = !s[l.key];
        e.preventDefault();
      }
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'f') {
      collapsed = false;
      // the field is hidden while the panel is collapsed: focus it once it's displayed again
      requestAnimationFrame(() => {
        const f = document.getElementById('placeFilter');
        f?.focus();
        f?.select();
      });
    } else if (k === 's') s.stats = !s.stats;
    else if (k === ',') togglePanel('settings');
    else if (/^[1-9]$/.test(k) && BASE_KEYS[k - 1]) s.base = BASE_KEYS[k - 1];
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={shortcut} />

<div
  class="floating panel sheet"
  class:collapsed
  id="panel"
  use:sheet={{
    isCollapsed: () => collapsed,
    onDown: () => (collapsed = true),
    onUp: () => (collapsed = false),
    onTap: () => (collapsed = !collapsed),
  }}
>
  <div class="grabber" aria-hidden="true"></div>
  <h1>
    <span
      >My runs{#if app.info.demo}<span class="demo">Demo</span>{/if}</span
    >
    <span class="actions">
      <IconButton label="About RunHeat" on={app.panel === 'welcome'} onclick={() => togglePanel('welcome')}
        ><Info /></IconButton
      >
      <IconButton
        label="Import runs"
        accent={app.info.demo || !app.runs.length}
        on={app.panel === 'data'}
        onclick={() => togglePanel('data')}><Upload /></IconButton
      >
      <IconButton label="Statistics" aria-keyshortcuts="S" on={s.stats} onclick={() => (s.stats = !s.stats)}
        ><Chart /></IconButton
      >
      <IconButton
        label="Display settings"
        aria-keyshortcuts=","
        on={app.panel === 'settings'}
        onclick={() => togglePanel('settings')}><Gear /></IconButton
      >
    </span>
  </h1>

  <div class="body">
    <div class="totals">
      <div><b><Count value={app.sel.length} format={nf} /></b><span>runs</span></div>
      <div><b><Count value={km} format={nf} /></b><span>km</span></div>
    </div>

    <div class="label"><span>Basemap</span></div>
    <Segmented options={baseOptions} bind:value={s.base} />

    <div class="label"><span>Layers</span></div>
    <div class="grid2">
      {#each LAYERS as l, i (l.key)}
        <Toggle bind:checked={s[l.key]} title={l.title} label={l.label} shortcut="Alt+{i + 1}" />
      {/each}
    </div>

    <PeriodNav />

    <div class="label"><span>Activities</span></div>
    <div class="row">
      <!-- every type is listed; the ones missing from the data are disabled -->
      {#each Object.keys(SPORTS) as sp (sp)}
        {@const n = nBySport[sp] || 0}
        {@const [get, set] = member(app.sports, sp)}
        <Toggle
          compact
          bind:checked={get, set}
          disabled={!n}
          label={SPORTS[sp].label}
          title={n
            ? `${SPORTS[sp].label} · ${plural(n, 'activity')}`
            : `${SPORTS[sp].label} · none in your data`}
        >
          <SportIcon {sp} />
        </Toggle>
      {/each}
    </div>

    <Places />

    <div class="label"><span>Sources</span></div>
    <div class="row">
      {#each sources as src (src)}
        {@const [get, set] = member(app.sources, src)}
        <Toggle bind:checked={get, set} label={src[0].toUpperCase() + src.slice(1)} />
      {/each}
    </div>

    <button class="btn" onclick={() => app.area && mapCtl.fit(app.area, { maxZoom: 22, duration: 1000 })}
      >Back to my main area</button
    >
  </div>
</div>

<style>
  .panel {
    top: 16px;
    left: 16px;
    width: 340px;
  }
  h1 {
    font-size: 15px;
    margin: 0 0 12px;
    font-weight: 600;
    letter-spacing: 0.02em;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .actions {
    display: flex;
    gap: 4px;
  }
  .demo {
    margin-left: 8px;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 11px;
    font-weight: 600;
    vertical-align: 2px;
  }
  .totals {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 6px;
  }
  .totals b {
    display: block;
    font-size: 22px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .totals span {
    color: var(--muted);
    font-size: 12px;
  }
  @media (max-width: 600px) {
    .collapsed .body {
      display: none;
    }
    .collapsed h1 {
      margin-bottom: 0;
    }
  }
</style>
