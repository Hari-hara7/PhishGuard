import { Globe, Clipboard, X } from "lucide-react";
import { Button } from "./ui/button";
import { validUrl } from "@/lib/scan";
import { toast } from "sonner";
export async function paste(set: (v: string) => void) {
  try {
    const value = await navigator.clipboard.readText();
    if (value.trim()) set(value);
    else toast.info("There is no text on your clipboard.");
  } catch {
    toast.error("Clipboard unavailable. Use the paste command on your device.");
  }
}
export function UrlField({
  value,
  change,
  required = true,
}: {
  value: string;
  change: (v: string) => void;
  required?: boolean;
}) {
  const invalid = !!value && !validUrl(value);
  return (
    <div className="grow">
      <div className="control url-input">
        <Globe size={20} aria-hidden />
        <input
          autoCapitalize="none"
          inputMode="url"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          aria-label={required ? "URL to scan" : "URL to scan (optional)"}
          placeholder={required ? "Enter a URL to scan" : "URL to scan (optional)"}
          required={required}
          value={value}
          onChange={(e) => change(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? "url-hint" : undefined}
        />
        {value ? (
          <Button size="icon" variant="ghost" onClick={() => change("")} aria-label="Clear URL">
            <X size={18} />
          </Button>
        ) : (
          <Button
            className="paste"
            variant="ghost"
            size="sm"
            aria-label="Paste URL"
            onClick={() => paste((v) => change(v.trim()))}
          >
            <Clipboard size={16} />
            <span>Paste</span>
          </Button>
        )}
      </div>
      {invalid && (
        <div id="url-hint" className="small mt-2" data-tone="error" role="status">
          Enter a domain or an HTTP or HTTPS link without embedded credentials.
        </div>
      )}
    </div>
  );
}
