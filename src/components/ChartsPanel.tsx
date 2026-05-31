import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import type { BlockDispatch, Generator } from '../utils/optimizer';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface ChartsPanelProps {
  dispatches: BlockDispatch[];
  yesterdayDemand: number[];
  currentBlock: number;
  generators: Generator[];
  rtmPrices: number[];
  iexPrices: number[];
}

export const ChartsPanel: React.FC<ChartsPanelProps> = ({
  dispatches,
  yesterdayDemand,
  currentBlock,
  generators,
  rtmPrices,
  iexPrices,
}) => {
  const blocks = Array.from({ length: 96 }, (_, i) => `T${i + 1}`);

  // Chart 1: Demand Comparison
  const demandData = {
    labels: blocks,
    datasets: [
      {
        label: 'Yesterday Demand (MW)',
        data: yesterdayDemand,
        borderColor: '#10b981', // Green
        backgroundColor: 'rgba(16, 185, 129, 0.05)',
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 0,
      },
      {
        label: 'Today Demand (MW)',
        data: dispatches.map(d => d.demand),
        borderColor: '#ef4444', // Red
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderWidth: 3,
        tension: 0.3,
        pointRadius: (context: any) => (context.dataIndex === currentBlock - 1 ? 6 : 0),
        pointBackgroundColor: '#ef4444',
      },
    ],
  };

  const demandOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          color: 'var(--text-main)',
          font: { family: 'var(--font-sans)', size: 11 }
        }
      },
      tooltip: {
        mode: 'index' as const,
        intersect: false,
      }
    },
    scales: {
      x: {
        grid: { color: 'var(--border-card)' },
        ticks: { color: 'var(--text-muted)', maxTicksLimit: 12 }
      },
      y: {
        grid: { color: 'var(--border-card)' },
        ticks: { color: 'var(--text-muted)' },
        title: { display: true, text: 'MW', color: 'var(--text-muted)' }
      }
    }
  };

  // Chart 2: Stacked Dispatch
  const activeStateGens = generators.filter(g => g.type === 'state');
  const activeCentralGens = generators.filter(g => g.type === 'central');

  const dispatchDatasets = [
    // 1. Solar
    {
      label: 'Solar',
      data: dispatches.map(d => d.mustRun.solar),
      backgroundColor: 'rgba(249, 115, 22, 0.65)', // Orange-Yellow
      borderColor: 'rgba(249, 115, 22, 0.8)',
      fill: true,
      pointRadius: 0,
      tension: 0.1,
    },
    // 2. Wind
    {
      label: 'Wind',
      data: dispatches.map(d => d.mustRun.wind),
      backgroundColor: 'rgba(14, 165, 233, 0.6)', // Sky Blue
      borderColor: 'rgba(14, 165, 233, 0.8)',
      fill: true,
      pointRadius: 0,
      tension: 0.1,
    },
    // 3. Hydro
    {
      label: 'Hydro',
      data: dispatches.map(d => d.mustRun.hydro),
      backgroundColor: 'rgba(59, 130, 246, 0.65)', // Blue
      borderColor: 'rgba(59, 130, 246, 0.8)',
      fill: true,
      pointRadius: 0,
      tension: 0.1,
    },
    // State Thermal Generators
    ...activeStateGens.map((gen, idx) => {
      const colors = [
        'rgba(148, 163, 184, 0.7)', // Slate Grey
        'rgba(100, 116, 139, 0.7)',
        'rgba(71, 85, 105, 0.7)'
      ];
      return {
        label: gen.name,
        data: dispatches.map(d => d.generatorOutputs[gen.id] ?? 0),
        backgroundColor: colors[idx % colors.length],
        fill: true,
        pointRadius: 0,
        tension: 0.1,
      };
    }),
    // Central Thermal Generators
    ...activeCentralGens.map((gen, idx) => {
      const colors = [
        'rgba(168, 85, 247, 0.65)', // Violet/Purple
        'rgba(139, 92, 246, 0.65)',
        'rgba(124, 58, 237, 0.65)'
      ];
      return {
        label: gen.name,
        data: dispatches.map(d => d.generatorOutputs[gen.id] ?? 0),
        backgroundColor: colors[idx % colors.length],
        fill: true,
        pointRadius: 0,
        tension: 0.1,
      };
    }),
    // Market Buys
    {
      label: 'RTM Purchase',
      data: dispatches.map(d => d.marketBuys.rtm),
      backgroundColor: 'rgba(234, 179, 8, 0.65)', // Yellow
      fill: true,
      pointRadius: 0,
      tension: 0.1,
    },
    {
      label: 'IEX Purchase',
      data: dispatches.map(d => d.marketBuys.iex),
      backgroundColor: 'rgba(79, 70, 229, 0.6)', // Indigo
      fill: true,
      pointRadius: 0,
      tension: 0.1,
    }
  ];

  const dispatchOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          color: 'var(--text-main)',
          font: { family: 'var(--font-sans)', size: 9 },
          boxWidth: 10
        }
      },
      tooltip: {
        mode: 'index' as const,
        intersect: false,
      }
    },
    scales: {
      x: {
        grid: { color: 'var(--border-card)' },
        ticks: { color: 'var(--text-muted)', maxTicksLimit: 12 }
      },
      y: {
        stacked: true,
        grid: { color: 'var(--border-card)' },
        ticks: { color: 'var(--text-muted)' },
        title: { display: true, text: 'MW', color: 'var(--text-muted)' }
      }
    }
  };

  // Chart 3: Prices & Marginal Cost
  const priceData = {
    labels: blocks,
    datasets: [
      {
        label: 'RTM Price (Rs/unit)',
        data: rtmPrices,
        borderColor: 'rgba(245, 158, 11, 0.8)',
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 0,
        borderDash: [5, 5]
      },
      {
        label: 'IEX Price (Rs/unit)',
        data: iexPrices,
        borderColor: 'rgba(79, 70, 229, 0.8)',
        borderWidth: 2,
        tension: 0.3,
        pointRadius: 0,
        borderDash: [5, 5]
      },
      {
        label: 'Marginal Dispatch Cost (Rs/unit)',
        data: dispatches.map(d => d.marginalCost),
        borderColor: 'var(--primary)',
        borderWidth: 3,
        tension: 0.3,
        pointRadius: (context: any) => (context.dataIndex === currentBlock - 1 ? 5 : 0),
        pointBackgroundColor: 'var(--primary)',
      }
    ]
  };

  const priceOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          color: 'var(--text-main)',
          font: { family: 'var(--font-sans)', size: 11 }
        }
      },
      tooltip: {
        mode: 'index' as const,
        intersect: false,
      }
    },
    scales: {
      x: {
        grid: { color: 'var(--border-card)' },
        ticks: { color: 'var(--text-muted)', maxTicksLimit: 12 }
      },
      y: {
        grid: { color: 'var(--border-card)' },
        ticks: { color: 'var(--text-muted)' },
        title: { display: true, text: 'Rs/kWh (unit)', color: 'var(--text-muted)' }
      }
    }
  };

  return (
    <div className="charts-grid fade-in">
      <div className="glass-card chart-card">
        <h3 style={{ marginBottom: '10px', fontSize: '1rem' }}>Demand Comparison (Green vs Red)</h3>
        <div style={{ height: 'calc(100% - 30px)' }}>
          <Line data={demandData} options={demandOptions} />
        </div>
      </div>
      <div className="glass-card chart-card">
        <h3 style={{ marginBottom: '10px', fontSize: '1rem' }}>Active Dispatch Stack (MW)</h3>
        <div style={{ height: 'calc(100% - 30px)' }}>
          <Line data={{ labels: blocks, datasets: dispatchDatasets }} options={dispatchOptions} />
        </div>
      </div>
      <div className="glass-card chart-card" style={{ gridColumn: 'span 2' }}>
        <h3 style={{ marginBottom: '10px', fontSize: '1rem' }}>Market Clearing Price vs Marginal Cost</h3>
        <div style={{ height: 'calc(100% - 30px)' }}>
          <Line data={priceData} options={priceOptions} />
        </div>
      </div>
    </div>
  );
};
