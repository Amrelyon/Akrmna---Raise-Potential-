import express from 'express';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import nodeCrypto from 'node:crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_ADMIN_EMAIL = 'amrelyon@gmail.com';

function loadFirebaseProjectId(): string | null {
  const envPid = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (envPid && envPid !== 'remixed-project-id') return envPid;
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    const pid = typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
    if (!pid || pid === 'remixed-project-id') return null;
    return pid;
  } catch {
    return null;
  }
}

const firebaseProjectId = loadFirebaseProjectId();
// Verify Firebase ID tokens using only projectId (works on Starter Tier with no IAM or billing).
const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;
const adminAuth = adminApp ? getAuth(adminApp) : null;

interface AuthedRequest extends express.Request {
  firebaseUser?: DecodedIdToken;
}

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3000);

const allowedCorsOrigins = new Set(
  [process.env.APP_URL || '', process.env.ALLOWED_ORIGINS || '']
    .join(',')
    .split(',')
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      try {
        return new URL(raw).origin;
      } catch {
        return '';
      }
    })
    .filter(Boolean)
);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const origin = req.headers.origin;
  if (typeof origin === 'string' && allowedCorsOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    if (req.method === 'OPTIONS' && req.path.startsWith('/api/')) {
      res.status(204).end();
      return;
    }
  }
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use((err: { status?: number; type?: string; message?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    res.status(413).json({ error: 'Request payload is too large. Please try again with fewer records.' });
    return;
  }
  if (err instanceof SyntaxError && (err as { status?: number }).status === 400) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  next(err);
});

async function requireFirebaseAuth(
  req: AuthedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  if (!adminAuth) {
    res.status(503).json({ error: 'Firebase authentication verification is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    res.status(401).json({ error: 'Sign in with your verified Google account to use this Akrmna backend service.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(match[1]);
    if (decoded.email_verified !== true) {
      res.status(403).json({ error: 'Verified email required to access this Akrmna backend service.' });
      return;
    }
    req.firebaseUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Akrmna session token. Please sign in again.' });
  }
}

// Sliding-window in-memory rate limiter to protect AI and widget endpoints from abuse on public deployments
function createRateLimiter(windowMs: number, maxRequests: number, label: string) {
  const hits = new Map<string, number[]>();
  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }, Math.max(windowMs, 60_000));
  if (typeof cleanupInterval.unref === 'function') {
    cleanupInterval.unref();
  }

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (hits.get(ip) || []).filter((t) => t > cutoff);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: `Too many ${label} requests. Please wait a moment and try again.`,
      });
      return;
    }
    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

function getSafePublicError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  const msg = err.message || fallback;
  if (/AIza[0-9A-Za-z_-]+|GEMINI_API_KEY|API[_\s-]?KEY/i.test(msg)) {
    return fallback;
  }
  return msg.slice(0, 220);
}

const aiRateLimiter = createRateLimiter(60_000, 30, 'AI');
const widgetRateLimiter = createRateLimiter(60_000, 60, 'widget');

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'akrmna-platform',
    authVerificationReady: Boolean(adminAuth),
    aiConfigured: Boolean(ai),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/auth/session', requireFirebaseAuth, (req: AuthedRequest, res) => {
  const user = req.firebaseUser!;
  res.json({
    ok: true,
    uid: user.uid,
    email: user.email || null,
    emailVerified: Boolean(user.email_verified),
    isAdmin: (user.email || '').toLowerCase() === PRIMARY_ADMIN_EMAIL,
  });
});

// Server-side Gemini 4 Hydrogen self-correction quiz suggestion for Education lessons
app.post('/api/gemini/quiz', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const { lessonTitle, lessonContent, existingQuestions = [] } = req.body as {
      lessonTitle?: string;
      lessonContent?: string;
      existingQuestions?: string[];
    };

    if (typeof lessonContent !== 'string' || lessonContent.trim().length < 15) {
      res.status(400).json({ error: 'Please provide lesson text before requesting an AI quiz suggestion.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets. Please configure GEMINI_API_KEY.',
      });
      return;
    }

    const safeTitle = typeof lessonTitle === 'string' ? lessonTitle.slice(0, 240) : 'Untitled Lesson';
    const safeContent = lessonContent.slice(0, 12000);
    const safeQuestions = Array.isArray(existingQuestions) ? existingQuestions.slice(0, 20) : [];

    const prompt = `Create 1 clear multiple-choice self-correction quiz question strictly grounded in the following lesson content.
Avoid duplicating these existing questions: ${JSON.stringify(safeQuestions)}.

Lesson Title: ${safeTitle}
Lesson Content:
${safeContent}

Return a concise question, 4 plausible answer choices, the 0-based index of the correct choice, and a brief explanation citing the lesson text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an educational assessment designer for Akrmna Tree of Knowledge. Generate factual, unambiguous quiz questions with self-correction explanations.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            question: { type: Type.STRING, description: 'The quiz question.' },
            options: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Exactly 4 multiple-choice options.',
            },
            correctIndex: { type: Type.INTEGER, description: '0-based index (0-3) of the correct option.' },
            explanation: { type: Type.STRING, description: 'Brief self-correction explanation.' },
          },
          required: ['question', 'options', 'correctIndex', 'explanation'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);
    res.json({ suggestion: parsed });
  } catch (err) {
    console.error('Gemini quiz error:', err);
    res.status(500).json({
      error: getSafePublicError(err, 'Failed to generate AI quiz question.'),
    });
  }
});

// Server-side Gemini 4 Hydrogen same-meaning synonym expansion for 3-word Service Log Availability Matcher
app.post('/api/gemini/synonyms', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const { serviceWords = '' } = req.body as { serviceWords?: string };
    const words = typeof serviceWords === 'string' ? serviceWords.slice(0, 120).trim().split(/\s+/).filter(Boolean) : [];
    if (words.length !== 3) {
      res.status(400).json({ error: 'Please provide exactly 3 service words.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
      });
      return;
    }

    const prompt = `Given these 3 words describing a service: "${words.join(' ')}"
For each word and the combined 3-word service meaning, list up to 8 single-word lowercase English synonyms or direct same-meaning occupational/service terms (e.g. "cardiac" -> ["heart", "cardiology", "cardiovascular", "medical", "clinic"]).
Keep them tightly aligned with the same meaning so matching service providers in a directory stays accurate.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a concise semantic lexicon for matching service descriptions of the same meaning.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            synonyms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'List of single-word lowercase same-meaning synonyms and closely equivalent service words.',
            },
          },
          required: ['synonyms'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as { synonyms?: string[] };
    const cleaned = Array.from(
      new Set(
        (parsed.synonyms || [])
          .map((s) => s.toLowerCase().trim())
          .filter((s) => s.length >= 2 && !/\s/.test(s))
      )
    );
    res.json({ synonyms: cleaned });
  } catch (err) {
    console.error('Gemini synonyms error:', err);
    res.status(500).json({
      error: getSafePublicError(err, 'Failed to expand same-meaning terms.'),
    });
  }
});

// Server-side Gemini 4 Hydrogen Akrmna Operating Layer (AOL) Universal Device & Function Orchestrator
app.post('/api/aol/orchestrate', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const { goal, devices = [], availableFunctions = [] } = req.body as {
      goal?: string;
      devices?: Array<{
        deviceId?: string;
        name?: string;
        deviceType?: string;
        os?: string;
        capabilities?: string[];
        permissions?: string[];
        status?: string;
      }>;
      availableFunctions?: Array<{
        id?: string;
        title?: string;
        sector?: string;
        deviceMachine?: string;
        codeBase?: string;
        description?: string;
        supportedCapabilities?: string[];
      }>;
    };

    if (typeof goal !== 'string' || goal.trim().length < 5) {
      res.status(400).json({ error: 'Please provide an orchestration goal of at least 5 characters.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets. Please configure GEMINI_API_KEY.',
      });
      return;
    }

    const safeGoal = goal.trim().slice(0, 1500);
    const safeDevices = Array.isArray(devices)
      ? devices.slice(0, 25).map((d) => ({
          deviceId: String(d.deviceId || 'device-unknown').slice(0, 64),
          name: String(d.name || 'Unnamed Device').slice(0, 120),
          deviceType: String(d.deviceType || 'Future Hardware').slice(0, 60),
          os: String(d.os || 'UniversalOS').slice(0, 60),
          capabilities: Array.isArray(d.capabilities) ? d.capabilities.slice(0, 25) : [],
          permissions: Array.isArray(d.permissions) ? d.permissions.slice(0, 20) : [],
          status: String(d.status || 'Connected').slice(0, 30),
        }))
      : [];
    const safeFunctions = Array.isArray(availableFunctions)
      ? availableFunctions.slice(0, 30).map((f: Record<string, unknown>) => ({
          id: String(f.id || '').slice(0, 64),
          title: String(f.title || 'Function').slice(0, 140),
          sector: String(f.sector || 'General').slice(0, 80),
          version: String(f.version || '1.0.0').slice(0, 24),
          deviceMachine: String(f.deviceMachine || 'Any').slice(0, 80),
          codeBase: String(f.codeBase || 'TypeScript').slice(0, 60),
          description: String(f.description || '').slice(0, 240),
          supportedCapabilities: Array.isArray(f.supportedCapabilities) ? f.supportedCapabilities.slice(0, 15) : [],
          orchestratorMetadata: f.orchestratorMetadata || undefined,
          compatibleAdapters: Array.isArray(f.compatibleAdapters) ? f.compatibleAdapters.slice(0, 12) : undefined,
        }))
      : [];

    const prompt = `Orchestrate the following user goal across the Akrmna Operating Layer (AOL) architecture:
Any Device <-> Akrmna Layer <-> Akrmna AI <-> Akrmna Functions <-> User

User Goal:
${safeGoal}

Connected User Devices:
${JSON.stringify(safeDevices)}

Available Akrmna Functions:
${JSON.stringify(safeFunctions)}

Plan a clear multi-step execution workflow selecting appropriate Akrmna Functions, matching real device IDs and capabilities from the connected devices list (or clearly specifying virtual/fallback capability if none matches), and producing concrete cross-device commands routed through the Akrmna Layer.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are the Akrmna Operating Layer (AOL) Orchestrator. Route hardware capabilities, AI functions, and cross-device commands cleanly through Akrmna without vendor lock-in.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            goalSummary: { type: Type.STRING, description: 'Concise 1-sentence summary of the orchestrated workflow.' },
            requiredCapabilities: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Normalized device capability keys needed to run the goal.',
            },
            selectedFunctions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  functionId: { type: Type.STRING },
                  title: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['functionId', 'title', 'reason'],
              },
            },
            workflowSteps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stepNumber: { type: Type.INTEGER },
                  functionId: { type: Type.STRING },
                  functionTitle: { type: Type.STRING },
                  targetDeviceId: { type: Type.STRING },
                  targetDeviceName: { type: Type.STRING },
                  capabilityUsed: { type: Type.STRING },
                  actionSummary: { type: Type.STRING },
                  commandPayload: { type: Type.STRING },
                },
                required: ['stepNumber', 'functionTitle', 'targetDeviceId', 'targetDeviceName', 'capabilityUsed', 'actionSummary'],
              },
            },
            crossDeviceCommands: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sourceDeviceId: { type: Type.STRING },
                  targetDeviceId: { type: Type.STRING },
                  protocol: { type: Type.STRING },
                  command: { type: Type.STRING },
                  payload: { type: Type.STRING },
                },
                required: ['sourceDeviceId', 'targetDeviceId', 'protocol', 'command', 'payload'],
              },
            },
            executionNotes: { type: Type.STRING },
          },
          required: ['goalSummary', 'requiredCapabilities', 'selectedFunctions', 'workflowSteps', 'crossDeviceCommands'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);
    res.json({ plan: parsed });
  } catch (err) {
    console.error('Gemini AOL orchestrate error:', err);
    res.status(500).json({
      error: getSafePublicError(err, 'Failed to orchestrate AOL workflow.'),
    });
  }
});

function runStaticSecurityChecks(codeText: string, adapterCodes: string[], securityRules: string[] = []) {
  const combined = [codeText, ...adapterCodes].join('\n');
  const checks: Array<{ category: string; passed: boolean; finding: string; critical?: boolean }> = [];
  const recommendations: string[] = [];

  const hasEvalOrDynamicFn = /\b(eval|Function)\s*\(|new\s+Function\b/.test(combined);
  checks.push({
    category: 'Dangerous Code Execution',
    passed: !hasEvalOrDynamicFn,
    critical: hasEvalOrDynamicFn,
    finding: hasEvalOrDynamicFn
      ? 'Detected dynamic code execution (eval or new Function), which violates Akrmna Runtime isolation.'
      : 'No eval() or dynamic Function() constructors detected.',
  });
  if (hasEvalOrDynamicFn) recommendations.push('Remove eval() / new Function() and use deterministic JSON schema handlers.');

  const hasShellOrProcessBypass = /\b(child_process|execSync|spawnSync|vm\.runIn|require\(['"]fs['"]\))/.test(combined);
  checks.push({
    category: 'Runtime Abuse & Sandbox Escape',
    passed: !hasShellOrProcessBypass,
    critical: hasShellOrProcessBypass,
    finding: hasShellOrProcessBypass
      ? 'Detected direct OS shell or filesystem bypass (child_process/fs/vm) outside Akrmna Runtime.'
      : 'Executes safely inside Akrmna Runtime Capability Sandbox without direct OS bypass.',
  });
  if (hasShellOrProcessBypass) recommendations.push('Replace direct OS/fs calls with Akrmna Capability Layer adapters.');

  const hasInjectionRisk = /dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\(|(SELECT|DELETE|UPDATE|INSERT)\s+.*\$\{/i.test(combined);
  checks.push({
    category: 'Injection Vulnerabilities',
    passed: !hasInjectionRisk,
    critical: hasInjectionRisk,
    finding: hasInjectionRisk
      ? 'Detected unsafe HTML injection or interpolated SQL query string.'
      : 'No raw DOM HTML injection or unsafe string-interpolated query signatures detected.',
  });
  if (hasInjectionRisk) recommendations.push('Use parameterized inputs and safe framework bindings instead of raw HTML/SQL interpolation.');

  const hasSecretLeak = /\b(process\.env\.[A-Z0-9_]+|AIza[0-9A-Za-z_-]{20,}|sk_live_[0-9A-Za-z]+|-----BEGIN PRIVATE KEY-----)\b/.test(combined);
  checks.push({
    category: 'Data Leakage & Credential Hygiene',
    passed: !hasSecretLeak,
    critical: hasSecretLeak,
    finding: hasSecretLeak
      ? 'Detected hardcoded API secret, private key, or raw process.env exposure inside function code.'
      : 'Zero hardcoded secrets or unmasked environment variable leaks found.',
  });
  if (hasSecretLeak) recommendations.push('Route secret-dependent calls through Akrmna Server Proxy or Identity Link tokens.');

  const hasInfiniteLoop = /while\s*\(\s*true\s*\)|for\s*\(\s*;\s*;\s*\)/.test(combined);
  checks.push({
    category: 'Resource Limit Compliance',
    passed: !hasInfiniteLoop,
    critical: false,
    finding: hasInfiniteLoop
      ? 'Unbounded loop signature detected; ensure Akrmna Runtime timeout guards terminate loops cleanly.'
      : 'No unbounded infinite loop patterns found.',
  });
  if (hasInfiniteLoop) recommendations.push('Add explicit iteration bounds or cancellation checks for Akrmna Runtime timeouts.');

  const hasRules = securityRules.length > 0;
  checks.push({
    category: 'Permission Declarations',
    passed: hasRules,
    critical: false,
    finding: hasRules
      ? `${securityRules.length} explicit capability/permission rule(s) declared.`
      : 'No explicit permission rules declared; attach scoped capability rules before Store release.',
  });
  if (!hasRules) recommendations.push('Declare explicit capability permission rules (e.g., capability.camera.read_only).');

  const blocked = checks.some((c) => c.critical);
  const hasWarnings = checks.some((c) => !c.passed);
  const status: 'Passed' | 'Warnings' | 'Blocked' = blocked ? 'Blocked' : hasWarnings ? 'Warnings' : 'Passed';

  return {
    status,
    checkedAt: new Date().toISOString(),
    checks: checks.map(({ category, passed, finding }) => ({ category, passed, finding })),
    recommendations,
  };
}

// Pre-Publication Security Validation for Akrmna Universal Functions
app.post('/api/aol/security-validate', requireFirebaseAuth, widgetRateLimiter, async (req, res) => {
  try {
    const {
      title = 'Universal Function',
      codeSnippet = '',
      deviceAdapters = [],
      securityRules = [],
    } = req.body as {
      title?: string;
      codeSnippet?: string;
      deviceAdapters?: Array<{ deviceType?: string; code?: string }>;
      securityRules?: string[];
    };

    const safeCode = typeof codeSnippet === 'string' ? codeSnippet.slice(0, 20000) : '';
    const adapterCodes = Array.isArray(deviceAdapters)
      ? deviceAdapters.slice(0, 12).map((a) => String(a?.code || '').slice(0, 8000))
      : [];
    const safeRules = Array.isArray(securityRules) ? securityRules.slice(0, 20).map((r) => String(r)) : [];

    const staticResult = runStaticSecurityChecks(safeCode, adapterCodes, safeRules);

    if (!ai || !safeCode.trim()) {
      res.json({ validation: staticResult });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Audit this Akrmna Universal Function before Function Store publication for dangerous code, unauthorized access, injection vulnerabilities, data leakage, runtime abuse, permission violations, and hardware vendor lock-in.

Function Title: ${String(title).slice(0, 180)}
Declared Security Rules: ${JSON.stringify(safeRules)}
Core Code:
${safeCode.slice(0, 8000)}
Adapters:
${adapterCodes.join('\n---\n').slice(0, 6000)}`,
        config: {
          systemInstruction:
            'You are the Akrmna Runtime Security Auditor. Return concise security findings and practical remediation recommendations.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              aiRiskLevel: { type: Type.STRING, description: 'One of: Passed, Warnings, Blocked' },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    passed: { type: Type.BOOLEAN },
                    finding: { type: Type.STRING },
                  },
                  required: ['category', 'passed', 'finding'],
                },
              },
              recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['aiRiskLevel', 'findings', 'recommendations'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        aiRiskLevel?: string;
        findings?: Array<{ category: string; passed: boolean; finding: string }>;
        recommendations?: string[];
      };

      const mergedChecks = [...staticResult.checks, ...(parsed.findings || []).slice(0, 4)];
      const mergedRecs = Array.from(new Set([...staticResult.recommendations, ...(parsed.recommendations || []).slice(0, 4)]));
      let finalStatus = staticResult.status;
      if (parsed.aiRiskLevel === 'Blocked') finalStatus = 'Blocked';
      else if (parsed.aiRiskLevel === 'Warnings' && finalStatus === 'Passed') finalStatus = 'Warnings';

      res.json({
        validation: {
          status: finalStatus,
          checkedAt: new Date().toISOString(),
          checks: mergedChecks,
          recommendations: mergedRecs,
        },
      });
    } catch {
      res.json({ validation: staticResult });
    }
  } catch (err) {
    console.error('Security validate error:', err);
    res.status(500).json({ error: 'Security validation failed.' });
  }
});

