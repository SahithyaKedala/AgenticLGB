import { useState, useEffect, useMemo } from 'react';
import { Sun, Moon, Zap, Brain, TrendingUp, TrendingDown, DollarSign, Activity, AlertCircle } from 'lucide-react';
import {
  runFullSimulation,
  generateDemandCurve,
  generateSolarCurve,
  generateWindCurve,
  generateHydroCurve,
  generateMarketPrices
} from './utils/optimizer';
import type {
  Generator,
  Market,
  SimulationParams,
  SimulationResult
} from './utils/optimizer';
import { ChartsPanel } from './components/ChartsPanel';
import { AgentPanel } from './components/AgentPanel';
import { ConfigPanel } from './components/ConfigPanel';
import { SimulatorControls } from './components/SimulatorControls';

// Initialize default parameters
const DEFAULT_GENERATORS: Generator[] = [
  // State thermal plants
  { id: 'krishnapatnam', name: 'Krishnapatnam (State)', type: 'state', cost: 3.1, minCapacity: 150, maxCapacity: 800, rampRate: 4 },
  { id: 'rayalaseema', name: 'Rayalaseema (State)', type: 'state', cost: 4.2, minCapacity: 100, maxCapacity: 600, rampRate: 3 },
  { id: 'vijayawada', name: 'Vijayawada (State)', type: 'state', cost: 4.5, minCapacity: 120, maxCapacity: 500, rampRate: 3 },
  // Central sector thermal plants
  { id: 'ntpc_simhadri', name: 'NTPC Simhadri (Central)', type: 'central', cost: 3.5, minCapacity: 200, maxCapacity: 1000, rampRate: 5 },
  { id: 'ntpc_ramagundam', name: 'NTPC Ramagundam (Central)', type: 'central', cost: 3.8, minCapacity: 150, maxCapacity: 900, rampRate: 5 },
];

const DEFAULT_MARKETS = (rtmPrices: number[], iexPrices: number[]): Market[] => [
  { id: 'rtm', name: 'Real-Time Market (RTM)', maxCapacity: 500, buyPrices: rtmPrices, sellPrices: rtmPrices.map(p => p * 0.85) },
  { id: 'iex', name: 'Day-Ahead Market (IEX)', maxCapacity: 300, buyPrices: iexPrices, sellPrices: iexPrices.map(p => p * 0.85) },
];

// Pre-generate static profiles
const demandYesterday = generateDemandCurve(1500, 0.45, 12);
const demandToday = generateDemandCurve(1580, 0.48, 42); // Slightly higher demand today

const solarForecast = generateSolarCurve(350); // Peak solar 350 MW
const windForecast = generateWindCurve(120, 55); // Peak wind 120 MW
const hydroForecast = generateHydroCurve(100);  // Peak hydro 100 MW

const rtmPriceCurve = generateMarketPrices(3.8, 88).buyPrices;
const iexPriceCurve = generateMarketPrices(4.2, 22).buyPrices;

