
import React from 'react';
import { SignalType } from '../types';

interface SignalBadgeProps {
  signal: SignalType;
}

const SignalBadge: React.FC<SignalBadgeProps> = ({ signal }) => {
  const getStyles = () => {
    switch (signal) {
      case SignalType.STRONG_BUY:
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50';
      case SignalType.BUY:
        return 'bg-green-500/20 text-green-400 border-green-500/50';
      case SignalType.HOLD:
        return 'bg-slate-500/20 text-slate-400 border-slate-500/50';
      case SignalType.SELL:
        return 'bg-rose-500/20 text-rose-400 border-rose-500/50';
      case SignalType.STRONG_SELL:
        return 'bg-red-500/20 text-red-400 border-red-500/50';
      default:
        return 'bg-slate-500/20 text-slate-400 border-slate-500/50';
    }
  };

  return (
    <span className={`px-4 py-2 rounded-full border font-bold text-sm tracking-widest ${getStyles()}`}>
      {signal.replace('_', ' ')}
    </span>
  );
};

export default SignalBadge;
