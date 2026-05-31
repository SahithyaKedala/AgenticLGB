"""
TRANSCO Python Optimization Engine
Mirrors the TypeScript optimizer with additional features:
- Merit-order dispatch with ramp rate constraints
- State vs Central Gate Closure (Task 2)
- Weather event simulation (Task 3)
- Cost optimization recommendations
"""

import math
import numpy as np
from typing import Optional
from dataclasses import dataclass, field


@dataclass
class Generator:
    id: str
    name: str
    type: str           # 'state' | 'central' | 'ipp'
    cost: float         # Rs/kWh
    min_capacity: float # MW
    max_capacity: float # MW
    ramp_rate: float    # MW/min
    fuel_type: str = "coal"
    plant: str = ""


@dataclass
class Market:
    id: str             # 'rtm' | 'iex' | 'pxil'
    name: str
    max_capacity: float # MW
    buy_prices: list[float] = field(default_factory=list)   # 96 values
    sell_prices: list[float] = field(default_factory=list)  # 96 values


@dataclass
class WeatherEvent:
    block: int
    severity: float          # 0-1
    type: str                # 'cloud' | 'rain' | 'storm'
    duration_blocks: int = 4


@dataclass
class MustRunForecast:
    solar: list[float]
    wind: list[float]
    hydro: list[float]
    ipp: list[float]


@dataclass
class SimulationParams:
    generators: list[Generator]
    markets: list[Market]
    demand_yesterday: list[float]
    demand_today: list[float]
    must_runs: MustRunForecast
    weather_events: list[WeatherEvent] = field(default_factory=list)
    user_approved_actions: dict = field(default_factory=dict)
    user_rejected_actions: dict = field(default_factory=dict)


# ── Curve Generators ─────────────────────────────────────────────────────────

def block_to_time(block: int) -> str:
    total_minutes = (block - 1) * 15
    h = total_minutes // 60
    m = total_minutes % 60
    return f"{h:02d}:{m:02d}"


def generate_demand_curve(base: float, peak_mult: float, seed: float) -> list[float]:
    curve = []
    for i in range(96):
        time = i / 4
        morning_peak = math.exp(-((time - 9.5) ** 2) / 6)
        evening_peak = math.exp(-((time - 19.5) ** 2) / 8)
        night_low = math.exp(-((time - 3.5) ** 2) / 4) * 0.2
        noise = math.sin(i * 0.5 + seed) * (base * 0.02)
        val = base + base * peak_mult * (morning_peak + evening_peak * 1.2 - night_low) + noise
        curve.append(round(val))
    return curve


def generate_solar_curve(max_solar: float) -> list[float]:
    curve = []
    for i in range(96):
        time = i / 4
        if 6 <= time <= 18:
            val = max_solar * math.sin(math.pi * (time - 6) / 12)
            curve.append(round(val))
        else:
            curve.append(0)
    return curve


def generate_wind_curve(max_wind: float, seed: float) -> list[float]:
    curve = []
    for i in range(96):
        time = i / 4
        base = max_wind * 0.4 + max_wind * 0.3 * math.cos(math.pi * (time - 2) / 12)
        fluct = math.sin(i * 0.15 + seed) * (max_wind * 0.15)
        curve.append(max(0, round(base + fluct)))
    return curve


def generate_hydro_curve(max_hydro: float) -> list[float]:
    curve = []
    for i in range(96):
        time = i / 4
        m_peak = math.exp(-((time - 9.5) ** 2) / 2)
        e_peak = math.exp(-((time - 19.5) ** 2) / 2)
        val = max_hydro * 0.1 + max_hydro * 0.9 * (m_peak + e_peak)
        curve.append(min(max_hydro, round(val)))
    return curve


def generate_ipp_curve(base_output: float, seed: float) -> list[float]:
    curve = []
    for i in range(96):
        variation = math.sin(i * 0.3 + seed) * (base_output * 0.05)
        curve.append(max(0, round(base_output + variation)))
    return curve


def generate_market_prices(base_price: float, seed: float) -> dict:
    buy_prices, sell_prices = [], []
    for i in range(96):
        time = i / 4
        peak = math.exp(-((time - 9.5) ** 2) / 4) * 1.5 + math.exp(-((time - 19.5) ** 2) / 5) * 1.8
        night_low = math.exp(-((time - 3.5) ** 2) / 3) * 0.3
        noise = math.sin(i * 0.2 + seed) * 0.2
        price = max(1.5, base_price + base_price * (peak - night_low) + noise)
        buy_prices.append(round(price, 2))
        sell_prices.append(round(price * 0.85, 2))
    return {"buy_prices": buy_prices, "sell_prices": sell_prices}


