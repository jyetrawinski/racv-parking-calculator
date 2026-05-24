import { Rates, MemberType, CalcMode } from "../types";

export function fmtDuration(mins: number): string {
  const rounded = Math.round(mins);
  const days = Math.floor(rounded / (24 * 60));
  const rem = rounded % (24 * 60);
  const h = Math.floor(rem / 60);
  const m = rem % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} day${days !== 1 ? 's' : ''}`);
  if (h > 0) parts.push(`${h} hr${h !== 1 ? 's' : ''}`);
  if (m > 0 || parts.length === 0) parts.push(`${m} min${m !== 1 ? 's' : ''}`);
  return parts.join(' ');
}

export function formatCurrency(n: number): string {
  return '$' + n.toFixed(2);
}

function fmtTime(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  const ampm = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 || 12;
  return m === 0 ? `${h12}${ampm}` : `${h12}:${String(m).padStart(2, '0')}${ampm}`;
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface CalculationResult {
  total: number;
  colourCls: string;
  badge: { text: string; dot: string };
  meta: string;
  rows: Array<{
    dot: string | null;
    label: string;
    sub?: string;
    val: string;
    cls: string;
    small?: boolean;
  }>;
  warnings: string[];
  daysCount?: number;
  daysCountUnit?: 'day' | 'night';
}

export function calculateCharge(
  rates: Rates,
  calcMode: CalcMode,
  entryDate: string,
  entryTime: string,
  exitDate: string,
  exitTime: string,
  memberType: MemberType
): CalculationResult | { error: string } {

  if (!entryTime || !exitTime) return { error: 'Please fill in all time fields.' };
  if (!entryDate || !exitDate) return { error: 'Please fill in all date fields.' };

  const entry = new Date(`${entryDate}T${entryTime}:00`);
  const exit  = new Date(`${exitDate}T${exitTime}:00`);

  if (isNaN(entry.getTime()) || isNaN(exit.getTime()))
    return { error: 'Invalid date or time — please check your entries.' };
  if (exit <= entry)
    return { error: 'Exit time must be after entry time.' };

  const totalMins = Math.round((exit.getTime() - entry.getTime()) / 60000);
  const pom = memberType === 'public' ? 'public' : 'member';
  const dailyCap = rates.brackets.length > 0 ? rates.brackets[rates.brackets.length - 1][pom] : Infinity;

  // --- IN HOUSE ---
  if (memberType === 'inhouse') {
    // Count calendar nights: a guest checking in Monday and out Tuesday = 1 night
    const entryDay = new Date(entry.getFullYear(), entry.getMonth(), entry.getDate());
    const exitDay  = new Date(exit.getFullYear(),  exit.getMonth(),  exit.getDate());
    const count = Math.max(1, Math.round((exitDay.getTime() - entryDay.getTime()) / 86400000));
    const rate = 30;
    const total = count * rate;
    const dot = '#00382F';
    return {
      total,
      colourCls: 'border-brand-green-border bg-brand-green-bg text-brand-green',
      badge: { text: 'In House Stay', dot },
      meta: `${entryDate} ${entryTime} · ${count} night${count !== 1 ? 's' : ''} · In House`,
      rows: [
        { dot, label: 'In House flat rate', sub: `${formatCurrency(rate)} × ${count} night${count !== 1 ? 's' : ''}`, val: formatCurrency(total), cls: 'text-brand-green' },
        { dot: null, label: 'Parking type', val: 'In House', cls: 'text-brand-text-muted font-normal' },
        { dot: null, label: 'Total stay', val: `${count} night${count !== 1 ? 's' : ''}`, cls: 'text-brand-text-muted font-normal' },
      ],
      warnings: [],
      daysCount: count,
      daysCountUnit: 'night',
    };
  }

  // --- HOURLY / DAILY (5am–5am windows) ---
  const warnings: string[] = [];
  interface WinData {
    start: Date; overlapStart: Date; overlapEnd: Date;
    charge: number; type: string; duration: number;
    peakMins: number; offPeakMins: number;
    peakCharge: number; offPeakCharge: number;
  }
  const windows: WinData[] = [];

  let cur = new Date(entry.getTime());
  cur.setHours(5, 0, 0, 0);
  if (entry.getTime() < cur.getTime()) cur.setDate(cur.getDate() - 1);

  while (cur < exit) {
    const curEnd = new Date(cur.getTime() + 86400000);
    const oStart = new Date(Math.max(entry.getTime(), cur.getTime()));
    const oEnd   = new Date(Math.min(exit.getTime(),  curEnd.getTime()));
    if (oStart >= oEnd) { cur = curEnd; continue; }

    const durMins = Math.round((oEnd.getTime() - oStart.getTime()) / 60000);
    let charge = 0, type = '', peakMins = 0, offPeakMins = 0, pCharge = 0, opCharge = 0;

    const dow = cur.getDay();
    if (dow === 0 || dow === 6) {
      // Weekend flat rate
      charge = rates.afterHours[pom];
      type = 'Weekend Flat Rate';
      offPeakMins = durMins;
      opCharge = charge;
    } else {
      const peakEnd = new Date(cur.getTime() + 12 * 3600000); // 5am + 12h = 5pm
      const iS = Math.max(oStart.getTime(), cur.getTime());
      const iE = Math.min(oEnd.getTime(), peakEnd.getTime());
      if (iS < iE) peakMins = Math.round((iE - iS) / 60000);
      offPeakMins = Math.max(0, durMins - peakMins);

      if (peakMins === 0) {
        charge = rates.afterHours[pom];
        type = 'Evening Flat Rate';
        opCharge = charge;
      } else {
        const ph = peakMins / 60;
        if      (ph <= 1) pCharge = rates.brackets[0][pom];
        else if (ph <= 2) pCharge = rates.brackets[1][pom];
        else if (ph <= 3) pCharge = rates.brackets[2][pom];
        else if (ph <= 4) pCharge = rates.brackets[3][pom];
        else if (ph <= 5) pCharge = rates.brackets[4][pom];
        else              pCharge = dailyCap;

        opCharge = offPeakMins > 0 ? rates.afterHours[pom] : 0;
        charge = Math.min(pCharge + opCharge, dailyCap);

        if (charge >= dailyCap)      type = 'Daily Cap Applied';
        else if (offPeakMins > 0)    type = 'Peak + Off-Peak';
        else                         type = 'Peak Rate';
      }
    }

    windows.push({ start: cur, overlapStart: oStart, overlapEnd: oEnd, charge, type, duration: durMins, peakMins, offPeakMins, peakCharge: pCharge, offPeakCharge: opCharge });
    cur = curEnd;
  }

  const grandTotal = windows.reduce((s, w) => s + w.charge, 0);
  const memberLabel = memberType === 'public' ? 'Non-Member' : 'Club Member';
  const goldDot = '#C3A262';
  const blueDot = '#0C3355';

  const rows: CalculationResult['rows'] = [];

  if (windows.length === 1) {
    const w = windows[0];
    const peakEnd5pm = new Date(w.start.getTime() + 12 * 3600000);

    if (w.type === 'Weekend Flat Rate') {
      rows.push({ dot: blueDot, label: 'Weekend flat rate', sub: fmtDuration(w.duration) + ' stay', val: formatCurrency(w.charge), cls: 'text-brand-blue' });
    } else if (w.type === 'Evening Flat Rate') {
      rows.push({ dot: blueDot, label: 'Evening flat rate', sub: `${fmtTime(w.overlapStart)} – ${fmtTime(w.overlapEnd)}`, val: formatCurrency(w.charge), cls: 'text-brand-blue' });
    } else if (w.type === 'Daily Cap Applied') {
      rows.push({ dot: goldDot, label: 'Daily cap applied', sub: `${fmtDuration(w.peakMins)} peak${w.offPeakMins > 0 ? ' + after hours' : ''}`, val: formatCurrency(w.charge), cls: 'text-brand-gold' });
    } else if (w.type === 'Peak + Off-Peak') {
      rows.push({ dot: goldDot, label: `Peak rate · ${fmtDuration(w.peakMins)}`, sub: `${fmtTime(w.overlapStart)} – ${fmtTime(peakEnd5pm)}`, val: formatCurrency(w.peakCharge), cls: 'text-brand-gold' });
      rows.push({ dot: blueDot, label: 'After 5pm flat rate', sub: `${fmtTime(peakEnd5pm)} – ${fmtTime(w.overlapEnd)}`, val: formatCurrency(w.offPeakCharge), cls: 'text-brand-blue' });
    } else {
      rows.push({ dot: goldDot, label: `Peak rate · ${fmtDuration(w.peakMins)}`, sub: `${fmtTime(w.overlapStart)} – ${fmtTime(w.overlapEnd)}`, val: formatCurrency(w.charge), cls: 'text-brand-gold' });
    }
  } else {
    windows.forEach((w, i) => {
      const isCap  = w.type === 'Daily Cap Applied';
      const isFlat = w.type.includes('Flat');
      const dot = isFlat ? blueDot : goldDot;
      const cls = isFlat ? 'text-brand-blue' : 'text-brand-gold';
      let sub = '';
      if (w.type === 'Weekend Flat Rate')  sub = `Weekend · ${fmtDuration(w.duration)}`;
      else if (w.type === 'Evening Flat Rate') sub = `Evening flat · ${fmtDuration(w.duration)}`;
      else if (isCap)  sub = `Daily cap · ${fmtDuration(w.peakMins)} peak${w.offPeakMins > 0 ? ' + after hrs' : ''}`;
      else if (w.type === 'Peak + Off-Peak') sub = `${fmtDuration(w.peakMins)} peak + after hours`;
      else sub = `${fmtDuration(w.peakMins)} peak`;
      rows.push({ dot, label: `Day ${i + 1} · ${SHORT_DAYS[w.start.getDay()]}`, sub, val: formatCurrency(w.charge), cls });
    });
    if (windows.length > 7) warnings.push('Long-term stay — confirm extended parking with management.');
  }

  rows.push({ dot: null, label: 'Parking type', val: memberLabel, cls: 'text-brand-text-muted font-normal' });
  rows.push({ dot: null, label: 'Total time', val: fmtDuration(totalMins), cls: 'text-brand-text-muted font-normal' });

  const pct = (dailyCap * windows.length) > 0 ? grandTotal / (dailyCap * windows.length) : 0;
  let colourCls = 'border-brand-amber-border bg-brand-amber-bg text-brand-amber';
  let badge = { text: 'Standard stay', dot: '#7A5200' };
  if (pct <= 0.35 && windows.length === 1) {
    colourCls = 'border-brand-green-border bg-brand-green-bg text-brand-green';
    badge = { text: 'Short stay', dot: '#00382F' };
  } else if (windows.length >= 3 || pct > 0.68) {
    colourCls = 'border-brand-red-border bg-brand-red-bg text-brand-red';
    badge = { text: 'Extended stay', dot: '#9A1F10' };
  }

  return {
    total: grandTotal,
    colourCls,
    badge,
    meta: `${fmtTime(entry)} · ${fmtDuration(totalMins)} · ${memberLabel}`,
    rows,
    warnings,
  };
}
