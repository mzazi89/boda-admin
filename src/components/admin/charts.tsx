"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const axis = { stroke: "#94a3b8", fontSize: 11 };

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid #e7eaf0",
  fontSize: 12,
  boxShadow: "0 12px 32px -16px rgba(11,13,18,0.25)",
};

function NoData({ label }: { label: string }) {
  return (
    <div className="flex h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-ink-200 bg-ink-50/40 px-4 text-center">
      <p className="text-[12px] font-semibold text-ink-600">{label}</p>
      <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-400">
        Real numbers appear here as soon as rides start coming in.
      </p>
    </div>
  );
}

function isFlat(...series: number[][]) {
  return series.every((values) => values.every((value) => !value));
}

export function BookingsChart({ data }: { data: Array<{ day: string; bookings: number; revenue: string }> }) {
  const shaped = data.map((d) => ({ ...d, label: d.day.slice(5), revenue: Number(d.revenue) }));
  if (!shaped.length || isFlat(shaped.map((d) => d.bookings), shaped.map((d) => d.revenue))) {
    return <NoData label="No bookings yet" />;
  }
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={shaped} margin={{ left: -18, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="bookingsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3366ff" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#3366ff" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} />
        <YAxis tickLine={false} axisLine={false} tick={axis} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Area type="monotone" dataKey="bookings" stroke="#3366ff" strokeWidth={2} fill="url(#bookingsFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function RevenueChart({ data }: { data: Array<{ month: string; revenue: string; commission: string }> }) {
  const shaped = data.map((d) => ({ month: d.month, revenue: Number(d.revenue), commission: Number(d.commission) }));
  if (!shaped.length || isFlat(shaped.map((d) => d.revenue), shaped.map((d) => d.commission))) {
    return <NoData label="No revenue yet" />;
  }
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={shaped} margin={{ left: -18, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axis} />
        <YAxis tickLine={false} axisLine={false} tick={axis} />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey="revenue" fill="#0b0d12" radius={[6, 6, 0, 0]} />
        <Bar dataKey="commission" fill="#00c853" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GrowthChart({ data }: { data: Array<{ month: string; customers: number }> }) {
  if (!data.length || isFlat(data.map((d) => d.customers))) {
    return <NoData label="No customer growth yet" />;
  }
  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data} margin={{ left: -18, right: 8, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={axis} />
        <YAxis tickLine={false} axisLine={false} tick={axis} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Line type="monotone" dataKey="customers" stroke="#1f47f5" strokeWidth={2.5} dot={{ r: 3, fill: "#1f47f5" }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function RiderPerformanceChart({ data }: { data: Array<{ name: string; trips: number }> }) {
  if (!data.length || isFlat(data.map((d) => d.trips))) {
    return <NoData label="No completed trips yet" />;
  }
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 12 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" horizontal={false} />
        <XAxis type="number" tickLine={false} axisLine={false} tick={axis} allowDecimals={false} />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} tick={axis} width={92} />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey="trips" radius={[0, 6, 6, 0]}>
          {data.map((entry, index) => (
            <Cell key={entry.name} fill={index === 0 ? "#00c853" : "#3366ff"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
