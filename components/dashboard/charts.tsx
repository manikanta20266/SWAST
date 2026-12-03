'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const AXIS = { fontSize: 11, fill: '#5A6B62' } as const;

export function FactorBarChart({
  data,
  color,
  ariaLabel,
}: {
  data: { name: string; value: number }[];
  color: string;
  ariaLabel: string;
}) {
  if (data.length === 0) {
    return (
      <p className="rounded-lg bg-canvas px-3 py-6 text-center text-sm text-muted">
        No factor met the minimum group size, so no chart is shown.
      </p>
    );
  }
  return (
    <div className="h-64 w-full" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 24, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" vertical={false} />
          <XAxis
            dataKey="name"
            tick={AXIS}
            interval={0}
            tickFormatter={(value: string) => value.split(' ')[0]}
            angle={0}
          />
          <YAxis domain={[0, 100]} tick={AXIS} />
          <Tooltip formatter={(value) => [`${value}/100`, 'Score']} />
          <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} maxBarSize={56} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({
  data,
}: {
  data: { wave: string; risk: number | null; protective: number | null }[];
}) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Change in overall risk and protective scores across waves">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DF" vertical={false} />
          <XAxis dataKey="wave" tick={AXIS} />
          <YAxis domain={[0, 100]} tick={AXIS} />
          <Tooltip formatter={(value) => [`${value}/100`, 'Score']} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            type="monotone"
            dataKey="risk"
            name="Risk (lower better)"
            stroke="#A33B2E"
            strokeWidth={2}
            connectNulls={false}
            dot
          />
          <Line
            type="monotone"
            dataKey="protective"
            name="Protective (higher better)"
            stroke="#1B5E43"
            strokeWidth={2}
            connectNulls={false}
            dot
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
