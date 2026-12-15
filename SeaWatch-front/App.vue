<script setup>
import { ref, computed, onMounted, watch, onUnmounted } from "vue";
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
const names = [
  "风速",
  "阵风",
  "有效波高",
  "主导波周期",
  "平均波周期",
  "气压",
  "气温",
  "水温",
  "露点",
];
const units = ["m/s", "m/s", "m", "s", "s", "hPa", "°C", "°C", "°C"];
const first = "2023-01-01",
  last = "2023-01-31";
const from = ref(first),
  to = ref(last),
  data = ref([]),
  quality = ref("全部记录"),
  metric = ref(2),
  page = ref(1),
  reverse = ref(false),
  error = ref(""),
  busy = ref(false);
const plot = ref();
let chart, header, observer;
async function search() {
  error.value = "";
  if (!from.value || !to.value || from.value > to.value) {
    error.value = "请检查起止日期";
    return;
  }
  busy.value = true;
  try {
    const res = await fetch(
      "/api/observations?from=" + from.value + "&to=" + to.value,
    );
    if (!res.ok) throw Error();
    const lines = (await res.text()).trim().split(/\r?\n/);
    header = lines.shift();
    data.value = lines.map((line) => {
      const cells = line.split(",");
      return {
        line,
        time: cells[0].slice(5, 16).replace("T", " "),
        v: cells.slice(1, 13).map((x) => (x === "" ? null : Number(x))),
        flags: cells.slice(13).map((x) => x === "true"),
      };
    });
  } catch {
    error.value = "查询失败，请检查后端服务";
    data.value = [];
  } finally {
    busy.value = false;
  }
}
const rows = computed(() =>
  data.value.filter(
    (r) =>
      quality.value === "全部记录" ||
      r.flags.includes(true) === (quality.value === "含插补"),
  ),
);
const visible = computed(() =>
  (reverse.value ? [...rows.value].reverse() : rows.value).slice(
    (page.value - 1) * 10,
    page.value * 10,
  ),
);
const pages = computed(() => Math.ceil(rows.value.length / 10));
const fmt = (x) => (Number.isFinite(x) ? x.toFixed(2) : "—");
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
      legend: { right: 10, icon: "roundRect", itemHeight: 4 },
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
watch(rows, () => (page.value = 1));
watch([rows, metric], draw, { flush: "post" });
onMounted(() => {
  chart = init(plot.value);
  observer = new ResizeObserver(() => chart.resize());
  observer.observe(plot.value);
  search();
});
onUnmounted(() => {
  observer.disconnect();
  chart.dispose();
});
function download() {
  const blob = new Blob(
    ["\uFEFF" + [header, ...rows.value.map((r) => r.line)].join("\r\n")],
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
  <header>
    <nav>
      <svg width="38" height="34" viewBox="0 0 38 34">
        <path
          v-for="y in [8, 16, 24]"
          :d="'M2 ' + y + ' q8 -8 17 0t17 0'"
          stroke="#50e2ce"
          stroke-width="4"
          fill="none"
        />
      </svg>
      SeaWatch <small>海洋浮标观测系统</small><span>NOAA / NDBC</span>
    </nav>
  </header>
  <main>
    <div class="row">
      <div>
        <b>北大西洋　/　百慕大南侧</b>
        <h1>41049 号浮标观测</h1>
      </div>
      <button :disabled="!rows.length" @click="download">↓　导出 CSV</button>
    </div>
    <form @submit.prevent="search">
      <label
        >观测日期 · UTC
        <input type="date" v-model="from" :min="first" :max="last" required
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
      <button :disabled="busy">查询</button
      ><button
        type="button"
        class="light"
        @click="
          from = first;
          to = last;
          quality = '全部记录';
          search();
        "
      >
        重置
      </button>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="cards">
      <article v-for="i in [2, 0, 7, 5]" :key="i">
        <small>平均{{ names[i] }}</small>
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
        <small>橙色 * 为单点线性插补　·　— 为缺测</small>
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>
                <button
                  class="light"
                  @click="
                    reverse = !reverse;
                    page = 1;
                  "
                >
                  时间 UTC {{ reverse ? "↓" : "↑" }}
                </button>
              </th>
              <th v-for="i in [2, 0, 7, 5, 1, 3, 4, 6, 8]">
                {{ names[i] }} ({{ units[i] }})
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in visible">
              <td>{{ r.time }}</td>
              <td
                v-for="i in [2, 0, 7, 5, 1, 3, 4, 6, 8]"
                :class="{ filled: r.flags[i] }"
              >
                {{ fmt(r.v[i]) }}{{ r.flags[i] ? "*" : "" }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!rows.length">{{ busy ? "查询中…" : "暂无符合条件的记录" }}</p>
      <footer v-else>
        <button class="light" :disabled="page === 1" @click="page--">
          上一页</button
        >　{{ page }} / {{ pages }}　<button
          class="light"
          :disabled="page >= pages"
          @click="page++"
        >
          下一页
        </button>
      </footer>
    </section>
    <p>
      2023 年 1 月 · 每小时第 10
      分钟观测。导出包含插补标记、居中波高中位数、全月气压 Z-score
      和最小–最大归一化值。
    </p>
  </main>
</template>
<style src="./style.css"></style>
