import React, { useState, useEffect, useRef } from 'react';
import { Clock, CheckCircle2, Globe, Home, ChevronDown, Lock, Info } from 'lucide-react';
import racvLogo from '../assets/racv-logo.png';
import { Rates, CalcMode, MemberType } from '../types';
import { calculateCharge, CalculationResult } from '../lib/calculator';
import { cn } from '../lib/utils';
import ManagerModal from './ManagerModal';

const DEFAULT_RATES: Rates = {
  brackets: [
    { label: "0 – 1 hr",          member: 7.50,  public: 15.00 },
    { label: "1 – 2 hrs",          member: 15.00, public: 30.00 },
    { label: "2 – 3 hrs",          member: 22.50, public: 45.00 },
    { label: "3 – 4 hrs",          member: 33.00, public: 60.00 },
    { label: "4 – 5 hrs",          member: 43.50, public: 75.00 },
    { label: "5+ hrs (daily cap)", member: 54.00, public: 75.00 },
  ],
  afterHours: { member: 9.00, public: 15.00 }
};

function todayLabel() {
  return new Date().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function CalculatorView() {
  const [rates, setRates]             = useState<Rates>(DEFAULT_RATES);
  const [calcMode, setCalcMode]       = useState<CalcMode>('hourly');
  const [entryDate, setEntryDate]     = useState('');
  const [entryTime, setEntryTime]     = useState('');
  const [exitDate, setExitDate]       = useState('');
  const [exitTime, setExitTime]       = useState('');
  const [memberType, setMemberType]   = useState<MemberType>('member');
  const [result, setResult]           = useState<CalculationResult | null>(null);
  const [errorMsg, setErrorMsg]       = useState<string | null>(null);
  const [exitInvalid, setExitInvalid] = useState(false);
  const [isRatesOpen, setIsRatesOpen] = useState(false);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [flashNow, setFlashNow]       = useState(false);
  const [resetting, setResetting]     = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    setEntryDate(today);
    setExitDate(today);
    setEntryTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
    setExitTime(`${pad((now.getHours() + 2) % 24)}:${pad(now.getMinutes())}`);

    fetch('/api/rates')
      .then(r => r.json())
      .then(data => { if (data.brackets) setRates(data); })
      .catch(() => {});
  }, []);

  // Debounced auto-calculate
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      if (!entryTime || !exitTime) return;
      const entry = new Date(`${entryDate}T${entryTime}:00`);
      const exit  = new Date(`${exitDate || entryDate}T${exitTime}:00`);
      if (exit <= entry) {
        setExitInvalid(true);
        setResult(null);
        return;
      }
      setExitInvalid(false);
      const res = calculateCharge(rates, calcMode, entryDate, entryTime, exitDate, exitTime, memberType);
      if (!('error' in res)) { setResult(res); setErrorMsg(null); }
      else { setResult(null); }
    }, 350);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [rates, calcMode, entryDate, entryTime, exitDate, exitTime, memberType]);

  const handleCalculate = () => {
    setErrorMsg(null);
    const res = calculateCharge(rates, calcMode, entryDate, entryTime, exitDate, exitTime, memberType);
    if ('error' in res) { setErrorMsg(res.error); setResult(null); }
    else { setResult(res); }
  };

  const handleReset = () => {
    setResetting(true);
    setTimeout(() => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      setEntryDate(today); setExitDate(today);
      setEntryTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
      setExitTime(`${pad((now.getHours() + 2) % 24)}:${pad(now.getMinutes())}`);
      setMemberType('member'); setCalcMode('hourly');
      setResult(null); setErrorMsg(null); setExitInvalid(false);
      setResetting(false);
    }, 250);
  };

  const handleSetExitToNow = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    setExitDate(today);
    if (calcMode === 'hourly') setEntryDate(today);
    setExitTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
    setFlashNow(true);
    setTimeout(() => setFlashNow(false), 900);
  };

  const inputCls = "w-full bg-brand-surface2 border-[1.5px] border-brand-border rounded-[9px] text-brand-text font-sans text-[14px] p-[10px_12px] outline-none transition-all focus:border-brand-gold focus:shadow-[0_0_0_3px_rgba(168,131,30,0.1)]";
  const exitTimeCls = cn(inputCls, exitInvalid && "border-brand-red focus:border-brand-red focus:shadow-[0_0_0_3px_rgba(154,31,16,0.1)]");

  return (
    <div className="flex flex-col items-center p-[44px_20px_56px] w-full max-w-[520px] mx-auto min-h-screen">

      {/* Header */}
      <div className="text-center mb-[28px] w-full">
        <div className="flex justify-center mb-[16px]">
          <img src={racvLogo} alt="RACV Club" className="w-[200px] h-auto" />
        </div>
        <h1 className="font-display text-[26px] font-semibold leading-[1.2] mb-[4px] tracking-[0.04em]">
          Parking <span className="text-brand-gold">Calculator</span>
        </h1>
        <p className="font-serif text-brand-text-muted text-[13px] leading-[1.5]">Enter entry and exit times to calculate the charge to apply</p>
      </div>

      {/* Mode Toggle */}
      <div className="flex bg-brand-surface2 rounded-[12px] p-[3px] mb-[10px] w-full border border-brand-border shadow-custom">
        <button
          onClick={() => { setCalcMode('hourly'); if (memberType === 'inhouse') setMemberType('member'); }}
          className={cn("flex-1 py-[9px] rounded-[9px] font-sans text-[13px] font-semibold transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]",
            calcMode === 'hourly' ? "bg-brand-surface text-brand-text shadow-custom" : "text-brand-text-muted hover:text-brand-text"
          )}
        >By the hour</button>
        <button
          onClick={() => setCalcMode('daily')}
          className={cn("flex-1 py-[9px] rounded-[9px] font-sans text-[13px] font-semibold transition-all duration-200 ease-[cubic-bezier(0.4,0,0.2,1)]",
            calcMode === 'daily' ? "bg-brand-surface text-brand-text shadow-custom" : "text-brand-text-muted hover:text-brand-text"
          )}
        >By the day</button>
      </div>

      {/* Parking Times */}
      <div className="bg-brand-surface border border-brand-border rounded-[14px] p-[20px_22px_22px] mb-[10px] shadow-custom w-full">
        <div className="text-[10px] font-semibold tracking-[.12em] uppercase text-brand-text-muted mb-[14px] flex items-center gap-[10px] after:content-[''] after:flex-1 after:h-[1px] after:bg-brand-border">
          Parking Times
          {calcMode === 'hourly' && (
            <span className="text-brand-gold text-[11px] font-medium tracking-normal normal-case shrink-0">{todayLabel()}</span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
          {/* Entry */}
          <div className="flex flex-col gap-[7px]">
            <div className="h-[28px] flex items-center gap-[8px] text-[12px] font-medium text-brand-text-muted">
              <Clock size={16} className="text-brand-gold-mid flex-shrink-0" />
              Entry
            </div>
            <div className="flex flex-col gap-[6px]">
              {calcMode === 'daily' && (
                <input type="date" value={entryDate} onChange={e => setEntryDate(e.target.value)} className={inputCls} />
              )}
              <input type="time" value={entryTime} onChange={e => setEntryTime(e.target.value)} className={inputCls} />
            </div>
          </div>
          {/* Exit */}
          <div className="flex flex-col gap-[7px]">
            <div className="h-[28px] flex items-center justify-between text-[12px] font-medium text-brand-text-muted">
              <div className="flex items-center gap-[8px]">
                <Clock size={16} className="text-brand-gold-mid flex-shrink-0" />
                Exit
              </div>
              <button
                onClick={handleSetExitToNow}
                className={cn(
                  "inline-flex items-center gap-[5px] px-[10px] py-[4px] rounded-[20px] text-[11px] font-semibold border-[1.5px] transition-all",
                  flashNow
                    ? "border-brand-green-border text-brand-green bg-brand-green-bg"
                    : "border-brand-border text-brand-text-muted bg-brand-surface hover:border-brand-gold-mid hover:text-brand-gold hover:bg-brand-gold-dim"
                )}
              >
                <Clock size={11} strokeWidth={2.5} />
                Now
              </button>
            </div>
            <div className="flex flex-col gap-[6px]">
              {calcMode === 'daily' && (
                <input type="date" value={exitDate} onChange={e => setExitDate(e.target.value)} className={exitTimeCls} />
              )}
              <input type="time" value={exitTime} onChange={e => setExitTime(e.target.value)} className={exitTimeCls} />
            </div>
          </div>
        </div>
        {exitInvalid && (
          <p className="mt-[10px] text-[11.5px] text-brand-red font-medium">Exit must be after entry time</p>
        )}
      </div>

      {/* Parking Type */}
      <div className="bg-brand-surface border border-brand-border rounded-[14px] p-[20px_22px_22px] mb-[10px] shadow-custom w-full">
        <div className="text-[10px] font-semibold tracking-[.12em] uppercase text-brand-text-muted mb-[14px] flex items-center gap-[10px] after:content-[''] after:flex-1 after:h-[1px] after:bg-brand-border">
          Parking Type
        </div>
        <div className="grid grid-cols-3 gap-[10px]">
          <button
            onClick={() => setMemberType('member')}
            className={cn(
              "p-[13px_8px] rounded-[9px] border-[1.5px] bg-brand-surface2 font-sans cursor-pointer transition-all flex flex-col items-center gap-[5px] text-center hover:bg-[#e8e4dc] hover:border-[#ccc5b5]",
              memberType === 'member'
                ? "bg-brand-gold-dim border-brand-gold-mid text-brand-gold shadow-[0_0_0_3px_rgba(168,131,30,0.08)] hover:bg-brand-gold-dim hover:border-brand-gold-mid"
                : "border-brand-border text-brand-text-muted hover:text-brand-text"
            )}
          >
            <CheckCircle2 className="w-[20px] h-[20px]" strokeWidth={1.5} />
            <span className="text-[12px] font-semibold leading-[1.3]">Club Member</span>
            <span className="text-[10px] opacity-70 leading-[1]">from ${rates.brackets[0].member.toFixed(2)}</span>
          </button>

          <button
            onClick={() => setMemberType('public')}
            className={cn(
              "p-[13px_8px] rounded-[9px] border-[1.5px] bg-brand-surface2 font-sans cursor-pointer transition-all flex flex-col items-center gap-[5px] text-center hover:bg-[#e8e4dc] hover:border-[#ccc5b5]",
              memberType === 'public'
                ? "bg-brand-blue-bg border-brand-blue-border text-brand-blue shadow-[0_0_0_3px_rgba(12,51,85,0.06)] hover:bg-brand-blue-bg hover:border-brand-blue-border"
                : "border-brand-border text-brand-text-muted hover:text-brand-text"
            )}
          >
            <Globe className="w-[20px] h-[20px]" strokeWidth={1.5} />
            <span className="text-[12px] font-semibold leading-[1.3]">Non-Member</span>
            <span className="text-[10px] opacity-70 leading-[1]">from ${rates.brackets[0].public.toFixed(2)}</span>
          </button>

          <button
            onClick={() => { setMemberType('inhouse'); setCalcMode('daily'); }}
            className={cn(
              "p-[13px_8px] rounded-[9px] border-[1.5px] bg-brand-surface2 font-sans cursor-pointer transition-all flex flex-col items-center gap-[5px] text-center hover:bg-[#e8e4dc] hover:border-[#ccc5b5]",
              memberType === 'inhouse'
                ? "bg-brand-green-bg border-brand-green-border text-brand-green shadow-[0_0_0_3px_rgba(30,104,56,0.06)] hover:bg-brand-green-bg hover:border-brand-green-border"
                : "border-brand-border text-brand-text-muted hover:text-brand-text"
            )}
          >
            <Home className="w-[20px] h-[20px]" strokeWidth={1.5} />
            <span className="text-[12px] font-semibold leading-[1.3]">In House</span>
            <span className="text-[10px] opacity-70 leading-[1]">$30 / night</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-brand-red-bg border border-brand-red-border rounded-[9px] p-[11px_16px] text-[13px] text-brand-red mb-[10px] text-center w-full">
          {errorMsg}
        </div>
      )}

      {/* Calculate / Reset Buttons */}
      <div className="flex gap-[8px] mb-[10px] w-full">
        <button
          onClick={handleCalculate}
          className="flex-1 p-[16px] bg-gradient-to-br from-brand-gold via-brand-gold-mid to-brand-gold-light text-white font-sans text-[14.5px] font-semibold border-none rounded-[14px] cursor-pointer transition-all tracking-[.03em] shadow-[0_4px_16px_rgba(168,131,30,0.38)] relative overflow-hidden hover:-translate-y-[1px] hover:brightness-[1.07] hover:shadow-[0_6px_22px_rgba(168,131,30,0.44)] active:scale-[0.99] before:content-[''] before:absolute before:inset-0 before:bg-gradient-to-br before:from-[rgba(255,255,255,0.16)] before:to-transparent before:pointer-events-none before:z-0"
        >
          <span className="relative z-10">Calculate</span>
        </button>
        <button
          onClick={handleReset}
          className="p-[16px_20px] bg-brand-surface border-[1.5px] border-brand-border rounded-[14px] font-sans text-[14.5px] font-semibold text-brand-text-muted cursor-pointer transition-all tracking-[.03em] shadow-custom hover:border-brand-red hover:text-brand-red hover:bg-brand-red-bg active:scale-[0.99]"
        >
          Reset
        </button>
      </div>

      {/* Results */}
      <div className={cn(
        "transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] w-full",
        result && !resetting ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-[14px] pointer-events-none h-0 overflow-hidden"
      )}>
        {result && (
          <>
            {/* Total card — always green */}
            <div className="rounded-[14px] p-[26px_22px_22px] text-center mb-[10px] border-[1.5px] border-brand-green-border bg-brand-green-bg text-brand-green transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] shadow-custom relative overflow-hidden before:content-[''] before:absolute before:top-0 before:left-0 before:right-0 before:h-[3px] before:bg-gradient-to-r before:from-transparent before:via-brand-green before:to-transparent">
              <div className="text-[10px] font-semibold tracking-[.13em] uppercase text-brand-text-muted mb-[10px]">
                Total to Charge{result.daysCount !== undefined ? (
                  result.daysCountUnit === 'night'
                    ? ` (${result.daysCount} night${result.daysCount !== 1 ? 's' : ''})`
                    : ` (${result.daysCount} day${result.daysCount !== 1 ? 's' : ''})`
                ) : ''}
              </div>
              <div className="flex items-baseline justify-center gap-[6px] mb-[8px]">
                <div className="font-sans text-[58px] font-bold leading-[1] tracking-[-1px]">
                  ${result.total.toFixed(2)}
                </div>
                <div className="text-[13px] font-semibold tracking-[.06em] opacity-80 pb-[6px]">AUD</div>
              </div>
              <div className="inline-flex items-center gap-[5px] p-[3px_10px] rounded-[20px] text-[11px] font-medium bg-[rgba(0,0,0,0.05)] text-brand-text-muted mb-[7px]">
                <span style={{width:'6px',height:'6px',borderRadius:'50%',background:result.badge.dot,display:'inline-block'}}></span>
                {result.badge.text}
              </div>
              <div className="text-[12.5px] text-brand-text-muted">{result.meta}</div>
            </div>

            {/* Breakdown rows */}
            <div className="bg-brand-surface border border-brand-border rounded-[14px] overflow-hidden mb-[10px] shadow-custom">
              {result.rows.map((row, i) => (
                <div key={i} className={cn("flex items-center justify-between p-[11px_18px] border-b border-[rgba(221,216,206,0.6)] text-[13px] last:border-b-0", i % 2 !== 0 ? "bg-brand-surface2" : "")}>
                  <div className="flex items-center gap-[10px]">
                    {row.dot ? <div className="w-[7px] h-[7px] rounded-full flex-shrink-0" style={{background: row.dot}}></div> : <div className="w-[7px] h-[7px]"></div>}
                    <div>
                      <div className={cn("text-brand-text font-medium", row.small && "font-normal text-brand-text-muted")}>{row.label}</div>
                      {row.sub && <div className="text-[11px] text-brand-text-muted mt-[2px]">{row.sub}</div>}
                    </div>
                  </div>
                  <div className={cn("font-semibold", row.cls, row.small && "text-[11px] font-normal")}>{row.val}</div>
                </div>
              ))}
            </div>

            {result.warnings.map((warn, i) => (
              <div key={i} className="flex items-start gap-[10px] p-[11px_14px] bg-[#fffaeb] border border-[#e8c860] rounded-[9px] text-[12px] text-[#6a4800] mb-[10px] leading-[1.5]">
                <Info size={14} className="flex-shrink-0 mt-[1px]" strokeWidth={2} />
                {warn}
              </div>
            ))}
          </>
        )}
      </div>

      {/* Rate Schedule */}
      <div className="mt-[16px] w-full">
        <button
          onClick={() => setIsRatesOpen(!isRatesOpen)}
          className="flex items-center justify-center gap-[7px] w-full bg-brand-surface border border-brand-border rounded-[9px] text-brand-text-muted text-[12.5px] font-sans p-[11px] transition-all shadow-custom hover:border-brand-gold-mid hover:text-brand-gold cursor-pointer"
        >
          View rate schedule
          <ChevronDown size={14} strokeWidth={2} className={cn("transition-transform duration-250", isRatesOpen ? "rotate-180" : "")} />
        </button>
        <div className={cn("overflow-hidden transition-all duration-350 ease-out", isRatesOpen ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0")}>
          <div className="mt-[10px] bg-brand-surface border border-brand-border rounded-[14px] overflow-hidden shadow-custom">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr>
                  <th className="text-left p-[10px_16px] text-brand-text-muted font-medium border-b border-brand-border text-[10px] tracking-[.09em] uppercase bg-brand-surface2">Duration</th>
                  <th className="text-left p-[10px_16px] text-brand-text-muted font-medium border-b border-brand-border text-[10px] tracking-[.09em] uppercase bg-brand-surface2">Non-Member</th>
                  <th className="text-left p-[10px_16px] text-brand-text-muted font-medium border-b border-brand-border text-[10px] tracking-[.09em] uppercase bg-brand-surface2">Club Member</th>
                </tr>
              </thead>
              <tbody>
                {rates.brackets.map((b, i) => (
                  <tr key={i}>
                    <td className="p-[9px_16px] border-b border-[rgba(221,216,206,0.6)] text-brand-text-muted">{b.label}</td>
                    <td className="p-[9px_16px] border-b border-[rgba(221,216,206,0.6)] text-brand-text">${b.public.toFixed(2)}</td>
                    <td className="p-[9px_16px] border-b border-[rgba(221,216,206,0.6)] text-brand-gold font-semibold">${b.member.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-[10px_16px] text-[11.5px] text-brand-text-muted bg-brand-surface2 border-t border-brand-border">
              After 5pm &amp; weekends (flat rate): <strong>${rates.afterHours.member.toFixed(2)} Club Member &middot; ${rates.afterHours.public.toFixed(2)} Non-Member</strong> | Peak = Mon–Fri before 5:00pm
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-[22px] flex flex-col items-center gap-[10px] w-full">
        <div className="bg-brand-surface border border-brand-border rounded-[9px] p-[11px_16px] text-[11.5px] text-brand-text-muted text-center leading-[1.55] shadow-custom w-full">
          <strong className="text-brand-text font-semibold">Staff use only.</strong>{' '}
          <span className="font-serif">This calculator applies RACV City Club carpark rates based on entry and exit time. Peak rates (Mon–Fri before 5:00pm) are tiered by total stay duration. After 5:00pm a flat rate applies regardless of duration. Weekend and public holiday rates may differ — confirm with management if outside standard peak hours. All charges are in </span>
          <strong className="text-brand-text font-semibold font-serif">Australian Dollars (AUD)</strong>
          <span className="font-serif">.</span>
        </div>
        <button
          onClick={() => setIsManagerOpen(true)}
          className="inline-flex items-center gap-[6px] px-[14px] py-[8px] bg-brand-surface border border-brand-border rounded-[20px] text-[11.5px] font-semibold text-brand-text-muted cursor-pointer shadow-custom transition-all hover:border-brand-gold-mid hover:text-brand-gold hover:bg-brand-gold-dim"
        >
          <Lock size={12} strokeWidth={2} />
          Manager settings
        </button>
      </div>

      {isManagerOpen && (
        <ManagerModal
          rates={rates}
          onClose={() => setIsManagerOpen(false)}
          onRatesUpdate={(newRates) => { setRates(newRates); setResult(null); }}
        />
      )}
    </div>
  );
}

function formatCurrency(n: number) {
  return '$' + n.toFixed(2);
}
