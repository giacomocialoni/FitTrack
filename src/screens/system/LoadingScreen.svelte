<script lang="ts">
  const mark = `${import.meta.env.BASE_URL}icons/mark.svg`;
</script>

<!-- Di solito dura un attimo: il logo compare solo se il caricamento si prolunga. -->
<div class="loading" role="status" aria-label="Caricamento dei dati">
  <img src={mark} alt="" width="72" height="72" />
</div>

<style>
  .loading {
    display: grid;
    place-items: center;
    min-height: 100dvh;
  }

  img {
    opacity: 0;
    animation: appear var(--duration-slow) var(--ease-out) 400ms forwards;
  }

  @keyframes appear {
    to {
      opacity: 1;
    }
  }
</style>
