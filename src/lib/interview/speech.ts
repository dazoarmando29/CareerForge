"use client";

/**
 * Voice interview support (PROJECT_SPEC §12, §27 Phase 5).
 * Uses the browser's Web Speech API:
 * - SpeechRecognition (dictation) fills the answer textarea — only the TEXT is
 *   kept as the transcript; audio is never recorded or stored by CareerForge.
 * - speechSynthesis reads questions aloud.
 * Both degrade gracefully: unsupported browsers simply hide the controls and
 * text mode keeps working exactly as before.
 */

export interface SpeechSupport {
  dictation: boolean;
  tts: boolean;
}

export function speechSupport(): SpeechSupport {
  if (typeof window === "undefined") return { dictation: false, tts: false };
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
    speechSynthesis?: SpeechSynthesis;
  };
  return {
    dictation: Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition),
    tts: typeof w.speechSynthesis !== "undefined",
  };
}

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

/**
 * Dictation session. `onText` receives each finalized chunk; the caller owns the
 * text (it goes straight into the answer field and is saved like typed text).
 */
export function startDictation(onText: (chunk: string) => void, onEnd: () => void): () => void {
  const w = window as unknown as {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) {
    onEnd();
    return () => undefined;
  }
  const rec = new Ctor();
  rec.lang = "en-PH";
  rec.continuous = true;
  rec.interimResults = false;
  rec.onresult = (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) {
        onText(`${(result[0] as unknown as { transcript: string }).transcript} `);
      }
    }
  };
  rec.onerror = () => {
    rec.stop();
    onEnd();
  };
  rec.onend = () => onEnd();
  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      // already stopped
    }
  };
}

/** Read text aloud with the browser's default voice. */
export function speak(text: string, onDone?: () => void): () => void {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    onDone?.();
    return () => undefined;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-PH";
  utterance.rate = 1;
  utterance.onend = () => onDone?.();
  utterance.onerror = () => onDone?.();
  window.speechSynthesis.speak(utterance);
  return () => window.speechSynthesis.cancel();
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}
