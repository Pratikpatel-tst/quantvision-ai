
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, SignalType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeChartImage = async (base64Image: string): Promise<AnalysisResult> => {
  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          {
            text: `You are an elite CMT (Chartered Market Technician) and quantitative analyst. 
            Analyze the provided chart image for high-probability trading setups.
            
            TASKS:
            1. Primary Trend: Determine the dominant market direction (Bullish, Bearish, Sideways).
            2. Candlestick Patterns: Explicitly identify specific patterns (e.g., Bullish/Bearish Engulfing, Hammer, Shooting Star, Doji, Morning/Evening Star, Marubozu).
            3. Chart Formations: Identify structural formations (e.g., Head & Shoulders, Double Top/Bottom, Cup and Handle, Ascending/Descending Triangles, Bull/Bear Flags, Wedges).
            4. Volume & Indicators: Interpret price-volume relationships and any visible indicators (RSI, MACD, EMAs).
            
            OUTPUT REQUIREMENTS:
            - Provide a clear Signal and Confidence Score.
            - Estimate the Historical Win Rate (0-100) for this specific technical setup.
            - Calculate Risk:Reward ratio based on the suggested targets.
            - REASONING: This must be a detailed Markdown bulleted list. Each point should explain a specific observation, especially identifying the candlestick patterns and chart formations seen in the image.`
          },
          {
            inlineData: {
              mimeType: "image/png",
              data: base64Image
            }
          }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          signal: {
            type: Type.STRING,
            description: "The primary trade signal (STRONG_BUY, BUY, HOLD, SELL, STRONG_SELL)",
          },
          confidence: {
            type: Type.NUMBER,
            description: "AI confidence level in current analysis (0-100)",
          },
          historicalProbability: {
            type: Type.NUMBER,
            description: "Estimated historical success rate of this specific pattern/setup (0-100)",
          },
          riskRewardRatio: {
            type: Type.STRING,
            description: "Risk to Reward ratio calculation (e.g., 1:2.5)",
          },
          reasoning: {
            type: Type.STRING,
            description: "A detailed technical reasoning for the analysis, formatted as a Markdown bulleted list including specific candlestick and chart patterns identified.",
          },
          keyLevels: {
            type: Type.OBJECT,
            properties: {
              support: { type: Type.STRING },
              resistance: { type: Type.STRING },
              stopLoss: { type: Type.STRING },
              takeProfit: { type: Type.STRING },
            },
            required: ["support", "resistance", "stopLoss", "takeProfit"]
          },
          indicators: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                status: { type: Type.STRING },
                interpretation: { type: Type.STRING },
              },
              required: ["name", "status", "interpretation"]
            }
          }
        },
        required: ["signal", "confidence", "historicalProbability", "riskRewardRatio", "reasoning", "keyLevels", "indicators"]
      }
    }
  });

  const response = await model;
  const resultText = response.text;
  
  if (!resultText) {
    throw new Error("No analysis received from AI.");
  }

  return JSON.parse(resultText) as AnalysisResult;
};
