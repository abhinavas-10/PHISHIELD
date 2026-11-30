import { normalizeUrl, type ScanResult, type SecuritySignal } from "./scan";
import { csrfHeader } from "./account-api";

export const PREDICT_ENDPOINT =
  (import.meta.env["VITE_PREDICT_API_URL"] as string | undefined)?.trim() || "/api/predict";

const REQUEST_TIMEOUT_MS = 15_000;

export class PredictApiError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asPercent(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100
    ? value
    : null;
}

function observedSignals(features: unknown, warnings: unknown, keywords: unknown): SecuritySignal[] {
  const signals: SecuritySignal[] = [];
  if (isRecord(features)) {
    const numericFields = [
      ["url_length", "URL length", " characters"],
      ["subdomain_count", "Estimated subdomains", ""],
      ["suspicious_keyword_count", "Keyword matches", ""],
      ["has_ip_address", "IP address as host", ""],
      ["has_port", "Explicit port", ""],
      ["at_symbol_count", "@ symbols", ""],
      ["percent_count", "Percent signs", ""],
    ] as const;
    if (features["has_https"] === 0 || features["has_https"] === 1) {
      signals.push({
        label: "HTTPS scheme",
        value: features["has_https"] === 1 ? "Present" : "Absent",
        state: features["has_https"] === 1 ? "neutral" : "warn",
      });
    }
    for (const [key, label, suffix] of numericFields) {
      const value = features[key];
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      signals.push({
        label,
        value: key.startsWith("has_") ? (value === 1 ? "Present" : "Absent") : `${value}${suffix}`,
        state: "neutral",
      });
    }
  }
  if (Array.isArray(warnings)) {
    for (const warning of warnings) {
      if (typeof warning === "string" && warning.trim()) {
        signals.push({ label: "URL pattern", value: warning, state: "warn" });
      }
    }
  }
  if (Array.isArray(keywords)) {
    const matches = keywords.filter((item): item is string => typeof item === "string");
    if (matches.length) signals.push({ label: "Matched keywords", value: matches.join(", "), state: "neutral" });
  }
  return signals;
}

export async function predictUrl(input: string): Promise<ScanResult> {
  const url = normalizeUrl(input);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let payload: unknown;

  try {
    const csrf = await csrfHeader();
    const response = await fetch(PREDICT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRFToken": csrf },
      body: JSON.stringify({ url }),
      credentials: "include",
      redirect: "error",
      signal: controller.signal,
    });
    if (response.status === 429) {
      throw new PredictApiError("Scan limit reached. Wait a minute and try again.");
    }
    if (response.status === 503) {
      throw new PredictApiError("The prediction model is temporarily unavailable.");
    }
    try {
      payload = await response.json();
    } catch {
      if (controller.signal.aborted) throw new PredictApiError("The scan timed out. Try again.");
      throw new PredictApiError(`The detection service returned an invalid response (${response.status}).`);
    }
    if (!response.ok) {
      if ((response.status === 400 || response.status === 413) &&
          isRecord(payload) && typeof payload["message"] === "string") {
        throw new PredictApiError(payload["message"]);
      }
      throw new PredictApiError(`The detection service returned an error (${response.status}).`);
    }
  } catch (error) {
    if (error instanceof PredictApiError) throw error;
    if (controller.signal.aborted) throw new PredictApiError("The scan timed out. Try again.");
    throw new PredictApiError("The detection service is unreachable. Try again shortly.");
  } finally {
    clearTimeout(timeout);
  }

  if (!isRecord(payload) || payload["status"] !== "success" || !isRecord(payload["data"])) {
    throw new PredictApiError("The detection service returned an invalid result.");
  }

  const data = payload["data"];
  if (data["prediction"] !== "Safe" && data["prediction"] !== "Phishing") {
    throw new PredictApiError("The detection service returned an unknown verdict.");
  }

  const phishing = data["prediction"] === "Phishing";
  const parsed = new URL(url);
  const compatibleExplanation = data["explanation_type"] === "lexical_observations";
  return {
    id: typeof data["id"] === "number" ? data["id"] : undefined,
    url: `${parsed.protocol}//${parsed.host}${parsed.pathname}`,
    host: parsed.hostname,
    verdict: phishing ? "malicious" : "safe",
    score: compatibleExplanation ? asPercent(data["confidence"]) : null,
    riskScore: compatibleExplanation ? asPercent(data["risk_score"]) : null,
    risk: compatibleExplanation && (data["risk"] === "Low" || data["risk"] === "Medium" || data["risk"] === "High")
      ? data["risk"]
      : undefined,
    model: compatibleExplanation && typeof data["model"] === "string" ? data["model"] : undefined,
    signals: observedSignals(data["features"], data["warnings"], data["matched_keywords"]),
    headline: phishing ? "Potential phishing detected" : "Classified as Safe",
    message: phishing
      ? "Avoid opening this URL or entering sensitive information."
      : "Check the source before opening the link or entering sensitive information.",
    scannedAt: typeof data["created_at"] === "string" ? data["created_at"] : new Date().toISOString(),
  };
}
