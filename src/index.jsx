import { useState, useMemo, useCallback, useRef, useEffect } from "react";

const C = {
  bg: "#0F0D0A", surface: "#1A1612", card: "#211E19",
  border: "#2E2924", borderBright: "#3D3830",
  orange: "#E8621A", orangeDim: "#C84B11", orangeGlow: "rgba(232,98,26,0.15)",
  yellow: "#F5C842", green: "#4CAF6E", greenDim: "#2E7D46",
  greenGlow: "rgba(76,175,110,0.12)", red: "#E05252", redGlow: "rgba(224,82,82,0.12)",
  text: "#F0EBE3", textDim: "#9E9080", textFaint: "#5A5248",
};

const DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

const hourLabel = (h) => {
  if (h === 24) return "12am+1";
  if (h === 25) return "1am+1";
  if (h === 26) return "2am+1";
  const hh = h % 12 || 12;
  return `${hh}${h < 12 ? "am" : "pm"}`;
};

// Build a 27-slot weight array (hours 0–26) from sparse [hour, weight] pairs
function buildCurve(pts) {
  const arr = new Array(27).fill(0);
  pts.forEach(([h, v]) => { arr[h] = v; });
  return arr;
}

const trafficAssumption = "4th Ave near Union Square · 7am-7pm · weekday commute/lunch + Greenmarket lift";
const deliveryAssumption = "Delivery apps modeled separately from in-restaurant traffic · NYC capped basic fee stack";

function getCurveForDay(day, start, end) {
  const base = {
    Mon: buildCurve([[7,3],[8,7],[9,8],[10,8],[11,9],[12,11],[13,10],[14,8],[15,7],[16,7],[17,8],[18,6]]),
    Tue: buildCurve([[7,4],[8,8],[9,7],[10,5],[11,6],[12,9],[13,10],[14,7],[15,5],[16,5],[17,8],[18,7]]),
    Wed: buildCurve([[7,3],[8,7],[9,8],[10,9],[11,10],[12,11],[13,10],[14,8],[15,7],[16,7],[17,8],[18,6]]),
    Thu: buildCurve([[7,4],[8,8],[9,7],[10,5],[11,6],[12,9],[13,10],[14,7],[15,5],[16,6],[17,9],[18,8]]),
    Fri: buildCurve([[7,4],[8,8],[9,8],[10,8],[11,9],[12,11],[13,11],[14,8],[15,7],[16,8],[17,10],[18,9]]),
    Sat: buildCurve([[7,2],[8,5],[9,8],[10,11],[11,12],[12,12],[13,11],[14,10],[15,9],[16,8],[17,7],[18,5]]),
    Sun: buildCurve([[7,1],[8,3],[9,5],[10,7],[11,9],[12,10],[13,9],[14,8],[15,6],[16,5],[17,5],[18,4]]),
  }[day] || new Array(27).fill(0);

  const result = [...base];
  for (let h = 0; h < 27; h++) {
    if (h < start || h >= end) result[h] = 0;
  }
  return result;
}

const defaultDays = {
  Mon: { open: true, start: 7, end: 19 },
  Tue: { open: true, start: 7, end: 19 },
  Wed: { open: true, start: 7, end: 19 },
  Thu: { open: true, start: 7, end: 19 },
  Fri: { open: true, start: 7, end: 19 },
  Sat: { open: true, start: 7, end: 19 },
  Sun: { open: true, start: 7, end: 19 },
};

const defaultCurves = Object.fromEntries(
  DAYS.map(d => [d, getCurveForDay(d, defaultDays[d].start, defaultDays[d].end)])
);

const defaults = {
  burritoPrice: 7.50, avgBurritos: 2, drinkPrice: 5.50, avgDrinks: 0.8, tipPct: 15,
  weekendTrafficBumpPct: 25,
  deliveryMenuUpliftPct: 0, deliveryAppFeePct: 23, deliveryAppTaxPct: 8.875,
  cogsFoodPct: 28, cogsPackagingPct: 3,
  rent: 17000, insurance: 1200, tech: 600, utilities: 3500,
  ccFeePct: 2.5, marketing: 3150, wasteMaint: 1800,
  cook1Rate: 18, cook1Hrs: 40,
  cook2Rate: 17, cook2Hrs: 40,
  ptRate: 16,   ptHrs: 15,
  gmRate: 25,   gmHrs: 40,
  mktgRate: 23, mktgHrs: 40,
};

const scenarioOrder = ["fail", "breakeven", "solid", "bull"];
const scenarioPresets = {
  fail: {
    label: "Fail",
    color: C.red,
    guests: 100,
    deliveryOrders: 10,
    cfg: {
      avgBurritos: 1.2, drinkPrice: 4.75, avgDrinks: 0.25, tipPct: 5, weekendTrafficBumpPct: 5,
      deliveryMenuUpliftPct: 0, deliveryAppFeePct: 30, deliveryAppTaxPct: 8.875,
      cogsFoodPct: 38, cogsPackagingPct: 5,
      rent: 17000, insurance: 1200, tech: 600, utilities: 4400,
      ccFeePct: 3, marketing: 1200, wasteMaint: 2600,
      cook1Rate: 18, cook1Hrs: 30,
      cook2Rate: 17, cook2Hrs: 12,
      ptRate: 16, ptHrs: 4,
      gmRate: 25, gmHrs: 35,
      mktgRate: 23, mktgHrs: 6,
    },
  },
  breakeven: {
    label: "Breakeven",
    color: C.yellow,
    guests: 125,
    deliveryOrders: 35,
    cfg: {
      avgBurritos: 1.5, drinkPrice: 5, avgDrinks: 0.45, tipPct: 9, weekendTrafficBumpPct: 12,
      deliveryMenuUpliftPct: 0, deliveryAppFeePct: 27, deliveryAppTaxPct: 8.875,
      cogsFoodPct: 34, cogsPackagingPct: 4,
      rent: 17000, insurance: 1200, tech: 600, utilities: 3900,
      ccFeePct: 2.8, marketing: 1700, wasteMaint: 2100,
      cook1Rate: 18, cook1Hrs: 34,
      cook2Rate: 17, cook2Hrs: 22,
      ptRate: 16, ptHrs: 8,
      gmRate: 25, gmHrs: 38,
      mktgRate: 23, mktgHrs: 12,
    },
  },
  solid: {
    label: "Solid",
    color: C.green,
    guests: 350,
    deliveryOrders: 120,
    cfg: {
      avgBurritos: 2, drinkPrice: 5.50, avgDrinks: 0.8, tipPct: 15, weekendTrafficBumpPct: 25,
      deliveryMenuUpliftPct: 0, deliveryAppFeePct: 23, deliveryAppTaxPct: 8.875,
      cogsFoodPct: 28, cogsPackagingPct: 3,
      rent: 17000, insurance: 1200, tech: 600, utilities: 3500,
      ccFeePct: 2.5, marketing: 3150, wasteMaint: 1800,
      cook1Rate: 18, cook1Hrs: 40,
      cook2Rate: 17, cook2Hrs: 40,
      ptRate: 16, ptHrs: 15,
      gmRate: 25, gmHrs: 40,
      mktgRate: 23, mktgHrs: 40,
    },
  },
  bull: {
    label: "Bull",
    color: C.green,
    guests: 520,
    deliveryOrders: 240,
    cfg: {
      avgBurritos: 2.35, drinkPrice: 6.25, avgDrinks: 1, tipPct: 18, weekendTrafficBumpPct: 45,
      deliveryMenuUpliftPct: 10, deliveryAppFeePct: 20, deliveryAppTaxPct: 8.875,
      cogsFoodPct: 25, cogsPackagingPct: 2.5,
      rent: 17000, insurance: 1200, tech: 750, utilities: 4600,
      ccFeePct: 2.3, marketing: 5200, wasteMaint: 2600,
      cook1Rate: 22, cook1Hrs: 50,
      cook2Rate: 21, cook2Hrs: 48,
      ptRate: 19, ptHrs: 32,
      gmRate: 32, gmHrs: 50,
      mktgRate: 28, mktgHrs: 45,
    },
  },
};

