
import React, { useEffect, useRef } from 'react';

declare global {
  interface Window {
    TradingView: any;
  }
}

const LiveChart: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scriptId = 'tradingview-widget-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement;

    const createWidget = () => {
      if (containerRef.current && window.TradingView) {
        new window.TradingView.widget({
          autosize: true,
          symbol: "BINANCE:BTCUSDT",
          interval: "60",
          timezone: "Etc/UTC",
          theme: "dark",
          style: "1",
          locale: "en",
          toolbar_bg: "#0f172a",
          enable_publishing: false,
          hide_side_toolbar: false,
          allow_symbol_change: true,
          container_id: containerRef.current.id,
          backgroundColor: "rgba(15, 23, 42, 1)",
          gridColor: "rgba(30, 41, 59, 1)",
          studies: [
            "RSI@tv-basicstudies",
            "MACD@tv-basicstudies",
            "StochasticRSI@tv-basicstudies"
          ],
        });
      }
    };

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://s3.tradingview.com/tv.js';
      script.type = 'text/javascript';
      script.onload = createWidget;
      document.head.appendChild(script);
    } else {
      if (window.TradingView) {
        createWidget();
      } else {
        script.onload = createWidget;
      }
    }

    return () => {
      // TradingView widget handles its own cleanup mostly, 
      // but we ensure the container is cleared if necessary on re-mounts.
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, []);

  return (
    <div className="w-full h-[500px] mt-4 rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
      <div 
        id="tradingview_advanced_chart" 
        ref={containerRef} 
        className="w-full h-full"
      />
    </div>
  );
};

export default LiveChart;
