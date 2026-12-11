<script>
  // Animated number: counts up to `value`, formatted at every frame ("–" without a value)
  import { counter } from '../../lib/motion.svelte.js';

  let { value, format = (v) => String(Math.round(v)), delay = 0 } = $props();
  // svelte-ignore state_referenced_locally
  const n = counter(() => value, { delay });
</script>

{value == null ? '–' : format(n.current)}