// Akrmna Developer AI Assistant (Gemini 4 Hydrogen) - 10-Part Universal Function Generator
app.post('/api/aol/developer-assistant', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const {
      prompt = '',
      mode = 'create',
      programmingLanguage = 'TypeScript',
      additionalRequirements = '',
      targetDevices = ['Phone', 'Computer', 'Smart Glasses'],
      codeInput = '',
      existingFunction = null,
    } = req.body as {
      prompt?: string;
      mode?: 'create' | 'refactor' | 'add_feature' | 'convert_language' | 'bugfix' | 'adapters' | 'tests_docs' | 'security' | 'optimize';
      programmingLanguage?: string;
      additionalRequirements?: string;
      targetDevices?: string[];
      codeInput?: string;
      existingFunction?: Record<string, unknown> | null;
    };

    if (typeof prompt !== 'string' || (prompt.trim().length < 5 && String(codeInput || '').trim().length < 5)) {
      res.status(400).json({ error: 'Please describe what you want to build, update, convert, or refactor (at least 5 characters).' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets. Please configure GEMINI_API_KEY.',
      });
      return;
    }

    const safePrompt = String(prompt).trim().slice(0, 2000);
    const safeMode = String(mode).slice(0, 32);
    const safeLanguage = String(programmingLanguage || 'TypeScript').trim().slice(0, 48);
    const safeAdditionalReq = String(additionalRequirements || '').trim().slice(0, 1000);
    const safeDevices = Array.isArray(targetDevices) && targetDevices.length > 0 ? targetDevices.slice(0, 10) : ['Phone', 'Computer'];
    const safeCodeInput = typeof codeInput === 'string' ? codeInput.slice(0, 12000) : '';
    const existingContext = existingFunction ? JSON.stringify(existingFunction).slice(0, 8000) : 'None';

    const assistantPrompt = `Workflow Mode: ${safeMode.toUpperCase()}
Target Programming Language: ${safeLanguage}
Target Device Classes (classify strictly by capabilities, NEVER hardcode manufacturers): ${JSON.stringify(safeDevices)}

Developer Function Description / Request:
${safePrompt}

Additional Requirements:
${safeAdditionalReq || 'None'}

Existing Code Input (if updating/converting/fixing):
${safeCodeInput || 'None'}

Existing Function Store Architecture Context (if updating/adding feature/generating adapters):
${existingContext}

Produce a complete, production-ready Akrmna Universal Function package following these strict rules:
1. Respect the requested Target Programming Language (${safeLanguage}) for Core Logic and Adapters (especially in CONVERT_LANGUAGE mode, convert cleanly to ${safeLanguage} while preserving all behavior).
2. If updating an existing function (REFACTOR, ADD_FEATURE, ADAPTERS, OPTIMIZE, BUGFIX), preserve all existing functionality, capability contracts, and compatible adapters while bumping the semantic version and documenting the changes in changelog.
3. Device Independence: Classify capabilities into the 4 Akrmna categories ONLY:
   - Input (Camera, Microphone, Sensor, Keyboard, Touch, GPS)
   - Processing (CPU, GPU, NPU)
   - Output (Display, Speaker, Motion, Projector)
   - Connectivity (Internet, Local Network, Bluetooth, Cable)
4. Separate Core Logic from Device Adapters cleanly (Core Logic remains shared and never imports vendor SDKs; separate Device Adapters map capability abstractions per device type like Phone, Computer, Robot, Smart Glasses, Drone, Vehicle).
5. Include Akrmna Operating Layer (AOL) Runtime compatibility (sandboxed execution, memory/timeout constraints, billing & usage telemetry reporting back to Function Store).
6. Include complete Function Store metadata and AI Orchestrator metadata so AOL and Akrmna AI can discover capabilities, select the matching adapter automatically, and track usage statistics.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: assistantPrompt,
      config: {
        systemInstruction:
          'You are the Akrmna Developer AI Assistant for the Akrmna Global Engineering Community (akrmna.com). Output complete, production-ready Universal Functions cleanly structured into all 10 required engineering sections.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            solutionArchitecture: { type: Type.STRING, description: 'Section 1: High-level device-independent architecture & Akrmna Runtime flow.' },
            databaseDesign: { type: Type.STRING, description: 'Section 2: Firestore / AOL state & schema design.' },
            apiDesign: { type: Type.STRING, description: 'Section 3: Endpoints, capability contracts, and RPC interfaces.' },
            sourceCode: {
              type: Type.OBJECT,
              description: 'Section 4: Production-ready Core Logic separated from Security Layer & Docs.',
              properties: {
                coreLogic: { type: Type.STRING },
                securityLayer: { type: Type.STRING },
                documentation: { type: Type.STRING },
                demoScript: { type: Type.STRING },
                usageExamples: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      snippet: { type: Type.STRING },
                    },
                    required: ['title', 'snippet'],
                  },
                },
              },
              required: ['coreLogic', 'securityLayer', 'documentation', 'demoScript', 'usageExamples'],
            },
            deviceAdapterStrategy: { type: Type.STRING, description: 'Section 5: How adapters decouple hardware from Core Logic.' },
            deviceAdapters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  deviceType: { type: Type.STRING },
                  requiredCapabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
                  code: { type: Type.STRING },
                },
                required: ['id', 'deviceType', 'requiredCapabilities', 'code'],
              },
            },
            securityNotes: { type: Type.STRING, description: 'Section 6: Security model, permission scoping, and audit notes.' },
            securityRules: { type: Type.ARRAY, items: { type: Type.STRING } },
            testingPlan: {
              type: Type.OBJECT,
              description: 'Section 7: Testing plan and concrete runnable test cases.',
              properties: {
                summary: { type: Type.STRING },
                testCases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      name: { type: Type.STRING },
                      inputSample: { type: Type.STRING },
                      expectedOutput: { type: Type.STRING },
                    },
                    required: ['id', 'name', 'inputSample', 'expectedOutput'],
                  },
                },
              },
              required: ['summary', 'testCases'],
            },
            optimizationNotes: { type: Type.STRING, description: 'Section 8: Latency, edge/NPU offloading, and memory optimization.' },
            functionStoreMetadata: {
              type: Type.OBJECT,
              description: 'Section 9: Complete Akrmna Function Store & Runtime Metadata.',
              properties: {
                functionName: { type: Type.STRING },
                shortDescription: { type: Type.STRING },
                longDescription: { type: Type.STRING },
                sector: { type: Type.STRING },
                version: { type: Type.STRING },
                changelog: { type: Type.STRING },
                dependencies: { type: Type.ARRAY, items: { type: Type.STRING } },
                supportedCapabilities: {
                  type: Type.OBJECT,
                  properties: {
                    input: { type: Type.ARRAY, items: { type: Type.STRING } },
                    processing: { type: Type.ARRAY, items: { type: Type.STRING } },
                    output: { type: Type.ARRAY, items: { type: Type.STRING } },
                    connectivity: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['input', 'processing', 'output', 'connectivity'],
                },
                flatCapabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
                supportedLanguages: { type: Type.ARRAY, items: { type: Type.STRING } },
                supportedRuntimeEnvironment: { type: Type.STRING },
                runtimeRequirements: {
                  type: Type.OBJECT,
                  properties: {
                    runtimeName: { type: Type.STRING },
                    sandboxed: { type: Type.BOOLEAN },
                    maxMemoryMb: { type: Type.INTEGER },
                    maxTimeoutMs: { type: Type.INTEGER },
                    billingMode: { type: Type.STRING },
                    monitoredMetrics: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['runtimeName', 'sandboxed', 'maxMemoryMb', 'maxTimeoutMs', 'billingMode', 'monitoredMetrics'],
                },
              },
              required: [
                'functionName',
                'shortDescription',
                'longDescription',
                'sector',
                'version',
                'changelog',
                'dependencies',
                'supportedCapabilities',
                'flatCapabilities',
                'supportedLanguages',
                'supportedRuntimeEnvironment',
                'runtimeRequirements',
              ],
            },
            orchestratorMetadata: {
              type: Type.OBJECT,
              description: 'AI Orchestrator Metadata for Akrmna Layer workflow composition.',
              properties: {
                purpose: { type: Type.STRING },
                inputs: { type: Type.ARRAY, items: { type: Type.STRING } },
                outputs: { type: Type.ARRAY, items: { type: Type.STRING } },
                requiredCapabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
                compatibleAdapters: { type: Type.ARRAY, items: { type: Type.STRING } },
                workflowRelationships: { type: Type.ARRAY, items: { type: Type.STRING } },
                automationPotential: { type: Type.STRING },
              },
              required: [
                'purpose',
                'inputs',
                'outputs',
                'requiredCapabilities',
                'compatibleAdapters',
                'workflowRelationships',
                'automationPotential',
              ],
            },
            scalabilityNotes: { type: Type.STRING, description: 'Section 10: Future scalability & federated edge considerations.' },
          },
          required: [
            'solutionArchitecture',
            'databaseDesign',
            'apiDesign',
            'sourceCode',
            'deviceAdapterStrategy',
            'deviceAdapters',
            'securityNotes',
            'securityRules',
            'testingPlan',
            'optimizationNotes',
            'functionStoreMetadata',
            'orchestratorMetadata',
            'scalabilityNotes',
          ],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const generated = JSON.parse(rawText) as {
      sourceCode?: { coreLogic?: string };
      deviceAdapters?: Array<{ id?: string; deviceType?: string; requiredCapabilities?: string[]; code?: string }>;
      securityRules?: string[];
    };

    const staticCheck = runStaticSecurityChecks(
      generated.sourceCode?.coreLogic || '',
      (generated.deviceAdapters || []).map((a) => a.code || ''),
      generated.securityRules || []
    );

    res.json({
      package: {
        ...generated,
        securityValidation: staticCheck,
      },
    });
  } catch (err) {
    console.error('Gemini developer assistant error:', err);
    res.status(500).json({
      error: getSafePublicError(err, 'Failed to generate Universal Function package.'),
    });
  }
});

function sanitizeHttpUrlServer(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function isYoutubeUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname.replace(/^www\./, '').toLowerCase();
    return host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be';
  } catch {
    return false;
  }
}

// Server-side Free Gemini Helium Physical Engineering Build Guide Generator (Interactions API + Google Search Grounding + Patent Check)
app.post('/api/engineering/ai-build-guide', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const {
      buildGoal = '',
      category = '',
      skillLevel = 'Intermediate',
      budgetKaram,
      karamToUsd,
      preferredRegion = '',
      existingPlatformPatents = [],
    } = req.body as {
      buildGoal?: string;
      category?: string;
      skillLevel?: string;
      budgetKaram?: number;
      karamToUsd?: number;
      preferredRegion?: string;
      existingPlatformPatents?: Array<{
        title?: string;
        description?: string;
        patentOwnerName?: string;
        patentOwnerUid?: string;
        patentOwnerUin?: string;
        patentNumberOrRef?: string;
        patentSummary?: string;
      }>;
    };

    if (typeof buildGoal !== 'string' || buildGoal.trim().length < 4) {
      res.status(400).json({ error: 'Please describe what physical project you want to build (at least 4 characters).' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets. Please configure GEMINI_API_KEY.',
      });
      return;
    }

    const safeGoal = buildGoal.trim().slice(0, 1500);
    const safeCat = typeof category === 'string' && category.trim() ? category.trim().slice(0, 100) : 'Mechanical & Prototyping';
    const safeSkill = typeof skillLevel === 'string' ? skillLevel.trim().slice(0, 60) : 'Intermediate';
    const safeRegion = typeof preferredRegion === 'string' ? preferredRegion.trim().slice(0, 120) : 'Global';
    const rawRate = Number(karamToUsd);
    const safeKaramToUsd =
      Number.isFinite(rawRate) && rawRate > 0 ? Math.min(1_000_000, Math.max(0.01, rawRate)) : 16;
    const budgetHint =
      typeof budgetKaram === 'number' && Number.isFinite(budgetKaram) && budgetKaram > 0
        ? `Target maximum BOM budget: ${Number(budgetKaram.toFixed(2))} Karam (equivalent to ~$${Number((budgetKaram * safeKaramToUsd).toFixed(2))} USD at the current Akrmna rate of 1 Karam = $${safeKaramToUsd} USD).`
        : `Provide realistic consumer/industrial component estimates in USD and convert them to Karam using the current Akrmna rate: 1 Karam = $${safeKaramToUsd} USD (estimatedCostKaram = estimatedCostUsd / ${safeKaramToUsd}).`;

    const safePlatformPatents = Array.isArray(existingPlatformPatents)
      ? existingPlatformPatents.slice(0, 30).map((p) => ({
          title: String(p?.title || '').slice(0, 140),
          description: String(p?.description || '').slice(0, 260),
          patentOwnerName: String(p?.patentOwnerName || '').slice(0, 120),
          patentOwnerUid: p?.patentOwnerUid ? String(p.patentOwnerUid).slice(0, 128) : undefined,
          patentOwnerUin: p?.patentOwnerUin ? String(p.patentOwnerUin).slice(0, 32) : undefined,
          patentNumberOrRef: p?.patentNumberOrRef ? String(p.patentNumberOrRef).slice(0, 80) : undefined,
          patentSummary: p?.patentSummary ? String(p.patentSummary).slice(0, 300) : undefined,
        }))
      : [];

    // Step 1: Google Search grounded research for real parts, stage costs, supplier links & YouTube tutorials
    // Bounded to 18s with low thinking_level so the endpoint never hangs past the HTTP gateway timeout.
    let groundedNotes = '';
    const groundedCitations: Array<{ url: string; title?: string }> = [];
    try {
      const searchPromise = ai.interactions.create({
        model: 'gemini-helium',
        input: `Research how to physically build: "${safeGoal}" (Category: ${safeCat}, Skill level: ${safeSkill}, Region: ${safeRegion}).
${budgetHint}

Break the build into 4 to 7 logical stages (e.g. Planning & Frame, Power & Electronics, Drive/Actuation, Assembly, Calibration & Safety Testing).
For EACH stage, find:
1. Realistic component & material costs in USD, plus Karam equivalent at 1 Karam = $${safeKaramToUsd} USD.
2. Actual supplier shopping pages or product category URLs (e.g. McMaster-Carr, DigiKey, Mouser, SparkFun, Adafruit, Amazon, Home Depot, AliExpress, RobotShop) for the parts in that stage.
3. The most relevant YouTube video tutorial (youtube.com/watch?v=... or youtu.be/...) covering that stage's core skill or assembly.

ALSO keep any patent review strictly internal to Akrmna — do NOT search or cite external patent offices (no USPTO, WIPO, EPO, SAIP, or Google Patents).`,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const timeoutPromise = new Promise<never>((_, reject) => {
        const timer = setTimeout(() => reject(new Error('Search grounding timed out')), 10_000);
        if (typeof timer.unref === 'function') timer.unref();
      });

      const researchInteraction = await Promise.race([searchPromise, timeoutPromise]);

      groundedNotes = (researchInteraction.output_text || '').slice(0, 8000);
      for (const step of researchInteraction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  groundedCitations.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }
    } catch (searchErr) {
      console.warn('Google Search grounding step skipped/fallback:', searchErr instanceof Error ? searchErr.message : searchErr);
    }

    const youtubeCitations = groundedCitations.filter((c) => isYoutubeUrl(c.url)).slice(0, 15);
    const shoppingCitations = groundedCitations.filter((c) => !isYoutubeUrl(c.url)).slice(0, 20);

    // Step 2: Structured JSON generation using Interactions API response_format
    const synthesisPrompt = `Design a complete, safe, practical multi-step Physical Engineering Build Guide for:
"${safeGoal}"

Category preference: ${safeCat}
Builder Skill Level: ${safeSkill}
Preferred Region: ${safeRegion}
${budgetHint}

${safePlatformPatents.length > 0 ? `Existing Internal Akrmna Patent Registry (CHECK STRICTLY ONLY AGAINST THESE RECORDS):\n${JSON.stringify(safePlatformPatents)}\n` : 'Existing Internal Akrmna Patent Registry is empty — no internal patents match yet.\n'}
${groundedNotes ? `Grounded Web Research (parts/tutorials only — ignore any external patents):\n${groundedNotes}\n` : ''}
${youtubeCitations.length ? `Verified Grounded YouTube URLs found:\n${JSON.stringify(youtubeCitations)}\n` : ''}
${shoppingCitations.length ? `Verified Grounded Supplier/Reference URLs found:\n${JSON.stringify(shoppingCitations)}\n` : ''}

Instructions:
- Output 4 to 7 chronological stages from foundation/parts procurement through final assembly, wiring/calibration, and safety testing.
- Include realistic numeric stage costs in BOTH estimatedCostUsd (real USD market cost) and estimatedCostKaram computed strictly from the current live Akrmna rate: 1 Karam = $${safeKaramToUsd} USD (estimatedCostKaram = estimatedCostUsd / ${safeKaramToUsd}, rounded to 2 decimals).
- Each step MUST include concrete measurements, tools, materials, safety warnings, 1 to 3 actionable shoppingLinks ({ label, url }) for that stage's parts/tools, and 1 most related youtubeUrl + youtubeTitle for that step.
- Only use grounded YouTube/shopping URLs from the research above or well-known direct supplier search/product URLs (never invent fake shortened or broken URLs).
- REQUIRED INTERNAL-ONLY AKRMNA PATENT ANALYSIS (patentInfo):
  - Check STRICTLY ONLY against the Existing Internal Akrmna Patent Registry list above. NEVER cite or check external registries (no SAIP, WIPO, USPTO, EPO, or Google Patents).
  - Under Akrmna platform rules:
    * If it clearly matches one of the internal Akrmna patents above: set isPatented=true, use that exact patentOwnerName and patentNumberOrRef, set royaltySharePct to 20, and state in patentSummary that the Akrmna patent owner holds a 20% share of project net profit.
    * If no internal Akrmna patent matches: set isPatented=false, set patentOwnerName to "Your Non-Exclusive 20% Profit-Share Record (Assigned on Save & Publish)", patentNumberOrRef to "AKRMNA-UNFILED", set royaltySharePct to 20, and state in patentSummary that no internal Akrmna patent matches and that Akrmna patents are NON-EXCLUSIVE profit-share records only (others can still build or commercialize it, sharing 20% of net profit with the owner).`;

    const jsonInteraction = await ai.interactions.create({
      model: 'gemini-helium',
      input: synthesisPrompt,
      system_instruction:
        'You are the Akrmna Senior Physical & Hardware Engineering Architect and IP/Patent Analyst. Produce accurate, safety-first, step-by-step physical build guides with realistic BOM stage costs, actionable shopping links, relevant YouTube tutorial videos, and explicit non-exclusive 20% profit-share patent analysis.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            projectName: { type: 'string', description: 'Concise engineering title for the physical build.' },
            category: { type: 'string', description: 'Physical engineering discipline category.' },
            summary: { type: 'string', description: '2-3 sentence technical overview of the build and performance specs.' },
            patentInfo: {
              type: 'object',
              properties: {
                isPatented: { type: 'boolean' },
                patentStatusLabel: { type: 'string' },
                patentOwnerName: { type: 'string' },
                patentNumberOrRef: { type: 'string' },
                patentSummary: { type: 'string' },
                royaltySharePct: { type: 'number' },
              },
              required: ['isPatented', 'patentStatusLabel', 'patentOwnerName', 'patentNumberOrRef', 'patentSummary', 'royaltySharePct'],
            },
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  stepNumber: { type: 'integer' },
                  title: { type: 'string' },
                  instructions: { type: 'string' },
                  estimatedCostUsd: { type: 'number' },
                  estimatedCostKaram: { type: 'number' },
                  measurements: { type: 'string' },
                  tools: { type: 'string' },
                  materials: { type: 'string' },
                  warnings: { type: 'string' },
                  shoppingLinks: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        url: { type: 'string' },
                      },
                      required: ['label', 'url'],
                    },
                  },
                  youtubeUrl: { type: 'string' },
                  youtubeTitle: { type: 'string' },
                },
                required: [
                  'stepNumber',
                  'title',
                  'instructions',
                  'estimatedCostUsd',
                  'estimatedCostKaram',
                  'measurements',
                  'tools',
                  'materials',
                  'warnings',
                  'shoppingLinks',
                  'youtubeUrl',
                  'youtubeTitle',
                ],
              },
            },
          },
          required: ['projectName', 'category', 'summary', 'patentInfo', 'steps'],
        },
      },
    });

    const rawText = (jsonInteraction.output_text ?? '{}')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    const parsed = JSON.parse(rawText || '{}') as {
      projectName?: string;
      category?: string;
      summary?: string;
      patentInfo?: {
        isPatented?: boolean;
        patentStatusLabel?: string;
        patentOwnerName?: string;
        patentNumberOrRef?: string;
        patentSummary?: string;
        royaltySharePct?: number;
      };
      steps?: Array<{
        stepNumber?: number;
        title?: string;
        instructions?: string;
        estimatedCostUsd?: number;
        estimatedCostKaram?: number;
        measurements?: string;
        tools?: string;
        materials?: string;
        warnings?: string;
        shoppingLinks?: Array<{ label?: string; url?: string }>;
        youtubeUrl?: string;
        youtubeTitle?: string;
      }>;
    };

    const projectTitle = (parsed.projectName || safeGoal).trim().slice(0, 140);
    const normalizedSteps = (parsed.steps || []).slice(0, 10).map((st, idx) => {
      const stepTitle = (st.title || `Stage ${idx + 1}`).trim();
      const rawUsd = Number(st.estimatedCostUsd);
      const rawKaram = Number(st.estimatedCostKaram);
      const costUsd =
        Number.isFinite(rawUsd) && rawUsd > 0
          ? Number(rawUsd.toFixed(2))
          : Number.isFinite(rawKaram) && rawKaram > 0
            ? Number((rawKaram * safeKaramToUsd).toFixed(2))
            : 0;
      const costKaram = Number((costUsd / safeKaramToUsd).toFixed(2));

      const cleanShop = (st.shoppingLinks || [])
        .map((lnk, li) => {
          const safeUrl = sanitizeHttpUrlServer(lnk?.url);
          if (!safeUrl) return null;
          return {
            label: (lnk?.label || `Shop Stage ${idx + 1} Parts #${li + 1}`).trim().slice(0, 80),
            url: safeUrl,
          };
        })
        .filter((x): x is { label: string; url: string } => Boolean(x));

      const fallbackQuery = `${st.materials || stepTitle} ${projectTitle}`.trim().slice(0, 120);
      const finalShoppingLinks =
        cleanShop.length > 0
          ? cleanShop
          : [
              {
                label: `Search Parts: ${(st.materials || stepTitle).slice(0, 36)}`,
                url: `https://www.amazon.com/s?k=${encodeURIComponent(fallbackQuery)}`,
              },
              {
                label: 'Compare Suppliers (Google Shopping)',
                url: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(fallbackQuery)}`,
              },
            ];

      const rawYt = sanitizeHttpUrlServer(st.youtubeUrl);
      const matchedGroundedYt = youtubeCitations[idx]?.url ? sanitizeHttpUrlServer(youtubeCitations[idx].url) : null;
      const validYt =
        rawYt && isYoutubeUrl(rawYt)
          ? rawYt
          : matchedGroundedYt && isYoutubeUrl(matchedGroundedYt)
            ? matchedGroundedYt
            : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${projectTitle} ${stepTitle} build tutorial`)}`;

      const ytTitle =
        (st.youtubeTitle || youtubeCitations[idx]?.title || `${stepTitle} — Related YouTube Video`).trim().slice(0, 160);

      return {
        id: `aiphys-step-${Date.now()}-${idx + 1}`,
        stepNumber: idx + 1,
        title: stepTitle,
        instructions: (st.instructions || '').trim(),
        estimatedCostUsd: costUsd,
        estimatedCostKaram: costKaram,
        measurements: (st.measurements || '').trim(),
        tools: (st.tools || '').trim(),
        materials: (st.materials || '').trim(),
        warnings: (st.warnings || '').trim(),
        shoppingLinks: finalShoppingLinks,
        youtubeUrl: validYt,
        youtubeTitle: ytTitle,
      };
    });

    const totalEstimatedCostUsd = Number(normalizedSteps.reduce((s, x) => s + x.estimatedCostUsd, 0).toFixed(2));
    const totalEstimatedCostKaram = Number(normalizedSteps.reduce((s, x) => s + x.estimatedCostKaram, 0).toFixed(2));

    const rawPatent = parsed.patentInfo || {};
    const matchedPlatform = safePlatformPatents.find(
      (p) =>
        (rawPatent.patentNumberOrRef && p.patentNumberOrRef && p.patentNumberOrRef.toLowerCase() === rawPatent.patentNumberOrRef.toLowerCase()) ||
        (rawPatent.patentOwnerName && p.patentOwnerName && p.patentOwnerName.length >= 3 && rawPatent.patentOwnerName.toLowerCase().includes(p.patentOwnerName.toLowerCase()))
    );
    const isPatented = Boolean(rawPatent.isPatented && matchedPlatform);

    const patentInfo = {
      isPatented,
      patentStatusLabel:
        (isPatented
          ? (rawPatent.patentStatusLabel || 'Non-Exclusive Profit-Share Match (20% of Net Profit)')
          : 'Clear — Eligible for Non-Exclusive 20% Profit-Share'
        ).trim().slice(0, 120),
      patentOwnerName:
        (isPatented
          ? (matchedPlatform?.patentOwnerName || rawPatent.patentOwnerName || 'Akrmna Patent Holder')
          : 'Your Non-Exclusive 20% Profit-Share (Assigned Upon Save & Publish)'
        ).trim().slice(0, 140),
      patentOwnerUid: isPatented ? matchedPlatform?.patentOwnerUid : undefined,
      patentOwnerUin: isPatented ? matchedPlatform?.patentOwnerUin : undefined,
      patentNumberOrRef:
        (isPatented
          ? (matchedPlatform?.patentNumberOrRef || rawPatent.patentNumberOrRef || 'AKRMNA-PAT-MATCH')
          : 'AKRMNA-NEW-PATENT'
        ).trim().slice(0, 80),
      patentSummary: (
        isPatented
          ? `Matched internal Akrmna record "${matchedPlatform?.title || ''}" held by ${matchedPlatform?.patentOwnerName || 'owner'}. Non-exclusive profit-share only: anyone may still build or sell it, and 20% of commercial net profit routes to the registered owner.`
          : 'Internal Akrmna patent check clear — no matching Akrmna record found. Saving and publishing registers this as a non-exclusive 20% profit-share record (not exclusive: anyone may still build or sell it, paying 20% of net profit to you).'
      ).trim(),
      royaltySharePct: 20,
      patentSource: isPatented ? 'creator_claimed' : 'unpatented',
      checkedAt: new Date().toISOString(),
    };

    res.json({
      guide: {
        projectName: projectTitle,
        category: (parsed.category || safeCat).trim(),
        summary: (parsed.summary || '').trim(),
        totalEstimatedCostUsd,
        totalEstimatedCostKaram,
        karamToUsd: safeKaramToUsd,
        patentInfo,
        steps: normalizedSteps,
        groundedSourcesCount: groundedCitations.length,
      },
    });
  } catch (err) {
    console.error('AI physical build guide error:', err);
    const rawMsg = err instanceof Error ? err.message : '';
    const errStatus =
      err && typeof err === 'object' && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    if (errStatus === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
      res.status(429).json({
        error: 'Google AI free-tier quota limit reached right now. Please wait a moment and try again, or check your key in Settings > Secrets.',
      });
      return;
    }
    if (errStatus === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)) {
      res.status(403).json({
        error: 'Google AI rejected the server API key. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    res.status(errStatus >= 400 && errStatus < 600 ? errStatus : 500).json({
      error: getSafePublicError(err, 'Failed to generate AI Physical Engineering build guide.'),
    });
  }
});

// Server-side Marketplace & Commercialization INTERNAL Akrmna Patent Checker (20% Net Profit Royalty Enforcement)
const STOP_WORDS_PATENT = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'your', 'using', 'based',
  'system', 'device', 'product', 'service', 'unit', 'high', 'low', 'smart', 'auto', 'new',
  'akrmna', 'version', 'kit', 'pack', 'set', 'plus', 'pro', 'mini', 'max', 'standard',
]);

function tokenizeForPatentMatch(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS_PATENT.has(w));
  return new Set(words);
}

function findInternalPatentMatches(
  title: string,
  description: string,
  platformPatents: Array<{
    title: string;
    description: string;
    patentOwnerName: string;
    patentOwnerUid?: string;
    patentOwnerUin?: string;
    patentNumberOrRef?: string;
    patentSummary?: string;
  }>
) {
  const qTokens = tokenizeForPatentMatch(`${title} ${description}`);
  const titleTokens = tokenizeForPatentMatch(title);
  if (qTokens.size === 0 || platformPatents.length === 0) return [];

  return platformPatents
    .map((p) => {
      const pTokens = tokenizeForPatentMatch(`${p.title} ${p.description} ${p.patentSummary || ''}`);
      const pTitleTokens = tokenizeForPatentMatch(p.title);
      let sharedAll = 0;
      let sharedTitle = 0;
      for (const tok of qTokens) if (pTokens.has(tok)) sharedAll++;
      for (const tok of titleTokens) if (pTitleTokens.has(tok)) sharedTitle++;
      const denom = Math.max(1, Math.min(qTokens.size, pTokens.size));
      const titleDenom = Math.max(1, Math.min(titleTokens.size, pTitleTokens.size));
      const score = (sharedAll / denom) * 0.55 + (sharedTitle / titleDenom) * 0.45;
      return { patent: p, sharedAll, sharedTitle, score };
    })
    .filter((m) => m.sharedTitle >= 2 || (m.sharedAll >= 3 && m.score >= 0.42))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

app.post('/api/marketplace/patent-check', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const {
      title = '',
      description = '',
      category = '',
      listingType = 'ProductSupply',
      sellerName = '',
      platformPatents = [],
    } = req.body as {
      title?: string;
      description?: string;
      category?: string;
      listingType?: string;
      sellerName?: string;
      platformPatents?: Array<{
        title?: string;
        description?: string;
        patentOwnerName?: string;
        patentOwnerUid?: string;
        patentOwnerUin?: string;
        patentNumberOrRef?: string;
        patentSummary?: string;
      }>;
    };

    if (typeof title !== 'string' || title.trim().length < 2) {
      res.status(400).json({ error: 'Provide a product or service title to check inside Akrmna.' });
      return;
    }

    const safeTitle = title.trim().slice(0, 180);
    const safeDesc = typeof description === 'string' ? description.trim().slice(0, 1200) : '';
    const safeCat = typeof category === 'string' ? category.trim().slice(0, 100) : 'General';
    const safeType = typeof listingType === 'string' ? listingType.trim().slice(0, 60) : 'ProductSupply';
    const safePlatformPatents = Array.isArray(platformPatents)
      ? platformPatents.slice(0, 80).map((p) => ({
          title: String(p?.title || '').slice(0, 140),
          description: String(p?.description || '').slice(0, 260),
          patentOwnerName: String(p?.patentOwnerName || '').slice(0, 120),
          patentOwnerUid: p?.patentOwnerUid ? String(p.patentOwnerUid).slice(0, 128) : undefined,
          patentOwnerUin: p?.patentOwnerUin ? String(p.patentOwnerUin).slice(0, 32) : undefined,
          patentNumberOrRef: p?.patentNumberOrRef ? String(p.patentNumberOrRef).slice(0, 80) : undefined,
          patentSummary: p?.patentSummary ? String(p.patentSummary).slice(0, 300) : undefined,
        }))
      : [];

    // Strictly internal comparison against Akrmna platform patents only (no external search!)
    const internalMatches = findInternalPatentMatches(safeTitle, safeDesc, safePlatformPatents);
    let bestMatch: {
      title: string;
      description: string;
      patentOwnerName: string;
      patentOwnerUid?: string;
      patentOwnerUin?: string;
      patentNumberOrRef?: string;
      patentSummary?: string;
    } | undefined = internalMatches[0]?.patent;
    let isPatented = Boolean(bestMatch && internalMatches[0].score >= 0.52);
    let patentSummary = bestMatch
      ? `Matched internal Akrmna record "${bestMatch.title}" owned by ${bestMatch.patentOwnerName}. Non-exclusive profit-share only: anyone may build or sell it, and 20% of net profit routes to the patent owner.`
      : `Automated internal Akrmna scan checked ${safePlatformPatents.length} internal record(s). No matching profit-share patent found (0% profit-share deduction).`;
    let patentStatusLabel = isPatented
      ? 'Non-Exclusive Profit-Share Match (20% of Net Profit)'
      : 'Clear Inside Akrmna — Non-Exclusive Policy';

    if (ai && safePlatformPatents.length > 0 && internalMatches.length > 0) {
      try {
        const analysisInteraction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: `Perform an INTERNAL-ONLY Akrmna Patent Registry comparison (NO external patents, NO web search):
