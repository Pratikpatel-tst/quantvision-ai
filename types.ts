
export enum SignalType {
  BUY = 'BUY',
  SELL = 'SELL',
  HOLD = 'HOLD',
  STRONG_BUY = 'STRONG_BUY',
  STRONG_SELL = 'STRONG_SELL'
}

export type TradeOutcome = 'won' | 'lost' | 'pending';

export interface AnalysisResult {
  signal: SignalType;
  confidence: number;
  historicalProbability: number; // AI estimated win rate for the pattern
  riskRewardRatio: string;      // Calculated R:R
  reasoning: string;            // Changed to string for Markdown list
  keyLevels: {
    support: string;
    resistance: string;
    stopLoss: string;
    takeProfit: string;
  };
  indicators: {
    name: string;
    status: string;
    interpretation: string;
  }[];
}

export interface SavedAnalysis extends AnalysisResult {
  id: string;
  timestamp: number;
  imageData: string;
  outcome?: TradeOutcome; // User tracking
}

export interface ChartDataPoint {
  time: string;
  price: number;
  volume: number;
}
