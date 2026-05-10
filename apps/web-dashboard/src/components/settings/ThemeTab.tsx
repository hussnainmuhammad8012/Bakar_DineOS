import React, { useState } from 'react';
import { Palette, Check, Sun, Moon, Laptop } from 'lucide-react';
import { clsx } from 'clsx';

const ACCENT_COLORS = [
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Sky', hex: '#0ea5e9' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Slate', hex: '#64748b' },
];

export default function ThemeTab() {
  const [mode, setMode] = useState('dark');
  const [accent, setAccent] = useState('#f59e0b');

  return (
    <div className="space-y-6">
      {/* Appearance Mode */}
      <div className="card">
        <div className="card-header border-b border-slate-700/60 pb-3 flex items-center gap-2">
          <Sun className="h-4 w-4 text-brand-500" />
          <h3 className="text-sm font-semibold text-slate-100">Interface Mode</h3>
        </div>
        <div className="card-body pt-4">
          <div className="grid grid-cols-3 gap-4">
            {[
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Laptop },
            ].map(m => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={clsx(
                  'flex flex-col items-center gap-3 rounded-brand border p-4 transition-all',
                  mode === m.id ? 'border-brand-500 bg-brand-500/5 text-brand-500' : 'border-slate-700 bg-slate-800/40 text-slate-400 hover:border-slate-600'
                )}
              >
                <m.icon className="h-6 w-6" />
                <span className="text-sm font-medium">{m.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Accent Color */}
      <div className="card">
        <div className="card-header border-b border-slate-700/60 pb-3 flex items-center gap-2">
          <Palette className="h-4 w-4 text-brand-500" />
          <h3 className="text-sm font-semibold text-slate-100">Accent Color</h3>
        </div>
        <div className="card-body pt-4">
          <p className="mb-4 text-sm text-slate-400">Choose a primary color for buttons, active states, and highlights.</p>
          <div className="flex flex-wrap gap-4">
            {ACCENT_COLORS.map(c => (
              <button
                key={c.hex}
                onClick={() => setAccent(c.hex)}
                className="group relative flex h-12 w-12 items-center justify-center rounded-full transition-transform hover:scale-110"
                style={{ backgroundColor: c.hex }}
              >
                {accent === c.hex && <Check className="h-6 w-6 text-white shadow-sm" />}
                <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 scale-0 text-[10px] font-bold uppercase tracking-tighter text-slate-500 transition-all group-hover:scale-100">
                  {c.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button className="btn btn-primary" onClick={() => alert('Theme settings saved!')}>
          Save Appearance
        </button>
      </div>
    </div>
  );
}
