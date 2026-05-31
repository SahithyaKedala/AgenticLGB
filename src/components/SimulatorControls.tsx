import React from 'react';
import { Play, Pause, SkipForward, SkipBack, RotateCcw, Clock, Lock, Unlock, AlertTriangle } from 'lucide-react';
import { getGateClosureBlock } from '../utils/optimizer';
import type { BlockDispatch } from '../utils/optimizer';

interface SimulatorControlsProps {
  currentBlock: number;
  isPlaying: boolean;
  speed: number;
  dispatchData: BlockDispatch | undefined;
  onBlockChange: (block: number) => void;
  onPlayPause: () => void;
  onSpeedChange: (speed: number) => void;
  onReset: () => void;
  onStep: (dir: number) => void;
}

// Convert block number (1-96) to 24h clock time
const blockToTime = (block: number): string => {
  const totalMinutes = (block - 1) * 15;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

export const SimulatorControls: React.FC<SimulatorControlsProps> = ({
  currentBlock,
  isPlaying,
  speed,
  dispatchData,
  onBlockChange,
  onPlayPause,
  onSpeedChange,
  onReset,
  onStep,
}) => {
  const timeStr = blockToTime(currentBlock);
  const gateLimit = getGateClosureBlock(currentBlock);

  // Summarize thermal power
  let thermalTotal = 0;
  if (dispatchData) {
    thermalTotal = Object.values(dispatchData.generatorOutputs).reduce((a, b) => a + b, 0);
  }

  return (
    <div className="glass-card simulator-card fade-in">
      <div className="section-header">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Clock style={{ color: 'var(--primary)' }} size={18} />
          Simulation Control Room
        </h3>
        <span className="lock-indicator open" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem' }}>
          <Clock size={10} /> {timeStr} (Block T{currentBlock})
        </span>
      </div>

      {/* Timeline Scrubber */}
      <div className="timeline-scrubber">
        <div className="timeline-info">
          <span>00:00 (T1)</span>
          <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>Active Dispatch: T{currentBlock} ({timeStr})</span>
          <span>23:45 (T96)</span>
        </div>
        <div className="timeline-slider-container">
          <input
            type="range"
            min="1"
            max="96"
            className="timeline-slider"
            value={currentBlock}
            onChange={e => onBlockChange(parseInt(e.target.value) || 1)}
          />
        </div>
      </div>

      {/* Control Buttons */}
      <div className="simulation-controls">
        <div className="btn-group">
          <button className="btn btn-secondary" onClick={() => onStep(-1)} title="Previous Block">
            <SkipBack size={14} />
          </button>
          
          <button className="btn btn-primary" onClick={onPlayPause} style={{ minWidth: '100px' }}>
            {isPlaying ? (
              <>
                <Pause size={14} /> Pause
              </>
            ) : (
              <>
                <Play size={14} /> Run Auto
              </>
            )}
          </button>
          
          <button className="btn btn-secondary" onClick={() => onStep(1)} title="Next Block">
            <SkipForward size={14} />
          </button>

          <button className="btn btn-secondary" onClick={onReset} title="Reset Simulation">
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '500' }}>Speed:</span>
          <select
            className="speed-select"
            value={speed}
            onChange={e => onSpeedChange(parseFloat(e.target.value))}
          >
            <option value="1500">Slow (1.5s)</option>
            <option value="800">Normal (0.8s)</option>
            <option value="300">Fast (0.3s)</option>
            <option value="100">Super (0.1s)</option>
          </select>
        </div>
      </div>

      {/* Block Inspector Grid */}
      {dispatchData ? (
        <div style={{ borderTop: '1px solid var(--border-card)', paddingTop: '15px' }}>
          <h4 style={{ fontSize: '0.9rem', marginBottom: '10px', color: 'var(--text-main)' }}>
            Real-Time Inspector - Block T{currentBlock} ({timeStr})
          </h4>
          <div className="inspector-grid">
            <div className="inspector-item">
              <span className="inspector-label">Grid Demand</span>
              <span className="inspector-val" style={{ color: 'var(--accent-rose)' }}>
                {dispatchData.demand.toLocaleString()} MW
              </span>
            </div>

            <div className="inspector-item">
              <span className="inspector-label">Renewable (Must-Run)</span>
              <span className="inspector-val" style={{ color: 'var(--accent-emerald)' }}>
                {dispatchData.mustRun.total.toLocaleString()} MW
              </span>
            </div>

            <div className="inspector-item">
              <span className="inspector-label">Thermal Dispatch</span>
              <span className="inspector-val">
                {Math.round(thermalTotal).toLocaleString()} MW
              </span>
            </div>

            <div className="inspector-item">
              <span className="inspector-label">Market Buy (RTM / IEX)</span>
              <span className="inspector-val" style={{ color: 'var(--accent-amber)' }}>
                +{Math.round(dispatchData.marketBuys.rtm + dispatchData.marketBuys.iex)} MW
              </span>
            </div>

            <div className="inspector-item">
              <span className="inspector-label">Market Sale (Surplus)</span>
              <span className="inspector-val" style={{ color: 'var(--primary)' }}>
                -{Math.round(dispatchData.marketSells.rtm + dispatchData.marketSells.iex)} MW
              </span>
            </div>

            <div className="inspector-item">
              <span className="inspector-label">Marginal Cost</span>
              <span className="inspector-val">
                {dispatchData.marginalCost.toFixed(2)} Rs/unit
              </span>
            </div>

            <div className="inspector-item">
              <span className="inspector-label">Block Cost (15 mins)</span>
              <span className="inspector-val">
                ₹{dispatchData.totalCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </span>
            </div>

            <div className="inspector-item" style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span className="inspector-label" style={{ display: 'block' }}>Central Power Locking Status</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Gate Closure is active. Locks applied.
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                <span className="lock-indicator locked">
                  <Lock size={10} /> T1 to T{gateLimit - 1} Locked
                </span>
                <span className="lock-indicator open">
                  <Unlock size={10} /> T{gateLimit} onwards Open
                </span>
              </div>
            </div>
          </div>

          {/* Warnings */}
          {dispatchData.warnings.map((warn, i) => (
            <div key={i} style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: 'var(--accent-amber)',
              fontSize: '0.75rem',
              fontWeight: '500',
              marginTop: '10px',
              backgroundColor: 'rgba(245, 158, 11, 0.08)',
              padding: '6px 10px',
              borderRadius: '4px',
              border: '1px solid rgba(245, 158, 11, 0.2)'
            }}>
              <AlertTriangle size={12} />
              {warn}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>
          No block dispatch data available. Reset or run the simulation.
        </div>
      )}
    </div>
  );
};
