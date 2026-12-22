import nodemailer from "nodemailer";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_SMTP_HOST = "smtp.gmail.com";
const DEFAULT_SMTP_PORT = 587;

function stripWrappingQuotes(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function reloadEnv() {
  const candidates = [
    path.resolve(__dirname, "..", ".env"),
    path.resolve(process.cwd(), ".env")
  ];
  const seen = new Set();
  for (const envPath of candidates) {
    if (seen.has(envPath)) continue;
    seen.add(envPath);
    if (!fs.existsSync(envPath)) continue;
    try {
      const content = fs.readFileSync(envPath, "utf8");
      const parsed = dotenv.parse(content);
      for (const [key, value] of Object.entries(parsed)) {
        const cleaned = stripWrappingQuotes(value);
        if (cleaned.length > 0 && (!process.env[key] || !String(process.env[key]).trim())) {
          process.env[key] = cleaned;
        } else if (cleaned.length > 0 && key.startsWith("SMTP_")) {
          process.env[key] = cleaned;
        }
      }
      return;
    } catch (e) {
      console.warn("[PIXORA EMAIL SERVICE] Warning reading .env file:", e?.message || e);
    }
  }
  dotenv.config();
}

function resolveSmtpConfig(customConfig) {
  reloadEnv();
  const host = stripWrappingQuotes(customConfig?.host || process.env.SMTP_HOST || DEFAULT_SMTP_HOST) || DEFAULT_SMTP_HOST;
  const rawPort = customConfig?.port !== void 0 ? String(customConfig.port) : process.env.SMTP_PORT;
  const parsedPort = rawPort ? parseInt(stripWrappingQuotes(rawPort), 10) : DEFAULT_SMTP_PORT;
  const port = !isNaN(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_SMTP_PORT;
  const user = stripWrappingQuotes(customConfig?.user || process.env.SMTP_USER || "");
  const rawPass = stripWrappingQuotes(customConfig?.pass || process.env.SMTP_PASS || "");
  const pass = rawPass.replace(/\s+/g, "");
  const from = stripWrappingQuotes(customConfig?.from || process.env.SMTP_FROM || user);
  return { host, port, user, pass, from };
}

function createSmtpTransporter({ host, port, user, pass }) {
  const useSsl = port === 465;
  return nodemailer.createTransport({
    host,
    port,
    secure: useSsl,
    requireTLS: port === 587,
    family: 4,
    auth: {
      user,
      pass
    },
    tls: {
      rejectUnauthorized: false,
      servername: host
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 25000
  });
}

function getTransporter() {
  const config = resolveSmtpConfig();
  const missing = [];
  if (!config.user) missing.push("SMTP_USER");
  if (!config.pass) missing.push("SMTP_PASS");
  if (missing.length > 0) {
    console.error(`[PIXORA EMAIL SERVICE] SMTP credentials missing: ${missing.join(", ")}`);
    return null;
  }
  return createSmtpTransporter(config);
}

function classifySmtpError(err) {
  const code = String(err?.code || "").toUpperCase();
  const responseCode = Number(err?.responseCode || 0);
  const msg = String(err?.message || "").toLowerCase();

  if (code === "EAUTH" || responseCode === 535 || responseCode === 534 || msg.includes("invalid login") || msg.includes("username and password not accepted") || msg.includes("badcredentials")) {
    return {
      reason: "auth_failed",
      userMessage: "Email service authentication failed. Please check the Gmail App Password configuration.",
      retryable: false,
      trySslFallback: false
    };
  }
  if (code === "EENVELOPE" || responseCode === 550 || responseCode === 553 || msg.includes("no recipients") || msg.includes("invalid recipient") || msg.includes("address rejected")) {
    return {
      reason: "invalid_recipient",
      userMessage: "We could not deliver to that email address. Please check it and try again.",
      retryable: false,
      trySslFallback: false
    };
  }
  if (
    code === "ETIMEDOUT" ||
    code === "ECONNECTION" ||
    code === "ECONNREFUSED" ||
    code === "ECONNRESET" ||
    code === "ESOCKET" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    msg.includes("timeout") ||
    msg.includes("connection closed") ||
    msg.includes("greeting never received")
  ) {
    return {
      reason: "network_error",
      userMessage: "Unable to reach the email server right now. Please try again in a moment.",
      retryable: true,
      trySslFallback: true
    };
  }
  if (responseCode >= 400 && responseCode < 500) {
    return {
      reason: "temporary_error",
      userMessage: "The email server is temporarily busy. Please try again in a moment.",
      retryable: true,
      trySslFallback: false
    };
  }
  return {
    reason: "delivery_failed",
    userMessage: "We could not send the verification email. Please try again.",
    retryable: false,
    trySslFallback: false
  };
}

function logSafeSmtpError(context, err, config) {
  console.error(`[PIXORA EMAIL SERVICE] ${context}`, {
    host: config.host,
    port: config.port,
    code: err?.code || null,
    responseCode: err?.responseCode || null,
    command: err?.command || null,
    syscall: err?.syscall || null,
    message: err?.message || String(err)
  });
}

function getSmtpPublicConfig() {
  const config = resolveSmtpConfig();
  return {
    host: config.host,
    port: config.port,
    user: config.user,
    from: config.from,
    isPasswordConfigured: Boolean(config.pass && config.pass.length > 0),
    security: config.port === 465 ? "SSL" : "STARTTLS"
  };
}

function updateSmtpConfig(config) {
  const envPath = path.resolve(__dirname, "..", ".env");
  let currentContent = "";
  if (fs.existsSync(envPath)) {
    try {
      currentContent = fs.readFileSync(envPath, "utf8");
    } catch {
      currentContent = "";
    }
  }
  const parsed = dotenv.parse(currentContent);
  if (config.host !== void 0 && config.host.trim().length > 0) {
    parsed.SMTP_HOST = config.host.trim();
    process.env.SMTP_HOST = parsed.SMTP_HOST;
  }
  if (config.port !== void 0) {
    const numPort = parseInt(String(config.port), 10);
    if (!isNaN(numPort) && numPort > 0) {
      parsed.SMTP_PORT = String(numPort);
      process.env.SMTP_PORT = String(numPort);
    }
  }
  if (config.user !== void 0 && config.user.trim().length > 0) {
    parsed.SMTP_USER = config.user.trim();
    process.env.SMTP_USER = parsed.SMTP_USER;
  }
  if (config.pass !== void 0 && config.pass.trim().length > 0) {
    parsed.SMTP_PASS = config.pass.trim();
    process.env.SMTP_PASS = parsed.SMTP_PASS;
  }
  if (config.from !== void 0 && config.from.trim().length > 0) {
    parsed.SMTP_FROM = config.from.trim();
    process.env.SMTP_FROM = parsed.SMTP_FROM;
  }
  const lines = [
    "# Pixora Backend Runtime Environment Variables & SMTP Secrets",
    "# Configured for Gmail SMTP with STARTTLS",
    "",
    `SMTP_HOST=${parsed.SMTP_HOST || DEFAULT_SMTP_HOST}`,
    `SMTP_PORT=${parsed.SMTP_PORT || DEFAULT_SMTP_PORT}`,
    `SMTP_USER=${parsed.SMTP_USER || ""}`,
    `SMTP_PASS=${parsed.SMTP_PASS || ""}`,
    `SMTP_FROM=${parsed.SMTP_FROM || parsed.SMTP_USER || ""}`
  ];
  fs.writeFileSync(envPath, lines.join("\n") + "\n", "utf8");
  return { success: true, message: "SMTP configuration updated successfully" };
}

async function verifySmtpConnection(customConfig) {
  const config = resolveSmtpConfig(customConfig);
  if (!config.user || !config.pass) {
    return { success: false, message: "SMTP User or Password is not configured." };
  }
  try {
    const testTransporter = createSmtpTransporter(config);
    await testTransporter.verify();
    return {
      success: true,
      message: `Connected and authenticated with ${config.host}:${config.port} successfully as ${config.user}!`
    };
  } catch (err) {
    logSafeSmtpError("SMTP verify failed", err, config);
    return { success: false, message: err?.message || "Failed to authenticate with SMTP server" };
  }
}

async function sendOtpEmailDetailed(toEmail, otpCode) {
  const config = resolveSmtpConfig();
  const missing = [];
  if (!config.user) missing.push("SMTP_USER");
  if (!config.pass) missing.push("SMTP_PASS");
  if (missing.length > 0) {
    console.error(`[PIXORA EMAIL SERVICE] Cannot send OTP email. Missing env vars: ${missing.join(", ")}`);
    return {
      ok: false,
      reason: "missing_config",
      userMessage: "Email verification is not configured on this server. Please try again later."
    };
  }

  const fromAddress = config.from || config.user;
  const mailOptions = {
    from: `Pixora <${fromAddress}>`,
    replyTo: fromAddress,
    to: toEmail,
    envelope: {
      from: config.user,
      to: toEmail
    },
    subject: `Your Pixora Verification Code: ${otpCode}`,
    text: `Welcome to Pixora!

Your 6-digit account verification code is: ${otpCode}

This code will expire in 15 minutes.
If you did not request this verification code, please ignore this email.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; background: #0a0a0c; color: #ffffff; border-radius: 20px; border: 1px solid #27272a;">
        <div style="text-align: center; margin-bottom: 28px;">
          <h1 style="margin: 0; font-size: 28px; font-weight: 800; background: linear-gradient(135deg, #f43f5e 0%, #fb923c 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; display: inline-block;">PIXORA</h1>
          <p style="margin: 6px 0 0 0; font-size: 13px; color: #a1a1aa; letter-spacing: 0.5px;">SECURE ACCOUNT VERIFICATION</p>
        </div>
        
        <div style="background: #18181b; border: 1px solid #27272a; border-radius: 16px; padding: 24px; text-align: center; margin-bottom: 24px;">
          <p style="margin: 0 0 16px 0; font-size: 14px; color: #e4e4e7;">Enter this 6-digit code in the Pixora app to verify your identity and activate your account:</p>
          <div style="display: inline-block; font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #ffffff; background: #27272a; padding: 12px 28px; border-radius: 12px; border: 1px solid #3f3f46;">
            ${otpCode}
          </div>
          <p style="margin: 16px 0 0 0; font-size: 12px; color: #71717a;">This verification code expires in 15 minutes.</p>
        </div>

        <p style="font-size: 12px; color: #71717a; text-align: center; line-height: 1.5; margin: 0;">
          If you didn't initiate this request, you can safely disregard this message. Your account remains completely secure.
        </p>
      </div>
    `
  };

  // Build ordered attempts: primary configured transport (587 STARTTLS),
  // 1 retry on transient errors, and SSL 465 fallback if port 587 is blocked.
  const attempts = [config];
  const primaryIsGmail587 = config.host.toLowerCase().includes("gmail.com") && config.port === 587;

  let lastClassified = {
    reason: "delivery_failed",
    userMessage: "We could not send the verification email. Please try again."
  };

  for (let i = 0; i < attempts.length; i++) {
    const attemptConfig = attempts[i];
    const transporter = createSmtpTransporter(attemptConfig);
    try {
      const info = await transporter.sendMail(mailOptions);
      console.log(`[PIXORA EMAIL SERVICE] OTP email dispatched via ${attemptConfig.host}:${attemptConfig.port} to ${toEmail}. MessageId: ${info.messageId}`);
      return { ok: true };
    } catch (err) {
      const classified = classifySmtpError(err);
      lastClassified = classified;
      logSafeSmtpError(`SMTP send attempt ${i + 1} failed for ${toEmail}`, err, attemptConfig);

      // Schedule retry / fallback once
      if (i === 0 && classified.retryable) {
        if (primaryIsGmail587 && classified.trySslFallback) {
          attempts.push({ ...config, port: 465 });
        } else {
          attempts.push(config);
        }
      }
    } finally {
      transporter.close?.();
    }
  }

  return {
    ok: false,
    reason: lastClassified.reason,
    userMessage: lastClassified.userMessage
  };
}

async function sendOtpEmail(toEmail, otpCode) {
  const result = await sendOtpEmailDetailed(toEmail, otpCode);
  return result.ok;
}

export {
  getSmtpPublicConfig,
  sendOtpEmail,
  sendOtpEmailDetailed,
  updateSmtpConfig,
  verifySmtpConnection
};