const fmt = (n) => { const s = "$" + Math.round(Math.abs(n)).toLocaleString(); return n < 0 ? `(${s})` : s; };
const pct = (n) => `${n.toFixed(1)}%`;

const weeksPerMonth = 52 / 12;
function workerMonthly(rate, hrs) { return rate * hrs * weeksPerMonth; }
const isWeekend = day => day === "Sat" || day === "Sun";
const guestFactorForDay = (day, cfg) => isWeekend(day) ? 1 + cfg.weekendTrafficBumpPct / 100 : 1;
const inStoreGuestsForDay = (day, baseGuests, cfg) => baseGuests * guestFactorForDay(day, cfg);

function compute(cfg, guestsPerDay, deliveryOrdersPerDay, days) {
  const openDays = Object.values(days).filter(d => d.open).length;
  const daysPerMonth = openDays * (52 / 12);
  const menuTicket = cfg.burritoPrice * cfg.avgBurritos + cfg.drinkPrice * cfg.avgDrinks;
  const tipPerGuest = menuTicket * (cfg.tipPct / 100);
  const avgTicket = menuTicket + tipPerGuest;
  const deliveryTicket = menuTicket * (1 + cfg.deliveryMenuUpliftPct / 100);
  const weeklyGuestFactor = DAYS.reduce((sum, day) => sum + (days[day]?.open ? guestFactorForDay(day, cfg) : 0), 0);
  const weeklyGuests = guestsPerDay * weeklyGuestFactor;
  const monthlyGuests = weeklyGuests * weeksPerMonth;
  const monthlyDeliveryOrders = deliveryOrdersPerDay * daysPerMonth;
  const inStoreRevenue = monthlyGuests * avgTicket;
  const deliveryRevenue = monthlyDeliveryOrders * deliveryTicket;
  const revenue = inStoreRevenue + deliveryRevenue;
  const menuRevenue = monthlyGuests * menuTicket;
  const deliveryMenuRevenue = monthlyDeliveryOrders * menuTicket;
  const tipPayout = monthlyGuests * tipPerGuest;
  const deliveryAppFees = deliveryRevenue * (cfg.deliveryAppFeePct / 100);
  const deliveryAppTax = deliveryRevenue * (cfg.deliveryAppTaxPct / 100);
  const cogsPct = (cfg.cogsFoodPct + cfg.cogsPackagingPct) / 100;
  const cogs = (menuRevenue + deliveryMenuRevenue) * cogsPct;
  const grossProfit = revenue - cogs;
  const ccFees = inStoreRevenue * (cfg.ccFeePct / 100);
  const fixedExp = cfg.rent + cfg.insurance + cfg.tech;
  const varExp = cfg.utilities + ccFees + cfg.marketing + cfg.wasteMaint + tipPayout + deliveryAppFees;
  const cook1 = workerMonthly(cfg.cook1Rate, cfg.cook1Hrs);
  const cook2 = workerMonthly(cfg.cook2Rate, cfg.cook2Hrs);
  const pt    = workerMonthly(cfg.ptRate,    cfg.ptHrs);
  const gm    = workerMonthly(cfg.gmRate,    cfg.gmHrs);
  const mktg  = workerMonthly(cfg.mktgRate,  cfg.mktgHrs);
  const laborExp = cook1 + cook2 + pt + gm + mktg;
  const totalExp = fixedExp + varExp + laborExp;
  const ebitda = grossProfit - totalExp;
  const margin = revenue > 0 ? (ebitda / revenue) * 100 : 0;
  const fixedTotal = cfg.rent + cfg.insurance + cfg.tech + cfg.utilities + cfg.marketing + cfg.wasteMaint + laborExp;
  const inStoreContribution = menuTicket * (1 - cogsPct) - avgTicket * (cfg.ccFeePct / 100);
  const deliveryContribution = deliveryTicket - menuTicket * cogsPct - deliveryTicket * (cfg.deliveryAppFeePct / 100);
  const deliveryContributionMonthly = deliveryContribution * monthlyDeliveryOrders;
  const breakEvenBase = Math.max(0, fixedTotal - deliveryContributionMonthly);
  const breakEvenGuests = weeklyGuestFactor > 0 && inStoreContribution > 0
    ? Math.ceil(breakEvenBase / (inStoreContribution * weeklyGuestFactor * weeksPerMonth)) : 0;
  return { menuTicket, tipPerGuest, avgTicket, deliveryTicket, monthlyGuests: Math.round(monthlyGuests),
    monthlyDeliveryOrders: Math.round(monthlyDeliveryOrders), revenue, inStoreRevenue, deliveryRevenue, menuRevenue,
    deliveryMenuRevenue, tipPayout, deliveryAppFees, deliveryAppTax, cogs, grossProfit,
    grossMargin: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
    ccFees, totalExp, ebitda, margin, breakEvenGuests,
    daysPerMonth: Math.round(daysPerMonth), openDays,
    cook1, cook2, pt, gm, mktg, kitchenLabor: cook1 + cook2 + pt, cfSalaries: gm + mktg };
}

