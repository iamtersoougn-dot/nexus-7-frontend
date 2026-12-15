import { useState } from 'react';
import { Loader2, Pause, Play, SlidersHorizontal } from 'lucide-react';
import { pauseAi, resumeAi, setAiLimits, type AiBudget } from '../services/api';

/**
 * "AI use today" line above the build queue: today's calls and estimated cost against the daily caps, the Pause /
 * Resume switch, and a small form to change the caps. Changes apply at once — no restart.
 */
export default function AiBudgetBar({ budget, onChange }: { budget: AiBudget; onChange: (next: AiBudget) => void }) {
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [calls, setCalls] = useState('');
  const [usd, setUsd] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { today, limits, paused, blocked, waitingCalls } = budget;
  const share = limits.maxCalls ? Math.min(1, today.calls / limits.maxCalls) : 0;
  const barColour = paused ? 'bg-zinc-500' : share >= 1 ? 'bg-rose-500' : share >= 0.8 ? 'bg-amber-500' : 'bg-emerald-500';
  const resetTime = new Date(budget.resetsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const run = async (action: () => Promise<AiBudget & { success: boolean }>) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await action());
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openEditor = () => {
    setCalls(limits.maxCalls === null ? '0' : String(limits.maxCalls));
    setUsd(limits.maxUsd === null ? '0' : String(limits.maxUsd));
    setError(null);
    setEditing(true);
  };

  const saveLimits = async () => {
    const c = Number(calls);
    const u = Number(usd);
    if (!Number.isFinite(c) || c < 0 || !Number.isFinite(u) || u < 0) {
      setError('Enter numbers of 0 or more (0 = no cap).');
      return;
    }
    if (await run(() => setAiLimits({ maxCalls: Math.round(c), maxUsd: u }))) setEditing(false);
  };

  return (
    <div className="px-5 py-3 border-b border-zinc-800 bg-zinc-950/40 space-y-2" role="status" aria-label="AI use today">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-mono text-zinc-400 leading-relaxed">
            <span className="text-zinc-200 font-bold">AI use today:</span> {today.calls}
            {limits.maxCalls !== null ? ` of ${limits.maxCalls}` : ''} calls · about ${today.costUsd.toFixed(2)}
            {limits.maxUsd !== null ? ` of $${limits.maxUsd.toFixed(2)}` : ''}
            <span className="text-zinc-600" title={`Counted per day in ${budget.timezone}; starts again at ${resetTime} your time`}> (resets at midnight)</span>
          </p>
          {limits.maxCalls !== null && (
            <div className="mt-1 h-1 rounded bg-zinc-800 overflow-hidden" aria-hidden="true">
              <div className={`h-full ${barColour}`} style={{ width: `${Math.round(share * 100)}%` }} />
            </div>
          )}
        </div>
        <button
          onClick={openEditor}
          disabled={busy}
          className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-2 py-1.5 rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          title="Change today's limits"
        >
          <SlidersHorizontal className="h-3 w-3" /> Limits
        </button>
        <button
          onClick={() => run(paused ? resumeAi : pauseAi)}
          disabled={busy}
          className={`flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border disabled:opacity-50 cursor-pointer ${
            paused ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500' : 'bg-zinc-800 border-zinc-600 text-zinc-100 hover:bg-zinc-700'
          }`}
          title={paused ? 'Let AI work carry on' : 'Stop every new AI call now; builds wait in place'}
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>

      {blocked && (
        <p className={`text-[10px] font-mono leading-relaxed ${blocked.kind === 'paused' ? 'text-zinc-300' : 'text-amber-300'}`}>
          {blocked.message}
          {waitingCalls > 0 ? ` ${waitingCalls} build step${waitingCalls === 1 ? ' is' : 's are'} waiting.` : ''}
        </p>
      )}

      {editing && (
        <div className="flex flex-wrap items-end gap-3 pt-1">
          <label className="text-[10px] font-mono text-zinc-400">
            AI calls per day
            <input
              type="number"
              min={0}
              step={50}
              value={calls}
              onChange={(e) => setCalls(e.target.value)}
              className="block mt-1 w-24 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100"
            />
          </label>
          <label className="text-[10px] font-mono text-zinc-400">
            Spend per day (US$)
            <input
              type="number"
              min={0}
              step={0.5}
              value={usd}
              onChange={(e) => setUsd(e.target.value)}
              className="block mt-1 w-24 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-100"
            />
          </label>
          <span className="text-[10px] font-mono text-zinc-500 pb-1.5">0 = no limit</span>
          <button
            onClick={saveLimits}
            disabled={busy}
            className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border bg-sky-600 border-sky-500 text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            Save
          </button>
          <button onClick={() => setEditing(false)} className="text-[10px] font-mono uppercase text-zinc-400 hover:text-zinc-200 pb-1.5 cursor-pointer">
            Cancel
          </button>
          {limits.setInApp && (
            <button
              onClick={async () => {
                if (await run(() => setAiLimits({ maxCalls: null, maxUsd: null }))) setEditing(false);
              }}
              className="text-[10px] font-mono uppercase text-zinc-500 hover:text-zinc-200 pb-1.5 cursor-pointer"
              title="Forget the limits set here and use the ones in .env"
            >
              Use .env limits
            </button>
          )}
        </div>
      )}
      {error && <p className="text-[10px] font-mono text-rose-300">{error}</p>}
    </div>
  );
}
