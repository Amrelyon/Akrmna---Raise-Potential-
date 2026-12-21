import express from 'express';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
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

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '1mb' }));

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

// Akrmna Bank Cross-Platform Widget JS SDK endpoint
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
  }

  AkrmnaPayWidget.prototype.renderButton = function (target) {
    var self = this;
    var container = typeof target === 'string' ? document.querySelector(target) : target;
    if (!container) return null;

    var amount = Number(this.config.amountKaram || 0);
    var label = amount > 0
      ? 'Pay ' + amount + ' Karam with Akrmna'
      : 'Pay with Akrmna';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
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
      self.open();
    });

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    container.appendChild(btn);
    return btn;
  };

  AkrmnaPayWidget.prototype.open = function (overrides) {
    var self = this;
    var opts = Object.assign({}, this.config, overrides || {});
    var akOrigin = normalizeOrigin(opts.origin || this.origin);
    var receiverUin = String(opts.receiverUin || '').trim();
    var amountKaram = Number(opts.amountKaram || 0);
    var reference = String(opts.reference || 'External Integration').slice(0, 200);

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
      frame.src = akOrigin + '/?' + params.toString();
      frame.title = 'Akrmna Pay Checkout';
      frame.allow = 'identity-credentials-get';
      frame.style.cssText = [
        'width:100%',
        'max-width:460px',
        'height:640px',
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

  global.AkrmnaBankWidget = AkrmnaPayWidget;
})(typeof window !== 'undefined' ? window : globalThis);
  `);
});

// Akrmna Bank Widget Authorization Receipt endpoint (verifies Firebase ID token; no Admin IAM required)
app.post('/api/widget/pay', widgetRateLimiter, requireFirebaseAuth, (req: AuthedRequest, res) => {
  const { senderUin, receiverUin, amountKaram, reference } = req.body as {
    senderUin?: string;
    receiverUin?: string;
    amountKaram?: number;
    reference?: string;
  };
  const firebaseUser = req.firebaseUser!;
  if (
    typeof senderUin !== 'string' ||
    typeof receiverUin !== 'string' ||
    !senderUin.trim() ||
    !receiverUin.trim() ||
    senderUin.trim().length > 64 ||
    receiverUin.trim().length > 64 ||
    !/^[a-zA-Z0-9_-]+$/.test(senderUin.trim()) ||
    !/^[a-zA-Z0-9_-]+$/.test(receiverUin.trim()) ||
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

  res.json({
    ok: true,
    confirmationId: `AKR-${Date.now()}-${firebaseUser.uid.slice(0, 6).toUpperCase()}`,
    senderUid: firebaseUser.uid,
    senderUin: cleanSenderUin,
    receiverUin: cleanReceiverUin,
    amountKaram: cleanAmount,
    feeKaram,
    totalKaram,
    monthlyServiceFeeRate: 0.01,
    reference: safeRef,
    confirmedAt: new Date().toISOString(),
  });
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
