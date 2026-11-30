'use client';

import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export function BentoSalesTrend({ data }: { data: { day: string; count: number }[] }) {
  if (data.length === 0) {
    return <div className="h-32 flex items-center justify-center text-xs text-slate-400">No ticket sales yet</div>;
  }
  return (
    <div className="h-32 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <XAxis dataKey="day" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={24} />
          <Tooltip />
          <Area type="monotone" dataKey="count" stroke="#F2542D" fill="#F2542D" fillOpacity={0.14} strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BentoRevenueBars({ data }: { data: { name: string; revenue: number }[] }) {
  if (data.length === 0) {
    return <div className="h-60 flex items-center justify-center text-xs text-slate-400">No event revenue recorded yet</div>;
  }
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={52} />
          <Tooltip />
          <Bar dataKey="revenue" fill="#0E1A2B" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
