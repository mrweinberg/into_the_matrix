<template>
  <div class="results-bar">
    <div class="results-text">
      <span class="prompt">&gt;</span>
      QUERY RESULTS: <strong>{{ count }}</strong>
      <template v-if="totalCount !== null"> / {{ totalCount }}</template>
      RECORDS
    </div>
    <div v-if="$slots.actions" class="results-actions">
      <slot name="actions"></slot>
    </div>
  </div>
</template>

<script setup>
defineProps({
  count: {
    type: Number,
    required: true
  },
  totalCount: {
    type: Number,
    default: null
  }
})
</script>

<style scoped>
.results-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  background: rgba(0, 255, 65, 0.05);
  border: 1px solid var(--matrix-green);
  border-top: none;
  border-radius: 0 0 8px 8px;
  padding: 12px 20px;
}

.results-text {
  color: var(--matrix-green);
  font-size: 0.85rem;
  letter-spacing: 1px;
}

.results-text strong {
  color: #fff;
  text-shadow: 0 0 10px var(--matrix-green);
}

.results-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.prompt {
  color: var(--matrix-green);
  margin-right: 8px;
}

@media (max-width: 600px) {
  .results-bar {
    padding: 10px 12px;
  }
}
</style>
