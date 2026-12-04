import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import type { DepthProfilePoint } from '../types';

interface ProfileChartProps {
  data: DepthProfilePoint[];
  unit: string;
}

export default function ProfileChart({ data, unit }: ProfileChartProps) {
  return (
    <div className="-ml-2 h-[186px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="#123047" strokeDasharray="2 5" vertical={false} />
          <XAxis
            dataKey="depth"
            tick={{ fill: '#58738d', fontSize: 9 }}
            axisLine={{ stroke: '#163c56' }}
            tickLine={false}
            label={{ value: 'Depth (m)', position: 'insideBottom', offset: -2, fill: '#6f89a8', fontSize: 9 }}
          />
          <YAxis
            tick={{ fill: '#58738d', fontSize: 9 }}
            axisLine={{ stroke: '#163c56' }}
            tickLine={false}
            width={34}
            label={{ value: unit, angle: -90, position: 'insideLeft', fill: '#6f89a8', fontSize: 9 }}
          />
          <Tooltip
            contentStyle={{
              background: 'rgba(3, 14, 24, .95)',
              border: '1px solid rgba(56, 189, 248, .25)',
              borderRadius: 10,
              fontSize: 10
            }}
            labelStyle={{ color: '#8fa6c2' }}
          />
          <Legend wrapperStyle={{ fontSize: 9, paddingTop: 2 }} />
          <Line type="monotone" dataKey="model" stroke="#22d3ee" strokeWidth={2} dot={false} name="Model" />
          <Line
            type="monotone"
            dataKey="observation"
            stroke="#fb7185"
            strokeWidth={2}
            dot={false}
            name="Observation"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
