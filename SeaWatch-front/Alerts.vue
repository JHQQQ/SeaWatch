<script setup>
import { ref, computed } from "vue";
import {
  ArrowLeft,
  SlidersHorizontal,
  TriangleAlert,
  Search,
  Thermometer,
  Waves,
  Wind,
  ListFilter,
  Activity,
} from "@lucide/vue";
import {
  defaults,
  categories,
  emptyFilters,
  rangeError,
  filterRows,
  analyze,
} from "./observations.js";
import RangeFields from "./RangeFields.vue";
import Records from "./Records.vue";
const props = defineProps({ dataset: Object });
const columns = [7, 0, 2];
const rules = [
  { key: "wave", label: "有效波高", unit: "m", icon: Waves },
  { key: "wind", label: "风速", unit: "m/s", icon: Wind },
  {
    key: "temperature",
    label: "1 小时水温变化绝对值",
    unit: "°C",
    icon: Thermometer,
  },
];
const filters = ref(emptyFilters(columns)),
  limits = ref({ ...defaults });
const view = ref("abnormal"),
  message = ref("");
const applied = ref({
  filters: emptyFilters(columns),
  limits: { ...defaults },
});
const changed = computed(
  () =>
    JSON.stringify(applied.value) !==
    JSON.stringify({ filters: filters.value, limits: limits.value }),
);
function search() {
  message.value = rangeError(filters.value);
  if (message.value) return;
  applied.value = {
    filters: JSON.parse(JSON.stringify(filters.value)),
    limits: { ...limits.value },
  };
  view.value = "abnormal";
}
function reset() {
  filters.value = emptyFilters(columns);
  limits.value = { ...defaults };
  search();
}
const analysis = computed(() =>
  analyze(
    filterRows(props.dataset.rows, applied.value.filters),
    applied.value.limits,
  ),
);
const cards = computed(() => [
  {
    key: "all",
    label: "检索总数",
    count: analysis.value.results.length,
    icon: ListFilter,
  },
  {
    key: "abnormal",
    label: "异常记录",
    count: analysis.value.abnormal,
    icon: TriangleAlert,
  },
  ...rules.map(({ key, icon }) => ({
    key,
    label: categories[key],
    count: analysis.value.counts[key],
    icon,
  })),
]);
const displayed = computed(() =>
  analysis.value.results.filter((r) => {
    if (view.value === "all") return true;
    if (view.value === "abnormal") return r.tags.length > 0;
    return r.tags.includes(view.value);
  }),
);
</script>
<template>
  <main>
    <div class="row">
      <div>
        <b>41049 号浮标　/　2023 年 1 月</b>
        <h1>海洋环境异常预警页面</h1>
      </div>
      <a href="#/" class="button outline"><ArrowLeft />返回观测明细</a>
    </div>
    <form class="advanced" @submit.prevent="search">
      <div class="row">
        <h2><SlidersHorizontal />高级检索</h2>
        <small>条件可任意组合，留空不限，区间包含上下限。</small>
      </div>
      <RangeFields v-model="filters" :columns="columns" />
      <div class="limits">
        <div class="row">
          <h3>预警阈值</h3>
          <small
            >严格超过时标记。水温与前一小时比较，按完整时间序列计算。</small
          >
        </div>
        <div class="rules">
          <label v-for="rule in rules" :key="rule.key">
            {{ rule.label }} &gt;
            <input
              type="number"
              :aria-label="rule.label + '警戒值'"
              min="0"
              step="any"
              required
              v-model="limits[rule.key]"
            />
            {{ rule.unit }}
          </label>
        </div>
      </div>
      <div class="row">
        <span v-if="message" role="alert">{{ message }}</span>
        <small v-else>{{
          changed
            ? "条件已修改，请点击「检索预警」更新结果。"
            : "历史数据分析 · 经验阈值仅用于教学演示"
        }}</small>
        <div class="actions">
          <button type="button" class="light" @click="reset">重置</button
          ><button><Search />检索预警</button>
        </div>
      </div>
    </form>
    <section>
      <div class="row">
        <h2><Activity />异常预警结果</h2>
        <small>异常记录按时间去重，同一条记录可触发多类预警。</small>
      </div>
      <div class="counts">
        <button
          v-for="c in cards"
          :key="c.key"
          :aria-pressed="view === c.key"
          @click="view = c.key"
        >
          <span><component :is="c.icon" />{{ c.label }}</span>
          <strong>{{ c.count }}</strong> 条
        </button>
      </div>
      <div class="row">
        <b aria-live="polite">当前显示 {{ displayed.length }} 条</b>
        <label class="toggle"
          ><input
            type="checkbox"
            :checked="view !== 'all'"
            @change="view = $event.target.checked ? 'abnormal' : 'all'"
          />仅显示异常</label
        >
      </div>
      <Records :rows="displayed" :columns="columns" alerts>
        {{
          analysis.results.length
            ? "当前分类下无异常记录，可切换到「检索总数」查看全部样本。"
            : "没有符合检索条件的样本，请调整区间。"
        }}
      </Records>
    </section>
  </main>
</template>
<style scoped>
.advanced {
  display: grid;
  gap: 20px;
  grid-template-columns: minmax(0, 1fr);
}
h2,
h3,
.rules label,
.counts span,
.toggle {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0;
}
h2 svg {
  color: #007c79;
}
h3 {
  font-size: 14px;
}
.limits {
  background: #f1f7fa;
  border-radius: 10px;
  padding: 15px 18px;
}
.rules,
.counts {
  display: grid;
  gap: 12px;
  margin-top: 14px;
}
.rules {
  grid-template-columns: 1fr 1fr 1.35fr;
}
.rules input {
  width: 92px;
}
.counts {
  grid-template-columns: repeat(5, 1fr);
  margin: 20px 0;
}
.counts button {
  text-align: left;
  display: block;
  color: #455f77;
  background: #f7fafc;
  border: 1px solid #e0e9ef;
  padding: 14px 16px;
}
.counts strong {
  margin: 6px 4px 0 0;
  font-size: 26px;
}
.counts button[aria-pressed="true"] {
  background: #fff1f0;
  border-color: #f3968b;
  color: #a93732;
}
.counts button[aria-pressed="true"] strong,
.counts svg {
  color: #be3d33;
}
.counts button:first-child[aria-pressed="true"] {
  background: #e4f6f7;
  border-color: #08847d;
  color: #045658;
}
.counts button:first-child :is(svg, strong) {
  color: #007c79;
}
.toggle {
  cursor: pointer;
}
.toggle input {
  accent-color: #057d79;
  width: 16px;
  height: 16px;
}
@media (max-width: 960px) {
  .rules,
  .counts {
    grid-template-columns: repeat(2, 1fr);
  }
  .rules label:last-child,
  .counts button:first-child {
    grid-column: 1/-1;
  }
}
@media (max-width: 630px) {
  .rules {
    grid-template-columns: 1fr;
  }
  .rules input {
    width: 74px;
  }
  .rules label {
    font-size: 13px;
    flex-wrap: wrap;
  }
  .counts {
    gap: 8px;
  }
  .counts button {
    font-size: 13px;
    padding: 10px;
  }
}
</style>
