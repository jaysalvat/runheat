<script>
  // Presentation video: grows out of the button that opened it, and shrinks back into it.
  // A modal <dialog> (focus kept inside, Esc closes); the video is only fetched once opened.
  // AV1 for the browsers that read it (a third lighter), H.264 otherwise.
  import { cubicOut } from 'svelte/easing';
  import { promo, promoVertical } from '../lib/promo.js';
  import { reduced, springOut } from '../lib/motion.svelte.js';
  import IconButton from './ui/IconButton.svelte';

  let { from, onclose } = $props(); // from: the button, for the morph
  // kept from the opening: the parent clears `from` as soon as the player starts closing
  // svelte-ignore state_referenced_locally
  const origin = from;

  // Picked once, at the opening: turning the phone doesn't start it again
  const tall = !!promoVertical && matchMedia('(orientation: portrait) and (max-width: 600px)').matches;
  const film = tall ? promoVertical : promo;
  const AV1 = 'video/mp4; codecs="av01.0.08M.08, mp4a.40.2"';

  // The frame starts on the button (same centre, its width) and lands in its place
  function morph(node, { duration, easing }) {
    if (reduced()) return { duration: 150, css: (t) => `opacity:${t}` };
    const a = origin?.getBoundingClientRect(),
      b = node.getBoundingClientRect();
    if (!a || !b.width) return { duration: 0 };
    const dx = a.left + a.width / 2 - (b.left + b.width / 2),
      dy = a.top + a.height / 2 - (b.top + b.height / 2),
      s = a.width / b.width;
    return {
      duration,
      easing,
      css: (t, u) =>
        `opacity:${Math.min(1, t * 4)};` +
        `transform:translate(${u * dx}px,${u * dy}px) scale(${s + (1 - s) * t});`,
    };
  }
  const scrim = (node, { duration }) => ({ duration, css: (t) => `opacity:${t}` });

  // showModal(): top layer, inert page behind. Esc goes through the outro instead of closing at once.
  function modal(dialog) {
    dialog.showModal();
    const cancel = (e) => {
      e.preventDefault();
      onclose();
    };
    dialog.addEventListener('cancel', cancel);
    return {
      destroy() {
        dialog.removeEventListener('cancel', cancel);
        origin?.focus({ preventScroll: true }); // removed without close(): give the focus back
      },
    };
  }
</script>

<!-- a click on the dark area around the video closes it -->
<dialog
  class="player"
  aria-label="RunHeat presentation video"
  use:modal
  onclick={(e) => e.target === e.currentTarget && onclose()}
  in:scrim|global={{ duration: 300 }}
  out:scrim|global={{ duration: 240 }}
>
  <div
    class="frame"
    class:tall
    in:morph|global={{ duration: 560, easing: springOut }}
    out:morph|global={{ duration: 280, easing: cubicOut }}
  >
    <video controls autoplay playsinline poster={film.picture}>
      <source src={film.av1} type={AV1} />
      <source src={film.h264} type="video/mp4" />
    </video>
    <span class="close"><IconButton label="Close the video" onclick={onclose}>✕</IconButton></span>
  </div>
</dialog>

<style>
  .player {
    /* the dialog is the whole page: a dimmed, blurred map with the video in the middle */
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 24px;
    border: 0;
    display: grid;
    place-items: center;
    background: rgba(5, 7, 9, 0.72);
    backdrop-filter: blur(8px);
    color: var(--text);
  }
  .player::backdrop {
    background: none;
  }
  .frame {
    position: relative;
    --ratio: 16 / 9;
    width: min(100%, 1100px, (100dvh - 48px) * var(--ratio));
    aspect-ratio: var(--ratio);
    border-radius: 14px;
    overflow: hidden;
    background: #000;
    border: 1px solid var(--panel-border);
    box-shadow: var(--shadow);
    transform-origin: center;
  }
  .frame.tall {
    --ratio: 9 / 16;
  }
  video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  /* above the video, out of the way of its own controls */
  .close {
    position: absolute;
    top: 10px;
    right: 10px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(6px);
  }
  .close :global(button) {
    color: #fff;
  }
  @media (max-width: 600px) {
    .player {
      padding: 12px;
    }
    .frame {
      border-radius: 10px;
    }
  }
</style>
