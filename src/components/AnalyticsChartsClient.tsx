'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

const COLORS = ['#0E1A2B', '#F2542D', '#1D6FE8', '#64748B'];

interface ChartsProps {
  charts: {
    salesOverTime: { day: string; count: number }[];
    eventMetrics: { name: string; revenue: number; sold: number; attended: number }[];
    ticketByCategory: { name: string; value: number }[];
    revenueByMethod: { name: string; value: number }[];
    participationByRace: { name: string; entries: number }[];
    resultsStats: { discipline: string; results: number; pbs: number; records: number }[];
  };
}

function EmptyChart() {
  return <div className="h-56 flex items-center justify-center text-xs text-slate-400">No database records yet</div>;
}

export function AnalyticsChartsClient({ charts }: ChartsProps) {
  return (
    <div className="grid lg:grid-cols-12 gap-5">
      <div className="lg:col-span-6 th-card p-5">
        <h3 className="text-lg uppercase mb-3">1. Ticket Sales Over Time</h3>
        {charts.salesOverTime.length ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.salesOverTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#F2542D" fill="#F2542D" fillOpacity={0.14} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyChart />}
      </div>

      <div className="lg:col-span-6 th-card p-5">
        <h3 className="text-lg uppercase mb-3">2. Revenue Per Event (UGX)</h3>
        {charts.eventMetrics.length ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.eventMetrics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#0E1A2B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyChart />}
      </div>

      <div className="lg:col-span-6 th-card p-5">
        <h3 className="text-lg uppercase mb-3">3. Attendance vs Tickets Sold</h3>
        {charts.eventMetrics.length ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.eventMetrics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="sold" name="Sold" fill="#1D6FE8" radius={[5, 5, 0, 0]} />
                <Bar dataKey="attended" name="Checked In" fill="#F2542D" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyChart />}
      </div>

      <div className="lg:col-span-3 th-card p-5">
        <h3 className="text-lg uppercase mb-3">4. Sales by Category</h3>
        {charts.ticketByCategory.length ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={charts.ticketByCategory} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72}>
                  {charts.ticketByCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyChart />}
      </div>

      <div className="lg:col-span-3 th-card p-5">
        <h3 className="text-lg uppercase mb-3">5. Revenue by Method</h3>
        {charts.revenueByMethod.length ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={charts.revenueByMethod} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72}>
                  {charts.revenueByMethod.map((_, i) => <Cell key={i} fill={COLORS[(i + 1) % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyChart />}
      </div>

      <div className="lg:col-span-6 th-card p-5">
        <h3 className="text-lg uppercase mb-3">6. Athlete Participation by Race</h3>
        {charts.participationByRace.length ? (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.participationByRace} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="entries" fill="#1D6FE8" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <EmptyChart />}
      </div>

      <div className="lg:col-span-6 th-card p-5">
        <h3 className="text-lg uppercase mb-3">7. Results &amp; Performance Stats</h3>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={charts.resultsStats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
              <XAxis dataKey="discipline" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="results" name="Results" fill="#0E1A2B" radius={[5, 5, 0, 0]} />
              <Bar dataKey="pbs" name="Personal Bests" fill="#1D6FE8" radius={[5, 5, 0, 0]} />
              <Bar dataKey="records" name="Records" fill="#F2542D" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
