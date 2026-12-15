import com.sun.net.httpserver.*;
import java.net.*;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import java.io.*;
import static java.nio.charset.StandardCharsets.UTF_8;

class SeaWatch {
    record Row(Instant time, double[] values, boolean[] filled) {
        String csv() {
            var out = new StringJoiner(",").add(time.toString());
            for (double v : values) out.add(Double.isFinite(v) ? Double.toString(v) : "");
            for (boolean b : filled) out.add(Boolean.toString(b));
            return out.toString();
        }
    }

    static String header;
    static List<Row> load() throws IOException {
        var lines = Files.readAllLines(Path.of("noaa_41049_2023-01_hourly_lab.csv"));
        String fields = lines.removeFirst().replace("\uFEFF", "");
        header = fields + ",wave_median_3h_m,pressure_z,pressure_minmax," +
            Arrays.stream(fields.split(",")).skip(1).map(f -> f + "_filled").collect(Collectors.joining(","));
        int[] flags = {99,99,99,99,99,9999,999,999,999};
        var raw = new TreeMap<Instant,double[]>();
        for (String line : lines) {
            String[] cells = line.split(",", -1);
            double[] values = new double[9];
            for (int j=0; j<9; j++) {
                double v = cells[j+1].isBlank() ? Double.NaN : Double.parseDouble(cells[j+1]);
                values[j] = v == flags[j] ? Double.NaN : v;
            }
            raw.putIfAbsent(Instant.parse(cells[0]), values);
        }
        var rows = new ArrayList<Row>();
        double[] missing = new double[9];
        Arrays.fill(missing, Double.NaN);
        // Only measured neighbors can fill an isolated gap.
        for (Instant t=raw.firstKey(); !t.isAfter(raw.lastKey()); t=t.plusSeconds(3600)) {
            double[] v = Arrays.copyOf(raw.getOrDefault(t, missing), 12);
            boolean[] filled = new boolean[9];
            for (int j=0; j<9; j++) {
                if (Double.isFinite(v[j])) continue;
                double left = raw.getOrDefault(t.minusSeconds(3600), missing)[j];
                double right = raw.getOrDefault(t.plusSeconds(3600), missing)[j];
                v[j] = (left + right)/2;
                filled[j] = Double.isFinite(v[j]);
            }
            rows.add(new Row(t,v,filled));
        }
        var p = rows.stream().mapToDouble(r -> r.values[5]).filter(Double::isFinite).summaryStatistics();
        double mean = p.getAverage();
        double sd = Math.sqrt(rows.stream().mapToDouble(r -> r.values[5]).filter(Double::isFinite)
            .map(x -> (x-mean)*(x-mean)).average().orElse(Double.NaN));
        for (int i=0; i<rows.size(); i++) {
            double[] v = rows.get(i).values;
            v[9] = Double.NaN;
            if (i>0 && i+1<rows.size()) {
                double[] window = {rows.get(i-1).values[2], v[2], rows.get(i+1).values[2]};
                Arrays.sort(window);
                if (Double.isFinite(window[2])) v[9] = window[1];
            }
            v[10] = (v[5]-mean)/sd;
            v[11] = (v[5]-p.getMin())/(p.getMax()-p.getMin());
        }
        return rows;
    }

    static void query(HttpExchange ex, List<Row> rows) throws IOException {
        int status = 200;
        String body;
        try {
            var args = new HashMap<String,String>();
            for (String pair : Objects.toString(ex.getRequestURI().getQuery(),"").split("&")) {
                String[] kv = pair.split("=",2);
                if (kv.length==2) args.put(kv[0],kv[1]);
            }
            Instant from = LocalDate.parse(args.getOrDefault("from","2023-01-01")).atStartOfDay().toInstant(ZoneOffset.UTC);
            Instant until = LocalDate.parse(args.getOrDefault("to","2023-01-31")).plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
            if (!from.isBefore(until)) throw new DateTimeException("range");
            body = rows.stream().filter(r -> !r.time.isBefore(from) && r.time.isBefore(until))
                .map(Row::csv).collect(Collectors.joining("\r\n", header+"\r\n",""));
        } catch (DateTimeException e) {
            status = 400;
            body = "Invalid date range";
        }
        byte[] bytes = body.getBytes(UTF_8);
        ex.getResponseHeaders().set("Content-Type",status==200 ? "text/csv;charset=UTF-8" : "text/plain");
        ex.sendResponseHeaders(status,bytes.length);
        try (var stream = ex.getResponseBody()) { stream.write(bytes); }
    }

    public static void main(String[] args) throws IOException {
        var rows = load();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1",8080),0);
        server.createContext("/api/observations", ex -> query(ex,rows));
        server.start();
        System.out.println("SeaWatch :8080 / " + rows.size() + " observations");
    }
}