Candidate Item Title: "${safeTitle}"
Category: "${safeCat}" (${safeType})
Seller: "${String(sellerName || '').slice(0, 120)}"
Description: "${safeDesc}"

Candidate Internal Akrmna Patents:
${JSON.stringify(internalMatches.map((m) => m.patent))}

Rules:
- Compare STRICTLY ONLY against the internal Akrmna patents above. Never cite USPTO, WIPO, EPO, SAIP, or Google Patents.
- Set isPatented=true ONLY if this candidate genuinely commercializes or replicates one of the listed internal Akrmna patents.
- If isPatented=true, copy the exact matched patentNumberOrRef and patentOwnerName.`,
          system_instruction:
            'You are the Akrmna Internal Patent Clearing Auditor. Compare strictly against internal Akrmna records only.',
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                isPatented: { type: 'boolean' },
                patentStatusLabel: { type: 'string' },
                patentOwnerName: { type: 'string' },
                patentNumberOrRef: { type: 'string' },
                patentSummary: { type: 'string' },
              },
              required: ['isPatented', 'patentStatusLabel', 'patentOwnerName', 'patentNumberOrRef', 'patentSummary'],
            },
          },
        });
        const parsed = JSON.parse((analysisInteraction.output_text ?? '{}').trim()) as {
          isPatented?: boolean;
          patentStatusLabel?: string;
          patentOwnerName?: string;
          patentNumberOrRef?: string;
          patentSummary?: string;
        };
        const aiMatched = safePlatformPatents.find(
          (p) =>
            (parsed.patentNumberOrRef && p.patentNumberOrRef && p.patentNumberOrRef.toLowerCase() === parsed.patentNumberOrRef.toLowerCase()) ||
            (parsed.patentStatusLabel && p.title && p.title.toLowerCase() === safeTitle.toLowerCase())
        );
        if (parsed.isPatented && (aiMatched || internalMatches[0])) {
          isPatented = true;
          bestMatch = aiMatched || internalMatches[0].patent;
          patentStatusLabel = (parsed.patentStatusLabel || 'Non-Exclusive Profit-Share Match (20% of Net Profit)').slice(0, 120);
          patentSummary = (parsed.patentSummary || patentSummary).slice(0, 600);
        } else if (!parsed.isPatented) {
          isPatented = false;
          bestMatch = undefined;
          patentStatusLabel = 'Clear Inside Akrmna — Non-Exclusive Policy';
          patentSummary = (parsed.patentSummary || `Automated internal Akrmna scan complete across ${safePlatformPatents.length} internal record(s). No matching non-exclusive profit-share patent found (0% deduction).`).slice(0, 600);
        }
      } catch {
        // Keep deterministic internal match result
      }
    }

    res.json({
      patentInfo: {
        isPatented,
        patentStatusLabel,
        patentOwnerName: isPatented
          ? (bestMatch?.patentOwnerName || 'Akrmna Patent Owner')
          : 'Unpatented Inside Akrmna',
        patentOwnerUid: isPatented ? bestMatch?.patentOwnerUid : undefined,
        patentOwnerUin: isPatented ? bestMatch?.patentOwnerUin : undefined,
        patentNumberOrRef: isPatented
          ? (bestMatch?.patentNumberOrRef || 'AKRMNA-PAT-MATCH')
          : 'AKRMNA-CLEAR',
        patentSummary,
        royaltySharePct: isPatented ? 20 : 0,
        patentSource: isPatented ? 'creator_claimed' : 'unpatented',
        checkedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('Internal Akrmna patent check error:', err);
    res.status(500).json({
      error: getSafePublicError(err, 'Failed to complete internal Akrmna patent check.'),
    });
  }
});

// Akrmna QA & Hands-On Services: AI Research / QA Auditing / Educational Assistant (strict guardrails enforced)
app.post('/api/qa/ai-assist', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const {
      mode = 'research',
      category = 'Materials',
      sourceNumber = '',
      entryName = '',
      fields = {},
      testingSummary = {},
      testimonies = [],
      catalogSources = [],
      userQuestion = '',
    } = req.body as {
      mode?: 'research' | 'qa_audit' | 'explain';
      category?: string;
      sourceNumber?: string;
      entryName?: string;
      fields?: Record<string, unknown>;
      testingSummary?: Record<string, unknown>;
      testimonies?: Array<{ authorType?: string; displayLabel?: string; statement?: string; verificationUrl?: string }>;
      catalogSources?: Array<{ sourceNumber?: string; category?: string; name?: string }>;
      userQuestion?: string;
    };

    if (!['research', 'qa_audit', 'explain'].includes(mode)) {
      res.status(400).json({ error: 'Invalid AI assist mode requested.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured in Settings > Secrets. Please configure GEMINI_API_KEY.',
      });
      return;
    }

    const safeCat = String(category || 'Materials').slice(0, 40);
    const safeSrc = String(sourceNumber || '').slice(0, 40);
    const safeName = String(entryName || 'Untitled Research Entry').slice(0, 180);
    const safeQuestion = typeof userQuestion === 'string' ? userQuestion.trim().slice(0, 800) : '';
    const safeFieldsJson = JSON.stringify(fields || {}).slice(0, 6000);
    const safeTestingJson = JSON.stringify(testingSummary || {}).slice(0, 3000);
    const safeTestimoniesJson = JSON.stringify((testimonies || []).slice(0, 12)).slice(0, 2500);
    const safeCatalogJson = JSON.stringify((catalogSources || []).slice(0, 30)).slice(0, 2500);

    const modeDirective =
      mode === 'research'
        ? 'Mode: RESEARCH ASSISTANCE. Review the category fields for missing scientific/technical/clinical details, terminology inconsistencies, and suggest ONLY verified matching Source Numbers from catalogSources above (do NOT invent any Source Number).'
        : mode === 'qa_audit'
          ? 'Mode: QUALITY ASSURANCE AUDIT. Audit whether Registered vs Successful/Failed/Inconclusive/Incomplete/Withdrawn counts reconcile, check if written conclusions contradict numerical data or testimonies, verify pre-registration transparency, and flag missing supporting proof. NEVER compute or invent replacement test results.'
          : 'Mode: EDUCATIONAL EXPLANATION. Translate technical/scientific concepts from the recorded fields into plain language for a student preparing to complete this research entry, include practical safety precautions, and provide 3 study review questions.';

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Evaluate this Akrmna Quality Assurance & Hands-On Services record:
Category: ${safeCat}
Source Number: ${safeSrc}
Entry Name: ${safeName}
${safeQuestion ? `User Question: ${safeQuestion}\n` : ''}
Recorded Category Fields:
${safeFieldsJson}

Recorded QA Testing Summary & Subject Metrics:
${safeTestingJson}

Recorded Testimonies:
${safeTestimoniesJson}

Existing Catalog Source Numbers (suggest ONLY from this list if relevant):
${safeCatalogJson}

${modeDirective}`,
      system_instruction: `You are the Akrmna Quality Assurance & Hands-On Research Assistant.
CRITICAL STRICT RESTRICTIONS (NEVER VIOLATE):
1. NEVER invent, fabricate, or hallucinate references, citations, testimonies, subject IDs, statistical outcomes, or verification contacts.
2. NEVER modify, overwrite, or inflate recorded test outcomes or recommend hiding Failed / Inconclusive / Withdrawn subjects.
3. For Healthcare entries, NEVER approve medical treatments, diagnose individuals, recommend unverified clinical interventions, or claim to replace qualified healthcare professionals or ethics reviewers.
4. State clearly whenever data is Not Tested or Insufficient Data; never report 0% when evaluated subjects equal zero.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            summary: { type: 'string' },
            findings: { type: 'array', items: { type: 'string' } },
            missingOrWeakFields: { type: 'array', items: { type: 'string' } },
            suggestedSourceNumbers: { type: 'array', items: { type: 'string' } },
            guardrailNotice: { type: 'string' },
          },
          required: ['headline', 'summary', 'findings', 'missingOrWeakFields', 'suggestedSourceNumbers', 'guardrailNotice'],
        },
      },
    });

    const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as {
      headline?: string;
      summary?: string;
      findings?: string[];
      missingOrWeakFields?: string[];
      suggestedSourceNumbers?: string[];
      guardrailNotice?: string;
    };

    const validCatalogNums = new Set(
      (catalogSources || []).map((c) => String(c?.sourceNumber || '').trim()).filter(Boolean)
    );

    res.json({
      assistance: {
        mode,
        headline: String(parsed.headline || `${safeName} — ${mode} guidance`).slice(0, 200),
        summary: String(parsed.summary || '').slice(0, 2500),
        findings: Array.isArray(parsed.findings) ? parsed.findings.slice(0, 10).map((s) => String(s).slice(0, 400)) : [],
        missingOrWeakFields: Array.isArray(parsed.missingOrWeakFields)
          ? parsed.missingOrWeakFields.slice(0, 12).map((s) => String(s).slice(0, 200))
          : [],
        suggestedSourceNumbers: Array.isArray(parsed.suggestedSourceNumbers)
          ? parsed.suggestedSourceNumbers.map((s) => String(s).trim()).filter((s) => validCatalogNums.has(s))
          : [],
        guardrailNotice:
          String(
            parsed.guardrailNotice ||
              'AI Advisory Only: Never substitutes for human reviewers, pre-registered evidence, or qualified healthcare oversight.'
          ).slice(0, 320),
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('QA AI assist error:', err);
    res.status(500).json({
      error: getSafePublicError(err, 'Failed to generate Quality Assurance AI assistance.'),
    });
  }
});

// Akrmna QA & Hands-On Services: STRICTLY INTERNAL Akrmna Patent & Originality Check
app.post('/api/qa/patent-check', requireFirebaseAuth, aiRateLimiter, async (req, res) => {
  try {
    const {
      sourceNumber = '',
      category = 'Engineering',
      name = '',
      summary = '',
      noveltyClaims = '',
      authorName = '',
      platformPatents = [],
    } = req.body as {
      sourceNumber?: string;
      category?: string;
      name?: string;
      summary?: string;
      noveltyClaims?: string;
      authorName?: string;
      platformPatents?: Array<{
        title?: string;
        description?: string;
        patentOwnerName?: string;
        patentOwnerUid?: string;
        patentOwnerUin?: string;
        patentNumberOrRef?: string;
        patentSummary?: string;
      }>;
    };

    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Provide an invention or entry title (at least 2 characters) to run an internal Akrmna patent check.' });
      return;
    }

    const safeName = name.trim().slice(0, 180);
    const safeCat = String(category || 'Engineering').slice(0, 40);
    const safeSrc = String(sourceNumber || '').slice(0, 40);
    const safeSummary = String(summary || safeName).slice(0, 2200);
    const safeClaims = String(noveltyClaims || '').slice(0, 1200);
    const safePlatformPatents = Array.isArray(platformPatents)
      ? platformPatents.slice(0, 80).map((p) => ({
          title: String(p?.title || '').slice(0, 140),
          description: String(p?.description || '').slice(0, 260),
          patentOwnerName: String(p?.patentOwnerName || '').slice(0, 120),
          patentOwnerUid: p?.patentOwnerUid ? String(p.patentOwnerUid).slice(0, 128) : undefined,
          patentOwnerUin: p?.patentOwnerUin ? String(p.patentOwnerUin).slice(0, 32) : undefined,
          patentNumberOrRef: p?.patentNumberOrRef ? String(p.patentNumberOrRef).slice(0, 80) : undefined,
          patentSummary: p?.patentSummary ? String(p.patentSummary).slice(0, 300) : undefined,
        }))
      : [];

    // Internal-only matching strictly against Akrmna platform records (no external registries)
    const internalMatches = findInternalPatentMatches(safeName, `${safeSummary} ${safeClaims}`, safePlatformPatents);

    let patentStatus:
      | 'Existing Invention'
      | 'Potentially Original'
      | 'Requires Examination'
      | 'Patent Application Submitted'
      | 'Patent Granted' =
      internalMatches.length > 0 && internalMatches[0].score >= 0.58
        ? 'Existing Invention'
        : internalMatches.length > 0
          ? 'Requires Examination'
          : 'Potentially Original';

    let isPatented = patentStatus === 'Existing Invention';
    let bestMatch = internalMatches[0]?.patent;
    let originalityAssessment =
      patentStatus === 'Existing Invention'
        ? `Matched existing internal Akrmna record "${bestMatch?.title}" (${bestMatch?.patentNumberOrRef || 'AKRMNA-REF'}) owned by ${bestMatch?.patentOwnerName}. Akrmna patents are NON-EXCLUSIVE profit-share records only: anyone may build, use, or sell it, and 20% of commercial net profit goes to the registered patent owner.`
        : patentStatus === 'Requires Examination'
          ? `Found ${internalMatches.length} partially similar internal Akrmna record(s) across ${safePlatformPatents.length} scanned entries. Patents are non-exclusive 20% profit-share records only; independent internal Akrmna Reviewer confirmation is recommended.`
          : `Automated internal Akrmna scan checked ${safePlatformPatents.length} internal record(s). No matching patent found — you may register this as a non-exclusive 20% profit-share record (not exclusive; others can still build or commercialize it).`;

    let similarInventions = internalMatches.map((m) => ({
      title: m.patent.title,
      referenceNumber: m.patent.patentNumberOrRef || 'AKRMNA-INTERNAL',
      ownerOrAssignee: m.patent.patentOwnerName || 'Akrmna Creator',
      sourceName: 'Internal Akrmna Patent Registry',
      comparisonNote: `Internal similarity match (${Math.round(m.score * 100)}% lexical overlap): ${m.patent.description.slice(0, 180)}`,
    }));

    if (ai && internalMatches.length > 0) {
      try {
        const evalInteraction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: `Perform a STRICTLY INTERNAL Akrmna Patent & Originality Examination (NO external registries, NO web search):
