<script>
  import Svg from './Svg.svelte';
  let { size = 16 } = $props();
</script>

<Svg {size}>
  <circle cx="12" cy="12" r="9.5" />
  <path d="M12 11v5.5" />
  <path d="M12 7.6v.1" stroke-width="2.6" />
</Svg>