// ─── Hourly Modal ─────────────────────────────────────────────────────────────
function HourlyModal({ day, dayConfig, curve, guestsPerDay, avgTicket, onClose, onCurveChange }) {
  const { start, end } = dayConfig;
  const hours = Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
  const weights = hours.map(h => Math.max(0, curve[h] || 0));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const guestsByHour = weights.map(w => Math.round((w / totalWeight) * guestsPerDay));
  const CHART_H = 180;
  const maxW = Math.max(...weights, 1);

  const barRef = useRef(null);
  const dragging = useRef(false);

  const applyDrag = useCallback((clientX, clientY) => {
    if (!barRef.current || hours.length === 0) return;
    const rect = barRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const idx = Math.max(0, Math.min(hours.length - 1, Math.floor((x / rect.width) * hours.length)));
    const ratio = 1 - Math.max(0, Math.min(1, y / rect.height));
    const newWeight = Math.round(ratio * 12);
    const newCurve = [...curve];
    newCurve[hours[idx]] = newWeight;
    onCurveChange(newCurve);
  }, [curve, hours, onCurveChange]);

  useEffect(() => {
    const up = () => { dragging.current = false; };
    window.addEventListener("mouseup", up);
    window.addEventListener("touchend", up);
    return () => { window.removeEventListener("mouseup", up); window.removeEventListener("touchend", up); };
  }, []);

  const peakIdx = weights.indexOf(Math.max(...weights));
  const peakHr = hours[peakIdx];
  const peakGuests = guestsByHour[peakIdx] || 0;

  const barCol = (h) => h >= 21 ? C.orange : h >= 17 ? C.yellow : h >= 11 ? "#6DB8FF" : "#A8D8A8";

  const HOURS_EXT = [...Array.from({ length: 24 }, (_, i) => ({ value: i, label: hourLabel(i) })),
    { value: 24, label: "12am+1" }, { value: 25, label: "1am+1" }, { value: 26, label: "2am+1" }];

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", backdropFilter: "blur(4px)", zIndex: 500, display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={onClose}
    >
      <div
        style={{ background: C.surface, border: `1px solid ${C.borderBright}`, borderRadius: 14, width: "min(880px,94vw)", maxHeight: "92vh", overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: "0 28px 80px rgba(0,0,0,0.65)" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 24px", borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
          <div>
            <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 26, letterSpacing: "0.1em", color: C.text }}>{day.toUpperCase()} — Hourly Traffic Distribution</div>
            <div style={{ fontSize: 11, color: C.textDim, marginTop: 3, letterSpacing: "0.08em" }}>{hourLabel(start)} – {hourLabel(end)} · drag bars to reshape · heights are proportional, not absolute</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => { const n = [...curve]; hours.forEach(h => n[h] = 5); onCurveChange(n); }} style={{ background: "transparent", border: `1px solid ${C.border}`, borderRadius: 6, color: C.textDim, fontFamily: "'DM Mono',monospace", fontSize: 11, padding: "6px 12px", cursor: "pointer" }}>Flatten</button>
            <button onClick={() => onCurveChange(getCurveForDay(day, start, end))} style={{ background: "transparent", border: `1px solid ${C.border}`, borderRadius: 6, color: C.textDim, fontFamily: "'DM Mono',monospace", fontSize: 11, padding: "6px 12px", cursor: "pointer" }}>Reset</button>
            <button onClick={onClose} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 6, color: C.text, fontFamily: "'DM Mono',monospace", fontSize: 13, fontWeight: 700, padding: "6px 14px", cursor: "pointer" }}>✕</button>
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
          {[
            { l: "Guests / Day", v: guestsPerDay, c: C.text },
            { l: "Peak Hour", v: peakHr !== undefined ? hourLabel(peakHr) : "—", c: C.orange },
            { l: "Peak Guests / Hr", v: peakGuests, c: C.yellow },
            { l: "Peak Hr Revenue", v: `$${Math.round(peakGuests * avgTicket).toLocaleString()}`, c: C.green },
          ].map((s, i) => (
            <div key={i} style={{ padding: "14px 20px", borderRight: i < 3 ? `1px solid ${C.border}` : "none", background: i % 2 ? C.card : "transparent" }}>
              <div style={{ fontSize: 9, letterSpacing: "0.14em", textTransform: "uppercase", color: C.textDim, marginBottom: 6 }}>{s.l}</div>
              <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "'Bebas Neue',sans-serif", letterSpacing: "0.06em", color: s.c }}>{s.v}</div>
            </div>
          ))}
        </div>

        {/* Chart */}
        <div style={{ padding: "22px 24px 8px", flex: 1, overflowY: "auto" }}>
          <div style={{ fontSize: 10, color: C.textFaint, marginBottom: 8, letterSpacing: "0.08em" }}>RELATIVE TRAFFIC WEIGHT PER HOUR · drag bars up/down to reshape</div>
          <div style={{ display: "flex", gap: 0 }}>
            {/* Y-axis */}
            <div style={{ width: 28, flexShrink: 0, display: "flex", flexDirection: "column", justifyContent: "space-between", height: CHART_H, alignItems: "flex-end", paddingRight: 5, fontSize: 9, color: C.textFaint }}>
              <span>max</span><span>50%</span><span>0</span>
            </div>
            {/* Bars */}
            <div style={{ flex: 1, position: "relative" }}>
              {[0.25,0.5,0.75].map(f => (
                <div key={f} style={{ position: "absolute", left: 0, right: 0, top: `${(1 - f) * CHART_H}px`, height: 1, background: C.border, opacity: 0.4, pointerEvents: "none" }} />
              ))}
              <div
                ref={barRef}
                style={{ height: CHART_H, display: "flex", alignItems: "flex-end", cursor: "crosshair", userSelect: "none", gap: 2, position: "relative" }}
                onMouseDown={e => { dragging.current = true; applyDrag(e.clientX, e.clientY); }}
                onMouseMove={e => { if (dragging.current) applyDrag(e.clientX, e.clientY); }}
                onTouchStart={e => { dragging.current = true; applyDrag(e.touches[0].clientX, e.touches[0].clientY); }}
                onTouchMove={e => { if (dragging.current) applyDrag(e.touches[0].clientX, e.touches[0].clientY); }}
              >
                {hours.map((h, i) => {
                  const w = weights[i];
                  const bh = maxW > 0 ? (w / maxW) * CHART_H : 0;
                  const col = barCol(h);
                  const g = guestsByHour[i];
                  return (
                    <div key={h} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: CHART_H, position: "relative" }}>
                      {bh > 26 && (
                        <div style={{ position: "absolute", bottom: bh + 3, fontSize: 9, color: col, fontWeight: 700, pointerEvents: "none", whiteSpace: "nowrap" }}>{g}</div>
                      )}
                      <div style={{ width: "100%", height: Math.max(bh, w > 0 ? 2 : 0), background: col, borderRadius: "3px 3px 0 0", opacity: 0.88, transition: "height 0.05s", boxShadow: bh > 16 ? `0 0 5px ${col}55` : "none" }} />
                    </div>
                  );
                })}
              </div>
              {/* X labels */}
              <div style={{ display: "flex", gap: 2, marginTop: 5 }}>
                {hours.map((h, i) => (
                  <div key={h} style={{ flex: 1, textAlign: "center" }}>
                    {i % Math.max(1, Math.ceil(hours.length / 14)) === 0 && (
                      <span style={{ fontSize: 9, color: C.textFaint }}>{hourLabel(h)}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div style={{ display: "flex", gap: 20, marginTop: 14, fontSize: 10, color: C.textDim }}>
            <span style={{ color: "#A8D8A8" }}>■ Morning</span>
            <span style={{ color: "#6DB8FF" }}>■ Lunch</span>
            <span style={{ color: C.yellow }}>■ Dinner</span>
            <span style={{ color: C.orange }}>■ Late Night (9pm+)</span>
          </div>

          {/* Hourly breakdown tiles */}
          <div style={{ marginTop: 18, borderTop: `1px solid ${C.border}`, paddingTop: 14 }}>
            <div style={{ fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase", color: C.textDim, marginBottom: 10 }}>Hourly Breakdown</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {hours.map((h, i) => (
                <div key={h} style={{ background: guestsByHour[i] > 0 ? C.card : "transparent", border: `1px solid ${guestsByHour[i] > 0 ? C.border : "transparent"}`, borderRadius: 6, padding: "5px 10px", minWidth: 72, textAlign: "center" }}>
                  <div style={{ fontSize: 9, color: C.textFaint }}>{hourLabel(h)}</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: guestsByHour[i] > 0 ? barCol(h) : C.textFaint, marginTop: 1 }}>{guestsByHour[i]}</div>
                  <div style={{ fontSize: 9, color: C.textFaint }}>${Math.round(guestsByHour[i] * avgTicket)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Small helpers ────────────────────────────────────────────────────────────
const S = {
  root: { fontFamily: "'DM Mono','Courier New',monospace", background: C.bg, color: C.text, minHeight: "100vh" },
  header: { background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "18px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 },
  bear: { width: 36, height: 36, background: C.orange, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 },
  layout: { display: "grid", gridTemplateColumns: "380px 1fr", minHeight: "calc(100vh - 73px)" },
  sidebar: { background: C.surface, borderRight: `1px solid ${C.border}`, overflowY: "auto", padding: "24px 0" },
  main: { overflowY: "auto", padding: "28px 32px", background: C.bg },
  sec: { padding: "0 24px 20px" },
  secTitle: { fontSize: 10, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: C.orange, marginBottom: 14, paddingBottom: 8, borderBottom: `1px solid ${C.border}` },
  divider: { height: 1, background: C.border, margin: "4px 0 20px" },
  fieldLabel: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: C.textDim, letterSpacing: "0.08em", marginBottom: 6, textTransform: "uppercase" },
  input: { width: "100%", background: C.card, border: `1px solid ${C.border}`, borderRadius: 6, color: C.text, fontFamily: "'DM Mono',monospace", fontSize: 13, padding: "8px 12px", boxSizing: "border-box", outline: "none" },
  select: { width: "100%", background: C.card, border: `1px solid ${C.border}`, borderRadius: 6, color: C.text, fontFamily: "'DM Mono',monospace", fontSize: 12, padding: "7px 10px", outline: "none", cursor: "pointer" },
};

function Field({ label, value, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={S.fieldLabel}><span>{label}</span>{value !== undefined && <span style={{ color: C.yellow, fontWeight: 700, fontSize: 12 }}>{value}</span>}</div>
      {children}
    </div>
  );
}
function NumInput({ value, onChange, step = 1 }) {
  return <input type="number" value={value} min={0} step={step} onChange={e => onChange(parseFloat(e.target.value) || 0)} style={S.input} onFocus={e => e.target.style.borderColor = C.orange} onBlur={e => e.target.style.borderColor = C.border} />;
}
function SliderInput({ value, onChange, min, max, step = 1 }) {
  return <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(parseFloat(e.target.value))} style={{ width: "100%", marginTop: 6, accentColor: C.orange, cursor: "pointer", height: 4 }} />;
}
function HourSelect({ value, onChange }) {
  const opts = [...Array.from({ length: 24 }, (_, i) => ({ value: i, label: hourLabel(i) })), { value: 24, label: "12am+1" }, { value: 25, label: "1am+1" }, { value: 26, label: "2am+1" }];
  return <select value={value} onChange={e => onChange(parseInt(e.target.value))} style={S.select}>{opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
}
function PnlRow({ label, value, alt, bold, highlight, color }) {
  const bg = highlight === "profit" ? C.greenGlow : highlight === "loss" ? C.redGlow : alt ? "#171410" : "transparent";
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr auto", padding: "9px 20px", background: bg, borderBottom: `1px solid ${C.border}`, fontSize: 12, gap: 16 }}>
      <span style={{ color: bold ? C.text : C.textDim, fontWeight: bold ? 700 : 400, letterSpacing: "0.04em" }}>{label}</span>
      <span style={{ color: color || C.text, fontWeight: 600, textAlign: "right", whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}

function TrafficGauge({ guests, breakeven }) {
  const max = Math.max(breakeven * 2.2, guests * 1.3, 600);
  const p = v => Math.min((v / max) * 100, 100);
  const target = breakeven * 1.5;
  const needle = p(guests);
  const status = guests >= target ? "target" : guests >= breakeven ? "survival" : guests >= breakeven * 0.5 ? "ramp" : "critical";
  const sc = { target: C.green, survival: C.yellow, ramp: C.orange, critical: C.red }[status];
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <span style={{ fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: C.textDim }}>WEEKDAY BASELINE GAUGE</span>
        <span style={{ fontSize: 11, fontWeight: 700, color: sc, background: `${sc}18`, padding: "3px 10px", borderRadius: 4, border: `1px solid ${sc}40` }}>{status.toUpperCase()}</span>
      </div>
      <div style={{ position: "relative", height: 28, borderRadius: 14, background: "#1A1612", border: `1px solid ${C.border}`, overflow: "hidden", marginBottom: 10 }}>
        {[{ s:0, e:p(breakeven*0.5), c:"#7D2E2E" }, { s:p(breakeven*0.5), e:p(breakeven), c:"#9E4A1A" }, { s:p(breakeven), e:p(target), c:"#1A5E3A" }, { s:p(target), e:100, c:"#1A4A1A" }].map((z,i) =>
          <div key={i} style={{ position:"absolute", left:`${z.s}%`, width:`${z.e-z.s}%`, height:"100%", background:z.c }} />
        )}
        <div style={{ position:"absolute", left:`${p(breakeven)}%`, top:0, bottom:0, width:2, background:C.yellow, opacity:0.8 }} />
        <div style={{ position:"absolute", left:`${p(target)}%`, top:0, bottom:0, width:2, background:C.green, opacity:0.7 }} />
        <div style={{ position:"absolute", left:`${needle}%`, top:0, bottom:0, width:3, background:C.text, transform:"translateX(-50%)", boxShadow:`0 0 8px ${C.text}`, transition:"left 0.3s" }} />
        <div style={{ position:"absolute", left:`${Math.min(Math.max(needle,5),88)}%`, top:"50%", transform:"translate(-50%,-50%)", background:C.bg, border:`1px solid ${sc}`, color:sc, fontSize:11, fontWeight:700, padding:"1px 6px", borderRadius:3, whiteSpace:"nowrap", pointerEvents:"none" }}>{guests}/day</div>
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", fontSize:10, color:C.textDim }}>
        <span>0</span><span style={{ color:C.yellow }}>↑ breakeven ({breakeven})</span><span style={{ color:C.green }}>↑ target ({Math.round(target)})</span><span>{Math.round(max)}</span>
      </div>
    </div>
  );
}

function SensitivityChart({ cfg, days, deliveryOrders, breakeven }) {
  const pts = [50,100,150,200,250,300,350,400,450,500,600,700];
  const results = pts.map(g => ({ g, ...compute(cfg, g, deliveryOrders, days) }));
  const maxAbs = Math.max(...results.map(r => Math.abs(r.ebitda)));
  return (
    <div>
      <div style={{ fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: C.textDim, marginBottom: 18 }}>EBITDA BY DAILY GUEST COUNT</div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 120 }}>
        {results.map(r => {
          const bh = maxAbs > 0 ? (Math.abs(r.ebitda)/maxAbs)*100 : 0;
          const isPos = r.ebitda >= 0;
          const col = r.g >= breakeven*1.5 ? C.green : r.g >= breakeven ? C.yellow : C.red;
          return (
            <div key={r.g} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center" }}>
              {isPos ? (<>
                <div style={{ height:120-bh, width:"100%" }} />
                <div style={{ width:"100%", height:`${bh}%`, minHeight:2, background:col, borderRadius:"3px 3px 0 0", opacity:0.85 }} />
              </>) : (
                <div style={{ height:120, width:"100%", display:"flex", alignItems:"flex-start" }}>
                  <div style={{ width:"100%", height:`${bh}%`, minHeight:2, background:C.red, borderRadius:"0 0 3px 3px", opacity:0.7 }} />
                </div>
              )}
              <span style={{ fontSize:9, color:C.textFaint, transform:"rotate(-45deg)", transformOrigin:"top center", marginTop:6, whiteSpace:"nowrap" }}>{r.g}</span>
            </div>
          );
        })}
      </div>
      <div style={{ display:"flex", gap:16, marginTop:20, fontSize:10, color:C.textDim }}>
        <span style={{ color:C.red }}>■ Loss</span>
        <span style={{ color:C.yellow }}>■ Break–Target</span>
        <span style={{ color:C.green }}>■ Target+</span>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function BurritoBearSim() {
  const [cfg, setCfg]       = useState(defaults);
  const [days, setDays]     = useState(defaultDays);
  const [curves, setCurves] = useState(defaultCurves);
  const [guests, setGuests] = useState(350);
  const [deliveryOrders, setDeliveryOrders] = useState(120);
  const [modal, setModal]   = useState(null);
  const [scenario, setScenario] = useState("solid");

  const set = useCallback(k => v => setCfg(c => ({ ...c, [k]: v })), []);
  const applyScenario = useCallback((key) => {
    const preset = scenarioPresets[key];
    if (!preset) return;
    setCfg(c => ({ ...c, ...preset.cfg, burritoPrice: c.burritoPrice }));
    setGuests(preset.guests);
    setDeliveryOrders(preset.deliveryOrders);
    setScenario(key);
  }, []);
  const res = useMemo(() => compute(cfg, guests, deliveryOrders, days), [cfg, guests, deliveryOrders, days]);
  const isProfit = res.ebitda >= 0;
  const variant  = res.ebitda > 5000 ? "profit" : res.ebitda < -2000 ? "loss" : null;
  const additionalGuestMargin = res.menuTicket * (1 - (cfg.cogsFoodPct + cfg.cogsPackagingPct) / 100) - res.avgTicket * (cfg.ccFeePct / 100);
  const additionalDeliveryMargin = res.deliveryTicket - res.menuTicket * ((cfg.cogsFoodPct + cfg.cogsPackagingPct) / 100) - res.deliveryTicket * (cfg.deliveryAppFeePct / 100);

  const toggleDay = day => setDays(d => ({ ...d, [day]: { ...d[day], open: !d[day].open } }));
  const setDayHour = (day, field, val) => {
    setDays(d => ({ ...d, [day]: { ...d[day], [field]: val } }));
    setCurves(c => {
      const dayConf = { ...days[day], [field]: val };
      const cur = [...c[day]];
      for (let h = 0; h < 27; h++) { if (h < dayConf.start || h >= dayConf.end) cur[h] = 0; }
      return { ...c, [day]: cur };
    });
  };

  // Mini sparkline for sidebar day buttons
  const Spark = ({ day }) => {
    const d = days[day]; if (!d.open) return null;
    const hrs = Array.from({ length: d.end - d.start }, (_, i) => d.start + i);
    const ws = hrs.map(h => curves[day][h] || 0);
    const mx = Math.max(...ws, 1);
    return (
      <div style={{ display:"flex", alignItems:"flex-end", height:12, gap:1 }}>
        {ws.map((w,i) => <div key={i} style={{ width:2, height:`${Math.max((w/mx)*12,1)}px`, background:C.orange, opacity:0.7, borderRadius:1 }} />)}
      </div>
    );
  };

  return (
    <div style={S.root}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Bebas+Neue&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        body { background:${C.bg}; }
        ::-webkit-scrollbar { width:5px; background:${C.bg}; }
        ::-webkit-scrollbar-thumb { background:${C.border}; border-radius:3px; }
        input[type=range] { -webkit-appearance:none; appearance:none; background:${C.borderBright}; border-radius:4px; height:4px; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:14px; height:14px; border-radius:50%; background:${C.orange}; cursor:pointer; }
        select option { background:${C.card}; color:${C.text}; }
        input[type=number]::-webkit-inner-spin-button { opacity:0.4; }
        .daybtn:hover { border-color:${C.orange} !important; }
        .daycard:hover { border-color:${C.orange} !important; }
      `}</style>

      {/* Header */}
      <div style={S.header}>
        <div style={{ display:"flex", alignItems:"center", gap:18 }}>
          <div style={S.bear}>🐻</div>
          <div>
            <div style={{ fontFamily:"'Bebas Neue',sans-serif", fontSize:22, letterSpacing:"0.1em" }}>BurritoBear</div>
            <div style={{ fontSize:11, color:C.textDim, letterSpacing:"0.12em", textTransform:"uppercase", marginTop:2 }}>Location Revenue Simulator</div>
          </div>
          <div style={{ display:"flex", gap:6, paddingLeft:8, borderLeft:`1px solid ${C.border}` }}>
            {scenarioOrder.map(key => {
              const preset = scenarioPresets[key];
              const active = scenario === key;
              return (
                <button
                  key={key}
                  onClick={() => applyScenario(key)}
                  style={{
                    background: active ? `${preset.color}22` : C.card,
                    border: `1px solid ${active ? preset.color : C.border}`,
                    borderRadius: 6,
                    color: active ? preset.color : C.textDim,
                    fontFamily: "'DM Mono',monospace",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    padding: "7px 9px",
                    cursor: "pointer",
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ textAlign:"right" }}>
          <div style={{ fontSize:22, fontWeight:700, fontFamily:"'Bebas Neue',sans-serif", color:isProfit ? C.green : C.red, letterSpacing:"0.06em" }}>
            {isProfit ? "+" : ""}{fmt(res.ebitda)} / mo
          </div>
          <div style={{ fontSize:10, color:C.textDim, letterSpacing:"0.1em", textTransform:"uppercase" }}>Net EBITDA · {pct(res.margin)} margin</div>
        </div>
      </div>

      <div style={S.layout}>
        {/* ── Sidebar ── */}
        <div style={S.sidebar}>

          <div style={S.sec}>
            <div style={S.secTitle}>Daily Guest Simulator</div>
            <Field label="Weekday in-store guests / day" value={`${guests} guests`}>
              <SliderInput value={guests} onChange={setGuests} min={25} max={800} step={5} />
              <div style={{ display:"flex", justifyContent:"space-between", fontSize:10, color:C.textFaint, marginTop:4 }}>
                <span>25</span><span>breakeven: {res.breakEvenGuests}</span><span>800</span>
              </div>
            </Field>
            <Field label="Weekend traffic bump" value={`+${cfg.weekendTrafficBumpPct}%`}>
              <SliderInput value={cfg.weekendTrafficBumpPct} onChange={set("weekendTrafficBumpPct")} min={0} max={80} step={1} />
            </Field>
            <div style={{ fontSize:11, color:C.textDim, background:C.orangeGlow, border:`1px solid ${C.border}`, borderRadius:6, padding:"8px 12px" }}>
              Weekend in-store traffic: <span style={{ color:C.yellow, fontWeight:700 }}>{Math.round(inStoreGuestsForDay("Sat", guests, cfg))} guests/day</span>
            </div>
          </div>
          <div style={S.divider} />

          <div style={S.sec}>
            <div style={S.secTitle}>Ticket & Menu</div>
            <Field label="Burrito price" value={`$${cfg.burritoPrice.toFixed(2)}`}>
              <SliderInput value={cfg.burritoPrice} onChange={set("burritoPrice")} min={5} max={18} step={0.25} />
            </Field>
            <Field label="Avg burritos / guest" value={cfg.avgBurritos.toFixed(1)}>
              <SliderInput value={cfg.avgBurritos} onChange={set("avgBurritos")} min={0.5} max={4} step={0.25} />
            </Field>
            <Field label="Drink price" value={`$${cfg.drinkPrice.toFixed(2)}`}>
              <SliderInput value={cfg.drinkPrice} onChange={set("drinkPrice")} min={0} max={14} step={0.25} />
            </Field>
            <Field label="Avg drinks / guest" value={cfg.avgDrinks.toFixed(1)}>
              <SliderInput value={cfg.avgDrinks} onChange={set("avgDrinks")} min={0} max={2} step={0.1} />
            </Field>
            <Field label="Avg tip assumption" value={`${cfg.tipPct}%`}>
              <SliderInput value={cfg.tipPct} onChange={set("tipPct")} min={0} max={30} step={0.5} />
            </Field>
            <div style={{ fontSize:11, color:C.textDim, background:C.orangeGlow, border:`1px solid ${C.border}`, borderRadius:6, padding:"8px 12px" }}>
              Avg ticket: <span style={{ color:C.yellow, fontWeight:700 }}>${res.avgTicket.toFixed(2)}</span>
              <span style={{ color:C.textFaint }}> · ${res.menuTicket.toFixed(2)} menu + ${res.tipPerGuest.toFixed(2)} tip</span>
            </div>
          </div>
          <div style={S.divider} />

          <div style={S.sec}>
            <div style={S.secTitle}>Delivery Apps</div>
            <Field label="App orders / day" value={`${deliveryOrders} orders`}>
              <SliderInput value={deliveryOrders} onChange={setDeliveryOrders} min={0} max={600} step={5} />
            </Field>
            <Field label="Delivery menu uplift" value={`${cfg.deliveryMenuUpliftPct}%`}>
              <SliderInput value={cfg.deliveryMenuUpliftPct} onChange={set("deliveryMenuUpliftPct")} min={0} max={30} step={0.5} />
            </Field>
            <Field label="App fee / commission" value={`${cfg.deliveryAppFeePct}%`}>
              <SliderInput value={cfg.deliveryAppFeePct} onChange={set("deliveryAppFeePct")} min={0} max={45} step={0.5} />
            </Field>
            <Field label="Delivery app tax" value={`${cfg.deliveryAppTaxPct}%`}>
              <SliderInput value={cfg.deliveryAppTaxPct} onChange={set("deliveryAppTaxPct")} min={0} max={15} step={0.125} />
            </Field>
            <div style={{ fontSize:11, color:C.textDim, background:C.orangeGlow, border:`1px solid ${C.border}`, borderRadius:6, padding:"8px 12px", lineHeight:1.6 }}>
              Delivery ticket: <span style={{ color:C.yellow, fontWeight:700 }}>${res.deliveryTicket.toFixed(2)}</span>
              <span style={{ color:C.textFaint }}> · app margin ${additionalDeliveryMargin.toFixed(2)}/order</span>
              <div style={{ color:C.textFaint }}>{deliveryAssumption}</div>
            </div>
          </div>
          <div style={S.divider} />

          <div style={S.sec}>
            <div style={S.secTitle}>Cost of Goods</div>
            <Field label="Food & beverage COGS" value={`${cfg.cogsFoodPct}%`}>
              <SliderInput value={cfg.cogsFoodPct} onChange={set("cogsFoodPct")} min={18} max={45} step={0.5} />
            </Field>
            <Field label="Packaging & supplies" value={`${cfg.cogsPackagingPct}%`}>
              <SliderInput value={cfg.cogsPackagingPct} onChange={set("cogsPackagingPct")} min={1} max={8} step={0.5} />
            </Field>
          </div>
          <div style={S.divider} />

          {/* Operating Hours with sparklines + modal buttons */}
          <div style={S.sec}>
            <div style={S.secTitle}>Operating Hours</div>
            <div style={{ fontSize:10, color:C.textDim, marginBottom:12 }}>
              {res.openDays} open days · ~{res.daysPerMonth} days/mo
              <span style={{ color:C.orange, marginLeft:6 }}>↑ click day to edit hourly traffic</span>
              <div style={{ marginTop:5, color:C.textFaint }}>{trafficAssumption}</div>
            </div>
            <div style={{ display:"grid", gap:10 }}>
              {DAYS.map(day => {
                const d = days[day];
                return (
                  <div key={day}>
                    <div style={{ display:"grid", gridTemplateColumns:"54px 24px 1fr 1fr", alignItems:"center", gap:8, marginBottom: d.open ? 6 : 0 }}>
                      <span style={{ fontSize:11, letterSpacing:"0.06em", textTransform:"uppercase", color: d.open ? C.text : C.textFaint }}>{day}</span>
                      <div onClick={() => toggleDay(day)} style={{ width:22, height:22, borderRadius:4, border:`1px solid ${d.open ? C.orange : C.border}`, background: d.open ? C.orangeGlow : "transparent", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, color: d.open ? C.orange : C.textFaint }}>
                        {d.open ? "✓" : ""}
                      </div>
                      {d.open ? (<>
                        <HourSelect value={d.start} onChange={v => setDayHour(day, "start", v)} />
                        <HourSelect value={d.end}   onChange={v => setDayHour(day, "end",   v)} />
                      </>) : (
                        <div style={{ gridColumn:"span 2", fontSize:10, color:C.textFaint, paddingLeft:4 }}>CLOSED</div>
                      )}
                    </div>
                    {d.open && (
                      <button className="daybtn" onClick={() => setModal(day)} style={{ width:"100%", background:C.card, border:`1px solid ${C.border}`, borderRadius:6, padding:"6px 10px", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"space-between", color:C.textDim, fontFamily:"'DM Mono',monospace", fontSize:10, letterSpacing:"0.08em", transition:"border-color 0.15s" }}>
                        <span>Edit hourly traffic →</span>
                        <Spark day={day} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <div style={S.divider} />

          <div style={S.sec}>
            <div style={S.secTitle}>Fixed Expenses</div>
            <Field label="Monthly rent"><NumInput value={cfg.rent} onChange={set("rent")} step={100} /></Field>
            <Field label="Insurance"><NumInput value={cfg.insurance} onChange={set("insurance")} step={50} /></Field>
            <Field label="Tech (POS, WiFi, security)"><NumInput value={cfg.tech} onChange={set("tech")} step={50} /></Field>
          </div>
          <div style={S.divider} />

          <div style={S.sec}>
            <div style={S.secTitle}>Variable Expenses</div>
            <Field label="Utilities"><NumInput value={cfg.utilities} onChange={set("utilities")} step={100} /></Field>
            <Field label="CC processing fee" value={`${cfg.ccFeePct}%`}>
              <SliderInput value={cfg.ccFeePct} onChange={set("ccFeePct")} min={1} max={4} step={0.1} />
            </Field>
            <Field label="Marketing & promo"><NumInput value={cfg.marketing} onChange={set("marketing")} step={100} /></Field>
            <Field label="Waste, pest & maint."><NumInput value={cfg.wasteMaint} onChange={set("wasteMaint")} step={100} /></Field>
          </div>
          <div style={S.divider} />

          <div style={S.sec}>
            <div style={S.secTitle}>Labor</div>
            {[
              { label: "Cook 1", rateKey: "cook1Rate", hrsKey: "cook1Hrs", maxHrs: 60 },
              { label: "Cook 2", rateKey: "cook2Rate", hrsKey: "cook2Hrs", maxHrs: 60 },
              { label: "PT Help", rateKey: "ptRate",   hrsKey: "ptHrs",   maxHrs: 40 },
              { label: "GM",      rateKey: "gmRate",   hrsKey: "gmHrs",   maxHrs: 60 },
              { label: "Marketing", rateKey: "mktgRate", hrsKey: "mktgHrs", maxHrs: 60 },
            ].map(({ label, rateKey, hrsKey, maxHrs }) => {
              const monthly = Math.round(workerMonthly(cfg[rateKey], cfg[hrsKey]));
              return (
                <div key={label} style={{ marginBottom: 18, paddingBottom: 16, borderBottom: `1px solid ${C.border}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span style={{ fontSize: 11, color: C.text, letterSpacing: "0.08em", textTransform: "uppercase" }}>{label}</span>
                    <span style={{ fontSize: 11, color: C.yellow, fontWeight: 700 }}>{fmt(monthly)}/mo</span>
                  </div>
                  <Field label="Hourly rate" value={`$${cfg[rateKey]}/hr`}>
                    <SliderInput value={cfg[rateKey]} onChange={set(rateKey)} min={10} max={60} step={0.5} />
                  </Field>
                  <Field label="Hours / week" value={`${cfg[hrsKey]} hrs`}>
                    <SliderInput value={cfg[hrsKey]} onChange={set(hrsKey)} min={1} max={maxHrs} step={1} />
                  </Field>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Main Panel ── */}
        <div style={S.main}>

          {/* KPIs */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:16, marginBottom:24 }}>
            {[
              { l:"Monthly Revenue",  v:fmt(res.revenue),    sub:`${res.monthlyGuests.toLocaleString()} guests · ${res.monthlyDeliveryOrders.toLocaleString()} app orders` },
              { l:"Gross Profit",     v:fmt(res.grossProfit), sub:`${pct(res.grossMargin)} margin` },
              { l:"Total Expenses",   v:fmt(res.totalExp),    sub:"after COGS" },
              { l:"Net EBITDA",       v:`${isProfit?"+":""}${fmt(res.ebitda)}`, sub:`${pct(res.margin)} net margin`, variant },
            ].map(k => (
              <div key={k.l} style={{ background:C.card, border:`1px solid ${k.variant==="profit" ? C.greenDim : k.variant==="loss" ? "#7D2E2E" : C.border}`, borderRadius:10, padding:"18px 20px", position:"relative", overflow:"hidden" }}>
                {k.variant && <div style={{ position:"absolute", inset:0, borderRadius:10, background:k.variant==="profit" ? C.greenGlow : C.redGlow, pointerEvents:"none" }} />}
                <div style={{ fontSize:10, color:C.textDim, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:8 }}>{k.l}</div>
                <div style={{ fontSize:24, fontWeight:700, color:k.variant==="profit" ? C.green : k.variant==="loss" ? C.red : C.text, lineHeight:1, letterSpacing:"-0.02em" }}>{k.v}</div>
                <div style={{ fontSize:10, color:C.textDim, marginTop:5 }}>{k.sub}</div>
              </div>
            ))}
          </div>

          {/* Gauge */}
          <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:10, padding:"24px 28px", marginBottom:24 }}>
            <TrafficGauge guests={guests} breakeven={res.breakEvenGuests} />
          </div>

          {/* Weekly shape — clickable day cards */}
          <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:10, padding:"20px 24px", marginBottom:24 }}>
            <div style={{ fontSize:11, letterSpacing:"0.14em", textTransform:"uppercase", color:C.textDim, marginBottom:16 }}>
              WEEKLY TRAFFIC SHAPE — IN-RESTAURANT <span style={{ color:C.orange }}>click any day to edit hourly distribution</span>
              <div style={{ fontSize:10, letterSpacing:"0.08em", marginTop:6, color:C.textFaint, textTransform:"none" }}>{trafficAssumption}</div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:10 }}>
              {DAYS.map(day => {
                const d = days[day];
                const hrs = d.open ? Array.from({ length: d.end - d.start }, (_, i) => d.start + i) : [];
                const ws = hrs.map(h => curves[day][h] || 0);
                const mx = Math.max(...ws, 1);
                const peakIdx = ws.indexOf(Math.max(...ws));
                const dailyInStoreGuests = inStoreGuestsForDay(day, guests, cfg);
                const dailyInStoreSales = dailyInStoreGuests * res.avgTicket;
                return (
                  <div key={day} className="daycard" onClick={() => d.open && setModal(day)}
                    style={{ background: d.open ? C.surface : "transparent", border:`1px solid ${C.border}`, borderRadius:8, padding:"10px 8px", cursor: d.open ? "pointer" : "default", opacity: d.open ? 1 : 0.3, transition:"border-color 0.15s" }}
                    onMouseEnter={e => { if (d.open) e.currentTarget.style.background = C.card; }}
                    onMouseLeave={e => { e.currentTarget.style.background = d.open ? C.surface : "transparent"; }}
                  >
                    <div style={{ fontSize:10, fontWeight:700, letterSpacing:"0.1em", color: d.open ? C.orange : C.textFaint, marginBottom:6 }}>{day.toUpperCase()}</div>
                    {d.open ? (<>
                      <div style={{ display:"flex", alignItems:"flex-end", height:40, gap:1, marginBottom:5 }}>
                        {ws.map((w,i) => {
                          const h = hrs[i];
                          const col = h >= 21 ? C.orange : h >= 17 ? C.yellow : h >= 11 ? "#6DB8FF" : "#A8D8A8";
                          return <div key={i} style={{ flex:1, height:`${Math.max((w/mx)*40, w>0?2:0)}px`, background:col, borderRadius:"1px 1px 0 0", opacity:0.85 }} />;
                        })}
                      </div>
                      <div style={{ fontSize:9, color:C.textFaint }}>{hourLabel(d.start)}–{hourLabel(d.end)}</div>
                      <div style={{ fontSize:9, color:C.textFaint, marginTop:2 }}>{Math.round(dailyInStoreGuests)} guests</div>
                      {hrs[peakIdx] !== undefined && <div style={{ fontSize:9, color:C.orange, marginTop:2 }}>peak {hourLabel(hrs[peakIdx])}</div>}
                      <div style={{ marginTop:6, paddingTop:6, borderTop:`1px solid ${C.border}`, fontSize:9, color:C.green }}>{fmt(dailyInStoreSales)}/day</div>
                    </>) : <div style={{ fontSize:10, color:C.textFaint, marginTop:8 }}>closed</div>}
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop:18, paddingTop:16, borderTop:`1px solid ${C.border}` }}>
              <div style={{ fontSize:11, letterSpacing:"0.14em", textTransform:"uppercase", color:C.textDim, marginBottom:12 }}>
                DELIVERY APP ORDERS <span style={{ color:C.textFaint, textTransform:"none", letterSpacing:"0.08em" }}>same open-day cadence, not counted in in-restaurant traffic</span>
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:10 }}>
                {DAYS.map(day => {
                  const d = days[day];
                  const dailyInStoreSales = inStoreGuestsForDay(day, guests, cfg) * res.avgTicket;
                  const dailyDeliverySales = deliveryOrders * res.deliveryTicket;
                  const dailyTotalSales = dailyInStoreSales + dailyDeliverySales;
                  return (
                    <div key={day} style={{ background: d.open ? C.surface : "transparent", border:`1px solid ${C.border}`, borderRadius:8, padding:"10px 8px", opacity: d.open ? 1 : 0.3 }}>
                      <div style={{ fontSize:10, fontWeight:700, letterSpacing:"0.1em", color: d.open ? C.yellow : C.textFaint, marginBottom:8 }}>{day.toUpperCase()}</div>
                      {d.open ? (<>
                        <div style={{ fontSize:18, fontWeight:700, color:C.text, lineHeight:1 }}>{deliveryOrders}</div>
                        <div style={{ fontSize:9, color:C.textFaint, marginTop:4 }}>orders/day</div>
                        <div style={{ fontSize:9, color:C.orange, marginTop:4 }}>{fmt(dailyDeliverySales)}/day</div>
                        <div style={{ marginTop:6, paddingTop:6, borderTop:`1px solid ${C.border}`, fontSize:9, color:C.green }}>total {fmt(dailyTotalSales)}/day</div>
                      </>) : <div style={{ fontSize:10, color:C.textFaint, marginTop:8 }}>closed</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom row */}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
            <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:10, overflow:"hidden" }}>
              <div style={{ padding:"14px 20px", borderBottom:`1px solid ${C.border}`, fontSize:11, letterSpacing:"0.12em", textTransform:"uppercase", color:C.textDim }}>Monthly P&L</div>
              <PnlRow label="Total Revenue" value={fmt(res.revenue)} bold alt />
              <PnlRow label="— In-Restaurant Sales" value={fmt(res.inStoreRevenue)} />
              <PnlRow label="— Delivery App Sales" value={fmt(res.deliveryRevenue)} alt />
              <PnlRow label={`COGS (${cfg.cogsFoodPct+cfg.cogsPackagingPct}%)`} value={`(${fmt(res.cogs)})`} color={C.red} />
              <PnlRow label="Gross Profit" value={fmt(res.grossProfit)} bold alt color={C.yellow} />
              <PnlRow label="— Rent" value={`(${fmt(cfg.rent)})`} />
              <PnlRow label="— Insurance + Tech" value={`(${fmt(cfg.insurance+cfg.tech)})`} alt />
              <PnlRow label="— Utilities" value={`(${fmt(cfg.utilities)})`} />
              <PnlRow label={`— CC Fees (${cfg.ccFeePct}%)`} value={`(${fmt(res.ccFees)})`} alt />
              <PnlRow label={`— Tips Paid Out (${cfg.tipPct}%)`} value={`(${fmt(res.tipPayout)})`} />
              <PnlRow label={`— Delivery App Fees (${cfg.deliveryAppFeePct}%)`} value={`(${fmt(res.deliveryAppFees)})`} alt />
              <PnlRow label={`Delivery App Tax (${cfg.deliveryAppTaxPct}%)`} value={`${fmt(res.deliveryAppTax)} collected/remitted`} color={C.textDim} />
              <PnlRow label="— Marketing" value={`(${fmt(cfg.marketing)})`} alt />
              <PnlRow label="— Waste & Maint." value={`(${fmt(cfg.wasteMaint)})`} />
              <PnlRow label="— Kitchen Labor" value={`(${fmt(res.kitchenLabor)})`} alt />
              <PnlRow label="— CF Salaries" value={`(${fmt(res.cfSalaries)})`} />
              <PnlRow label="NET EBITDA" value={`${isProfit?"+":""}${fmt(res.ebitda)}`} bold highlight={isProfit?"profit":"loss"} color={isProfit ? C.green : C.red} />
            </div>
            <div>
              <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:10, padding:"24px", marginBottom:20 }}>
                <SensitivityChart cfg={cfg} days={days} deliveryOrders={deliveryOrders} breakeven={res.breakEvenGuests} />
              </div>
              <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:10, padding:"18px 20px" }}>
                <div style={{ fontSize:11, letterSpacing:"0.14em", textTransform:"uppercase", color:C.textDim, marginBottom:16 }}>Key Thresholds</div>
                {[
                  { l:"Breakeven", g:res.breakEvenGuests, c:C.yellow, n:"$0 net" },
                  { l:"Target (1.5×)", g:Math.round(res.breakEvenGuests*1.5), c:C.green, n:"healthy margin" },
                  { l:"Current", g:guests, c:isProfit ? C.green : C.red, n:`${pct(res.margin)} margin` },
                ].map((t,i) => (
                  <div key={i} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <div style={{ width:8, height:8, borderRadius:"50%", background:t.c, flexShrink:0 }} />
                      <span style={{ fontSize:12, color:C.textDim }}>{t.l}</span>
                    </div>
                    <div>
                      <span style={{ fontSize:14, fontWeight:700, color:t.c }}>{t.g}</span>
                      <span style={{ fontSize:10, color:C.textFaint, marginLeft:6 }}>/day · {t.n}</span>
                    </div>
                  </div>
                ))}
                <div style={{ marginTop:14, paddingTop:12, borderTop:`1px solid ${C.border}`, fontSize:10, color:C.textFaint, lineHeight:1.7 }}>
                  {guests < res.breakEvenGuests ? `Need ${res.breakEvenGuests - guests} more guests/day to break even.` : `${guests - res.breakEvenGuests} guests/day above breakeven.`}
                  {" "}Each additional guest adds ${additionalGuestMargin.toFixed(2)}/day in margin.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <HourlyModal
          day={modal}
          dayConfig={days[modal]}
          curve={curves[modal]}
          guestsPerDay={inStoreGuestsForDay(modal, guests, cfg)}
          avgTicket={res.avgTicket}
          onClose={() => setModal(null)}
          onCurveChange={newCurve => setCurves(c => ({ ...c, [modal]: newCurve }))}
        />
      )}
    </div>
  );
}