Source Number: ${safeSrc}
Category: ${safeCat}
Title: "${safeName}"
Inventor: "${String(authorName || '').slice(0, 120)}"
Technical Summary: "${safeSummary}"
${safeClaims ? `Claimed Novelty: "${safeClaims}"\n` : ''}
Matched Internal Akrmna Records:
${JSON.stringify(internalMatches.map((m) => m.patent))}

Rules:
1. Evaluate STRICTLY ONLY against the internal Akrmna records listed above. NEVER mention SAIP, WIPO, USPTO, EPO, or Google Patents.
2. Classify patentStatus as "Existing Invention", "Potentially Original", or "Requires Examination".
3. Set isPatented=true ONLY if it clearly duplicates an existing internal Akrmna patent above.`,
          system_instruction:
            'You are the Akrmna Internal Patent & Originality Examiner. Never cite or search external patent offices.',
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                patentStatus: {
                  type: 'string',
                  enum: ['Existing Invention', 'Potentially Original', 'Requires Examination'],
                },
                isPatented: { type: 'boolean' },
                patentOwnerName: { type: 'string' },
                patentNumberOrRef: { type: 'string' },
                originalityAssessment: { type: 'string' },
              },
              required: ['patentStatus', 'isPatented', 'patentOwnerName', 'patentNumberOrRef', 'originalityAssessment'],
            },
          },
        });
        const parsed = JSON.parse((evalInteraction.output_text ?? '{}').trim()) as {
          patentStatus?: 'Existing Invention' | 'Potentially Original' | 'Requires Examination';
          isPatented?: boolean;
          patentOwnerName?: string;
          patentNumberOrRef?: string;
          originalityAssessment?: string;
        };
        if (parsed.patentStatus) patentStatus = parsed.patentStatus;
        const aiMatched = safePlatformPatents.find(
          (p) =>
            parsed.patentNumberOrRef && p.patentNumberOrRef && p.patentNumberOrRef.toLowerCase() === parsed.patentNumberOrRef.toLowerCase()
        );
        if (parsed.isPatented && patentStatus === 'Existing Invention' && (aiMatched || internalMatches[0])) {
          isPatented = true;
          bestMatch = aiMatched || internalMatches[0].patent;
        } else if (patentStatus !== 'Existing Invention') {
          isPatented = false;
        }
        if (parsed.originalityAssessment) {
          originalityAssessment = parsed.originalityAssessment.slice(0, 1400);
        }
      } catch {
        // Keep deterministic internal result
      }
    }

    const supportingReferences = [
      {
        title: `Internal Akrmna Patent Registry Scan (${safePlatformPatents.length} internal record(s))`,
        source: 'Internal Akrmna Patent Registry',
      },
    ];

    res.json({
      patentInfo: {
        checkedAt: new Date().toISOString(),
        patentStatus,
        isPatented,
        patentStatusLabel: isPatented
          ? 'Non-Exclusive Profit-Share Match (20% of Net Profit)'
          : patentStatus === 'Requires Examination'
            ? 'Requires Review — Non-Exclusive Profit-Share Check'
            : 'Clear Inside Akrmna — Eligible for Non-Exclusive 20% Profit-Share',
        patentOwnerName: isPatented
          ? (bestMatch?.patentOwnerName || 'Akrmna Patent Holder')
          : (authorName || 'Submitted Creator (Unpatented Inside Akrmna)'),
        patentOwnerUid: isPatented ? bestMatch?.patentOwnerUid : undefined,
        patentOwnerUin: isPatented ? bestMatch?.patentOwnerUin : undefined,
        patentNumberOrRef: isPatented
          ? (bestMatch?.patentNumberOrRef || 'AKRMNA-PRIOR-ART')
          : 'AKRMNA-CLEAR',
        patentSummary: originalityAssessment.slice(0, 600),
        originalityAssessment,
        similarInventions,
        supportingReferences,
        saipSearchQueryUrl: '',
        saipChecked: true,
        royaltySharePct: isPatented ? 20 : 0,
        patentSource: isPatented ? 'creator_claimed' : 'unpatented',
      },
    });
  } catch (err) {
    console.error('Internal QA patent check error:', err);
    res.status(500).json({
      error: getSafePublicError(err, 'Failed to run internal Akrmna patent check for this research entry.'),
    });
  }
});

// Akrmna Bank Cross-Platform Widget JS SDK endpoint (Widget 1: PID Checkout Widget + Widget 2: PN Product Widget)
app.get('/api/widget/sdk.js', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || '';
  const serverOrigin = host ? `${proto}://${host}` : '';
  const safeDefaultOrigin = JSON.stringify(serverOrigin);

  res.type('application/javascript').send(`
(function (global) {
  var detectedOrigin = ${safeDefaultOrigin};
  try {
    if (document.currentScript && document.currentScript.src) {
      detectedOrigin = new URL(document.currentScript.src).origin;
    }
  } catch (e) {}

  function normalizeOrigin(raw) {
    try {
      var u = new URL(raw || detectedOrigin || global.location.origin);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
      return u.origin;
    } catch (e) {
      return '';
    }
  }

  function AkrmnaPayWidget(config) {
    this.config = config || {};
    this.origin = normalizeOrigin(this.config.origin || detectedOrigin);
    this.cart = [];
    this._checkoutButtons = [];
  }

  AkrmnaPayWidget.prototype._syncButtons = function () {
    var total = this.getCartTotal();
    var count = this.cart.reduce(function (s, it) { return s + Number(it.quantity || 1); }, 0);
    var pidLabel = this.config.pid ? ' (' + this.config.pid + ')' : '';
    this._checkoutButtons.forEach(function (btn) {
      if (count > 0) {
        btn.textContent = 'Akrmna Pay Checkout' + pidLabel + ' · ' + count + ' item(s) · ' + total.toFixed(2) + ' K';
      } else {
        var amount = Number(btn.getAttribute('data-default-amount') || 0);
        btn.textContent = amount > 0
          ? 'Pay ' + amount + ' Karam with Akrmna Pay' + pidLabel
          : 'Open Akrmna Pay Checkout' + pidLabel;
      }
    });
  };

  AkrmnaPayWidget.prototype.addProductToCheckout = function (item) {
    if (!item || !item.pn) return this.cart;
    var pn = String(item.pn).trim();
    var receiverUin = String(item.receiverUin || this.config.receiverUin || '').trim();
    var qty = Math.max(1, Math.min(10000, Math.floor(Number(item.quantity || 1))));
    var unitPriceKaram = Number(item.unitPriceKaram || 0);
    var productName = String(item.productName || item.name || pn).slice(0, 120);
    var existing = this.cart.find(function (c) {
      return c.pn === pn && c.receiverUin === receiverUin;
    });
    if (existing) {
      existing.quantity += qty;
    } else {
      this.cart.push({
        pn: pn,
        receiverUin: receiverUin,
        productName: productName,
        unitPriceKaram: unitPriceKaram,
        quantity: qty
      });
    }
    this._syncButtons();
    global.dispatchEvent(new CustomEvent('akrmna-cart-updated', { detail: { pid: this.config.pid || '', items: this.cart.slice() } }));
    return this.cart.slice();
  };

  AkrmnaPayWidget.prototype.removeProductFromCheckout = function (pn, receiverUin) {
    this.cart = this.cart.filter(function (c) {
      return !(c.pn === pn && (!receiverUin || c.receiverUin === receiverUin));
    });
    this._syncButtons();
    return this.cart.slice();
  };

  AkrmnaPayWidget.prototype.clearCart = function () {
    this.cart = [];
    this._syncButtons();
  };

  AkrmnaPayWidget.prototype.getCart = function () {
    return this.cart.slice();
  };

  AkrmnaPayWidget.prototype.getCartTotal = function () {
    return Number(this.cart.reduce(function (sum, it) {
      return sum + Number(it.unitPriceKaram || 0) * Number(it.quantity || 1);
    }, 0).toFixed(2));
  };

  // Widget 1: PID Checkout Widget
  AkrmnaPayWidget.prototype.renderButton = function (target) {
    var self = this;
    var container = typeof target === 'string' ? document.querySelector(target) : target;
    if (!container) return null;

    var amount = Number(this.config.amountKaram || 0);
    var pidLabel = this.config.pid ? ' (' + this.config.pid + ')' : '';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('data-default-amount', String(amount));
    btn.textContent = amount > 0
      ? 'Pay ' + amount + ' Karam with Akrmna Pay' + pidLabel
      : 'Open Akrmna Pay Checkout' + pidLabel;
    btn.style.cssText = [
      'display:inline-flex',
      'align-items:center',
      'justify-content:center',
      'gap:8px',
      'padding:11px 18px',
      'border-radius:10px',
      'border:1px solid #96722D',
      'background:linear-gradient(135deg,#D8B76F,#B89246)',
      'color:#1A1610',
      'font-family:system-ui,-apple-system,sans-serif',
      'font-weight:700',
      'font-size:14px',
      'cursor:pointer',
      'box-shadow:0 4px 14px rgba(150,114,45,0.28)'
    ].join(';');

    btn.addEventListener('click', function () {
      self.open(self.cart.length > 0 ? { items: self.cart.slice() } : undefined);
    });

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(btn);
    this._checkoutButtons.push(btn);
    this._syncButtons();
    return btn;
  };

  AkrmnaPayWidget.prototype.renderCheckoutWidget = AkrmnaPayWidget.prototype.renderButton;

  // Widget 2: PN Product Widget linked directly to the parent PID Checkout Widget
  AkrmnaPayWidget.prototype.renderProductWidget = function (target, productOpts) {
    var self = this;
    var container = typeof target === 'string' ? document.querySelector(target) : target;
    if (!container) return null;

    var opts = productOpts || {};
    var pid = String(opts.pid || this.config.pid || '').trim();
    var pn = String(opts.pn || this.config.pn || '').trim();
    var receiverUin = String(opts.receiverUin || this.config.receiverUin || '').trim();
    var productName = String(opts.productName || opts.name || ('Product ' + pn)).trim();
    var unitPriceKaram = Number(opts.unitPriceKaram || 0);
    var allowQuantity = opts.allowQuantity !== false;

    var card = document.createElement('div');
    card.style.cssText = [
      'max-width:340px',
      'padding:14px',
      'border-radius:14px',
      'border:1px solid #C5A059',
      'background:#FAF7F0',
      'color:#1A1610',
      'font-family:system-ui,-apple-system,sans-serif',
      'box-shadow:0 6px 20px rgba(26,22,16,0.08)'
    ].join(';');

    var meta = document.createElement('div');
    meta.style.cssText = 'font-size:11px;color:#7A5B1F;font-weight:700;margin-bottom:4px;';
    meta.textContent = (pid ? 'PID: ' + pid + ' · ' : '') + 'PN: ' + (pn || 'PN-1') + (receiverUin ? ' · ' + receiverUin : '');

    var titleEl = document.createElement('div');
    titleEl.style.cssText = 'font-size:15px;font-weight:700;margin-bottom:6px;';
    titleEl.textContent = productName;

    var priceEl = document.createElement('div');
    priceEl.style.cssText = 'font-size:14px;font-weight:700;color:#8A6826;margin-bottom:10px;';
    priceEl.textContent = unitPriceKaram > 0 ? unitPriceKaram.toFixed(2) + ' Karam / unit' : 'Verified PID Pricing';

    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;align-items:center;';

    var qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.min = '1';
    qtyInput.max = '999';
    qtyInput.value = '1';
    qtyInput.style.cssText = 'width:62px;padding:8px;border-radius:8px;border:1px solid #C5A059;font-size:13px;font-weight:700;';
    if (allowQuantity) row.appendChild(qtyInput);

    var addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.textContent = 'Add to PID Cart';
    addBtn.style.cssText = 'flex:1;padding:9px 10px;border-radius:8px;border:1px solid #96722D;background:#FFFFFF;color:#5A4B2E;font-size:12px;font-weight:700;cursor:pointer;';

    var buyBtn = document.createElement('button');
    buyBtn.type = 'button';
    buyBtn.textContent = 'Buy Now';
    buyBtn.style.cssText = 'flex:1;padding:9px 10px;border-radius:8px;border:1px solid #96722D;background:linear-gradient(135deg,#D8B76F,#B89246);color:#1A1610;font-size:12px;font-weight:700;cursor:pointer;';

    addBtn.addEventListener('click', function () {
      var qty = Math.max(1, Math.floor(Number(qtyInput.value || 1)));
      self.addProductToCheckout({
        pn: pn,
        receiverUin: receiverUin,
        productName: productName,
        unitPriceKaram: unitPriceKaram,
        quantity: qty
      });
      addBtn.textContent = 'Added (' + qty + ')';
      setTimeout(function () { addBtn.textContent = 'Add to PID Cart'; }, 1400);
    });

    buyBtn.addEventListener('click', function () {
      var qty = Math.max(1, Math.floor(Number(qtyInput.value || 1)));
      self.open({
        pid: pid,
        pn: pn,
        receiverUin: receiverUin,
        amountKaram: Number((unitPriceKaram * qty).toFixed(2)),
        reference: productName + ' (PN: ' + pn + ' x' + qty + ')',
        items: [{
          pn: pn,
          receiverUin: receiverUin,
          productName: productName,
          unitPriceKaram: unitPriceKaram,
          quantity: qty
        }]
      });
    });

    row.appendChild(addBtn);
    row.appendChild(buyBtn);
    card.appendChild(meta);
    card.appendChild(titleEl);
    card.appendChild(priceEl);
    card.appendChild(row);

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(card);
    return card;
  };

  AkrmnaPayWidget.prototype.open = function (overrides) {
    var opts = Object.assign({}, this.config, overrides || {});
    var akOrigin = normalizeOrigin(opts.origin || this.origin);
    var receiverUin = String(opts.receiverUin || '').trim();
    var pid = String(opts.pid || '').trim();
    var pn = String(opts.pn || '').trim();
    var optionType = String(opts.optionType || '').trim();
    var subscriptionPlanId = String(opts.subscriptionPlanId || '').trim();
    var amountKaram = Number(opts.amountKaram || 0);
    var reference = String(opts.reference || (pid ? 'Akrmna Pay (' + pid + ')' : 'External Integration')).slice(0, 200);
    var itemsList = Array.isArray(opts.items) ? opts.items : (this.cart.length > 0 ? this.cart : []);

    return new Promise(function (resolve) {
      var existing = document.getElementById('akrmna-pay-overlay');
      if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing);
      }

      var overlay = document.createElement('div');
      overlay.id = 'akrmna-pay-overlay';
      overlay.style.cssText = [
        'position:fixed',
        'inset:0',
        'z-index:2147483646',
        'background:rgba(15,12,8,0.72)',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'padding:16px'
      ].join(';');

      var frame = document.createElement('iframe');
      var params = new URLSearchParams({
        widgetCheckout: '1',
        receiverUin: receiverUin,
        amountKaram: String(amountKaram),
        reference: reference,
        origin: global.location.origin
      });
      if (pid) params.set('pid', pid);
      if (pn) params.set('pn', pn);
      if (optionType) params.set('optionType', optionType);
      if (subscriptionPlanId) params.set('subscriptionPlanId', subscriptionPlanId);
      if (itemsList.length > 0) {
        try {
          params.set('items', JSON.stringify(itemsList).slice(0, 2400));
        } catch (e) {}
      }

      frame.src = akOrigin + '/?' + params.toString();
      frame.title = 'Akrmna Pay Checkout';
      frame.allow = 'identity-credentials-get';
      frame.style.cssText = [
        'width:100%',
        'max-width:520px',
        'height:680px',
        'max-height:92vh',
        'border:1px solid #C5A059',
        'border-radius:16px',
        'background:#1A1610',
        'box-shadow:0 24px 60px rgba(0,0,0,0.45)'
      ].join(';');

      function cleanup() {
        global.removeEventListener('message', onMessage);
        if (overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }
      }

      function onMessage(event) {
        if (event.origin !== akOrigin || event.source !== frame.contentWindow) return;
        var msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'akrmna-payment-confirmed') {
          var detail = msg.detail || {};
          if (typeof opts.onConfirmed === 'function') {
            opts.onConfirmed(detail);
          }
          global.dispatchEvent(new CustomEvent('akrmna-payment-confirmed', { detail: detail }));
          cleanup();
          resolve(detail);
        } else if (msg.type === 'akrmna-payment-closed') {
          if (typeof opts.onCancel === 'function') {
            opts.onCancel();
          }
          cleanup();
          resolve({ ok: false, canceled: true });
        }
      }

      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) {
          if (typeof opts.onCancel === 'function') {
            opts.onCancel();
          }
          cleanup();
          resolve({ ok: false, canceled: true });
        }
      });

      global.addEventListener('message', onMessage);
      overlay.appendChild(frame);
      document.body.appendChild(overlay);
    });
  };

  AkrmnaPayWidget.prototype.pay = function (payload) {
    return this.open(payload);
  };

  AkrmnaPayWidget.prototype.renderCommunityLinkGenerator = function (container, options) {
    var el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return null;
    var opts = options || {};
    var qs = new URLSearchParams();
    qs.set('communityLinkGen', '1');
    if (opts.pid || this.pid) qs.set('pid', String(opts.pid || this.pid));
    if (opts.domain) qs.set('domain', String(opts.domain));
    qs.set('origin', global.location.origin);

    var frame = document.createElement('iframe');
    frame.src = this.appBaseUrl + '/?' + qs.toString();
    frame.title = 'Akrmna Pay Community Link Generator';
    frame.allow = 'clipboard-write; identity-credentials-get';
    frame.style.cssText = 'width:100%;max-width:680px;height:' + (opts.height || '680px') + ';border:1px solid #C5A059;border-radius:16px;background:#FAF7F0;';
    el.innerHTML = '';
    el.appendChild(frame);
    return frame;
  };

  AkrmnaPayWidget.prototype.openCommunityLinkGenerator = function (options) {
    var opts = options || {};
    var qs = new URLSearchParams();
    qs.set('communityLinkGen', '1');
    if (opts.pid || this.pid) qs.set('pid', String(opts.pid || this.pid));
    if (opts.domain) qs.set('domain', String(opts.domain));
    qs.set('origin', global.location.origin);

    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(15,12,8,0.68);display:flex;align-items:center;justify-content:center;padding:16px;';
    var frame = document.createElement('iframe');
    frame.src = this.appBaseUrl + '/?' + qs.toString();
    frame.title = 'Akrmna Pay Community Link Generator';
    frame.allow = 'clipboard-write; identity-credentials-get';
    frame.style.cssText = 'width:100%;max-width:680px;height:min(700px,92vh);border:1px solid #C5A059;border-radius:16px;background:#FAF7F0;box-shadow:0 24px 64px rgba(0,0,0,0.45);';
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    });
    overlay.appendChild(frame);
    document.body.appendChild(overlay);
    return overlay;
  };

  global.AkrmnaBankWidget = AkrmnaPayWidget;
})(typeof window !== 'undefined' ? window : globalThis);
  `);
});