function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  
  // Simulation playback state
  const [currentBlock, setCurrentBlock] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(800); // ms per block

  // Renewable peaks state
  const [peakSolar, setPeakSolar] = useState<number>(350);
  const [peakWind, setPeakWind] = useState<number>(120);
  const [peakHydro, setPeakHydro] = useState<number>(100);

  // Simulation Parameters state
  const [generators, setGenerators] = useState<Generator[]>(DEFAULT_GENERATORS);
  const [markets, setMarkets] = useState<Market[]>(DEFAULT_MARKETS(rtmPriceCurve, iexPriceCurve));
  
  // Cloud Drop Event (Task 3)
  const [cloudEventBlock] = useState<number>(15); // Drop starts at block 15
  const [cloudEventSeverity] = useState<number>(0.5); // 50% solar loss
  const [solarOutageActive, setSolarOutageActive] = useState<boolean>(true);
  const [userApprovedSolarAction, setUserApprovedSolarAction] = useState<boolean>(false);

  // Theme effect
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Compute dynamic Must-Run Forecast arrays when sliders change
  const currentMustRuns = useMemo(() => {
    const solarMultiplier = peakSolar / 350;
    const windMultiplier = peakWind / 120;
    const hydroMultiplier = peakHydro / 100;

    return {
      solar: solarForecast.map(s => Math.round(s * solarMultiplier)),
      wind: windForecast.map(w => Math.round(w * windMultiplier)),
      hydro: hydroForecast.map(h => Math.round(h * hydroMultiplier)),
    };
  }, [peakSolar, peakWind, peakHydro]);

  // Run the full simulation under current settings
  const simResult: SimulationResult = useMemo(() => {
    const params: SimulationParams = {
      generators,
      markets,
      demandYesterday,
      demandToday,
      mustRuns: currentMustRuns,
      cloudEventBlock,
      cloudEventSeverity,
      solarOutageActive,
      userApprovedSolarAction,
    };
    return runFullSimulation(params);
  }, [generators, markets, currentMustRuns, cloudEventBlock, cloudEventSeverity, solarOutageActive, userApprovedSolarAction]);

  // Playback timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentBlock(prev => {
          if (prev >= 96) {
            setIsPlaying(false);
            return 96;
          }
          return prev + 1;
        });
      }, speed);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, speed]);

  // Callbacks for ConfigPanel
  const handleUpdateGenerator = (updatedGen: Generator) => {
    setGenerators(prev => prev.map(g => (g.id === updatedGen.id ? updatedGen : g)));
  };

  const handleUpdateMarketCapacity = (marketId: 'rtm' | 'iex', capacity: number) => {
    setMarkets(prev =>
      prev.map(m => (m.id === marketId ? { ...m, maxCapacity: capacity } : m))
    );
  };

  const handleUpdateRenewables = (solar: number, wind: number, hydro: number) => {
    setPeakSolar(solar);
    setPeakWind(wind);
    setPeakHydro(hydro);
  };

  // Callbacks for Copilot Recommendations (Task 3)
  const handleApproveAction = (alertId: string) => {
    if (alertId.startsWith('solar_drop_')) {
      setUserApprovedSolarAction(true);
      // Trigger a visual confirmation success alert
    }
  };

  const handleRejectAction = (alertId: string) => {
    if (alertId.startsWith('solar_drop_')) {
      setSolarOutageActive(false); // Disable cloud event representation or handle default
    }
  };

  const handleReset = () => {
    setCurrentBlock(1);
    setIsPlaying(false);
    setUserApprovedSolarAction(false);
    setSolarOutageActive(true);
  };

  const handleStep = (dir: number) => {
    setCurrentBlock(prev => Math.min(96, Math.max(1, prev + dir)));
  };

  const activeDispatch = simResult.dispatches[currentBlock - 1];

  // Calculate cumulative stats up to the current block
  const stats = useMemo(() => {
    const historicalDispatches = simResult.dispatches.slice(0, currentBlock);
    const cumulativeCost = historicalDispatches.reduce((acc, d) => acc + d.totalCost, 0);
    const cumulativeSavings = (simResult.totalSavings / 96) * currentBlock;
    const currentDeficits = activeDispatch?.unservedShortage ?? 0;
    
    // Total market buy up to current block
    const cumulativeBuy = historicalDispatches.reduce((acc, d) => acc + d.marketBuys.rtm + d.marketBuys.iex, 0) * 0.25; // MWh

    return {
      cumulativeCost,
      cumulativeSavings,
      currentDeficits,
      cumulativeBuy
    };
  }, [simResult, currentBlock, activeDispatch]);

  return (
    <div className="app-container">
      {/* Header Bar */}
      <header className="app-header">
        <div className="brand">
          <div className="logo-badge">⚡</div>
          <div className="title-group">
            <h1>TRANSCO Power purchase co-pilot</h1>
            <p>AI/ML + Power Systems Decision-Support System</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            System Time: <span style={{ fontWeight: 'bold', color: 'var(--text-main)' }}>2026-05-30</span>
          </span>
          <button
            className="theme-switch"
            onClick={() => setTheme(prev => (prev === 'light' ? 'dark' : 'light'))}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>
        </div>
      </header>

      {/* KPI Dashboard Row */}
      <section className="stats-grid">
        <div className="glass-card stat-card">
          <div className="stat-info">
            <span className="stat-label">Cumulative Dispatch Cost</span>
            <span className="stat-value">₹{stats.cumulativeCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
            <span className="stat-change down">
              <TrendingDown size={12} /> Today's Operations
            </span>
          </div>
          <div className="stat-icon">
            <DollarSign size={22} />
          </div>
        </div>

        <div className="glass-card stat-card">
          <div className="stat-info">
            <span className="stat-label">AI Optimized Savings</span>
            <span className="stat-value" style={{ color: 'var(--accent-emerald)' }}>
              ₹{stats.cumulativeSavings.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
            <span className="stat-change up">
              <TrendingUp size={12} /> +15.2% vs Baseline
            </span>
          </div>
          <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--accent-emerald)' }}>
            <Brain size={22} />
          </div>
        </div>

        <div className="glass-card stat-card">
          <div className="stat-info">
            <span className="stat-label">Active Market Sourcing</span>
            <span className="stat-value">{Math.round(stats.cumulativeBuy).toLocaleString()} MWh</span>
            <span className="stat-change up" style={{ color: 'var(--primary)' }}>
              <Activity size={12} /> RTM + IEX
            </span>
          </div>
          <div className="stat-icon" style={{ background: 'var(--primary-glow)', color: 'var(--primary)' }}>
            <Zap size={22} />
          </div>
        </div>

        <div className="glass-card stat-card">
          <div className="stat-info">
            <span className="stat-label">Current Unmet Deficit</span>
            <span className="stat-value" style={{ color: stats.currentDeficits > 0 ? 'var(--accent-rose)' : 'var(--text-main)' }}>
              {Math.round(stats.currentDeficits)} MW
            </span>
            <span className="stat-change" style={{ color: stats.currentDeficits > 0 ? 'var(--accent-rose)' : 'var(--text-muted)' }}>
              <AlertCircle size={12} /> {stats.currentDeficits > 0 ? 'Shortage Alert Active' : 'Normal Grid Balance'}
            </span>
          </div>
          <div className="stat-icon" style={{
            background: stats.currentDeficits > 0 ? 'rgba(244, 63, 94, 0.15)' : 'var(--primary-glow)',
            color: stats.currentDeficits > 0 ? 'var(--accent-rose)' : 'var(--primary)'
          }}>
            <AlertCircle size={22} />
          </div>
        </div>
      </section>

      {/* Main Grid: Visualizations + Copilot controls */}
      <section className="dashboard-grid">
        {/* Left Side: Charts and Simulator Controls */}
        <div className="main-panel">
          <SimulatorControls
            currentBlock={currentBlock}
            isPlaying={isPlaying}
            speed={speed}
            dispatchData={activeDispatch}
            onBlockChange={setCurrentBlock}
            onPlayPause={() => setIsPlaying(!isPlaying)}
            onSpeedChange={setSpeed}
            onReset={handleReset}
            onStep={handleStep}
          />

          <ChartsPanel
            dispatches={simResult.dispatches}
            yesterdayDemand={demandYesterday}
            currentBlock={currentBlock}
            generators={generators}
            rtmPrices={rtmPriceCurve}
            iexPrices={iexPriceCurve}
          />
        </div>

        {/* Right Side: Copilot Panel & Configuration Panel */}
        <div className="side-panel">
          <AgentPanel
            alerts={simResult.alerts}
            currentBlock={currentBlock}
            onApproveAction={handleApproveAction}
            onRejectAction={handleRejectAction}
          />

          <ConfigPanel
            generators={generators}
            markets={markets}
            peakSolar={peakSolar}
            peakWind={peakWind}
            peakHydro={peakHydro}
            onUpdateGenerator={handleUpdateGenerator}
            onUpdateMarketCapacity={handleUpdateMarketCapacity}
            onUpdateRenewables={handleUpdateRenewables}
          />
        </div>
      </section>

      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '20px 0', fontSize: '0.75rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-card)' }}>
        TRANSCO Decision-Support & AI Copilot Platform. Built for real-time power dispatch under transmission and scheduling constraints.
      </footer>
    </div>
  );
}

export default App;
