'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck2, Wallet } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export type AdminAttendanceTrendPoint = {
  date: string;
  rate: number | null;
  present: number;
  marked: number;
};

export type AdminCollectionTrendPoint = {
  date: string;
  amount: number;
};

function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

function shortDay(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
}

function fullDay(date: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())
    ? date
    : parsed.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-PK', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString()}`;
  }
}

function TrendTooltip({
  active,
  payload,
  label,
  currency,
  mode,
}: {
  active?: boolean;
  payload?: any[];
  label?: string;
  currency?: string;
  mode?: 'attendance' | 'collections';
}) {
  if (!active || !payload?.length || !label) return null;
  const point = payload[0]?.payload || {};
  return (
    <div className="border-border bg-popover text-popover-foreground rounded-lg border px-3 py-2 text-xs shadow-lg">
      <p className="text-muted-foreground mb-1 font-medium">{fullDay(label)}</p>
      {mode === 'attendance' ? (
        <>
          <p className="font-semibold">
            {point.rate == null ? 'Attendance not marked' : `${point.rate}% attendance`}
          </p>
          <p className="text-muted-foreground">
            {point.present} present of {point.marked} marked
          </p>
        </>
      ) : (
        <p className="font-semibold">{formatMoney(Number(point.amount || 0), currency || 'PKR')} collected</p>
      )}
    </div>
  );
}

export function AdminAttendanceTrendChart({ data }: { data: AdminAttendanceTrendPoint[] }) {
  const mounted = useMounted();
  const hasData = data.some((point) => point.marked > 0);

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CalendarCheck2 className="h-4 w-4" />
          </span>
          Attendance trend
        </CardTitle>
        <p className="text-muted-foreground text-xs">Present share of marked students over the last 7 days.</p>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <div
            className="h-56 min-w-0"
            role="img"
            aria-label="Attendance rate for each of the last seven days"
          >
            {mounted && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} accessibilityLayer>
                  <defs>
                    <linearGradient id="admin-attendance-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--chart-3))" stopOpacity={0.38} />
                      <stop offset="100%" stopColor="hsl(var(--chart-3))" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.25} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={shortDay}
                    tickLine={false}
                    axisLine={false}
                    fontSize={10}
                    dy={6}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(value: number) => `${value}%`}
                    tickLine={false}
                    axisLine={false}
                    fontSize={10}
                    width={40}
                  />
                  <Tooltip content={<TrendTooltip mode="attendance" />} />
                  <Area
                    type="monotone"
                    dataKey="rate"
                    name="Attendance"
                    stroke="hsl(var(--chart-3))"
                    strokeWidth={2.5}
                    fill="url(#admin-attendance-fill)"
                    connectNulls={false}
                    dot={{ r: 3, strokeWidth: 2, fill: 'hsl(var(--card))' }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        ) : (
          <div className="text-muted-foreground flex h-56 flex-col items-center justify-center gap-1 text-center text-xs">
            <span className="bg-muted text-muted-foreground mb-1 flex h-9 w-9 items-center justify-center rounded-full">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
            <p className="text-sm font-medium">No attendance marked this week</p>
            <p>Open the register to start recording attendance.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminCollectionTrendChart({
  data,
  currency,
}: {
  data: AdminCollectionTrendPoint[];
  currency: string;
}) {
  const mounted = useMounted();
  const total = data.reduce((sum, point) => sum + point.amount, 0);

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-violet-500/10 text-violet-600 dark:text-violet-400">
            <Wallet className="h-4 w-4" />
          </span>
          Fee collections
        </CardTitle>
        <p className="text-muted-foreground text-xs">
          {total > 0
            ? `${formatMoney(total, currency)} received in the last 7 days.`
            : 'Payments received over the last 7 days.'}
        </p>
      </CardHeader>
      <CardContent>
        {total > 0 ? (
          <div
            className="h-56 min-w-0"
            role="img"
            aria-label="Fee amount collected on each of the last seven days"
          >
            {mounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} accessibilityLayer>
                  <defs>
                    <linearGradient id="admin-collection-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0.5} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.25} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={shortDay}
                    tickLine={false}
                    axisLine={false}
                    fontSize={10}
                    dy={6}
                  />
                  <YAxis
                    tickFormatter={(value: number) =>
                      new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
                    }
                    tickLine={false}
                    axisLine={false}
                    fontSize={10}
                    width={40}
                  />
                  <Tooltip cursor={{ fill: 'hsl(var(--muted))', opacity: 0.35 }} content={<TrendTooltip mode="collections" currency={currency} />} />
                  <Bar dataKey="amount" name="Collected" fill="url(#admin-collection-fill)" radius={[5, 5, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        ) : (
          <div className="text-muted-foreground flex h-56 flex-col items-center justify-center gap-1 text-center text-xs">
            <span className="bg-muted text-muted-foreground mb-1 flex h-9 w-9 items-center justify-center rounded-full">
              <Wallet className="h-4 w-4" />
            </span>
            <p className="text-sm font-medium">No payments this week</p>
            <p>Collections will appear here as vouchers are paid.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
