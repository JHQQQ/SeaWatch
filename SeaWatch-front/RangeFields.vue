<script setup>
import { names, units, first, last } from "./observations.js";
const filters = defineModel({ required: true });
defineProps({ columns: Array });
</script>
<template>
  <div class="ranges">
    <fieldset class="time-field">
      <legend>观测时间 (UTC)</legend>
      <div>
        <input
          aria-label="开始时间"
          type="datetime-local"
          :min="first + 'T00:00'"
          :max="last + 'T23:59'"
          v-model="filters.time.min"
        />
        至
        <input
          aria-label="结束时间"
          type="datetime-local"
          :min="first + 'T00:00'"
          :max="last + 'T23:59'"
          v-model="filters.time.max"
        />
      </div>
    </fieldset>
    <fieldset v-for="i in columns" :key="i">
      <legend>{{ names[i] }} ({{ units[i] }})</legend>
      <div>
        <input
          :aria-label="names[i] + '下限'"
          type="number"
          step="any"
          v-model="filters[i].min"
          placeholder="下限"
        />
        至
        <input
          :aria-label="names[i] + '上限'"
          type="number"
          step="any"
          v-model="filters[i].max"
          placeholder="上限"
        />
      </div>
    </fieldset>
  </div>
</template>
<style scoped>
.ranges {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 22px;
  width: 100%;
}
fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  font-weight: 550;
  margin-bottom: 8px;
  padding: 0;
}
fieldset div {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #667e90;
}
input {
  width: 0;
  min-width: 0;
  flex: 1;
  padding: 9px;
  color: #12344c;
}
.time-field {
  grid-column: 1/-1;
}
.time-field div {
  max-width: 540px;
}
@media (max-width: 900px) {
  .ranges {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 630px) {
  .ranges {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .time-field div {
    flex-direction: column;
    align-items: start;
    gap: 5px;
  }
  .time-field input {
    width: 100%;
    flex: auto;
  }
}
</style>
