import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Link2, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ScanResultCard } from "@/components/ScanResult";
import { isProbablyUrl, scanUrl, type ScanResult } from "@/lib/scan";

const EXAMPLES = ["example.com", "example.org/account"];

interface Props {
  onResult?: (result: ScanResult) => void;
  autoFocus?: boolean;
}

export function URLScanner({ onResult, autoFocus }: Props) {
  const [value, setValue] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);

  useEffect(() => () => { requestRef.current += 1; }, []);

  async function submit(input: string) {
    if (scanning) return;
    if (!isProbablyUrl(input)) {
      setError("Enter an HTTP or HTTPS URL of up to 2,048 characters with no embedded credentials.");
      inputRef.current?.focus();
      return;
    }

    setError(null);
    setScanning(true);
    const token = ++requestRef.current;

    try {
      const { result: scanResult } = await scanUrl(input);
      if (requestRef.current !== token) return;
      setResult(scanResult);
      setOpen(true);
      onResult?.(scanResult);
    } catch (err) {
      if (requestRef.current === token) {
        setError(err instanceof Error ? err.message : "Unable to analyze this URL.");
      }
    } finally {
      if (requestRef.current === token) setScanning(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(event) => { event.preventDefault(); void submit(value); }}
        aria-busy={scanning}
        className="rounded-2xl border border-cyan-400/25 bg-card p-4 shadow-panel"
      >
        <label htmlFor={inputId} className="block pb-2 text-sm font-semibold">URL to analyze</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border bg-background px-3 focus-within:border-primary">
            <Link2 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              id={inputId}
              value={value}
              autoFocus={autoFocus}
              onChange={(event) => { setValue(event.target.value); setError(null); }}
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://example.com"
              aria-invalid={Boolean(error)}
              aria-describedby={`${inputId}-help${error ? ` ${inputId}-error` : ""}`}
              className="h-11 w-full min-w-0 bg-transparent text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={scanning}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-85 disabled:opacity-60"
          >
            {scanning ? <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : null}
            {scanning ? "Analyzing?" : "Analyze URL"}
            {!scanning && <ArrowRight aria-hidden="true" className="size-4" />}
          </button>
        </div>
        <p id={`${inputId}-help`} className="mt-3 text-xs leading-relaxed text-muted-foreground">
          We analyze the URL text without opening the page. Avoid submitting links with secrets in the path.
        </p>
        {error && <p id={`${inputId}-error`} role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Try a sample:</span>
        {EXAMPLES.map((example) => (
          <button key={example} type="button" disabled={scanning}
            className="rounded-full border bg-surface px-3 py-2 font-mono hover:border-primary disabled:opacity-50"
            onClick={() => { setValue(example); void submit(example); }}>
            {example}
          </button>
        ))}
      </div>

      {scanning && (
        <div role="status" className="relative space-y-3 rounded-2xl border bg-card p-4">
          <span className="sr-only">Analyzing URL</span>
          <div aria-hidden="true" className="h-4 w-2/5 rounded bg-surface-2 motion-safe:animate-pulse" />
          <div aria-hidden="true" className="h-9 w-full rounded bg-surface-2 motion-safe:animate-pulse" />
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        {result && (
          <DialogContent
            className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl p-3 sm:p-5"
            onCloseAutoFocus={(event) => { event.preventDefault(); inputRef.current?.focus(); }}
          >
            <DialogTitle className="pr-9">Scan result</DialogTitle>
            <DialogDescription className="sr-only">URL classification and observed characteristics.</DialogDescription>
            <ScanResultCard result={result} showHistoryLink={false} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
