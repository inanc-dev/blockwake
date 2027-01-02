"use client";

import { useRef, useState } from "react";
import { MAX_CONTACT, MAX_MESSAGE } from "@/lib/feedback";
import { translations, type Language } from "@/lib/i18n";
import { Dialog } from "./Dialog";
import { useFeedbackEnabled } from "./FeedbackProvider";
import { useDialogStack } from "./useDialogStack";

type Status = "writing" | "sending" | "sent" | "failed" | "limited";

export function Feedback({ language }: { language: Language }) {
  const t = translations[language];
  const enabled = useFeedbackEnabled();
  const dialog = useDialogStack("feedback");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<Status>("writing");
  const busy = useRef(false);
  const sent = status === "sent";
  const sending = status === "sending";
  if (!enabled) return null;

  const send = async () => {
    if (busy.current || !message.trim()) return;
    busy.current = true;
    setStatus("sending");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, contact }),
      });
      if (!response.ok) return setStatus(response.status === 429 ? "limited" : "failed");
      setStatus("sent");
      setMessage("");
    } catch {
      setStatus("failed");
    } finally {
      busy.current = false;
    }
  };

  return (
    <>
      <button type="button" onClick={() => dialog.open("form")}>
        {t.feedback}
      </button>
      {dialog.shown && (
        <Dialog
          title={t.feedback}
          language={language}
          open={dialog.isOpen}
          onClose={dialog.close}
          onClosed={() => {
            dialog.onClosed();
            if (sent) setStatus("writing");
          }}
        >
          <div className="feedback" data-sent={sent}>
            <form
              inert={sent}
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <textarea
                rows={5}
                aria-label={t.feedbackMessage}
                placeholder={t.feedbackMessage}
                maxLength={MAX_MESSAGE}
                value={message}
                readOnly={sending}
                onChange={(e) => setMessage(e.target.value)}
              />
              <input
                type="text"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                aria-label={t.feedbackContact}
                placeholder={t.feedbackContact}
                maxLength={MAX_CONTACT}
                value={contact}
                readOnly={sending}
                onChange={(e) => setContact(e.target.value)}
              />
              <div>
                <p role={status === "failed" || status === "limited" ? "alert" : undefined}>
                  {status === "failed"
                    ? t.feedbackFailed
                    : status === "limited"
                      ? t.feedbackLimited
                      : t.feedbackNote}
                </p>
                <button type="submit" disabled={!message.trim() || sending}>
                  {sending ? t.feedbackSending : t.feedbackSend}
                </button>
              </div>
            </form>
            <p className="feedback-sent" role="status">
              {sent && t.feedbackSent}
            </p>
          </div>
        </Dialog>
      )}
    </>
  );
}
