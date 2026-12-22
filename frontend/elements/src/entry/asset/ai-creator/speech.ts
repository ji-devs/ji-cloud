/**
 * Speaking and listening in the AI Creator chat, with the browser's own speech services.
 * Nothing is recorded or kept by Jigzi: only the text ends up in the chat.
 */

const HEBREW = /[\u0590-\u05FF]/;

/** The browser's speech recognition, if it has one (Firefox doesn't) */
function recognitionClass(): any {
    const w = window as any;
    return w.SpeechRecognition || w.webkitSpeechRecognition;
}

export const canListen = (): boolean => !!recognitionClass();
export const canSpeak = (): boolean => "speechSynthesis" in window;

export interface ListenCallbacks {
    /** Everything heard so far */
    onText: (text: string) => void;
    /** Listening stopped; `error` is the browser's error code, or empty */
    onEnd: (error: string) => void;
}

/** Listen until `stop` (keeps what was heard) or `abort` (drops what is still coming) */
export function listen(language: string, callbacks: ListenCallbacks): { stop: () => void; abort: () => void } {
    const recognition = new (recognitionClass())();
    recognition.lang = language === "he" ? "he-IL" : "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    let error = "";
    let aborted = false;
    recognition.onresult = (e: any) => {
        if (aborted) return;
        const parts: Array<string> = [];
        for (let i = 0; i < e.results.length; i++) parts.push(e.results[i][0].transcript.trim());
        callbacks.onText(parts.filter((p) => p).join(" "));
    };
    recognition.onerror = (e: any) => {
        if (e.error !== "aborted") error = e.error;
    };
    recognition.onend = () => callbacks.onEnd(error);
    recognition.start();
    return {
        stop: () => recognition.stop(),
        abort: () => {
            aborted = true;
            recognition.abort();
        },
    };
}

/** The text as it should be read: no **bold** marks or pictures */
export function spokenText(text: string): string {
    return text
        .replace(/\*\*/g, "")
        .replace(/[\u2600-\u27BF]|[\uD83C-\uD83E][\uDC00-\uDFFF]|\uFE0F/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

/** Read a text aloud, after anything already being read */
export function speak(text: string) {
    // sentence by sentence: Chrome cuts off long utterances
    const sentences = spokenText(text).match(/[^.!?]+[.!?]*/g) || [];
    for (const sentence of sentences) {
        if (!sentence.trim()) continue;
        const utterance = new SpeechSynthesisUtterance(sentence.trim());
        utterance.lang = HEBREW.test(sentence) ? "he-IL" : "en-US";
        const voice = speechSynthesis
            .getVoices()
            .find((v) => v.lang.replace("_", "-").startsWith(utterance.lang.slice(0, 2)));
        if (voice && HEBREW.test(sentence)) utterance.voice = voice;
        speechSynthesis.speak(utterance);
    }
}

export function stopSpeaking() {
    if (canSpeak()) speechSynthesis.cancel();
}
