
import React from 'react';
import { SavedAnalysis, TradeOutcome } from '../types';
import SignalBadge from './SignalBadge';

interface HistoryListProps {
  history: SavedAnalysis[];
  onSelect: (analysis: SavedAnalysis) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onUpdateOutcome: (id: string, outcome: TradeOutcome) => void;
}

const HistoryList: React.FC<HistoryListProps> = ({ history, onSelect, onDelete, onClear, onUpdateOutcome }) => {
  if (history.length === 0) {
    return (
      <div className="p-8 text-center glass-panel rounded-3xl border border-dashed border-slate-800">
        <p className="text-slate-500 text-sm">No saved analyses yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-2">
        <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Recent Logs</h3>
        <button 
          onClick={onClear}
          className="text-[10px] text-rose-400 hover:text-rose-300 transition-colors uppercase font-bold"
        >
          Clear All
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
        {history.map((item) => (
          <div 
            key={item.id}
            className={`group relative glass-panel rounded-2xl border transition-all cursor-pointer flex gap-4 items-center p-3 ${item.outcome === 'won' ? 'border-emerald-500/30' : item.outcome === 'lost' ? 'border-rose-500/30' : 'border-slate-800 hover:border-emerald-500/50'}`}
            onClick={() => onSelect(item)}
          >
            <div className="w-16 h-16 rounded-lg overflow-hidden bg-slate-900 flex-shrink-0">
              <img src={item.imageData} alt="Saved Chart" className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono text-slate-500">
                  {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                {item.outcome === 'pending' || !item.outcome ? (
                  <div className="flex gap-1">
                    <button 
                      onClick={(e) => { e.stopPropagation(); onUpdateOutcome(item.id, 'won'); }}
                      className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 font-bold border border-emerald-500/20"
                    >
                      WIN
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); onUpdateOutcome(item.id, 'lost'); }}
                      className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 font-bold border border-rose-500/20"
                    >
                      LOSS
                    </button>
                  </div>
                ) : (
                  <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${item.outcome === 'won' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {item.outcome}
                  </span>
                )}
              </div>
              <div className="flex justify-between items-center">
                <SignalBadge signal={item.signal} />
                <span className="text-xs font-bold text-emerald-400">{item.confidence}%</span>
              </div>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onDelete(item.id);
              }}
              className="absolute -top-1 -right-1 w-6 h-6 bg-slate-900 border border-slate-800 rounded-full flex items-center justify-center text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default HistoryList;
