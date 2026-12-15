<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import {
  Wind,
  Waves,
  Thermometer,
  Gauge,
  Download,
  TriangleAlert,
  ListFilter,
  X,
  Search,
} from "@lucide/vue";
import {
  names,
  units,
  first,
  last,
  columns,
  emptyFilters,
  filterRows,
  rangeError,
  fmt,
} from "./observations.js";
import Records from "./Records.vue";
import RangeFields from "./RangeFields.vue";
import { init, use } from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CanvasRenderer,
]);

const props = defineProps({ dataset: Object });
const icons = { 0: Wind, 2: Waves, 7: Thermometer, 5: Gauge };
const quality = ref("全部记录"),
  metric = ref(2),
  plot = ref(),
  dialog = ref();
const filters = ref(emptyFilters(columns)),
  draft = ref(emptyFilters(columns));
const from = ref(first),
  to = ref(last),
  error = ref(""),
  rangeMessage = ref("");
let observer, chart;
const rows = computed(() =>
  filterRows(props.dataset.rows, filters.value).filter(
    (r) =>
      quality.value === "全部记录" ||
      r.flags.includes(true) === (quality.value === "含插补"),
  ),
);
const summary = computed(() =>
  ["time", ...columns].flatMap((key) => {
    const { min, max } = filters.value[key];
    if (min === "" && max === "") return [];
    const label = key === "time" ? "时间" : names[key];
    const format = (x) => (key === "time" ? x.slice(5).replace("T", " ") : x);
    const range =
      min === ""
        ? "≤ " + format(max)
        : max === ""
          ? "≥ " + format(min)
          : format(min) + " – " + format(max);
    return [label + " " + range + (units[key] ? " " + units[key] : "")];
  }),
);
function search() {
  if (from.value > to.value) {
    error.value = "开始日期不能晚于结束日期";
    return;
  }
  error.value = "";
  filters.value.time = { min: from.value + "T00:00", max: to.value + "T23:59" };
}
function reset() {
  quality.value = "全部记录";
  filters.value = emptyFilters(columns);
  from.value = first;
  to.value = last;
  error.value = "";
}
function openDialog() {
  draft.value = JSON.parse(JSON.stringify(filters.value));
  rangeMessage.value = "";
  dialog.value.showModal();
}
function apply() {
  rangeMessage.value = rangeError(draft.value);
  if (rangeMessage.value) return;
  filters.value = draft.value;
  from.value = filters.value.time.min.slice(0, 10) || first;
  to.value = filters.value.time.max.slice(0, 10) || last;
  error.value = "";
  dialog.value.close();
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
function stats(i) {
  const a = rows.value.map((r) => r.v[i]).filter(Number.isFinite);
  return [mean(a), Math.max(...a)].map(fmt);
}
const ranks = computed(() =>
  names
    .map((name, i) => {
      const pairs = rows.value
        .map((r) => [r.v[i], r.v[2]])
        .filter((p) => p.every(Number.isFinite));
      const x = mean(pairs.map((p) => p[0])),
        y = mean(pairs.map((p) => p[1]));
      let xy = 0,
        xx = 0,
        yy = 0;
      for (const [a, b] of pairs) {
        xy += (a - x) * (b - y);
        xx += (a - x) ** 2;
        yy += (b - y) ** 2;
      }
      return { name, i, r: xy / Math.sqrt(xx * yy) };
    })
    .filter((o) => o.i !== 2 && Number.isFinite(o.r))
    .sort((a, b) => Math.abs(b.r) - Math.abs(a.r)),
);
function draw() {
  const i = metric.value;
  chart.setOption(
    {
      color: ["#007f86", "#ef9341"],
      grid: { left: 44, right: 20, top: 42, bottom: 32 },
      legend: { top: 5, right: 10, icon: "roundRect", itemHeight: 4 },
      tooltip: { trigger: "axis", valueFormatter: fmt },
      xAxis: {
        type: "category",
        data: rows.value.map((r) => r.time),
        axisLabel: { color: "#607588", hideOverlap: true },
        boundaryGap: false,
      },
      yAxis: {
        type: "value",
        scale: true,
        splitLine: { lineStyle: { color: "#e5edf3" } },
      },
      series: (i === 2 ? [2, 9] : [i]).map((j) => ({
        type: "line",
        name: names[j] || "3 小时中位数",
        showSymbol: rows.value.length < 30,
        lineStyle: { width: 1.8 },
        areaStyle: j === i ? { opacity: 0.08 } : undefined,
        data: rows.value.map((r) => r.v[j]),
      })),
    },
    true,
  );
}
watch([rows, metric], draw, { flush: "post" });
onMounted(() => {
  chart = init(plot.value);
  observer = new ResizeObserver(() => chart.resize());
  observer.observe(plot.value);
  draw();
});
onUnmounted(() => {
  observer.disconnect();
  chart.dispose();
});
function download() {
  const blob = new Blob(
    [
      "\uFEFF" +
        [props.dataset.header, ...rows.value.map((r) => r.line)].join("\r\n"),
    ],
    { type: "text/csv" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "NOAA-41049.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
</script>
<template>
  <main>
    <div class="row">
      <div>
        <b>北大西洋　/　百慕大南侧</b>
        <h1>41049 号浮标观测</h1>
      </div>
      <div class="actions">
        <a class="button" href="#/alerts"><TriangleAlert />异常预警分析</a>
        <button class="outline" :disabled="!rows.length" @click="download">
          <Download />导出 CSV
        </button>
      </div>
    </div>
    <form @submit.prevent="search">
      <label
        >观测日期 · UTC
        <input
          aria-label="开始日期"
          type="date"
          v-model="from"
          :min="first"
          :max="last"
          required
      /></label>
      至
      <input
        aria-label="结束日期"
        type="date"
        v-model="to"
        :min="first"
        :max="last"
        required
      />
      <select aria-label="数据质量" v-model="quality">
        <option>全部记录</option>
        <option>纯实测</option>
        <option>含插补</option>
      </select>
      <button><Search />查询</button>
      <button type="button" class="light" @click="reset">重置</button>
      <button type="button" class="outline" @click="openDialog">
        <ListFilter />区间筛选{{
          summary.length ? " (" + summary.length + ")" : ""
        }}
      </button>
      <div class="selection" v-if="summary.length">
        <span v-for="item in summary" :key="item">{{ item }}</span>
      </div>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="cards">
      <article v-for="i in [2, 0, 7, 5]" :key="i">
        <div class="row">
          <small>平均{{ names[i] }}</small
          ><component :is="icons[i]" />
        </div>
        <div>
          <strong>{{ stats(i)[0] }}</strong> {{ units[i] }}
        </div>
        峰值 {{ stats(i)[1] }} {{ units[i] }}
      </article>
    </div>
    <div class="charts">
      <section>
        <div class="row">
          <h2>观测趋势 · {{ units[metric] }}</h2>
          <select aria-label="趋势指标" v-model="metric">
            <option v-for="(n, i) in names" :value="i">{{ n }}</option>
          </select>
        </div>
        <div ref="plot" class="plot"></div>
      </section>
      <section>
        <h2>波高相关性 <small>Pearson r</small></h2>
        <p v-if="!ranks.length">有效样本不足</p>
        <div class="rank" v-for="o in ranks">
          {{ o.name }}
          <div>
            <div
              :style="{
                width: Math.abs(o.r) * 100 + '%',
                background: o.r > 0 ? '#0ba69c' : '#ee9647',
              }"
            ></div>
          </div>
          {{ o.r.toFixed(3) }}
        </div>
      </section>
    </div>

    <section>
      <div class="row">
        <h2>
          观测明细 <small>共 {{ rows.length }} 条</small>
        </h2>
        <button class="light" @click="openDialog">
          <ListFilter />区间筛选
        </button>
      </div>
      <Records :rows="rows" :columns="columns" />
    </section>
    <p>
      2023 年 1 月 · 每小时第 10
      分钟观测。导出包含插补标记、居中波高中位数、全月气压 Z-score
      和最小–最大归一化值。
    </p>
    <dialog ref="dialog" aria-labelledby="range-title">
      <form @submit.prevent="apply">
        <div class="row">
          <h2 id="range-title">观测明细 · 区间筛选</h2>
          <button
            class="light"
            type="button"
            aria-label="关闭"
            @click="dialog.close()"
          >
            <X />
          </button>
        </div>
        <p>
          区间包含上下限，留空表示不限。多个条件需同时满足，图表和导出会同步更新。
        </p>
        <RangeFields v-model="draft" :columns="columns" />
        <p v-if="rangeMessage" role="alert">{{ rangeMessage }}</p>
        <footer>
          <button
            type="button"
            class="light"
            @click="
              draft = emptyFilters(columns);
              rangeMessage = '';
            "
          >
            清空区间
          </button>
          <button type="submit">应用筛选</button>
        </footer>
      </form>
    </dialog>
  </main>
</template>
<style scoped>
.selection {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  width: 100%;
}
.selection span {
  color: #056969;
  background: #e4f5f5;
  border-radius: 5px;
  padding: 5px 10px;
  font-size: 13px;
}
dialog {
  color: inherit;
  border: 0;
  border-radius: 16px;
  padding: 0;
  width: min(94%, 940px);
  max-height: 90svh;
}
dialog::backdrop {
  background: #00243c77;
}
dialog form {
  display: block;
  margin: 0;
  border: 0;
  padding: 24px;
}
dialog p {
  margin: 10px 0 20px;
}
dialog footer {
  margin-top: 28px;
}
</style>
