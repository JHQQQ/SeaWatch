import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  columns,
  defaults,
  emptyFilters,
  filterRows,
  parseObservations,
  rangeError,
} from "./observations.js";

const csv = [
  "time_utc,wind,gust,wave,dominant,average,pressure,air,water,dew",
  "2023-01-01T23:10:00Z,9,14,2,5,7,1015,21,24,17",
  "2023-01-02T00:10:00Z,10,13,3,6,8,1014,22,24.1,18",
  "2023-01-02T01:10:00Z,11,16,4,7,9,1013,23,23.9,19",
  "2023-01-02T03:10:00Z,0,0,0,0,0,1010,20,24.6,14",
  "2023-01-02T04:10:00Z,,0,,0,0,1010,20,,14",
].join("\n");
const { rows } = parseObservations(csv);

test("九个指标均可按上下限和闭区间筛选", () => {
  const filters = emptyFilters(columns);
  assert.deepEqual(filterRows(rows, filters), rows);
  for (const i of columns) {
    const x = rows[1].v[i];
    assert.deepEqual(filterRows(rows, { [i]: { min: x, max: x } }), [rows[1]]);
    assert.deepEqual(
      filterRows(rows, { [i]: { min: "", max: x } }),
      rows.filter((r) => r.v[i] != null && r.v[i] <= x),
    );
    assert.deepEqual(
      filterRows(rows, { [i]: { min: x, max: "" } }),
      rows.filter((r) => r.v[i] >= x),
    );
  }
  assert.deepEqual(filterRows(rows, { 0: { min: 0, max: 0 } }), [rows[3]]);
  assert.match(rangeError({ 0: { min: 10, max: 9 } }), /风速/);
  assert.match(
    rangeError({ time: { min: rows[2].stamp, max: rows[0].stamp } }),
    /时间/,
  );
});

test("空条件和四种检索条件的全部组合", () => {
  const ranges = [
    ["time", { min: rows[1].stamp, max: rows[2].stamp }],
    [7, { min: 23.9, max: 24.1 }],
    [0, { min: 10, max: "" }],
    [2, { min: "", max: 3 }],
  ];
  const accepted = [
    [1, 2],
    [0, 1, 2],
    [1, 2],
    [0, 1, 3],
  ];
  for (let mask = 0; mask < 16; mask++) {
    const active = (_, i) => mask & (1 << i);
    const expected = rows.filter((_, idx) =>
      accepted.filter(active).every((group) => group.includes(idx)),
    );
    assert.deepEqual(
      filterRows(rows, Object.fromEntries(ranges.filter(active))),
      expected,
    );
  }
});

test("跨日的 0.1°C 温差和等于阈值的波高、风速均不预警", () => {
  assert.equal(rows[1].delta, 0.1);
  assert.deepEqual(analyze(rows, defaults).results[1].tags, []);
});

test("筛选前计算温差，多类预警独立计数，异常总数去重", () => {
  const one = filterRows(rows, {
    time: { min: rows[2].stamp, max: rows[2].stamp },
  });
  assert.equal(one[0].delta, -0.2);
  const { counts, abnormal } = analyze(one, defaults);
  assert.deepEqual(counts, { wind: 1, wave: 1, temperature: 1 });
  assert.equal(abnormal, 1);
  assert.equal(
    analyze(one, { wind: 11, wave: 4, temperature: 0.2 }).abnormal,
    0,
  );
});

test("首条、时间不连续及缺测不判为水温波动", () => {
  for (const i of [0, 3, 4]) assert.equal(rows[i].delta, null);
  assert.equal(analyze(rows, defaults).abnormal, 1);
  assert.deepEqual(analyze([], defaults).results, []);
});
