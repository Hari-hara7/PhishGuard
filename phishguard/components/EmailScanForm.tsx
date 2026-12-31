import { Clipboard, Trash2 } from "lucide-react";
import { Input, TextArea } from "./ui/controls";
import { Button } from "./ui/button";
import { domain, maxEmail } from "@/lib/scan";
import { paste } from "./LinkScanForm";
export type Email = { sender: string; body: string; subject: string };
export const blankEmail = { sender: "", body: "", subject: "" };
export function EmailFields({
  value,
  change,
  quick = false,
  detailed = false,
}: {
  value: Email;
  change: (v: Email) => void;
  quick?: boolean;
  detailed?: boolean;
}) {
  const { sender, subject, body } = value;
  const invalid = !!sender && !domain(sender);
  return (
    <div className="stack">
      <label className="field">
        Sender email or domain
        <Input
          value={sender}
          placeholder="name@example.com"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          required
          onChange={(e) => change({ ...value, sender: e.target.value })}
          aria-invalid={invalid}
        />
        {invalid && (
          <small role="status" data-tone="error">
            Enter the sender’s full address or domain.
          </small>
        )}
      </label>
      {!quick && (
        <>
          {detailed && (
            <label className="field">
              Subject
              <Input
                value={subject}
                placeholder="Email subject"
                onChange={(e) => change({ ...value, subject: e.target.value })}
              />
            </label>
          )}
          <div>
            <div className="between mb-2">
              <label className="text-sm font-medium" htmlFor="email-content">
                Email content
              </label>
              <div className="actions">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => paste((v) => change({ ...value, body: v }))}
                >
                  <Clipboard size={15} />
                  Paste
                </Button>
                {(sender || body || subject) && (
                  <Button size="sm" variant="ghost" onClick={() => change(blankEmail)}>
                    <Trash2 size={15} />
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <TextArea
              id="email-content"
              required
              rows={6}
              value={body}
              aria-invalid={body.length > maxEmail}
              placeholder="Paste the email text here. Remove passwords, codes and personal details first."
              onChange={(e) => change({ ...value, body: e.target.value })}
              spellCheck={false}
            />
            <small className="block mt-2 text-right">
              {body.length.toLocaleString()} / {maxEmail.toLocaleString()} characters
              {body.length > maxEmail && (
                <span role="alert" data-tone="error">
                  {" "}
                  Shorten the message to continue.
                </span>
              )}
            </small>
          </div>
        </>
      )}
    </div>
  );
}
