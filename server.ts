import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const CLASSIFIER_TIMEOUT_MS = 18000;
const CONFIDENCE_THRESHOLD = 0.55;

const ALLOWED_MIME_TYPES = new Set([
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
]);

const ALLOWED_CATEGORIES = new Set([
  'adult_male',
  'adult_female',
  'child',
  'synthetic_robotic',
  'uncertain',
]);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

interface WavStats {
  valid: boolean;
  sampleRate: number;
  durationSec: number;
  rms: number;
  peak: number;
  voicedRatio: number;
}

function analyzeWavBuffer(buf: Buffer): WavStats | null {
  if (buf.length < 44) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    return null;
  }

  let offset = 12;
  let sampleRate = 16000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyOffset = offset + 8;

    if (chunkId === 'fmt ' && bodyOffset + 16 <= buf.length) {
      numChannels = Math.max(1, buf.readUInt16LE(bodyOffset + 2));
      sampleRate = Math.max(8000, buf.readUInt32LE(bodyOffset + 4));
      bitsPerSample = buf.readUInt16LE(bodyOffset + 14);
    } else if (chunkId === 'data') {
      dataStart = bodyOffset;
      dataSize = Math.min(chunkSize, buf.length - bodyOffset);
      break;
    }

    offset = bodyOffset + chunkSize + (chunkSize % 2);
  }

  if (dataStart < 0 || dataSize < 4 || bitsPerSample !== 16) {
    return null;
  }

  const bytesPerFrame = 2 * numChannels;
  const totalFrames = Math.floor(dataSize / bytesPerFrame);
  if (totalFrames <= 0) return null;

  let sumSq = 0;
  let peak = 0;
  const mono = new Float32Array(totalFrames);

  for (let i = 0; i < totalFrames; i++) {
    let chSum = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      chSum += buf.readInt16LE(dataStart + i * bytesPerFrame + ch * 2) / 32768;
    }
    const sample = chSum / numChannels;
    mono[i] = sample;
    sumSq += sample * sample;
    const abs = Math.abs(sample);
    if (abs > peak) peak = abs;
  }

  const rms = Math.sqrt(sumSq / totalFrames);
  const frameLen = Math.max(64, Math.floor(sampleRate * 0.03));
  const hopLen = Math.max(32, Math.floor(sampleRate * 0.015));
  const frameThresh = Math.max(0.0025, Math.min(0.01, peak * 0.12));

  let frameCount = 0;
  let voicedCount = 0;
  for (let s = 0; s + frameLen <= totalFrames; s += hopLen) {
    frameCount += 1;
    let e = 0;
    for (let k = 0; k < frameLen; k++) {
      const v = mono[s + k];
      e += v * v;
    }
    if (Math.sqrt(e / frameLen) >= frameThresh) {
      voicedCount += 1;
    }
  }

  return {
    valid: true,
    sampleRate,
    durationSec: totalFrames / sampleRate,
    rms,
    peak,
    voicedRatio: frameCount > 0 ? voicedCount / frameCount : 0,
  };
}

  app.post('/api/voice-identify', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Voice classification model is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
        code: 'MODEL_UNAVAILABLE',
      });
      return;
    }

    const body = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
      durationSec?: unknown;
    } | undefined;

    const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime =
      typeof body?.mimeType === 'string'
        ? body.mimeType.split(';')[0].trim().toLowerCase()
        : 'audio/wav';
    const mimeType = ALLOWED_MIME_TYPES.has(rawMime) ? rawMime : 'audio/wav';
    const durationSec =
      typeof body?.durationSec === 'number' && Number.isFinite(body.durationSec)
        ? body.durationSec
        : null;

    if (!audioBase64 || audioBase64.length < 128) {
      res.status(400).json({
        error: 'Recorded audio payload is empty or too short for classification.',
        code: 'INVALID_AUDIO',
      });
      return;
    }

    if (audioBase64.length > 14 * 1024 * 1024) {
      res.status(413).json({
        error:
          'Recorded audio clip exceeds maximum supported length. Please record under 20 seconds.',
        code: 'AUDIO_TOO_LARGE',
      });
      return;
    }

    // Deterministic server-side acoustic guard for WAV payloads so pure silence/noise never gets classified
    if (mimeType === 'audio/wav' || mimeType === 'audio/wave' || mimeType === 'audio/x-wav') {
      const rawBuf = Buffer.from(audioBase64, 'base64');
      const wavStats = analyzeWavBuffer(rawBuf);
      if (
        wavStats &&
        (wavStats.peak < 0.004 ||
          wavStats.rms < 0.002 ||
          wavStats.durationSec < 0.5 ||
          wavStats.voicedRatio < 0.02)
      ) {
        res.json({
          status: 'no_voice',
          category: 'uncertain',
          confidence: null,
          isSpeechDetected: false,
          reasoning:
            'No clear vocal activity was detected in the recorded audio waveform (silence or insufficient speech energy).',
          model: 'acoustic-vad-guard',
        });
        return;
      }
    }

    const promptText =
      'Listen carefully to the actual audio waveform. First transcribe or describe any spoken words/vocalizations you hear, then classify the speaker voice based on pitch contour (F0), vocal tract resonance (formants), timbre, articulation, and any synthetic/vocoder artifacts.\n' +
      'Note: Ordinary laptop or phone microphone recordings may have mild room echo, low-pass warmth, or mic AGC—classify as "synthetic_robotic" ONLY when there are clear artificial, TTS, vocoder, or robotic modulation traits.\n' +
      'Return one of these five exact categories:\n' +
      '- "adult_male": Adult male-like voice\n' +
      '- "adult_female": Adult female-like voice\n' +
      '- "child": Child-like voice\n' +
      '- "synthetic_robotic": Synthetic, robotic, vocoded, or computer-generated speech\n' +
      '- "uncertain": Unknown or uncertain (silence, background noise only, unintelligible, too brief, or ambiguous)\n' +
      'If there is only silence or non-speech noise, set isSpeechDetected to false, transcript to "", and category to "uncertain". Do not guess if uncertain. ' +
      (durationSec !== null ? `Duration: ${durationSec.toFixed(2)}s.` : '');

    const schemaConfig = {
      systemInstruction:
        'You are an acoustic voice classification engine. Analyze the audio directly and return calibrated JSON without fabricating speech or certainty.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          transcript: {
            type: Type.STRING,
            description: 'Verbatim words or vocalizations heard in the audio (empty if no speech).',
          },
          category: {
            type: Type.STRING,
            enum: [
              'adult_male',
              'adult_female',
              'child',
              'synthetic_robotic',
              'uncertain',
            ],
            description: 'Detected voice category.',
          },
          confidence: {
            type: Type.NUMBER,
            description: 'Calibrated model confidence from 0.0 to 1.0.',
          },
          isSpeechDetected: {
            type: Type.BOOLEAN,
            description: 'Whether clear speech or vocalization is present.',
          },
          reasoning: {
            type: Type.STRING,
            description: 'Concise 1-sentence acoustic explanation of what was heard.',
          },
        },
        required: ['transcript', 'category', 'confidence', 'isSpeechDetected', 'reasoning'],
      },
    };

    const attemptCandidates: Array<{ model: string; useThinkingLow: boolean }> = [
      { model: 'gemini-3.1-flash-lite', useThinkingLow: false },
      { model: 'gemini-4-hydrogen', useThinkingLow: true },
    ];

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
    let usedModel = 'gemini-3.1-flash-lite';
    let lastError: unknown = null;

    for (let idx = 0; idx < attemptCandidates.length; idx++) {
      const candidate = attemptCandidates[idx];
      try {
        response = await withTimeout(
          ai.models.generateContent({
            model: candidate.model,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: audioBase64,
                  },
                },
                { text: promptText },
              ],
            },
            config: {
              ...schemaConfig,
              ...(candidate.useThinkingLow
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          }),
          CLASSIFIER_TIMEOUT_MS,
          'Voice classification timed out. Please try again.'
        );
        usedModel = candidate.model;
        lastError = null;
        break;
      } catch (err: unknown) {
        lastError = err;
        const errObj = err as { status?: number; message?: string };
        const st = typeof errObj?.status === 'number' ? errObj.status : 0;
        const em = String(errObj?.message || '');
        console.error(`[voice-identify] model=${candidate.model} status=${st} error=${em}`);

        const isAuthError =
          st === 403 ||
          em.includes('PERMISSION_DENIED') ||
          em.includes('API_KEY_INVALID');
        if (isAuthError) {
          break;
        }
        if (idx < attemptCandidates.length - 1) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    }

    if (!response) {
      const errorObj = lastError as { status?: number; message?: string } | null;
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 502;
      const msg = errorObj?.message || 'Voice classification request failed.';

      if (msg.includes('timed out')) {
        res.status(504).json({
          error: 'Voice classification timed out after 18 seconds. Please retry.',
          code: 'TIMEOUT',
        });
        return;
      }

      if (
        status === 403 ||
        status === 400 ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('API_KEY_INVALID')
      ) {
        res.status(status === 400 ? 400 : 403).json({
          error:
            'Voice classification model authentication failed. Check GEMINI_API_KEY in Settings > Secrets.',
          code: 'MODEL_UNAVAILABLE',
        });
        return;
      }

      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: `Voice classifier rate limit reached (429): ${msg}`,
          code: 'RATE_LIMITED',
        });
        return;
      }

      res.status(502).json({
        error: msg,
        code: 'UPSTREAM_ERROR',
      });
      return;
    }

    try {
      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Voice classifier returned an empty response. Please retry.',
          code: 'EMPTY_MODEL_RESPONSE',
        });
        return;
      }

      // Safely strip optional markdown fences if any
      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed: {
        transcript?: string;
        category?: string;
        confidence?: number;
        isSpeechDetected?: boolean;
        reasoning?: string;
      };
      try {
        parsed = JSON.parse(cleanedJson);
      } catch {
        res.status(502).json({
          error: 'Voice classifier returned invalid output format. Please retry.',
          code: 'PARSE_ERROR',
        });
        return;
      }

      const rawCategory = typeof parsed.category === 'string' ? parsed.category : 'uncertain';
      const validCategory = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'uncertain';
      const rawConfidence =
        typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
          ? Math.max(0, Math.min(1, parsed.confidence))
          : null;
      const isSpeechDetected = Boolean(parsed.isSpeechDetected);
      const transcript = typeof parsed.transcript === 'string' ? parsed.transcript.trim() : '';

      if (!isSpeechDetected) {
        res.json({
          status: 'no_voice',
          category: 'uncertain',
          confidence: null,
          isSpeechDetected: false,
          transcript: '',
          reasoning:
            typeof parsed.reasoning === 'string' && parsed.reasoning.trim()
              ? parsed.reasoning.trim()
              : 'No clear human or synthetic voice was detected in the recording.',
          model: usedModel,
        });
        return;
      }

      const isUncertain =
        validCategory === 'uncertain' ||
        rawConfidence === null ||
        rawConfidence < CONFIDENCE_THRESHOLD;

      res.json({
        status: isUncertain ? 'uncertain' : 'result',
        category: isUncertain ? 'uncertain' : validCategory,
        confidence: isUncertain ? null : rawConfidence,
        isSpeechDetected: true,
        transcript,
        reasoning:
          typeof parsed.reasoning === 'string' && parsed.reasoning.trim()
            ? parsed.reasoning.trim()
            : 'Acoustic voice analysis completed.',
        model: usedModel,
      });
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'Voice classification processing failed.';
      res.status(502).json({
        error: msg,
        code: 'UPSTREAM_ERROR',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(import.meta.dirname || '.', 'dist');

  if (!isProd || !existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