# ── Gate Closure Logic (Task 2) ──────────────────────────────────────────────

def get_gate_closure_block(current_block: int) -> int:
    """If ODD block → gate limit = T+6; if EVEN block → gate limit = T+7"""
    return current_block + 6 if current_block % 2 != 0 else current_block + 7


def get_locked_blocks(current_block: int) -> list[int]:
    if current_block % 2 != 0:
        return [b for b in [current_block + 6, current_block + 7] if b <= 96]
    else:
        return [b for b in [current_block + 7, current_block + 8] if b <= 96]


# ── Weather Helpers ───────────────────────────────────────────────────────────

def get_active_weather_events(block: int, events: list[WeatherEvent]) -> list[WeatherEvent]:
    return [e for e in events if e.block <= block < e.block + e.duration_blocks]


def apply_solar_weather_loss(solar_forecast: float, events: list[WeatherEvent]) -> float:
    result = solar_forecast
    for evt in events:
        result = result * (1 - evt.severity)
    return max(0, round(result))


# ── Single Block Merit-Order Dispatch ────────────────────────────────────────

def dispatch_single_block(
    block: int,
    demand: float,
    must_run: dict,          # {solar, wind, hydro, ipp}
    generators: list[Generator],
    markets: list[Market],
    prev_generator_outputs: dict,
    locked_central_outputs: dict,
    is_central_locked: bool,
    active_weather_events: list[WeatherEvent]
) -> dict:
    block_index = block - 1
    total_must_run = sum(must_run.values())

    # 1. Compute bounds
    generator_outputs = {}
    bounds = {}
    pre_dispatched_thermal = 0

    for gen in generators:
        prev_output = prev_generator_outputs.get(gen.id, gen.min_capacity)
        block_ramp_limit = gen.ramp_rate * 15

        if gen.type == "central" and is_central_locked:
            locked_val = locked_central_outputs.get(gen.id, gen.min_capacity)
            bounds[gen.id] = {"min": locked_val, "max": locked_val}
            generator_outputs[gen.id] = locked_val
        else:
            min_limit = max(gen.min_capacity, prev_output - block_ramp_limit)
            max_limit = min(gen.max_capacity, prev_output + block_ramp_limit)
            bounds[gen.id] = {"min": min_limit, "max": max_limit}
            generator_outputs[gen.id] = min_limit

        pre_dispatched_thermal += generator_outputs[gen.id]

    # 2. Net remaining demand
    remaining_demand = demand - total_must_run - pre_dispatched_thermal
    market_buys = {"rtm": 0, "iex": 0, "pxil": 0}
    market_sells = {"rtm": 0, "iex": 0, "pxil": 0}
    unserved_shortage = 0
    curtailment = 0
    warnings = []

    if remaining_demand > 0:
        # DEFICIT — merit order
        options = []
        for gen in generators:
            avail = bounds[gen.id]["max"] - bounds[gen.id]["min"]
            if avail > 0:
                options.append({"id": gen.id, "type": "generator", "capacity": avail, "cost": gen.cost})
        for mkt in markets:
            options.append({
                "id": f"market_{mkt.id}",
                "type": "market",
                "market_id": mkt.id,
                "capacity": mkt.max_capacity,
                "cost": mkt.buy_prices[block_index] if block_index < len(mkt.buy_prices) else 999
            })

        options.sort(key=lambda x: x["cost"])

        for opt in options:
            if remaining_demand <= 0:
                break
            amount = min(opt["capacity"], remaining_demand)
            if opt["type"] == "generator":
                generator_outputs[opt["id"]] += amount
            else:
                market_buys[opt["market_id"]] += amount
            remaining_demand -= amount

        if remaining_demand > 0:
            unserved_shortage = remaining_demand
            warnings.append(f"Deficit of {round(unserved_shortage)} MW unmet — all resources exhausted.")

    elif remaining_demand < 0:
        # SURPLUS — sell to highest price market
        surplus = abs(remaining_demand)
        sell_opts = sorted(
            [{"market_id": mkt.id, "price": mkt.sell_prices[block_index], "capacity": mkt.max_capacity}
             for mkt in markets],
            key=lambda x: -x["price"]
        )
        for opt in sell_opts:
            if surplus <= 0:
                break
            amount = min(opt["capacity"], surplus)
            market_sells[opt["market_id"]] = amount
            surplus -= amount
        if surplus > 0:
            curtailment = surplus
            warnings.append(f"Curtailed {round(curtailment)} MW — transmission limits reached.")

    # 3. Cost
    total_cost = 0
    for gen in generators:
        output_mwh = generator_outputs[gen.id] * 0.25
        total_cost += output_mwh * (gen.cost * 1000)

    for mid in ["rtm", "iex", "pxil"]:
        mkt = next((m for m in markets if m.id == mid), None)
        if not mkt:
            continue
        bp = mkt.buy_prices[block_index] if block_index < len(mkt.buy_prices) else 0
        sp = mkt.sell_prices[block_index] if block_index < len(mkt.sell_prices) else 0
        total_cost += (market_buys[mid] * 0.25) * (bp * 1000)
        total_cost -= (market_sells[mid] * 0.25) * (sp * 1000)

    if unserved_shortage > 0:
        total_cost += (unserved_shortage * 0.25) * (20 * 1000)

    total_generation = total_must_run + sum(generator_outputs.values()) + sum(market_buys.values())
    total_sold = sum(market_sells.values())
    net_balance = total_generation - total_sold - demand

    return {
        "block": block,
        "time_str": block_to_time(block),
        "demand": demand,
        "must_run": {**must_run, "total": total_must_run},
        "generator_outputs": generator_outputs,
        "market_buys": market_buys,
        "market_sells": market_sells,
        "unserved_shortage": unserved_shortage,
        "curtailment": curtailment,
        "total_cost": round(total_cost, 2),
        "net_balance": round(net_balance, 1),
        "warnings": warnings,
        "active_weather_events": [vars(e) for e in active_weather_events]
    }


