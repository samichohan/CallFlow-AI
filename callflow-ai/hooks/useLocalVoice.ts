"use client";
// hooks/useLocalVoice.ts
// Built-in voice engine:
// - STT: Soniox Real-Time WebSocket (stt-rt-v6) when SONIOX_API_KEY is set, else Browser Web Speech API
// - LLM: Groq openai/gpt-oss-120b with direct CRM tool execution (/api/voice/local-agent)
// - TTS: Soniox TTS (tts-rt-v2) when SONIOX_API_KEY is set, else Browser SpeechSynthesis

import { useState, useRef, useCallback, useEffect } from "react";
import type { CallStatus, MessageItem } from "@/hooks/useVapi";

const FIRST_GREETING =
  "Hello! Thank you for calling CallFlow Support. My name is Alex, your AI assistant. How may I help you today?";

export function useLocalVoice() {
  const [callStatus, setCallStatus] = useState<CallStatus>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sttEngine, setSttEngine] = useState<"soniox" | "webspeech">("webspeech");
  const [speechLang, setSpeechLangState] = useState<"en-US" | "ur-PK">("en-US");
  const speechLangRef = useRef<"en-US" | "ur-PK">("en-US");

  const setSpeechLang = useCallback((lang: "en-US" | "ur-PK") => {
    speechLangRef.current = lang;
    setSpeechLangState(lang);
  }, []);

  const recognitionRef = useRef<any>(null);
  const sonioxWsRef = useRef<WebSocket | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const sonioxConfigRef = useRef<{ configured: boolean; apiKey?: string; model?: string }>({ configured: false });
  const sonioxFinalBufferRef = useRef<string>("");

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isActiveRef = useRef(false);
  const isMutedRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const callerContextRef = useRef<Record<string, any>>({});
  const messagesRef = useRef<MessageItem[]>([]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const stopAudioPlayback = useCallback(() => {
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.src = "";
      } catch {}
      audioElRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    isSpeakingRef.current = false;
    setIsSpeaking(false);
  }, []);

  const stopStt = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      mediaRecorderRef.current = null;
    }
    if (sonioxWsRef.current) {
      try {
        sonioxWsRef.current.onclose = null;
        sonioxWsRef.current.close();
      } catch {}
      sonioxWsRef.current = null;
    }
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {}
      mediaStreamRef.current = null;
    }
    sonioxFinalBufferRef.current = "";
  }, []);

  const speakWithBrowserFallback = useCallback((text: string, onDone?: () => void) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      onDone?.();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const isUrduScript = /[\u0600-\u06FF]/.test(text);
      const voices = window.speechSynthesis.getVoices();

      if (isUrduScript) {
        const urduOrHindiVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith("ur")) ||
          voices.find((v) => v.lang.toLowerCase().startsWith("hi"));
        utterance.lang = urduOrHindiVoice?.lang || "ur-PK";
        if (urduOrHindiVoice) utterance.voice = urduOrHindiVoice;
      } else {
        utterance.lang = "en-US";
        const preferred =
          voices.find((v) => v.lang.startsWith("en") && /natural|google|aria|guy|jenny/i.test(v.name)) ||
          voices.find((v) => v.lang.startsWith("en"));
        if (preferred) utterance.voice = preferred;
      }
      utterance.rate = 1.04;

      isSpeakingRef.current = true;
      setIsSpeaking(true);

      utterance.onend = () => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        onDone?.();
      };
      utterance.onerror = () => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        onDone?.();
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      onDone?.();
    }
  }, []);

  const speakText = useCallback(
    async (text: string, onDone?: () => void) => {
      stopAudioPlayback();

      if (sonioxConfigRef.current.configured) {
        try {
          isSpeakingRef.current = true;
          setIsSpeaking(true);
          const res = await fetch("/api/voice/soniox/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });
          if (res.ok) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audioElRef.current = audio;
            audio.onended = () => {
              URL.revokeObjectURL(url);
              isSpeakingRef.current = false;
              setIsSpeaking(false);
              onDone?.();
            };
            audio.onerror = () => {
              URL.revokeObjectURL(url);
              isSpeakingRef.current = false;
              setIsSpeaking(false);
              speakWithBrowserFallback(text, onDone);
            };
            await audio.play();
            return;
          }
        } catch {
          // Fall back to browser SpeechSynthesis
        }
      }

      speakWithBrowserFallback(text, onDone);
    },
    [speakWithBrowserFallback, stopAudioPlayback]
  );

  const startWebSpeechStt = useCallback(
    (onFinalText: (text: string) => void) => {
      if (typeof window === "undefined") return;
      if (!isActiveRef.current || isMutedRef.current || isSpeakingRef.current) return;

      const SpeechRecognitionCtor =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognitionCtor) {
        setErrorMessage(
          "Speech recognition is not supported in this browser. Use Chrome/Edge or type in the message box below."
        );
        return;
      }

      const recognition = new SpeechRecognitionCtor();
      recognition.lang = speechLangRef.current;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognitionRef.current = recognition;

      recognition.onresult = (event: any) => {
        if (!isActiveRef.current || isSpeakingRef.current) return;

        let interimTranscript = "";
        let finalTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const transcript = res[0]?.transcript || "";
          if (res.isFinal) finalTranscript += transcript;
          else interimTranscript += transcript;
        }

        const timestamp = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        if (interimTranscript.trim()) {
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === "user" && last.isPartial) {
              return [...prev.slice(0, -1), { ...last, content: interimTranscript.trim(), time: timestamp }];
            }
            return [
              ...prev,
              {
                id: `local-partial-${Date.now()}`,
                role: "user",
                content: interimTranscript.trim(),
                time: timestamp,
                isPartial: true,
              },
            ];
          });
        }

        if (finalTranscript.trim()) {
          onFinalText(finalTranscript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
          setErrorMessage("Microphone permission denied. Allow mic access or use the text box below.");
        }
      };

      recognition.onend = () => {
        if (isActiveRef.current && !isMutedRef.current && !isSpeakingRef.current) {
          setTimeout(() => {
            if (isActiveRef.current && !isMutedRef.current && !isSpeakingRef.current) {
              startWebSpeechStt(onFinalText);
            }
          }, 250);
        }
      };

      try {
        recognition.start();
      } catch {}
    },
    []
  );

  const startSonioxStt = useCallback(
    async (onFinalText: (text: string) => void) => {
      if (!isActiveRef.current || isMutedRef.current || isSpeakingRef.current) return;
      const cfg = sonioxConfigRef.current;
      if (!cfg.configured || !cfg.apiKey) {
        startWebSpeechStt(onFinalText);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!isActiveRef.current || isSpeakingRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;

        const ws = new WebSocket("wss://stt-rt.soniox.com/transcribe-websocket");
        sonioxWsRef.current = ws;
        sonioxFinalBufferRef.current = "";

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              api_key: cfg.apiKey,
              model: cfg.model || "stt-rt-v6",
              audio_format: "auto",
              enable_endpoint_detection: true,
              language_hints: ["en"],
            })
          );

          const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
          mediaRecorderRef.current = recorder;
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0 && ws.readyState === WebSocket.OPEN) {
              ws.send(ev.data);
            }
          };
          recorder.start(150);
        };

        ws.onmessage = (event) => {
          if (!isActiveRef.current || isSpeakingRef.current) return;
          try {
            const payload = JSON.parse(event.data);
            if (payload.error_message) {
              console.warn("Soniox STT error:", payload.error_message);
              return;
            }
            const tokens: Array<{ text: string; is_final?: boolean }> = payload.tokens || [];
            let nonFinalText = "";
            let endpointReached = false;

            for (const tok of tokens) {
              if (tok.text === "<end>" || tok.text === "<fin>") {
                endpointReached = true;
                continue;
              }
              if (tok.is_final) {
                sonioxFinalBufferRef.current += tok.text;
              } else {
                nonFinalText += tok.text;
              }
            }

            const combined = (sonioxFinalBufferRef.current + nonFinalText).trim();
            if (combined) {
              const timestamp = new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              });
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                if (last && last.role === "user" && last.isPartial) {
                  return [...prev.slice(0, -1), { ...last, content: combined, time: timestamp }];
                }
                return [
                  ...prev,
                  {
                    id: `local-partial-${Date.now()}`,
                    role: "user",
                    content: combined,
                    time: timestamp,
                    isPartial: true,
                  },
                ];
              });
            }

            if (endpointReached && sonioxFinalBufferRef.current.trim()) {
              const finalTurn = sonioxFinalBufferRef.current.trim();
              sonioxFinalBufferRef.current = "";
              onFinalText(finalTurn);
            }
          } catch {}
        };

        ws.onerror = () => {
          // Fallback to Web Speech if Soniox WS fails
          stopStt();
          setSttEngine("webspeech");
          startWebSpeechStt(onFinalText);
        };
      } catch (err: any) {
        if (err?.name === "NotAllowedError") {
          setErrorMessage("Microphone permission denied. Allow mic access or use the text box below.");
        } else {
          startWebSpeechStt(onFinalText);
        }
      }
    },
    [startWebSpeechStt, stopStt]
  );

  const handleUserTurnRef = useRef<(text: string) => Promise<void>>(async () => {});

  const startListening = useCallback(() => {
    if (!isActiveRef.current || isMutedRef.current || isSpeakingRef.current) return;
    if (sonioxConfigRef.current.configured) {
      void startSonioxStt((txt) => void handleUserTurnRef.current(txt));
    } else {
      startWebSpeechStt((txt) => void handleUserTurnRef.current(txt));
    }
  }, [startSonioxStt, startWebSpeechStt]);

  const handleUserTurn = useCallback(
    async (userText: string) => {
      const clean = userText.trim();
      if (!clean || !isActiveRef.current) return;

      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      stopStt();
      setIsProcessing(true);

      const userMsg: MessageItem = {
        id: `local-user-${Date.now()}`,
        role: "user",
        content: clean,
        time: timestamp,
        isPartial: false,
      };

      const nextHistory = [
        ...messagesRef.current.filter((m) => !m.isPartial && (m.role === "user" || m.role === "assistant")),
        userMsg,
      ];

      setMessages((prev) => {
        const withoutPartial = prev.filter((m) => !(m.role === "user" && m.isPartial));
        return [...withoutPartial, userMsg];
      });

      try {
        const hasUrduTtsVoice =
          typeof window !== "undefined" &&
          "speechSynthesis" in window &&
          window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith("ur"));

        const res = await fetch("/api/voice/local-agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
            callerContext: callerContextRef.current,
            hasUrduTtsVoice,
            speechLang: speechLangRef.current,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.message || data?.error || "Voice agent request failed");
        }

        const nowTime = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });

        const toolMsgs: MessageItem[] = [];
        if (Array.isArray(data.toolEvents)) {
          for (const ev of data.toolEvents) {
            toolMsgs.push({
              id: `local-tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              role: "tool",
              toolName: ev.toolName,
              toolResult: ev.result,
              content: `Tool '${ev.toolName}' → ${ev.result?.message || JSON.stringify(ev.result)}`,
              time: nowTime,
              isPartial: false,
            });
          }
        }

        const assistantMsg: MessageItem = {
          id: `local-ai-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          time: nowTime,
          isPartial: false,
        };

        setMessages((prev) => [...prev, ...toolMsgs, assistantMsg]);

        await speakText(data.reply, () => {
          if (isActiveRef.current && !isMutedRef.current) {
            startListening();
          }
        });
      } catch (err: any) {
        setErrorMessage(err?.message || "Failed to process voice response");
        if (isActiveRef.current && !isMutedRef.current) {
          startListening();
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [speakText, startListening, stopStt]
  );

  useEffect(() => {
    handleUserTurnRef.current = handleUserTurn;
  }, [handleUserTurn]);

  const startCall = useCallback(
    async (variableValues?: Record<string, any>) => {
      callerContextRef.current = variableValues || {};
      setErrorMessage(null);
      setMessages([]);
      setDuration(0);
      setIsMuted(false);
      isMutedRef.current = false;
      isActiveRef.current = true;
      setCallStatus("connecting");

      // Check if Soniox API key is configured on backend
      try {
        const tokenRes = await fetch("/api/voice/soniox/token", { method: "POST" });
        const tokenData = await tokenRes.json();
        if (tokenRes.ok && tokenData.configured && tokenData.apiKey) {
          sonioxConfigRef.current = {
            configured: true,
            apiKey: tokenData.apiKey,
            model: tokenData.model || "stt-rt-v6",
          };
          setSttEngine("soniox");
        } else {
          sonioxConfigRef.current = { configured: false };
          setSttEngine("webspeech");
        }
      } catch {
        sonioxConfigRef.current = { configured: false };
        setSttEngine("webspeech");
      }

      setCallStatus("connected");

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);

      const greetingMsg: MessageItem = {
        id: `local-greeting-${Date.now()}`,
        role: "assistant",
        content: FIRST_GREETING,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        isPartial: false,
      };
      setMessages([greetingMsg]);

      await speakText(FIRST_GREETING, () => {
        if (isActiveRef.current && !isMutedRef.current) {
          startListening();
        }
      });
    },
    [speakText, startListening]
  );

  const endCall = useCallback(() => {
    isActiveRef.current = false;
    stopStt();
    stopAudioPlayback();
    if (timerRef.current) clearInterval(timerRef.current);
    setIsProcessing(false);
    setCallStatus("ended");
  }, [stopAudioPlayback, stopStt]);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMutedRef.current;
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (nextMuted) {
      stopStt();
    } else if (isActiveRef.current && !isSpeakingRef.current) {
      startListening();
    }
  }, [startListening, stopStt]);

  useEffect(() => {
    return () => {
      isActiveRef.current = false;
      stopStt();
      stopAudioPlayback();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [stopAudioPlayback, stopStt]);

  return {
    callStatus,
    isMuted,
    isSpeaking,
    isProcessing,
    sttEngine,
    speechLang,
    setSpeechLang,
    duration,
    messages,
    errorMessage,
    startCall,
    endCall,
    toggleMute,
    sendTextMessage: handleUserTurn,
  };
}