const widgetIdempotencyCache = new Map<string, { expiresAt: number; response: Record<string, unknown> }>();

// Akrmna Bank Widget Authorization Receipt endpoint (verifies Firebase ID token; generates globally unique TID with idempotency)
app.post('/api/widget/pay', widgetRateLimiter, requireFirebaseAuth, (req: AuthedRequest, res) => {
  const {
    senderUin,
    receiverUin,
    amountKaram,
    reference,
    pid,
    optionType,
    idempotencyKey,
  } = req.body as {
    senderUin?: string;
    receiverUin?: string;
    amountKaram?: number;
    reference?: string;
    pid?: string;
    optionType?: string;
    idempotencyKey?: string;
  };
  const firebaseUser = req.firebaseUser!;
  const nowMs = Date.now();

  if (typeof idempotencyKey === 'string' && idempotencyKey.trim()) {
    const cacheKey = `${firebaseUser.uid}:${idempotencyKey.trim().slice(0, 120)}`;
    const existing = widgetIdempotencyCache.get(cacheKey);
    if (existing && existing.expiresAt > nowMs) {
      res.json(existing.response);
      return;
    }
  }

  if (
    typeof senderUin !== 'string' ||
    typeof receiverUin !== 'string' ||
    !senderUin.trim() ||
    !receiverUin.trim() ||
    senderUin.trim().length > 64 ||
    receiverUin.trim().length > 64 ||
    !/^[a-zA-Z0-9_-]+$/.test(senderUin.trim()) ||
    !/^[a-zA-Z0-9_, -]+$/.test(receiverUin.trim()) ||
    typeof amountKaram !== 'number' ||
    !Number.isFinite(amountKaram) ||
    amountKaram <= 0 ||
    amountKaram > 1_000_000
  ) {
    res.status(400).json({ ok: false, error: 'Invalid UIN format or Karam amount.' });
    return;
  }

  const cleanSenderUin = senderUin.trim();
  const cleanReceiverUin = receiverUin.trim();
  if (cleanSenderUin.toUpperCase() === cleanReceiverUin.toUpperCase()) {
    res.status(400).json({ ok: false, error: 'Cannot send an Akrmna Pay transaction to your own UIN.' });
    return;
  }

  const cleanAmount = Number(amountKaram.toFixed(2));
  const feeKaram = Number((cleanAmount * 0.01).toFixed(2));
  const totalKaram = Number((cleanAmount + feeKaram).toFixed(2));
  const safeRef = typeof reference === 'string' ? reference.trim().slice(0, 200) : 'Widget Payment';
  const safePid = typeof pid === 'string' && pid.trim() ? pid.trim().slice(0, 64) : undefined;
  const safeOption = typeof optionType === 'string' && /^Option[1-6]$/.test(optionType) ? optionType : 'Option4';
  const randSuffix = nodeCrypto.randomBytes(4).toString('hex').toUpperCase();
  const tid = `TID-${nowMs}-${randSuffix}`;

  const responsePayload = {
    ok: true,
    tid,
    confirmationId: tid,
    pid: safePid,
    optionType: safeOption,
    senderUid: firebaseUser.uid,
    senderUin: cleanSenderUin,
    receiverUin: cleanReceiverUin,
    amountKaram: cleanAmount,
    feeKaram,
    totalKaram,
    monthlyServiceFeeRate: 0.01,
    reference: safeRef,
    confirmedAt: new Date(nowMs).toISOString(),
  };

  if (typeof idempotencyKey === 'string' && idempotencyKey.trim()) {
    if (widgetIdempotencyCache.size > 500) {
      for (const [k, v] of widgetIdempotencyCache.entries()) {
        if (v.expiresAt <= nowMs) widgetIdempotencyCache.delete(k);
      }
    }
    const cacheKey = `${firebaseUser.uid}:${idempotencyKey.trim().slice(0, 120)}`;
    widgetIdempotencyCache.set(cacheKey, {
      expiresAt: nowMs + 5 * 60 * 1000,
      response: responsePayload,
    });
  }

  res.json(responsePayload);
});

