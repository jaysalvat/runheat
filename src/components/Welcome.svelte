<script>
  // Welcome popup: what RunHeat is, its video, where to start. Opens at launch until the first
  // import; the ⓘ button of the side panel opens it at any time.
  import { app } from '../lib/app.svelte.js';
  import { promo } from '../lib/promo.js';
  import { sheet } from '../lib/sheet.js';
  import { pop, springOut } from '../lib/motion.svelte.js';
  import IconButton from './ui/IconButton.svelte';
  import VideoPlayer from './VideoPlayer.svelte';

  const BASE = import.meta.env.BASE_URL;
  const close = () => (app.panel = null);

  // The thumbnail the full player grows out of (null: player closed)
  let video = $state(null);
</script>

<!-- Esc while the video plays belongs to the player -->
<svelte:window onkeydown={(e) => e.key === 'Escape' && !video && close()} />

<div
  class="floating popup welcome sheet"
  role="dialog"
  aria-label="Welcome to RunHeat"
  use:sheet={{ onDown: close, onTap: close }}
  in:pop|global={{ scale: 0.6, fade: false, easing: springOut }}
  out:pop|global={{ duration: 160, scale: 0.6 }}
>
  <div class="grabber" aria-hidden="true"></div>
  <h2>
    <span class="brand"><img src="{BASE}favicon.svg" alt="" width="28" height="28" />RunHeat</span>
    <IconButton label="Close" onclick={close}>✕</IconButton>
  </h2>
  <p class="lead">Every run you've ever done, on one map.</p>
  <p class="text">
    Routes, heatmaps, the paths you've never taken, your records and how the year is going. Drop your Strava
    or Garmin export, Nike Run Club data or GPX, TCX and FIT files: everything stays in your browser, nothing
    is uploaded.
  </p>

  {#if promo}
    <button
      class="thumb"
      aria-label="Watch the presentation video"
      onclick={(e) => (video = e.currentTarget)}
    >
      <img src={promo.picture} alt="" loading="lazy" />
      <span class="play" aria-hidden="true"
        ><svg viewBox="0 0 24 24" width="18" height="18"
          ><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg
        ></span
      >
      <span class="cap">Watch the 30-second tour</span>
    </button>
  {/if}

  <div class="actions">
    {#if app.info.demo || !app.runs.length}
      <button class="btn primary" onclick={() => (app.panel = 'data')}>Import my runs</button>
      {#if app.runs.length}<button class="btn" onclick={close}>Explore the demo</button>{/if}
    {:else}
      <button class="btn primary" onclick={close}>Back to my runs</button>
    {/if}
  </div>
</div>

{#if video}<VideoPlayer from={video} onclose={() => (video = null)} />{/if}

<style>
  .welcome {
    width: 340px;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-size: 17px;
  }
  .brand img {
    border-radius: 7px;
  }
  .lead {
    margin: 0 0 6px;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
  }
  .text {
    margin: 0 0 14px;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.5;
  }
  /* the video's poster as a small player: the play button grows on hover */
  .thumb {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    padding: 0;
    border: 1px solid var(--panel-border);
    border-radius: 10px;
    overflow: hidden;
    background: #000;
    cursor: pointer;
  }
  .thumb img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.85;
    transition: opacity 0.3s var(--ease);
  }
  .play {
    position: absolute;
    top: 50%;
    left: 50%;
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    margin: -23px 0 0 -23px;
    border-radius: 50%;
    border: 2px solid var(--accent);
    color: var(--accent);
    background: rgba(0, 0, 0, 0.25);
    transition:
      scale 0.3s var(--ease),
      background 0.3s var(--ease);
  }
  .play svg {
    margin-left: 2px; /* optical centre of the triangle */
  }
  .cap {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 18px 10px 8px;
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    text-align: left;
  }
  .thumb:hover img {
    opacity: 1;
  }
  .thumb:hover .play {
    scale: 1.08;
    background: rgba(0, 0, 0, 0.45);
  }
  .actions {
    display: flex;
    gap: 6px;
  }
  .actions .btn {
    flex: 1;
  }
</style>
