import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../components/ToastContext';

const MAX_SILENCE = 60_000; // the microphone never stays on in a room where nobody dictates
const BLOCKED = 'The browser blocks the microphone. Allow it next to the web address, then try again.';
const ERRORS = {
  'not-allowed': BLOCKED,
  'service-not-allowed': BLOCKED,
  'audio-capture': 'No microphone was found.',
  network: 'Voice dictation needs the internet. Check the connection.',
  'language-not-supported': 'This browser cannot understand the chosen language. Change it in Settings.',
};

// A pause after "no" or before "mm" does not end what the doctor is saying
const GOES_ON = /(?:^|\s)(?:no|not|without|with|and|or|of|the|a|an|is|are|in|on|at|to|for|by|from|point|measures|measuring|about|left|right|both|mild|moderate|severe|grade)$/i;
const CARRIES_ON = /^(?:mm|cm|ml|cc|hu|point|by|x|and|or|with|without|of|in|on|at|to|is|are|which)\b/i;
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Adds a dictated phrase to the notes. The browser ends a phrase at every pause, so a pause becomes a comma,
 * never a full stop: "no" and "focal lesion" must stay together. "Full stop", "comma" and "next line" can be said.
 */
export function joinPhrase(text, phrase) {
  const spoken = phrase.trim()
    .replace(/\s*\bfull stop\b\.?/gi, '.')
    .replace(/\s*\bcomma\b,?/gi, ',')
    .replace(/\s*\b(?:next|new) line\b\s*/gi, '\n');
  const before = text.replace(/[ \t]+$/, '');
  if (!spoken) return text;
  if (/^[,.\n]/.test(spoken)) return before ? before + spoken : capitalize(spoken.replace(/^[,.\s]+/, ''));
  if (!before || before.endsWith('\n')) return before + capitalize(spoken);
  if (/[.!?]$/.test(before)) return `${before} ${capitalize(spoken)}`;
  const isOpen = /[,;:(-]$/.test(before) || GOES_ON.test(before) || CARRIES_ON.test(spoken);
  return `${before}${isOpen ? '' : ','} ${spoken}`.replace(/(\d) point (\d)/g, '$1.$2');
}

/**
 * Voice dictation that goes on until the doctor stops it. The browser itself stops listening after a few quiet
 * seconds, so it is started again. `onPhrase` gets each finished phrase; `interim` is what is being heard now.
 */
export function useDictation(lang, onPhrase) {
  const { addToast } = useToast();
  const [isListening, setIsListening] = useState(false);
  const [interim, setInterim] = useState('');
  const sessionRef = useRef(null); // null while the microphone is off
  const isStoppingRef = useRef(false); // the last words are still on their way
  const interimRef = useRef('');
  const onPhraseRef = useRef(onPhrase);

  useEffect(() => { onPhraseRef.current = onPhrase; }, [onPhrase]);
  useEffect(() => () => {
    const session = sessionRef.current;
    sessionRef.current = null;
    session?.abort();
  }, []);

  const showInterim = useCallback((words) => {
    interimRef.current = words;
    setInterim(words);
  }, []);

  /** Turns the microphone off at once, and returns the words that were on the screen but not finished. */
  const cut = useCallback(() => {
    const session = sessionRef.current;
    const words = interimRef.current;
    sessionRef.current = null;
    showInterim('');
    setIsListening(false);
    session?.abort();
    return words;
  }, [showInterim]);

  const finish = useCallback(() => {
    const words = cut();
    if (words) onPhraseRef.current(words);
  }, [cut]);

  /** Stops listening, and waits for the final text of the last words. */
  const stop = useCallback(() => {
    isStoppingRef.current = true;
    setIsListening(false);
    sessionRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    finish(); // an earlier session may still be stopping
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addToast('Voice dictation needs Google Chrome or Microsoft Edge.', 'error');
      return;
    }
    const session = new SpeechRecognition();
    session.continuous = true;
    session.interimResults = true;
    session.lang = lang || 'en-IN';
    const isCurrent = () => sessionRef.current === session;
    let heardAt = Date.now();
    let startedAt = Date.now();
    let quickEnds = 0;

    session.onresult = (event) => {
      if (!isCurrent()) return;
      heardAt = Date.now();
      let pending = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const words = event.results[i][0].transcript.trim();
        if (!event.results[i].isFinal) pending = `${pending} ${words}`.trim();
        else if (words) onPhraseRef.current(words);
      }
      showInterim(pending);
    };
    session.onerror = ({ error }) => {
      if (!isCurrent() || error === 'no-speech') return;
      finish();
      if (error !== 'aborted') addToast(ERRORS[error] || `The microphone stopped (${error}).`, 'error', 6000);
    };
    session.onend = () => {
      if (!isCurrent()) return;
      if (isStoppingRef.current) {
        finish();
        return;
      }
      const now = Date.now();
      quickEnds = now - startedAt < 500 ? quickEnds + 1 : 0;
      if (now - heardAt > MAX_SILENCE || quickEnds > 3) {
        finish();
        addToast('Dictation stopped, because nothing was heard.');
        return;
      }
      if (interimRef.current) onPhraseRef.current(interimRef.current);
      showInterim('');
      startedAt = now;
      try {
        session.start();
      } catch {
        finish();
      }
    };

    sessionRef.current = session;
    isStoppingRef.current = false;
    try {
      session.start();
      setIsListening(true);
    } catch {
      sessionRef.current = null;
      addToast('Could not start the microphone.', 'error');
    }
  }, [addToast, finish, lang, showInterim]);

  return { isListening, interim, toggle: isListening ? stop : start, cut };
}
