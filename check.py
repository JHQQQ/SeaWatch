"""Run against the Vite proxy with both services running."""
import csv
import statistics
from pathlib import Path
from http.cookiejar import CookieJar
from urllib.request import build_opener, HTTPCookieProcessor
from urllib.error import HTTPError


api = "http://localhost:5173/api/"
client = build_opener(HTTPCookieProcessor(CookieJar()))


def rejected(path, data=None):
    try:
        client.open(api + path, data, timeout=5)
    except HTTPError as error:
        assert error.code == 401
    else:
        raise AssertionError("Expected 401 for " + path)


rejected("observations")
rejected("login", b"username=admin&password=wrong")
with client.open(api + "login", b"username=admin&password=SeaWatch2023", timeout=5) as res:
    assert res.read() == b"admin"
    assert "HttpOnly" in res.headers["Set-Cookie"]


def query(params=""):
    with client.open(api + "observations" + params, timeout=5) as response:
        return list(csv.DictReader(response.read().decode().splitlines()))


with next(Path("SeaWatch-backed").glob("*.csv")).open(encoding="utf-8-sig") as source:
    raw = list(csv.DictReader(source))
rows = query()
assert len(rows) == len(raw) == 744
count = 0
for i, row in enumerate(rows):
    assert row["time_utc"] == raw[i]["time_utc"]
    for field, flag in zip(list(raw[i])[1:], [99]*5 + [9999] + [999]*3):
        expected = float(raw[i][field])
        missing = expected == flag
        assert row[field + "_filled"] == str(missing).lower()
        if missing:
            count += 1
            expected = (float(raw[i-1][field]) + float(raw[i+1][field])) / 2
        assert float(row[field]) == expected
    if 0 < i < 743:
        assert float(row["wave_median_3h_m"]) == statistics.median(
            float(r["significant_wave_height_m"]) for r in rows[i-1:i+2])
    else:
        assert row["wave_median_3h_m"] == ""
z = [float(r["pressure_z"]) for r in rows]
scaled = [float(r["pressure_minmax"]) for r in rows]
assert abs(statistics.mean(z)) < 1e-10 and abs(statistics.pstdev(z)-1) < 1e-10
assert (min(scaled), max(scaled)) == (0, 1)
assert query("?from=2023-01-14&to=2023-01-14") == rows[312:336]
try:
    query("?from=2023-01-20&to=2023-01-10")
except HTTPError as e:
    assert e.code == 400
else:
    raise AssertionError("Expected invalid date rejection")
client.open(api + "logout", b"", timeout=5).close()
rejected("observations")
print(len(rows), "rows,", count, "filled cells, date and statistics checks passed")
