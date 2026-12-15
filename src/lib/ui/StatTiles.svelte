<script lang="ts">
  interface Tile {
    label: string;
    value: string;
    /** Riga piccola sotto il valore, per esempio la variazione. */
    detail?: string;
    /** Come VoiceOver legge la riga piccola, se da sola non basta. */
    detailLabel?: string;
  }

  interface Props {
    /** Numeri in evidenza, ognuno col suo nome (specifica §2: numeri grandi e leggibili). */
    tiles: readonly Tile[];
    /** Caselle per riga; predefinito: tutte su una riga. */
    columns?: number;
  }

  let { tiles, columns }: Props = $props();

  // Un valore lungo ("12.345 kg", "9 h 45 min") rimpicciolisce tutta la riga, che resta uniforme.
  const compact = $derived(tiles.some((tile) => tile.value.length > 8));
</script>

<dl class="tiles" class:compact style:--columns={columns ?? tiles.length}>
  {#each tiles as tile (tile.label)}
    <div class="tile">
      <dt>{tile.label}</dt>
      <dd class="value">{tile.value}</dd>
      {#if tile.detail}
        <dd class="detail">
          {#if tile.detailLabel}
            <span aria-hidden="true">{tile.detail}</span><span class="visually-hidden">{tile.detailLabel}</span>
          {:else}
            {tile.detail}
          {/if}
        </dd>
      {/if}
    </div>
  {/each}
</dl>

<style>
  .tiles {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: var(--space-4) var(--space-3);
    margin: 0;
  }

  .tile {
    display: grid;
    align-content: start;
    gap: 2px;
    min-width: 0;
  }

  dt {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
  }

  dd {
    margin: 0;
  }

  .value {
    font-size: 22px;
    font-weight: 750;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }

  .compact .value {
    font-size: 18px;
  }

  .detail {
    color: var(--text-2);
    font-size: 13px;
    font-weight: 600;
  }
</style>
