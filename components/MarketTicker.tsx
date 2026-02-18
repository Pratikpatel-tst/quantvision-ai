
import React, { useState, useEffect } from 'react';

interface Asset {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
}

const INITIAL_ASSETS: Asset[] = [
  { symbol: 'BTC', name: 'Bitcoin', price: 92450.20, change24h: 2.45 },
  { symbol: 'ETH', name: 'Ethereum', price: 2840.15, change24h: -1.12 },
  { symbol: 'SOL', name: 'Solana', price: 142.85, change24h: 5.67 },
  { symbol: 'BNB', name: 'BNB', price: 595.30, change24h: 0.24 },
  { symbol: 'XRP', name: 'XRP', price: 2.15, change24h: -3.40 },
  { symbol: 'ADA', name: 'Cardano', price: 0.85, change24h: 1.20 },
  { symbol: 'DOGE', name: 'Dogecoin', price: 0.38, change24h: 8.15 },
];

const MarketTicker: React.FC = () => {
  const [assets, setAssets] = useState<Asset[]>(INITIAL_ASSETS);

  useEffect(() => {
    const interval = setInterval(() => {
      setAssets(currentAssets => 
        currentAssets.map(asset => {
          const drift = (Math.random() - 0.5) * (asset.price * 0.0005);
          return {
            ...asset,
            price: +(asset.price + drift).toFixed(2),
          };
        })
      );
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full bg-slate-950/80 border-y border-slate-900 overflow-hidden whitespace-nowrap py-3 mb-6">
      <div className="flex animate-marquee hover:pause gap-12 px-4">
        {[...assets, ...assets].map((asset, idx) => (
          <div key={`${asset.symbol}-${idx}`} className="inline-flex items-center gap-3">
            <span className="font-bold text-slate-200 text-sm tracking-tighter">{asset.symbol}</span>
            <span className="font-mono text-slate-100 text-sm">${asset.price.toLocaleString()}</span>
            <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${asset.change24h >= 0 ? 'text-emerald-400 bg-emerald-500/10' : 'text-rose-400 bg-rose-500/10'}`}>
              {asset.change24h >= 0 ? '▲' : '▼'} {Math.abs(asset.change24h)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MarketTicker;
