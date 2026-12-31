import { useRef, useState, useEffect } from "react";
import { UploadCloud, FileText, X } from "lucide-react";
import { Button } from "./ui/button";
import { Notice } from "./ui/controls";
import { emailFileMB, limitMB } from "@/lib/scan";
export function Upload({
  file,
  change,
  email = false,
  eml = false,
  disabled = false,
}: {
  file: File | null;
  change: (f: File | null) => void;
  email?: boolean;
  eml?: boolean;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  useEffect(() => {
    let active = true;
    setPreview("");
    if (file && !email && file.name.toLowerCase().endsWith(".txt")) {
      file
        .slice(0, 1536)
        .text()
        .then((text) => {
          if (active) setPreview(text);
        })
        .catch(() => {
          if (active) setPreview("Preview unavailable.");
        });
    }
    return () => {
      active = false;
    };
  }, [file, email]);
  const [active, setActive] = useState(false),
    [error, setError] = useState("");
  const sizeMB = eml ? emailFileMB : limitMB;
  const types = eml ? ["eml"] : email ? ["eml", "txt", "msg"] : ["pdf", "docx", "txt"];
  function select(files: FileList | null) {
    if (!files?.length || disabled) return;
    const candidate = files[0];
    const ext = candidate.name.split(".").pop()?.toLowerCase();
    setError("");
    if (
      files.length !== 1 ||
      !ext ||
      !candidate.name.includes(".") ||
      !types.includes(ext) ||
      candidate.size === 0 ||
      candidate.size > sizeMB * 1024 * 1024
    ) {
      change(null);
      setError(
        "Choose one non-empty " + types.join(", ").toUpperCase() + " file up to " + sizeMB + " MB.",
      );
      return;
    }
    change(candidate);
  }
  return (
    <div className="stack">
      <input
        type="file"
        hidden
        ref={ref}
        accept={types.map((t) => "." + t).join(",")}
        onChange={(e) => {
          select(e.target.files);
          e.target.value = "";
        }}
      />
      <div
        className="drop"
        data-active={active}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setActive(true);
        }}
        onDragLeave={() => setActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setActive(false);
          select(e.dataTransfer.files);
        }}
      >
        {file ? (
          <>
            <FileText size={24} />
            <div className="mono">{file.name}</div>
            <small>
              {file.name.split(".").pop()?.toUpperCase()} ·{" "}
              {Math.ceil(file.size / 1024).toLocaleString()} KB
            </small>
          </>
        ) : (
          <>
            <UploadCloud size={24} />
            <strong>Drop {email || eml ? "an email" : "a document"} here</strong>
            <small>
              {types.join(", ").toUpperCase()} · Up to {sizeMB} MB
            </small>
          </>
        )}
        <div className="actions justify-center">
          <Button size="sm" onClick={() => ref.current?.click()}>
            {file ? "Replace file" : "Choose file"}
          </Button>
          {file && (
            <Button
              size="sm"
              onClick={() => {
                change(null);
                setError("");
              }}
            >
              <X size={16} />
              Remove
            </Button>
          )}
        </div>
      </div>
      {preview && (
        <details>
          <summary>Text preview</summary>
          <pre className="mt-3 max-h-48 overflow-auto">{preview}</pre>
        </details>
      )}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
