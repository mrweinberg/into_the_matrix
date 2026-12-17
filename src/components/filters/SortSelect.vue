<template>
  <div class="sort-select-group">
    <label class="sort-label" for="sort-select">SORT:</label>
    <select
      id="sort-select"
      class="sort-select-input"
      :value="modelValue"
      @change="$emit('update:modelValue', $event.target.value)"
    >
      <option value="color">Color</option>
      <option value="name">Name</option>
      <option value="code">Collector Number</option>
      <option value="rarity">Rarity</option>
      <option value="mana">Mana Value</option>
    </select>
  </div>
</template>

<script setup>
defineProps({
  modelValue: {
    type: String,
    default: 'color'
  }
})

defineEmits(['update:modelValue'])
</script>

<style scoped>
.sort-select-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sort-label {
  font-size: 0.78rem;
  color: #a0a0a0;
  font-weight: bold;
  letter-spacing: 1px;
}

.sort-select-input {
  background: #000;
  border: 1px solid var(--matrix-green);
  color: #fff;
  padding: 5px 10px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
  cursor: pointer;
}

.sort-select-input:focus {
  outline: none;
  box-shadow: 0 0 6px rgba(0, 255, 65, 0.4);
}
</style>
