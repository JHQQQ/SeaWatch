<script setup>
import { ref, computed, watch } from "vue";
import { ChevronLeft, ChevronRight, ArrowUp, ArrowDown } from "@lucide/vue";
import { fmt, names, units, categories } from "./observations.js";
const props = defineProps({ rows: Array, columns: Array, alerts: Boolean });
const reverse = ref(false),
  page = ref(1);
const pages = computed(() => Math.ceil(props.rows.length / 10));
const visible = computed(() =>
  (reverse.value ? [...props.rows].reverse() : props.rows).slice(
    (page.value - 1) * 10,
    page.value * 10,
  ),
);
watch([() => props.rows, reverse], () => (page.value = 1));
</script>
<template>
  <div class="scroll">
    <table :class="{ warnings: alerts }">
      <thead>
        <tr>
          <th :aria-sort="reverse ? 'descending' : 'ascending'">
            <button class="sort" @click="reverse = !reverse">
              时间 UTC <ArrowDown v-if="reverse" /><ArrowUp v-else />
            </button>
          </th>
          <th v-for="i in columns" :key="i">{{ names[i] }} ({{ units[i] }})</th>
          <template v-if="alerts"
            ><th>1 小时温差 (°C)</th>
            <th class="labels">预警标记</th></template
          >
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="r in visible"
          :key="r.stamp"
          :class="{ danger: r.tags?.length }"
        >
          <td>{{ r.time }}</td>
          <td
            :data-name="names[i] + ' (' + units[i] + ')'"
            v-for="i in columns"
            :key="i"
            :class="{ filled: r.flags[i] }"
          >
            {{ fmt(r.v[i]) }}{{ r.flags[i] ? "*" : "" }}
          </td>
          <template v-if="alerts">
            <td data-name="1 小时温差 (°C)">
              {{ r.delta > 0 ? "+" : "" }}{{ fmt(r.delta) }}
            </td>
            <td class="labels">
              <span v-for="tag in r.tags" :key="tag">{{
                categories[tag]
              }}</span><small v-if="!r.tags.length">未触发</small>
            </td>
          </template>
        </tr>
      </tbody>
    </table>
  </div>
  <p v-if="!rows.length" class="empty">
    <slot>暂无符合条件的记录，请调整筛选区间。</slot>
  </p>
  <footer v-else>
    <small>橙色 * 为单点线性插补　·　— 为缺测</small>
    <div class="actions">
      <button class="light" :disabled="page === 1" @click="page--">
        <ChevronLeft />上一页
      </button>
      {{ page }} / {{ pages }}
      <button class="light" :disabled="page >= pages" @click="page++">
        下一页<ChevronRight />
      </button>
    </div>
  </footer>
</template>
<style scoped>
.sort {
  background: none;
  color: inherit;
  padding: 0;
  font-weight: inherit;
  gap: 4px;
}
.sort svg {
  width: 15px;
}
.labels {
  text-align: left;
}
.labels span {
  border-radius: 5px;
  background: #ffdcda;
  color: #ab2626;
  font-weight: 550;
  padding: 4px 8px;
  margin-right: 5px;
  display: inline-block;
}
.danger {
  background: #fff0ef;
}
.danger:hover {
  background: #ffe7e4;
}
.danger td {
  border-bottom-color: #ffdcd7;
}
.danger td:first-child {
  box-shadow: inset 3px 0 #ea6764;
}
.empty {
  text-align: center;
  padding: 32px 0;
}
footer {
  justify-content: space-between;
}

@media (max-width: 690px) {
  .warnings,
  .warnings tbody,
  .warnings thead,
  .warnings th:first-child {
    display: block;
  }
  .warnings th:not(:first-child) {
    display: none;
  }
  .warnings tr {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .warnings th,
  .warnings td:first-child,
  .warnings td.labels {
    grid-column: 1/-1;
  }
  .warnings tbody tr {
    margin-top: 10px;
    border: 1px solid #dfe9ef;
    border-radius: 7px;
    overflow: hidden;
  }
  .warnings td {
    white-space: normal;
    text-align: left;
    border: 0;
    padding: 7px 10px;
  }
  .warnings td:first-child {
    font-weight: 600;
  }
  .warnings td[data-name]::before {
    content: attr(data-name);
    display: block;
    color: #587082;
    font-size: 12px;
    margin-bottom: 2px;
  }
  .labels span {
    margin-bottom: 4px;
  }
}
</style>
