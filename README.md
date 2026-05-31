# TRANSCO Power Purchase Co-pilot

An AI-driven Decision-Support and Power Purchase Optimization System for real-time electrical grid management. The system balances demand forecasts with must-run renewables (solar, wind, hydro) and dispatchable thermal generation using merit-order algorithms, ramp-rate constraints, and market corridor guidelines.

---

## ⚡ Key Features

- **Merit Order Dispatch Solver**: Automatically dispatches the cheapest thermal power generator units while obeying strict technical minimums, maximums, and block-to-block ramp rate limits.
- **Multi-Market Sourcing**: Simulates buying power from or selling surplus energy to the Real-Time Market (RTM) and Day-Ahead Market (IEX) based on fluctuating hourly pricing.
- **Rolling Lookahead Horizon (Gate Closure)**: Emulates the central grid scheduling constraints where schedules lock $7$ to $8$ blocks ahead, optimizing state generation around fixed central commitments.
- **Weather-Aware Copilot**: Forecasts solar drop events (e.g., cloud cover) and outputs proactive recommendations, allowing operators to approve/reject recommended market purchases directly from the UI.
- **Premium Interface**: A modern dark/light mode dashboard featuring glassmorphism, key performance indicators (KPIs) showing cumulative savings, real-time chart projections, and interactive simulation playback controls.

---

## 📂 Project Architecture

```
Agentic/
├── backend/
│   ├── database.py       # SQLite connection & SQLAlchemy 2.0 Database Models
│   ├── optimizer.py      # Python optimization and simulation algorithms
│   └── requirements.txt  # Python backend dependencies
├── src/
│   ├── components/
│   │   ├── AgentPanel.tsx          # Copilot recommendations & critical alerts
│   │   ├── ChartsPanel.tsx         # Recharts/Chart.js power dispatch projections
│   │   ├── ConfigPanel.tsx         # Generators, markets, and renewable peaks sliders
│   │   └── SimulatorControls.tsx   # Timeline controls (Play, Pause, Step, Speed)
│   ├── utils/
│   │   └── optimizer.ts            # Frontend simulation solver & lookahead simulator
│   ├── App.tsx                     # Main dashboard layout and state orchestrator
│   ├── index.css                   # Core CSS design system
│   └── main.tsx                    # React client entry point
├── package.json                    # Node dependencies & scripts
└── README.md                       # Documentation
```

---

## 🛠️ Getting Started

### 1. Prerequisite Environments
- **Node.js** (v18+)
- **Python** (v3.10+)

### 2. Frontend Setup & Run
Install the Node.js packages and launch the Vite development server:
```bash
# Install dependencies
npm install

# Run Vite dev server
npm run dev
```
Open **`http://localhost:5174/`** (or the port indicated in your console) to view the interactive web application.

### 3. Backend Database Setup
Initialize the database models and check the SQLite tables structure:
```bash
# Navigate to the backend folder
cd backend

# Create a virtual environment
py -m venv my_env

# Activate the virtual environment
# On Windows PowerShell:
.\my_env\Scripts\Activate.ps1
# On Linux/macOS:
source my_env/bin/activate

# Install dependencies (SQLAlchemy)
pip install -r requirements.txt

# Create the database schema and initialize transco.db
python -c "from database import create_tables; create_tables(); print('Database schema created successfully!')"
```

---

## 💾 Database Schema

The SQLite database (`backend/transco.db`) contains 6 tables:
- **`generators`**: Attributes of power units (ramp rates, min/max limits, unit costs).
- **`markets`**: Corridor limits and names of bidding markets.
- **`dispatch_blocks`**: 96 daily time-blocks logging demand, renewable forecasts, and generator levels.
- **`alerts`**: Logs of critical system events, gate closures, and operator actions.
- **`market_prices`**: Real-time bidding prices for buy/sell operations.
- **`excel_uploads`**: Upload history tracking for importing grid log sheets.

---

## 📈 Dispatch Algorithms
- **Ramp Constraints**: For block $T$, the generator output $P_g(T)$ must satisfy:
  $$|P_g(T) - P_g(T-1)| \le \text{Ramp Rate} \times 15\text{ mins}$$
- **Gate Closure Lock**: Lock-ahead horizon rules prevent changing central plant outputs closer than 7-8 blocks. The system uses a rolling lookahead heuristic solver to schedule central units ahead of the gate closure window, then uses state units and markets to match the residual demand in real-time.
