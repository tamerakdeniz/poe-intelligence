import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { date, fmt } from "./ui";
export default function ArcaneChart({
  data,
  metric,
}: {
  data: { created: string; value: number | null }[];
  metric: string;
}) {
  const points = [...data].reverse();
  const color =
    metric === "Life" ? "#ef805d" : metric === "Spirit" ? "#dfb477" : "#85ced2";
  return (
    <div className="telemetry">
      <div className="sectionHead">
        <h2 style={{ color }}>{metric}</h2>
        <small>{points.length} kayıt</small>
      </div>
      {points.some((p) => p.value != null) ? (
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={points} margin={{ right: 26, left: 0, bottom: 10 }}>
            <defs>
              <linearGradient id="signal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.32} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#333d3c" strokeDasharray="2 6" />
            <XAxis
              dataKey="created"
              tickFormatter={(x) => date(x).split(" ").slice(0, 2).join(" ")}
              stroke="#aaa69e"
              minTickGap={34}
              tickMargin={10}
            />
            <YAxis
              domain={["auto", "auto"]}
              stroke="#aaa69e"
              tickFormatter={fmt}
              width={68}
            />
            <Tooltip
              labelFormatter={(label) => date(String(label))}
              contentStyle={{
                background: "#0d1213",
                border: "1px solid #756042",
              }}
            />
            <Area
              isAnimationActive={false}
              type="linear"
              name={metric}
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              fill="url(#signal)"
              dot={{ fill: "#121414", strokeWidth: 2, r: 4 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <p>Bu ölçüm için yeterli veri yok.</p>
      )}
      {points.length === 1 && (
        <p>İlk ölçüm · Eğilim, ikinci kayıttan sonra görünür.</p>
      )}
      <details>
        <summary>Ölçüm dökümü</summary>
        {points.map((p, i) => (
          <div className="line" key={i}>
            {date(p.created)}
            <b>{fmt(p.value)}</b>
          </div>
        ))}
      </details>
    </div>
  );
}
