// Column order of the NOAA classroom CSV. Derived columns follow the nine observations.
export const names = [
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
export const units = ["m/s", "m/s", "m", "s", "s", "hPa", "°C", "°C", "°C"];
export const columns = [2, 0, 7, 5, 1, 3, 4, 6, 8];
export const first = "2023-01-01",
  last = "2023-01-31";
export const fmt = (x) => (Number.isFinite(x) ? x.toFixed(2) : "—");

// Normalize to the precision of the source (including half-steps from interpolation).
const rounded = (x) => Number(x.toFixed(4));
export function parseObservations(csv) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (!header.startsWith("time_utc,")) throw Error("观测数据格式错误");
  let previous;
  const rows = lines.map((line) => {
    const cells = line.split(",");
    const stamp = cells[0].slice(0, 16);
    const v = cells
      .slice(1, 13)
      .map((x, i) =>
        x === "" ? null : i < names.length ? rounded(Number(x)) : Number(x),
      );
    const flags = cells.slice(13).map((x) => x === "true");
    // Compare BEFORE any date, quality or metric filter, never across a gap.
    const adjacent = previous && Date.parse(cells[0]) - previous.ms === 3600000;
    const delta =
      adjacent && Number.isFinite(previous.temp) && Number.isFinite(v[7])
        ? rounded(v[7] - previous.temp)
        : null;
    previous = { ms: Date.parse(cells[0]), temp: v[7] };
    return {
      line,
      stamp,
      time: stamp.slice(5).replace("T", " "),
      v,
      flags,
      delta,
    };
  });
  return { header, rows };
}

export const emptyRange = () => ({ min: "", max: "" });
export function emptyFilters(indices) {
  return Object.fromEntries(["time", ...indices].map((i) => [i, emptyRange()]));
}
export function rangeError(filters) {
  for (const [key, { min, max }] of Object.entries(filters)) {
    if (min !== "" && max !== "" && min > max) {
      return key === "time"
        ? "开始时间不能晚于结束时间"
        : names[key] + "下限不能高于上限";
    }
  }
  return "";
}
export function filterRows(rows, filters) {
  const active = Object.entries(filters).filter(
    ([, r]) => r.min !== "" || r.max !== "",
  );
  return rows.filter((row) =>
    active.every(([key, { min, max }]) => {
      const x = key === "time" ? row.stamp : row.v[key];
      return x != null && (min === "" || x >= min) && (max === "" || x <= max);
    }),
  );
}
export const defaults = { wave: 3, wind: 10, temperature: 0.1 };
export const categories = {
  wave: "海浪异常",
  wind: "大风预警",
  temperature: "水温异常波动",
};
export function analyze(rows, limits) {
  const counts = { wave: 0, wind: 0, temperature: 0 };
  const results = rows.map((row) => {
    const tags = [];
    if (row.v[2] != null && row.v[2] > limits.wave) tags.push("wave");
    if (row.v[0] != null && row.v[0] > limits.wind) tags.push("wind");
    if (row.delta != null && Math.abs(row.delta) > limits.temperature)
      tags.push("temperature");
    for (const tag of tags) counts[tag]++;
    return { ...row, tags };
  });
  return {
    results,
    counts,
    abnormal: results.filter((r) => r.tags.length > 0).length,
  };
}