// Temporary Room Recordings (1-week max retention after room ending, then permanently deleted from disk)
const ROOM_RECORDINGS_DIR = path.join(os.tmpdir(), 'akrmna-recordings');
const ROOM_RECORDING_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const ROOM_RECORDING_MAX_BYTES = 25 * 1024 * 1024;
const ROOM_RECORDING_TOTAL_CAP_BYTES = 200 * 1024 * 1024;
const SAFE_RECORDING_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

interface StoredRecordingMeta {
  recordingId: string;
  roomId: string;
  roomTitle: string;
  ownerUid: string;
  recordedByName: string;
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  fileName: string;
  createdAt: string;
  expiresAt: string;
  expiresAtMs: number;
}

function ensureRecordingsDir() {
  if (!fs.existsSync(ROOM_RECORDINGS_DIR)) {
    fs.mkdirSync(ROOM_RECORDINGS_DIR, { recursive: true });
  }
}

function getRecordingPaths(recordingId: string) {
  return {
    dataPath: path.join(ROOM_RECORDINGS_DIR, `${recordingId}.webm`),
    metaPath: path.join(ROOM_RECORDINGS_DIR, `${recordingId}.meta.json`),
  };
}

function deleteRecordingFiles(recordingId: string) {
  const { dataPath, metaPath } = getRecordingPaths(recordingId);
  try {
    if (fs.existsSync(dataPath)) fs.unlinkSync(dataPath);
  } catch {
    // ignore unlink race
  }
  try {
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
  } catch {
    // ignore unlink race
  }
}