# ── Lookahead (Central Scheduling) ───────────────────────────────────────────

def run_lookahead(start_block: int, current_state: dict, params: SimulationParams) -> dict:
    lookahead_schedules = {
        gen.id: list(current_state["locked_central_schedules"].get(gen.id, [gen.min_capacity] * 96))
        for gen in params.generators
    }
    simulated_prev = dict(current_state["prev_outputs"])
    gate_limit = get_gate_closure_block(start_block)

    for t in range(start_block, 97):
        is_locked = t < gate_limit
        bi = t - 1
        active_evts = get_active_weather_events(t, params.weather_events)
        raw_solar = params.must_runs.solar[bi] if bi < len(params.must_runs.solar) else 0
        actual_solar = apply_solar_weather_loss(raw_solar, active_evts) if active_evts else raw_solar

        must_run = {
            "solar": actual_solar,
            "wind": params.must_runs.wind[bi] if bi < len(params.must_runs.wind) else 0,
            "hydro": params.must_runs.hydro[bi] if bi < len(params.must_runs.hydro) else 0,
            "ipp": params.must_runs.ipp[bi] if bi < len(params.must_runs.ipp) else 0,
        }
        locked_vals = {g.id: lookahead_schedules[g.id][bi] for g in params.generators if g.type == "central"}

        result = dispatch_single_block(
            t, params.demand_today[bi] if bi < len(params.demand_today) else 1500,
            must_run, params.generators, params.markets,
            simulated_prev, locked_vals, is_locked, active_evts
        )

        for gen in params.generators:
            simulated_prev[gen.id] = result["generator_outputs"].get(gen.id, gen.min_capacity)
            if gen.type == "central" and not is_locked:
                lookahead_schedules[gen.id][bi] = result["generator_outputs"].get(gen.id, gen.min_capacity)

    return lookahead_schedules


# ── Full Simulation Runner ────────────────────────────────────────────────────

