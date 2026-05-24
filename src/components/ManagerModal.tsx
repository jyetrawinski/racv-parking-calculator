import React, { useState } from 'react';
import { X, Lock } from 'lucide-react';
import { Rates } from '../types';
import { cn } from '../lib/utils';

export default function ManagerModal({ rates, onClose, onRatesUpdate }: { rates: Rates; onClose: () => void; onRatesUpdate: (newRates: Rates) => void }) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [unlockPasscode, setUnlockPasscode] = useState('');
  const [unlockError, setUnlockError] = useState(false);

  const [activeTab, setActiveTab] = useState<'rates' | 'passcode'>('rates');
  const [draftRates, setDraftRates] = useState<Rates>(JSON.parse(JSON.stringify(rates)));
  const [msg, setMsg] = useState<{ text: string; success: boolean } | null>(null);

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');

  const [showUnlockPasscode, setShowUnlockPasscode] = useState(false);
  const [showCurrentPasscode, setShowCurrentPasscode] = useState(false);
  const [showNewPasscode, setShowNewPasscode] = useState(false);
  const [showConfirmPasscode, setShowConfirmPasscode] = useState(false);

  const handleUnlock = async () => {
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: unlockPasscode }),
      });
      if (res.ok) {
        setIsUnlocked(true);
      } else {
        setUnlockError(true);
        setUnlockPasscode('');
      }
    } catch {
      setUnlockError(true);
    }
  };

  const showMessage = (text: string, success: boolean) => {
    setMsg({ text, success });
    setTimeout(() => setMsg(null), 3500);
  };

  const isInvalid = (val: any) => val === '' || Number(val) < 0 || isNaN(Number(val));

  const handleSaveRates = async () => {
    // Validation
    const hasInvalid = [...draftRates.brackets].some(b => 
      b.public === '' as any || Number(b.public) < 0 || isNaN(Number(b.public)) ||
      b.member === '' as any || Number(b.member) < 0 || isNaN(Number(b.member))
    ) || 
    draftRates.afterHours.member === '' as any || Number(draftRates.afterHours.member) < 0 || isNaN(Number(draftRates.afterHours.member)) ||
    draftRates.afterHours.public === '' as any || Number(draftRates.afterHours.public) < 0 || isNaN(Number(draftRates.afterHours.public));

    if (hasInvalid) {
      showMessage('Please ensure all rates are valid positive numbers.', false);
      return;
    }

    const finalRates = {
      brackets: draftRates.brackets.map(b => ({
        label: b.label,
        public: Number(b.public),
        member: Number(b.member)
      })),
      afterHours: {
        public: Number(draftRates.afterHours.public),
        member: Number(draftRates.afterHours.member)
      }
    };

    try {
      const res = await fetch('/api/rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalRates),
      });
      if (res.ok) {
        onRatesUpdate(finalRates);
        showMessage('Rates saved successfully.', true);
      } else {
        showMessage('Failed to save rates.', false);
      }
    } catch {
      showMessage('Network error while saving rates.', false);
    }
  };

  const handleResetRates = async () => {
    if (!window.confirm('Reset all parking rates to factory defaults? This cannot be undone.')) return;
    
    const DEFAULT_RATES: Rates = {
      brackets: [
        { label: "0 – 1 hr", member: 7.50, public: 15.00 },
        { label: "1 – 2 hrs", member: 15.00, public: 30.00 },
        { label: "2 – 3 hrs", member: 22.50, public: 45.00 },
        { label: "3 – 4 hrs", member: 33.00, public: 60.00 },
        { label: "4 – 5 hrs", member: 43.50, public: 75.00 },
        { label: "5+ hrs (daily cap)", member: 54.00, public: 75.00 },
      ],
      afterHours: { member: 9.00, public: 15.00 }
    };

    try {
      const res = await fetch('/api/rates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(DEFAULT_RATES),
      });
      if (res.ok) {
        setDraftRates(DEFAULT_RATES);
        onRatesUpdate(DEFAULT_RATES);
        showMessage('Rates reset to default values.', true);
      } else {
        showMessage('Failed to reset rates.', false);
      }
    } catch {
      showMessage('Network error while resetting rates.', false);
    }
  };

  const handleChangePasscode = async () => {
    if (newPasscode.length < 4) {
      showMessage('New passcode must be at least 4 characters.', false);
      return;
    }
    if (newPasscode !== confirmPasscode) {
      showMessage('New passcodes do not match. Please try again.', false);
      return;
    }
    try {
      const res = await fetch('/api/passcode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPasscode, newPasscode }),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage('Passcode updated successfully.', true);
        setCurrentPasscode('');
        setNewPasscode('');
        setConfirmPasscode('');
      } else {
        showMessage(data.error || 'Failed to update passcode.', false);
      }
    } catch {
      showMessage('Network error.', false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#18140e]/55 backdrop-blur-[4px] z-[100] flex items-center justify-center p-5" onClick={onClose}>
      <div className="bg-brand-surface border border-brand-border rounded-[14px] w-full max-w-[480px] max-h-[88vh] flex flex-col shadow-[0_20px_60px_rgba(24,20,14,0.25)] relative overflow-hidden animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
        
        <button onClick={onClose} className="absolute top-[14px] right-[14px] bg-brand-surface2 border border-brand-border rounded-[8px] w-[30px] h-[30px] flex items-center justify-center cursor-pointer text-brand-text-muted transition-all hover:bg-brand-border hover:text-brand-text z-10" aria-label="Close">
          <X size={16} strokeWidth={2.5} />
        </button>

        <div className="p-[22px_24px_0] flex-shrink-0">
          <div className="font-display text-[20px] font-bold mb-[3px]">Manager Settings</div>
          <div className="text-[12px] text-brand-text-muted mb-[18px]">
            {!isUnlocked ? "Restricted access — enter your passcode to continue." : "Configure parking rates and app access."}
          </div>
        </div>

        {!isUnlocked ? (
          <div className="p-[0_24px_24px]">
            <label className="text-[10px] font-semibold tracking-[.12em] uppercase text-brand-text-muted mb-[10px] block">Passcode</label>
            <div className="flex gap-[8px]">
              <div className="flex-1 relative">
                <input 
                  type={showUnlockPasscode ? "text" : "password"} 
                  value={unlockPasscode} 
                  onChange={(e) => {
                    setUnlockPasscode(e.target.value);
                    setUnlockError(false);
                  }} 
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleUnlock();
                  }}
                  className="w-full bg-brand-surface2 border-[1.5px] border-brand-border rounded-[9px] text-brand-text font-sans text-[14px] p-[10px_40px_10px_13px] outline-none transition-all focus:border-brand-gold focus:shadow-[0_0_0_3px_rgba(168,131,30,0.1)]" 
                  placeholder="Enter passcode" 
                />
                <button 
                  type="button" 
                  onClick={() => setShowUnlockPasscode(!showUnlockPasscode)}
                  className="absolute right-[10px] top-1/2 -translate-y-1/2 text-[11px] text-brand-text-muted font-medium bg-transparent border-none cursor-pointer hover:text-brand-text focus:outline-none"
                >
                  {showUnlockPasscode ? 'Hide' : 'View'}
                </button>
              </div>
              <button 
                onClick={handleUnlock}
                className="p-[10px_18px] bg-gradient-to-br from-brand-gold to-brand-gold-mid text-white border-none rounded-[9px] font-sans text-[13.5px] font-semibold cursor-pointer whitespace-nowrap transition-all hover:brightness-[1.08]"
              >
                Unlock
              </button>
            </div>
            {unlockError && <div className="text-[12px] text-brand-red mt-[8px]">Incorrect passcode. Please try again.</div>}
          </div>
        ) : (
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="flex px-[24px] border-b-[1.5px] border-brand-border flex-shrink-0">
            <button 
              onClick={() => setActiveTab('rates')} 
              className={cn("p-[10px_14px] text-[13px] font-medium bg-transparent border-b-[2.5px] -mb-[1.5px] cursor-pointer font-sans transition-all whitespace-nowrap", activeTab === 'rates' ? "text-brand-gold border-brand-gold" : "text-brand-text-muted border-transparent hover:text-brand-text")}
            >
              Parking Rates
            </button>
            <button 
              onClick={() => setActiveTab('passcode')} 
              className={cn("p-[10px_14px] text-[13px] font-medium bg-transparent border-b-[2.5px] -mb-[1.5px] cursor-pointer font-sans transition-all whitespace-nowrap", activeTab === 'passcode' ? "text-brand-gold border-brand-gold" : "text-brand-text-muted border-transparent hover:text-brand-text")}
            >
              Change Passcode
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-[18px_24px]">
            {activeTab === 'rates' && (
              <div>
                <div className="text-[10px] font-semibold tracking-[.12em] uppercase text-brand-text-muted mb-[12px] flex items-center gap-[8px] mt-[2px] after:content-[''] after:flex-1 after:h-[1px] after:bg-brand-border">Peak Rates — Mon–Fri</div>
                <table className="w-full border-collapse text-[12.5px] mb-[16px]">
                  <thead>
                    <tr>
                      <th className="text-left p-[8px_10px] bg-brand-surface2 text-[10px] font-semibold tracking-[.08em] uppercase text-brand-text-muted border-b border-brand-border">Duration</th>
                      <th className="text-left p-[8px_10px] bg-brand-surface2 text-[10px] font-semibold tracking-[.08em] uppercase text-brand-text-muted border-b border-brand-border">Non-Member (AUD)</th>
                      <th className="text-left p-[8px_10px] bg-brand-surface2 text-[10px] font-semibold tracking-[.08em] uppercase text-brand-text-muted border-b border-brand-border">Club Member (AUD)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftRates.brackets.map((b, i) => (
                      <tr key={i} className="last:border-b-0">
                        <td className="p-[6px_10px] border-b border-[rgba(221,216,206,0.5)] text-brand-text-muted text-[12px]">{b.label}</td>
                        <td className="p-[6px_10px] border-b border-[rgba(221,216,206,0.5)]">
                          $<input type="number" min="0" step="0.5" className={cn("w-[76px] ml-1 bg-brand-surface2 border-[1.5px] rounded-[6px] p-[5px_8px] font-sans text-[13px] text-brand-text outline-none transition-colors text-right focus:border-brand-gold", isInvalid(b.public) ? "border-brand-red" : "border-brand-border")} 
                            value={b.public} 
                            onChange={e => {
                              const newRates = [...draftRates.brackets];
                              newRates[i].public = e.target.value as any;
                              setDraftRates({...draftRates, brackets: newRates});
                            }} />
                        </td>
                        <td className="p-[6px_10px] border-b border-[rgba(221,216,206,0.5)]">
                          $<input type="number" min="0" step="0.5" className={cn("w-[76px] ml-1 bg-brand-surface2 border-[1.5px] rounded-[6px] p-[5px_8px] font-sans text-[13px] text-brand-text outline-none transition-colors text-right focus:border-brand-gold", isInvalid(b.member) ? "border-brand-red" : "border-brand-border")} 
                            value={b.member} 
                            onChange={e => {
                              const newRates = [...draftRates.brackets];
                              newRates[i].member = e.target.value as any;
                              setDraftRates({...draftRates, brackets: newRates});
                            }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="text-[10px] font-semibold tracking-[.12em] uppercase text-brand-text-muted mb-[12px] flex items-center gap-[8px] after:content-[''] after:flex-1 after:h-[1px] after:bg-brand-border">After 5pm &amp; Weekends (Flat Rate)</div>
                <div className="flex gap-[16px] flex-wrap mb-[4px]">
                  <div className="flex items-center gap-[6px] text-[13px]">
                    <span className="text-brand-text-muted text-[12px]">Club Member:</span>
                    <span className="text-brand-text-muted">$</span>
                    <input type="number" min="0" step="0.5" className={cn("w-[76px] bg-brand-surface2 border-[1.5px] rounded-[6px] p-[5px_8px] font-sans text-[13px] text-brand-text outline-none transition-colors text-right focus:border-brand-gold", isInvalid(draftRates.afterHours.member) ? "border-brand-red" : "border-brand-border")} 
                      value={draftRates.afterHours.member} 
                      onChange={e => setDraftRates({...draftRates, afterHours: {...draftRates.afterHours, member: e.target.value as any}})} />
                    <span className="text-brand-text-muted text-[12px]">AUD</span>
                  </div>
                  <div className="flex items-center gap-[6px] text-[13px]">
                    <span className="text-brand-text-muted text-[12px]">Non-Member:</span>
                    <span className="text-brand-text-muted">$</span>
                    <input type="number" min="0" step="0.5" className={cn("w-[76px] bg-brand-surface2 border-[1.5px] rounded-[6px] p-[5px_8px] font-sans text-[13px] text-brand-text outline-none transition-colors text-right focus:border-brand-gold", isInvalid(draftRates.afterHours.public) ? "border-brand-red" : "border-brand-border")} 
                      value={draftRates.afterHours.public} 
                      onChange={e => setDraftRates({...draftRates, afterHours: {...draftRates.afterHours, public: e.target.value as any}})} />
                    <span className="text-brand-text-muted text-[12px]">AUD</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'passcode' && (
              <div>
                <div className="text-[10px] font-semibold tracking-[.12em] uppercase text-brand-text-muted mb-[12px] flex items-center gap-[8px] mt-[2px] after:content-[''] after:flex-1 after:h-[1px] after:bg-brand-border">Update Passcode</div>
                <div className="mb-[12px]">
                  <label className="block text-[11.5px] font-medium text-brand-text-muted mb-[5px]">Current passcode</label>
                  <input type="password" value={currentPasscode} onChange={e => setCurrentPasscode(e.target.value)} className="w-full bg-brand-surface2 border-[1.5px] border-brand-border rounded-[9px] text-brand-text font-sans text-[14px] p-[10px_13px] outline-none transition-all focus:border-brand-gold focus:shadow-[0_0_0_3px_rgba(168,131,30,0.1)]" placeholder="Enter current passcode" />
                </div>
                <div className="mb-[12px]">
                  <label className="block text-[11.5px] font-medium text-brand-text-muted mb-[5px]">New passcode</label>
                  <input type="password" value={newPasscode} onChange={e => setNewPasscode(e.target.value)} className="w-full bg-brand-surface2 border-[1.5px] border-brand-border rounded-[9px] text-brand-text font-sans text-[14px] p-[10px_13px] outline-none transition-all focus:border-brand-gold focus:shadow-[0_0_0_3px_rgba(168,131,30,0.1)]" placeholder="Minimum 4 characters" />
                </div>
                <div className="mb-[12px]">
                  <label className="block text-[11.5px] font-medium text-brand-text-muted mb-[5px]">Confirm new passcode</label>
                  <input type="password" value={confirmPasscode} onChange={e => setConfirmPasscode(e.target.value)} className="w-full bg-brand-surface2 border-[1.5px] border-brand-border rounded-[9px] text-brand-text font-sans text-[14px] p-[10px_13px] outline-none transition-all focus:border-brand-gold focus:shadow-[0_0_0_3px_rgba(168,131,30,0.1)]" placeholder="Re-enter new passcode" />
                </div>
                
                <button onClick={handleChangePasscode} className="w-full mt-[14px] p-[11px_16px] bg-gradient-to-br from-brand-gold to-brand-gold-mid text-white border-none rounded-[9px] font-sans text-[13.5px] font-semibold cursor-pointer transition-all hover:brightness-[1.08]">
                  Update Passcode
                </button>

                <div className="text-[11px] text-brand-text-muted mt-[14px] p-[10px_12px] bg-brand-surface2 rounded-[9px]">
                  The passcode is used to authenticate managers to modify the rates in settings. Ensure it is kept secure.
                </div>
              </div>
            )}

            {msg && (
              <div className={cn("text-[12px] rounded-[6px] p-[7px_12px] mt-[12px]", msg.success ? "bg-brand-green-bg border border-brand-green-border text-brand-green" : "bg-brand-red-bg border border-brand-red-border text-brand-red")}>
                {msg.text}
              </div>
            )}
          </div>

          <div className="p-[14px_24px] border-t border-brand-border flex gap-[8px] flex-shrink-0 bg-brand-surface2">
            {activeTab === 'rates' && (
              <>
                <button onClick={handleSaveRates} className="flex-1 p-[11px_16px] bg-gradient-to-br from-brand-gold to-brand-gold-mid text-white border-none rounded-[9px] font-sans text-[13.5px] font-semibold cursor-pointer transition-all hover:brightness-[1.08]">Save Rates</button>
                <button onClick={handleResetRates} className="p-[11px_14px] bg-brand-surface text-brand-red border border-[rgba(154,31,16,0.22)] rounded-[9px] font-sans text-[13px] font-medium cursor-pointer transition-all hover:bg-brand-red-bg">Reset to Default</button>
              </>
            )}
            <button onClick={onClose} className="p-[11px_14px] bg-brand-surface text-brand-text-muted border border-brand-border rounded-[9px] font-sans text-[13px] font-medium cursor-pointer flex items-center gap-[5px] transition-all hover:border-[#ccc5b5] hover:text-brand-text hover:bg-[#eae7e1]">
              <Lock size={12} strokeWidth={2.5} />
              Close
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