function readRecordingMeta(recordingId: string): StoredRecordingMeta | null {
  const { metaPath } = getRecordingPaths(recordingId);
  if (!fs.existsSync(metaPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8')) as StoredRecordingMeta;
  } catch {
    return null;
  }
}

function purgeExpiredRoomRecordings(): { deletedCount: number; totalBytesUsed: number } {
  ensureRecordingsDir();
  const now = Date.now();
  let deletedCount = 0;
  let totalBytesUsed = 0;
  const entries = fs.readdirSync(ROOM_RECORDINGS_DIR);
  const seenMetaIds = new Set<string>();

  for (const name of entries) {
    if (!name.endsWith('.meta.json')) continue;
    const recordingId = name.slice(0, -'.meta.json'.length);
    if (!SAFE_RECORDING_ID_RE.test(recordingId)) continue;
    seenMetaIds.add(recordingId);
    const meta = readRecordingMeta(recordingId);
    const { dataPath } = getRecordingPaths(recordingId);
    if (!meta || !Number.isFinite(meta.expiresAtMs) || meta.expiresAtMs <= now || !fs.existsSync(dataPath)) {
      deleteRecordingFiles(recordingId);
      deletedCount += 1;
    } else {
      try {
        totalBytesUsed += fs.statSync(dataPath).size;
      } catch {
        // ignore
      }
    }
  }

  // Clean up orphan .webm files without metadata
  for (const name of entries) {
    if (!name.endsWith('.webm')) continue;
    const recordingId = name.slice(0, -'.webm'.length);
    if (!seenMetaIds.has(recordingId)) {
      deleteRecordingFiles(recordingId);
      deletedCount += 1;
    }
  }

  return { deletedCount, totalBytesUsed };
}

// Run cleanup immediately on boot and every 15 minutes
try {
  purgeExpiredRoomRecordings();
} catch (err) {
  console.warn('Initial room recordings cleanup warning:', err);
}
const recordingCleanupInterval = setInterval(() => {
  try {
    purgeExpiredRoomRecordings();
  } catch {
    // ignore background cleanup error
  }
}, 15 * 60 * 1000);
if (typeof recordingCleanupInterval.unref === 'function') {
  recordingCleanupInterval.unref();
}

app.get('/api/rooms/:roomId/recordings', requireFirebaseAuth, (req: AuthedRequest, res) => {
  const roomId = String(req.params.roomId || '').trim();
  if (!SAFE_RECORDING_ID_RE.test(roomId)) {
    res.status(400).json({ error: 'Invalid room ID.' });
    return;
  }
  purgeExpiredRoomRecordings();
  ensureRecordingsDir();
  const list: StoredRecordingMeta[] = [];
  for (const name of fs.readdirSync(ROOM_RECORDINGS_DIR)) {
    if (!name.endsWith('.meta.json')) continue;
    const recordingId = name.slice(0, -'.meta.json'.length);
    if (!SAFE_RECORDING_ID_RE.test(recordingId)) continue;
    const meta = readRecordingMeta(recordingId);
    if (meta && meta.roomId === roomId && meta.expiresAtMs > Date.now()) {
      list.push(meta);
    }
  }
  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ recordings: list });
});

