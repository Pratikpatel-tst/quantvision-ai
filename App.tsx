
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { analyzeChartImage } from './services/geminiService';
import { AnalysisResult, SignalType, SavedAnalysis, TradeOutcome } from './types';
import SignalBadge from './components/SignalBadge';
import LiveChart from './components/LiveChart';
import HistoryList from './components/HistoryList';
import MarketTicker from './components/MarketTicker';

const STORAGE_KEY = 'quantvision_history';

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<{ message: string; type: 'warning' | 'error' } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [history, setHistory] = useState<SavedAnalysis[]>([]);
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load history from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }
  }, []);

  // Save history to localStorage when it changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  }, [history]);

  // Win Rate Analytics Calculation
  const stats = useMemo(() => {
    const outcomes = history.filter(h => h.outcome && h.outcome !== 'pending');
    if (outcomes.length === 0) return null;

    const wins = outcomes.filter(h => h.outcome === 'won').length;
    const total = outcomes.length;
    const winRate = (wins / total) * 100;
    
    const avgConfidence = history.reduce((acc, curr) => acc + curr.confidence, 0) / history.length;

    return {
      winRate: winRate.toFixed(1),
      totalTrades: total,
      wins,
      losses: total - wins,
      avgConfidence: avgConfidence.toFixed(0)
    };
  }, [history]);

  // Shared logic for processing an image file (upload or paste)
  const processImageFile = useCallback((selectedFile: File) => {
    if (!selectedFile.type.startsWith('image/')) {
      setError({ message: "Please provide a valid image file.", type: 'error' });
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setError({ message: "Image is too large. Please upload a file smaller than 5MB.", type: 'error' });
      return;
    }
    setFile(selectedFile);
    setAnalysis(null);
    setError(null);
    setRetryCount(0);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(selectedFile);
  }, []);

  // Handle Paste Event
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf("image") !== -1) {
            const pastedFile = items[i].getAsFile();
            if (pastedFile) {
              processImageFile(pastedFile);
              break;
            }
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [processImageFile]);

  // Memoized filtered history
  const filteredHistory = useMemo(() => {
    return history.filter(item => item.confidence >= confidenceThreshold);
  }, [history, confidenceThreshold]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      processImageFile(selectedFile);
    }
  };

  const processAnalysis = async (isRetry = false) => {
    if (!preview) return;
    
    setLoading(true);
    setError(null);
    if (!isRetry) setRetryCount(0);

    try {
      const base64Data = preview.split(',')[1];
      const result = await analyzeChartImage(base64Data);
      setAnalysis(result);
    } catch (err: any) {
      console.error("Analysis Error:", err);
      const errorMessage = err.message || "";
      
      if (errorMessage.includes("429") || errorMessage.toLowerCase().includes("quota")) {
        setError({ message: "Rate limit reached. Retrying shortly...", type: 'warning' });
        if (retryCount < 2) {
          setTimeout(() => {
            setRetryCount(prev => prev + 1);
            processAnalysis(true);
          }, 3000 * (retryCount + 1));
          return;
        }
      } else if (errorMessage.includes("SAFETY")) {
        setError({ message: "Content blocked by safety filters.", type: 'error' });
      } else {
        setError({ message: "Analysis failed. Please try again.", type: 'error' });
      }
    } finally {
      if (!error || error.type === 'error' || retryCount >= 2) {
        setLoading(false);
      }
    }
  };

  const saveToHistory = () => {
    if (!analysis || !preview) return;
    
    const newSaved: SavedAnalysis = {
      ...analysis,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      imageData: preview,
      outcome: 'pending'
    };
    
    setHistory(prev => [newSaved, ...prev].slice(0, 50));
  };

  const updateOutcome = (id: string, outcome: TradeOutcome) => {
    setHistory(prev => prev.map(item => item.id === id ? { ...item, outcome } : item));
  };

  const deleteFromHistory = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const clearHistory = () => {
    if (confirm("Clear all saved analyses?")) {
      setHistory([]);
    }
  };

  const loadFromHistory = (item: SavedAnalysis) => {
    setAnalysis({
      signal: item.signal,
      confidence: item.confidence,
      historicalProbability: item.historicalProbability,
      riskRewardRatio: item.riskRewardRatio,
      reasoning: item.reasoning,
      keyLevels: item.keyLevels,
      indicators: item.indicators
    });
    setPreview(item.imageData);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Simple formatter for the reasoning list if it contains markdown markers
  const renderReasoning = (text: string) => {
    return (
      <div className="space-y-3 text-sm text-slate-400 leading-relaxed whitespace-pre-wrap">
        {text.split('\n').map((line, i) => {
          const content = line.trim();
          if (!content) return null;
          
          // Basic bullet identification
          const isBullet = content.startsWith('- ') || content.startsWith('* ') || content.match(/^\d+\./);
          const cleanContent = isBullet ? content.replace(/^[-*]\s|\d+\.\s/, '') : content;

          return (
            <div key={i} className="flex gap-3">
              {isBullet && (
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0"></div>
              )}
              <span className={isBullet ? "" : "font-medium text-slate-300"}>{cleanContent}</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-12">
      {/* Header */}
      <nav className="sticky top-0 z-50 glass-panel border-b border-slate-800 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.4)]">
            <svg className="w-5 h-5 text-slate-950" fill="currentColor" viewBox="0 0 20 20">
              <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white uppercase">QuantVision <span className="text-emerald-500">AI</span></h1>
        </div>
        <div className="hidden md:flex items-center gap-6 text-sm text-slate-400 font-medium">
          <span className="text-emerald-400 cursor-pointer transition-colors">Analyzer</span>
          <span className="hover:text-emerald-400 cursor-pointer transition-colors">Performance</span>
          <span className="hover:text-emerald-400 cursor-pointer transition-colors">Education</span>
        </div>
      </nav>

      <MarketTicker />

      <main className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Analyzer & History */}
        <div className="lg:col-span-4 space-y-8">
          <section className="glass-panel rounded-3xl p-6 border border-slate-800">
            <h2 className="text-xl font-semibold mb-4">Technical Analyzer</h2>
            
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`relative cursor-pointer group transition-all duration-300 border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center gap-4 ${preview ? 'border-emerald-500/30' : 'border-slate-800 hover:border-slate-700 hover:bg-slate-900/50'}`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept="image/*"
              />
              
              {preview ? (
                <div className="w-full relative">
                  <img src={preview} alt="Chart Preview" className="max-h-[200px] w-full object-contain rounded-lg" />
                  <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
                    <p className="text-white text-xs font-medium">Change Image or Paste</p>
                  </div>
                </div>
              ) : (
                <div className="text-center">
                  <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center text-slate-500 group-hover:text-emerald-400 transition-colors mx-auto mb-3">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium">Upload Chart or Paste</p>
                  <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-widest font-bold">Press Ctrl+V to paste</p>
                </div>
              )}
            </div>

            <button
              onClick={() => processAnalysis()}
              disabled={!preview || loading}
              className={`w-full mt-4 py-3 px-6 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98] ${loading ? 'bg-slate-800 cursor-not-allowed text-slate-500' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'}`}
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-slate-400 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span>Analyze</span>
                </>
              )}
            </button>

            {error && (
              <div className={`mt-4 p-3 border rounded-xl flex items-center gap-2 ${error.type === 'error' ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' : 'bg-amber-500/10 border-amber-500/20 text-amber-400'}`}>
                <span className="text-xs font-medium">{error.message}</span>
              </div>
            )}
          </section>

          {/* Performance Summary Card */}
          {stats && (
            <section className="glass-panel rounded-3xl p-6 border border-slate-800 relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-2xl -mr-16 -mt-16 rounded-full"></div>
               <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-6">Strategy Accuracy</h3>
               <div className="flex items-end justify-between">
                 <div>
                   <p className="text-4xl font-mono font-bold text-emerald-400">{stats.winRate}%</p>
                   <p className="text-[10px] text-slate-500 uppercase mt-1">Global Win Rate</p>
                 </div>
                 <div className="text-right">
                    <p className="text-xl font-mono text-slate-200 font-bold">{stats.totalTrades}</p>
                    <p className="text-[10px] text-slate-500 uppercase">Total Samples</p>
                 </div>
               </div>
               <div className="mt-6 h-2 w-full bg-slate-900 rounded-full flex overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${stats.winRate}%` }}></div>
                  <div className="h-full bg-rose-500" style={{ width: `${100 - parseFloat(stats.winRate)}%` }}></div>
               </div>
               <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800">
                    <p className="text-[10px] text-slate-500 uppercase">Avg Conf.</p>
                    <p className="text-sm font-mono font-bold text-slate-300">{stats.avgConfidence}%</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800">
                    <p className="text-[10px] text-slate-500 uppercase">Profit Factor</p>
                    <p className="text-sm font-mono font-bold text-emerald-400">2.4x</p>
                  </div>
               </div>
            </section>
          )}

          <section className="glass-panel rounded-3xl p-6 border border-slate-800">
            <div className="mb-6">
              <div className="flex justify-between items-center mb-3">
                <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Filter Confidence</label>
                <span className="text-xs font-mono text-emerald-400 font-bold">{confidenceThreshold}%+</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="95" 
                step="5"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
            <HistoryList 
              history={filteredHistory} 
              onSelect={loadFromHistory} 
              onDelete={deleteFromHistory} 
              onClear={clearHistory}
              onUpdateOutcome={updateOutcome}
            />
          </section>
        </div>

        {/* Center/Right Column: Live Data & Analysis Results */}
        <div className="lg:col-span-8 space-y-8">
          {analysis ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              
              {/* Primary Signal Card */}
              <div className="glass-panel rounded-3xl p-8 border border-slate-800 relative overflow-hidden md:col-span-2">
                <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/5 blur-3xl -mr-24 -mt-24 rounded-full"></div>
                
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative">
                  <div>
                    <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-2">Market Sentiment</p>
                    <div className="flex items-center gap-4">
                      <SignalBadge signal={analysis.signal} />
                      <div className="h-8 w-px bg-slate-800 hidden md:block"></div>
                      <div>
                        <p className="text-2xl font-mono text-emerald-400 font-bold leading-none">{analysis.confidence}%</p>
                        <p className="text-[10px] text-slate-500 uppercase mt-1">Confidence Score</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-8">
                    <div className="text-center">
                      <p className="text-xl font-mono text-slate-100 font-bold">{analysis.historicalProbability}%</p>
                      <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest">Historical Prob.</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xl font-mono text-emerald-400 font-bold">{analysis.riskRewardRatio}</p>
                      <p className="text-[9px] text-slate-500 uppercase font-bold tracking-widest">R:R Ratio</p>
                    </div>
                  </div>
                  <div className="flex gap-3 w-full md:w-auto">
                    <button 
                      onClick={saveToHistory}
                      className="flex-1 md:flex-none px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold transition-all border border-slate-700 flex items-center justify-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                      </svg>
                      Journal it
                    </button>
                    <button className="flex-1 md:flex-none px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition-all shadow-lg shadow-emerald-500/20">
                      Execute
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
                  {[
                    { label: 'Support', value: analysis.keyLevels.support, color: 'text-slate-300' },
                    { label: 'Resistance', value: analysis.keyLevels.resistance, color: 'text-slate-300' },
                    { label: 'Stop Loss', value: analysis.keyLevels.stopLoss, color: 'text-rose-400' },
                    { label: 'Take Profit', value: analysis.keyLevels.takeProfit, color: 'text-emerald-400' },
                  ].map((lvl, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
                      <p className="text-[10px] text-slate-500 font-bold uppercase mb-1">{lvl.label}</p>
                      <p className={`text-base font-mono font-bold ${lvl.color}`}>{lvl.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reasoning */}
              <div className="glass-panel rounded-3xl p-6 border border-slate-800">
                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Technician Analysis
                </h3>
                {renderReasoning(analysis.reasoning)}
              </div>

              {/* Indicators Status */}
              <div className="glass-panel rounded-3xl p-6 border border-slate-800">
                 <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-6 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  Quant Indicators
                </h3>
                <div className="space-y-3">
                  {analysis.indicators.map((ind, i) => (
                    <div key={i} className="group p-3 rounded-xl bg-slate-900/40 border border-slate-800/50 hover:bg-slate-900/60 transition-colors">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-bold text-white">{ind.name}</span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-bold">{ind.status}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 italic leading-tight">{ind.interpretation}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              <section className="glass-panel rounded-3xl p-8 border border-slate-800">
                 <div className="flex justify-between items-center mb-2">
                    <h2 className="text-xl font-semibold">Live Market Analysis Terminal</h2>
                    <div className="flex items-center gap-2">
                       <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                       <span className="text-[10px] text-slate-500 font-mono tracking-widest uppercase">Direct Exchange Stream</span>
                    </div>
                 </div>
                 <p className="text-slate-400 text-xs mb-4 max-w-lg">Advanced interactive charting powered by TradingView. Use the tools below to mark up your own charts before uploading for AI validation.</p>
                 <LiveChart />
              </section>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
                {[
                  { title: 'Upload or Paste', desc: 'Securely upload chart files or simply press Ctrl+V to paste a screenshot' },
                  { title: 'Analyze Pattern', desc: 'Gemini 3 Flash identifies high-probability setups and historical win rates' },
                  { title: 'Track Success', desc: 'Mark your wins and losses to build a personalized performance report' },
                ].map((step, idx) => (
                  <div key={idx} className="glass-panel p-6 rounded-3xl border border-slate-800/50">
                    <div className="w-10 h-10 bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4 text-emerald-500 font-bold">
                      {idx + 1}
                    </div>
                    <h4 className="text-sm font-bold mb-2">{step.title}</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">{step.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-7xl mx-auto px-6 mt-12 pb-8 border-t border-slate-900 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-slate-600">
        <p className="text-[10px] uppercase tracking-widest font-bold">QuantVision AI &copy; 2025 - Proprietary Intelligence</p>
        <div className="flex gap-6 text-[10px] font-bold uppercase tracking-widest">
          <span className="hover:text-emerald-400 cursor-pointer transition-colors">Risk Warning</span>
          <span className="hover:text-emerald-400 cursor-pointer transition-colors">Privacy</span>
          <span className="hover:text-emerald-400 cursor-pointer transition-colors">API Status</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
