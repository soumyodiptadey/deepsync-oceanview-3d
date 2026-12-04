import React from 'react';
import { PieChart, Pie, Cell } from 'recharts';

interface CoverageDonutProps {
  thisAreaPct: number;
  nearbyAreaPct: number;
  noDataPct: number;
}

const COLORS = ['#22d3ee', '#818cf8', '#26384b'];

export default function CoverageDonut({ thisAreaPct, nearbyAreaPct, noDataPct }: CoverageDonutProps) {
  const data = [
    { name: 'This Area', value: thisAreaPct },
    { name: 'Nearby Area', value: nearbyAreaPct },
    { name: 'No Data', value: noDataPct }
  ];

  return (
    <div className="flex items-center gap-4">
      <PieChart width={78} height={78}>
        <Pie
          data={data}
          dataKey="value"
          innerRadius={24}
          outerRadius={37}
          startAngle={90}
          endAngle={-270}
          stroke="none"
        >
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i]} />
          ))}
        </Pie>
      </PieChart>
      <div className="flex-1 space-y-1.5">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center gap-2 text-[11px]">
            <span className="w-2 h-2 rounded-sm" style={{ background: COLORS[i] }} />
            <span className="w-[76px] text-slate-500">{d.name}</span>
            <span className="ml-auto font-mono text-slate-200">{d.value}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