app.post(
  '/api/rooms/:roomId/recordings',
  requireFirebaseAuth,
  widgetRateLimiter,
  express.raw({ type: ['video/webm', 'application/octet-stream', 'video/*'], limit: '25mb' }),
  (req: AuthedRequest, res) => {
    const roomId = String(req.params.roomId || '').trim();
    if (!SAFE_RECORDING_ID_RE.test(roomId)) {
      res.status(400).json({ error: 'Invalid room ID.' });
      return;
    }
    const body = req.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      res.status(400).json({ error: 'Empty recording payload.' });
      return;
    }
    if (body.length > ROOM_RECORDING_MAX_BYTES) {
      res.status(413).json({ error: 'Recording exceeds the 25 MB temporary storage limit.' });
      return;
    }
    const { totalBytesUsed } = purgeExpiredRoomRecordings();
    if (totalBytesUsed + body.length > ROOM_RECORDING_TOTAL_CAP_BYTES) {
      res.status(507).json({
        error: 'Temporary recording storage is currently full. Download recordings locally or delete old ones.',
      });
      return;
    }

    const user = req.firebaseUser!;
    const recordingId = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nowMs = Date.now();
    const rawExpiresMs = Number(req.headers['x-expires-at-ms'] || 0);
    const maxAllowedExpiresMs = nowMs + ROOM_RECORDING_RETENTION_MS;
    const expiresAtMs =
      Number.isFinite(rawExpiresMs) && rawExpiresMs > nowMs
        ? Math.min(rawExpiresMs, maxAllowedExpiresMs)
        : maxAllowedExpiresMs;

    const roomTitleHeader = decodeURIComponent(String(req.headers['x-room-title'] || 'Room Session')).slice(0, 120);
    const recorderNameHeader = decodeURIComponent(String(req.headers['x-recorder-name'] || user.name || 'Member')).slice(0, 80);
    const durationSec = Math.max(0, Math.min(86400, Number(req.headers['x-duration-sec'] || 0) || 0));
    const safeFileTitle = roomTitleHeader.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'room-session';
    const mimeType = String(req.headers['content-type'] || 'video/webm').split(';')[0].trim() || 'video/webm';

    const meta: StoredRecordingMeta = {
      recordingId,
      roomId,
      roomTitle: roomTitleHeader,
      ownerUid: user.uid,
      recordedByName: recorderNameHeader,
      durationSec,
      sizeBytes: body.length,
      mimeType,
      fileName: `${safeFileTitle}-${recordingId.slice(-6)}.webm`,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      expiresAtMs,
    };

    try {
      ensureRecordingsDir();
      const { dataPath, metaPath } = getRecordingPaths(recordingId);
      fs.writeFileSync(dataPath, body);
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
      res.status(201).json({ recording: meta });
    } catch (err) {
      deleteRecordingFiles(recordingId);
      console.error('Failed to persist temp room recording:', err);
      res.status(500).json({ error: 'Could not save temporary room recording on the server.' });
    }
  }
);

app.get('/api/rooms/:roomId/recordings/:recordingId/download', requireFirebaseAuth, (req: AuthedRequest, res) => {
  const roomId = String(req.params.roomId || '').trim();
  const recordingId = String(req.params.recordingId || '').trim();
  if (!SAFE_RECORDING_ID_RE.test(roomId) || !SAFE_RECORDING_ID_RE.test(recordingId)) {
    res.status(400).json({ error: 'Invalid room or recording ID.' });
    return;
  }
  purgeExpiredRoomRecordings();
  const meta = readRecordingMeta(recordingId);
  const { dataPath } = getRecordingPaths(recordingId);
  if (!meta || meta.roomId !== roomId || meta.expiresAtMs <= Date.now() || !fs.existsSync(dataPath)) {
    deleteRecordingFiles(recordingId);
    res.status(410).json({ error: 'This recording has expired and was permanently deleted from the server.' });
    return;
  }
  res.setHeader('Content-Type', meta.mimeType || 'video/webm');
  res.setHeader('Content-Disposition', `attachment; filename="${meta.fileName.replace(/"/g, '')}"`);
  res.setHeader('Content-Length', String(meta.sizeBytes));
  fs.createReadStream(dataPath).pipe(res);
});

app.post('/api/rooms/:roomId/recordings/sync-expiry', requireFirebaseAuth, (req: AuthedRequest, res) => {
  const roomId = String(req.params.roomId || '').trim();
  if (!SAFE_RECORDING_ID_RE.test(roomId)) {
    res.status(400).json({ error: 'Invalid room ID.' });
    return;
  }
  const { expiresAtMs } = req.body as { expiresAtMs?: number };
  if (typeof expiresAtMs !== 'number' || !Number.isFinite(expiresAtMs)) {
    res.status(400).json({ error: 'Invalid expiresAtMs value.' });
    return;
  }
  const maxMs = Date.now() + ROOM_RECORDING_RETENTION_MS;
  const clampedMs = Math.min(expiresAtMs, maxMs);
  ensureRecordingsDir();
  let updatedCount = 0;
  for (const name of fs.readdirSync(ROOM_RECORDINGS_DIR)) {
    if (!name.endsWith('.meta.json')) continue;
    const recordingId = name.slice(0, -'.meta.json'.length);
    if (!SAFE_RECORDING_ID_RE.test(recordingId)) continue;
    const meta = readRecordingMeta(recordingId);
    if (!meta || meta.roomId !== roomId) continue;
    if (clampedMs <= Date.now()) {
      deleteRecordingFiles(recordingId);
      updatedCount += 1;
    } else if (clampedMs < meta.expiresAtMs) {
      meta.expiresAtMs = clampedMs;
      meta.expiresAt = new Date(clampedMs).toISOString();
      fs.writeFileSync(getRecordingPaths(recordingId).metaPath, JSON.stringify(meta, null, 2), 'utf8');
      updatedCount += 1;
    }
  }
  res.json({ ok: true, updatedCount });
});

app.delete('/api/rooms/:roomId/recordings/:recordingId', requireFirebaseAuth, (req: AuthedRequest, res) => {
  const roomId = String(req.params.roomId || '').trim();
  const recordingId = String(req.params.recordingId || '').trim();
  if (!SAFE_RECORDING_ID_RE.test(roomId) || !SAFE_RECORDING_ID_RE.test(recordingId)) {
    res.status(400).json({ error: 'Invalid room or recording ID.' });
    return;
  }
  const user = req.firebaseUser!;
  const meta = readRecordingMeta(recordingId);
  if (!meta || meta.roomId !== roomId) {
    res.json({ ok: true, deleted: false });
    return;
  }
  const isAdmin = (user.email || '').toLowerCase() === PRIMARY_ADMIN_EMAIL;
  if (meta.ownerUid !== user.uid && !isAdmin) {
    res.status(403).json({ error: 'Only the recording owner or admin can delete this recording.' });
    return;
  }
  deleteRecordingFiles(recordingId);
  res.json({ ok: true, deleted: true });
});

app.delete('/api/rooms/:roomId/recordings', requireFirebaseAuth, (req: AuthedRequest, res) => {
  const roomId = String(req.params.roomId || '').trim();
  if (!SAFE_RECORDING_ID_RE.test(roomId)) {
    res.status(400).json({ error: 'Invalid room ID.' });
    return;
  }
  const user = req.firebaseUser!;
  const isAdmin = (user.email || '').toLowerCase() === PRIMARY_ADMIN_EMAIL;
  ensureRecordingsDir();
  let deletedCount = 0;
  for (const name of fs.readdirSync(ROOM_RECORDINGS_DIR)) {
    if (!name.endsWith('.meta.json')) continue;
    const recordingId = name.slice(0, -'.meta.json'.length);
    if (!SAFE_RECORDING_ID_RE.test(recordingId)) continue;
    const meta = readRecordingMeta(recordingId);
    if (!meta || meta.roomId !== roomId) continue;
    if (isAdmin || meta.ownerUid === user.uid || meta.expiresAtMs <= Date.now()) {
      deleteRecordingFiles(recordingId);
      deletedCount += 1;
    }
  }
  res.json({ ok: true, deletedCount });
});

interface RoomPeer {
  peerId: string;
  displayName: string;
  uin: string;
  roomId: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  ws: WebSocket;
  isAlive: boolean;
}

function sanitizeShortToken(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t\0<>]/g, '').trim().slice(0, maxLen);
}

function sendWsJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore send errors on closing sockets
    }
  }
}

function attachRoomSignalingServer(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const rooms = new Map<string, Map<string, RoomPeer>>();

  const removePeer = (peer: RoomPeer | null) => {
    if (!peer) return;
    const room = rooms.get(peer.roomId);
    if (!room) return;
    if (room.get(peer.peerId)?.ws === peer.ws) {
      room.delete(peer.peerId);
      room.forEach((other) => {
        sendWsJson(other.ws, { type: 'room:peer-left', roomId: peer.roomId, peerId: peer.peerId });
      });
      if (room.size === 0) {
        rooms.delete(peer.roomId);
      }
    }
  };

  server.on('upgrade', (request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (parsed.pathname !== '/ws/rooms') {
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let activePeer: RoomPeer | null = null;
    (ws as WebSocket & { isAlive?: boolean }).isAlive = true;

    ws.on('pong', () => {
      if (activePeer) activePeer.isAlive = true;
      (ws as WebSocket & { isAlive?: boolean }).isAlive = true;
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'room:join') {
        const roomId = sanitizeShortToken(msg.roomId, 80);
        const peerId = sanitizeShortToken(msg.peerId, 80);
        const displayName = sanitizeShortToken(msg.displayName, 60) || 'Member';
        const uin = sanitizeShortToken(msg.uin, 32) || '';
        const audioEnabled = Boolean(msg.audioEnabled);
        const videoEnabled = Boolean(msg.videoEnabled);
        if (!roomId || !peerId) return;

        if (activePeer) {
          removePeer(activePeer);
          activePeer = null;
        }

        let room = rooms.get(roomId);
        if (!room) {
          room = new Map();
          rooms.set(roomId, room);
        }
        if (room.size >= 50 && !room.has(peerId)) {
          sendWsJson(ws, { type: 'room:error', error: 'Room has reached maximum capacity (50 participants).' });
          return;
        }

        const existingPeers = Array.from(room.values())
          .filter((p) => p.peerId !== peerId)
          .map((p) => ({
            peerId: p.peerId,
            displayName: p.displayName,
            uin: p.uin,
            audioEnabled: p.audioEnabled,
            videoEnabled: p.videoEnabled,
          }));

        const nextPeer: RoomPeer = {
          peerId,
          displayName,
          uin,
          roomId,
          audioEnabled,
          videoEnabled,
          ws,
          isAlive: true,
        };
        activePeer = nextPeer;
        room.set(peerId, nextPeer);

        sendWsJson(ws, { type: 'room:peers', roomId, peers: existingPeers });
        room.forEach((other) => {
          if (other.peerId === peerId) return;
          sendWsJson(other.ws, {
            type: 'room:peer-joined',
            roomId,
            peer: {
              peerId: nextPeer.peerId,
              displayName: nextPeer.displayName,
              uin: nextPeer.uin,
              audioEnabled: nextPeer.audioEnabled,
              videoEnabled: nextPeer.videoEnabled,
            },
          });
        });
        return;
      }

      if (!activePeer) return;
      const room = rooms.get(activePeer.roomId);
      if (!room) return;

      if (type === 'room:leave') {
        removePeer(activePeer);
        activePeer = null;
        return;
      }

      if (type === 'room:media-state') {
        activePeer.audioEnabled = Boolean(msg.audioEnabled);
        activePeer.videoEnabled = Boolean(msg.videoEnabled);
        room.forEach((other) => {
          if (other.peerId === activePeer?.peerId) return;
          sendWsJson(other.ws, {
            type: 'room:peer-state',
            roomId: activePeer?.roomId,
            peerId: activePeer?.peerId,
            audioEnabled: activePeer?.audioEnabled,
            videoEnabled: activePeer?.videoEnabled,
          });
        });
        return;
      }

      if (type === 'webrtc:offer' || type === 'webrtc:answer' || type === 'webrtc:ice-candidate') {
        const targetPeerId = sanitizeShortToken(msg.targetPeerId, 80);
        if (!targetPeerId) return;
        const target = room.get(targetPeerId);
        if (!target) return;
        sendWsJson(target.ws, {
          type,
          roomId: activePeer.roomId,
          fromPeerId: activePeer.peerId,
          sdp: msg.sdp,
          candidate: msg.candidate,
        });
      }
    });

    ws.on('close', () => {
      removePeer(activePeer);
      activePeer = null;
    });

    ws.on('error', () => {
      removePeer(activePeer);
      activePeer = null;
    });
  });

  const keepaliveInterval = setInterval(() => {
    wss.clients.forEach((client) => {
      const c = client as WebSocket & { isAlive?: boolean };
      if (c.isAlive === false) {
        c.terminate();
        return;
      }
      c.isAlive = false;
      try {
        c.ping();
      } catch {
        c.terminate();
      }
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(keepaliveInterval);
  });
}

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachRoomSignalingServer(server);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Akrmna server running on http://0.0.0.0:${PORT} (WebRTC WS on /ws/rooms)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