def run_full_simulation(params: SimulationParams) -> dict:
    dispatches = []
    alerts = []
    locked_central_schedules = {gen.id: [gen.min_capacity] * 96 for gen in params.generators}
    prev_outputs = {gen.id: gen.min_capacity for gen in params.generators}
    total_baseline_cost = 0
    total_market_buy = 0
    total_market_sell = 0
    fired_weather_alerts = set()

    for t in range(1, 97):
        bi = t - 1

        # Weather alerts
        for evt in params.weather_events:
            warn_key = f"weather_warn_{evt.block}_{evt.type}"
            crit_key = f"weather_crit_{evt.block}_{evt.type}"

            if t == evt.block - 4 and warn_key not in fired_weather_alerts:
                fired_weather_alerts.add(warn_key)
                alerts.append({
                    "id": warn_key, "block": t, "type": "warning",
                    "category": "weather",
                    "message": f"Weather alert: {evt.type.upper()} expected at block T{evt.block} ({block_to_time(evt.block)})",
                    "detail": f"Expected solar loss: {round(evt.severity * 100)}% for {evt.duration_blocks} blocks.",
                    "action_required": False, "approved": False, "rejected": False, "action_details": None
                })

            if t == evt.block and crit_key not in fired_weather_alerts:
                fired_weather_alerts.add(crit_key)
                raw_solar = params.must_runs.solar[bi] if bi < len(params.must_runs.solar) else 0
                actual_solar = round(raw_solar * (1 - evt.severity))
                solar_loss = raw_solar - actual_solar

                prices = {
                    "rtm": next((m.buy_prices[bi] for m in params.markets if m.id == "rtm"), 4.0),
                    "iex": next((m.buy_prices[bi] for m in params.markets if m.id == "iex"), 4.2),
                    "pxil": next((m.buy_prices[bi] for m in params.markets if m.id == "pxil"), 4.5),
                    "thermal": min((g.cost for g in params.generators if g.type == "state"), default=3.5)
                }
                best_market = min(prices, key=prices.get)
                best_price = prices[best_market]
                alt_price = sorted(prices.values())[1]

                is_approved = params.user_approved_actions.get(crit_key, False)
                is_rejected = params.user_rejected_actions.get(crit_key, False)

                alerts.append({
                    "id": crit_key, "block": t, "type": "critical", "category": "weather",
                    "message": f"CLOUD HIT! Solar dropped {raw_solar}MW → {actual_solar}MW (−{solar_loss}MW)",
                    "detail": f"Deficit: {solar_loss}MW. Buy from {best_market.upper()} @ ₹{best_price:.2f}/unit",
                    "action_required": not is_approved and not is_rejected,
                    "approved": is_approved, "rejected": is_rejected,
                    "action_details": {
                        "deficit_mw": solar_loss,
                        "recommended_buy_market": best_market,
                        "recommended_amount": solar_loss,
                        "recommended_cost": best_price,
                        "alternative_cost": alt_price,
                        "estimated_savings": (alt_price - best_price) * solar_loss * 0.25 * 1000,
                        "weather_event": vars(evt)
                    }
                })

        # Gate closure lookahead
        new_locks = run_lookahead(t, {"prev_outputs": prev_outputs, "locked_central_schedules": locked_central_schedules}, params)
        for block_to_lock in get_locked_blocks(t):
            if block_to_lock <= 96:
                for gen in params.generators:
                    if gen.type == "central":
                        locked_central_schedules[gen.id][block_to_lock - 1] = new_locks[gen.id][block_to_lock - 1]

        # Actual dispatch
        gate_limit = get_gate_closure_block(t)
        active_evts = get_active_weather_events(t, params.weather_events)
        raw_solar = params.must_runs.solar[bi] if bi < len(params.must_runs.solar) else 0
        actual_solar = apply_solar_weather_loss(raw_solar, active_evts) if active_evts else raw_solar

        must_run = {
            "solar": actual_solar,
            "wind": params.must_runs.wind[bi] if bi < len(params.must_runs.wind) else 0,
            "hydro": params.must_runs.hydro[bi] if bi < len(params.must_runs.hydro) else 0,
            "ipp": params.must_runs.ipp[bi] if bi < len(params.must_runs.ipp) else 0,
        }
        locked_vals = {g.id: locked_central_schedules[g.id][bi] for g in params.generators if g.type == "central"}

        dispatch = dispatch_single_block(
            t, params.demand_today[bi] if bi < len(params.demand_today) else 1500,
            must_run, params.generators, params.markets,
            prev_outputs, locked_vals, t < gate_limit, active_evts
        )

        # Marginal cost
        active_costs = []
        for gen in params.generators:
            if dispatch["generator_outputs"].get(gen.id, 0) > gen.min_capacity:
                active_costs.append(gen.cost)
        for mid in ["rtm", "iex", "pxil"]:
            if dispatch["market_buys"][mid] > 0:
                mkt = next((m for m in params.markets if m.id == mid), None)
                if mkt and bi < len(mkt.buy_prices):
                    active_costs.append(mkt.buy_prices[bi])
        dispatch["marginal_cost"] = max(active_costs) if active_costs else 3.0

        dispatches.append(dispatch)
        for gen in params.generators:
            prev_outputs[gen.id] = dispatch["generator_outputs"].get(gen.id, gen.min_capacity)

        total_baseline_cost += dispatch["total_cost"] * 1.15
        total_market_buy += sum(dispatch["market_buys"].values())
        total_market_sell += sum(dispatch["market_sells"].values())

    total_cost = sum(d["total_cost"] for d in dispatches)
    return {
        "dispatches": dispatches,
        "locked_central_schedules": locked_central_schedules,
        "total_cost": round(total_cost, 2),
        "total_savings": round(max(0, total_baseline_cost - total_cost), 2),
        "total_market_buy_mwh": round(total_market_buy * 0.25, 1),
        "total_market_sell_mwh": round(total_market_sell * 0.25, 1),
        "alerts": alerts
    }
