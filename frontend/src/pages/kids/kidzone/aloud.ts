// Reading the screen aloud (frontend/apps/crates/entry/kids/src/kidzone/aloud.rs:1-83).
//
// The screens are read by a voice on the student's own device. Voices that send the words to another company are never
// used, so the button is not there on a device without its own.
// Owns: speak, stopSpeech, canSpeak. Consumers: speaker, listen-button, swap, pages/kids/studio.
// Cases: aloud.test.tsx.
//
// Legacy behavior: a browser that cannot speak has no window.speechSynthesis at all, which is not looked at: the calls
// below throw a TypeError there (frontend/apps/crates/entry/kids/src/kidzone/aloud.rs:19-22, PB-Q-kids-kidzone-19).
import { rethrowIfCrash } from "../../../lib/crash";
import { trim } from "../../../lib/trim";

function speech(): SpeechSynthesis | null {
  try {
    return window.speechSynthesis;
  } catch (error) {
    rethrowIfCrash(error);
    return null;
  }
}

/** Whether stopSpeech throws. */
export function isSpeechMissing(): boolean {
  return speech() === undefined;
}

export function stopSpeech(): void {
  const synthesis = speech();
  if (synthesis !== null) synthesis.cancel();
}

/** A voice on this device for these words. */
function voiceFor(words: string): SpeechSynthesisVoice | undefined {
  // Older systems use the old code of Hebrew.
  const languages = /[\u05d0-\u05ea]/.test(words) ? ["he", "iw"] : ["en"];
  const synthesis = speech();
  if (synthesis === null) return undefined;
  return synthesis.getVoices().find((voice) => voice.localService && languages.includes(voice.lang.slice(0, 2)));
}

interface Part {
  readonly words: string;
  readonly voice: SpeechSynthesisVoice;
}

/**
 * The parts that this device has a voice for. A sentence at a time, because some browsers stop in the middle of a long
 * text, and because a teacher may mix languages.
 */
function partsOf(text: string): Part[] {
  return (text.match(/[^.!?\n]*[.!?\n]|[^.!?\n]+/g) ?? []).flatMap((sentence) => {
    const words = trim(sentence);
    const voice = words === "" ? undefined : voiceFor(words);
    return voice === undefined ? [] : [{ words, voice }];
  });
}

export function canSpeak(words: string): boolean {
  return partsOf(words).length > 0;
}

export function speak(words: string): void {
  const synthesis = speech();
  if (synthesis === null) return;
  synthesis.cancel();
  // Capitals would be spelled out.
  for (const part of partsOf(words.replaceAll("JIG", "jig"))) {
    let utterance: SpeechSynthesisUtterance;
    try {
      utterance = new SpeechSynthesisUtterance(part.words);
    } catch (error) {
      rethrowIfCrash(error);
      return;
    }
    utterance.lang = part.voice.lang;
    utterance.voice = part.voice;
    synthesis.speak(utterance);
  }
}
