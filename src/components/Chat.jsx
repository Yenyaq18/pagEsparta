import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

const WELCOME = "¡Hola! Soy el asistente de Academia Esparta. Te ayudo con nuestros programas, requisitos e inscripciones.";
const SUGGESTIONS = ["Ver programas", "Consultar requisitos", "Cómo me inscribo"];
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "https://esparta-chat-api-01.azurewebsites.net"
).replace(/\/+$/, "");

function AssistantAvatar({ className = "" }) {
  return (
    <svg className={`assistant-avatar ${className}`} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#f3e9dc" />
      <path d="M10 62c1-10 8-16 22-16s21 6 22 16H10Z" fill="#182538" />
      <path d="M26 45h12v8H26z" fill="#d9e0e5" />
      <path d="M22 51h20l-4 11H26l-4-11Z" fill="#a32424" />
      <path d="M32 53v8" stroke="#d3b57d" strokeWidth="2" />
      <path d="M25 14V9h14v5" stroke="#526174" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="8" r="3" fill="#a32424" stroke="#d3b57d" strokeWidth="1.5" />
      <rect x="11" y="23" width="7" height="16" rx="3.5" fill="#a32424" />
      <rect x="46" y="23" width="7" height="16" rx="3.5" fill="#a32424" />
      <rect x="15" y="15" width="34" height="34" rx="11" fill="#26364a" stroke="#d3b57d" strokeWidth="2" />
      <path d="M23 20h18" stroke="#a32424" strokeWidth="3" strokeLinecap="round" />
      <rect x="19" y="24" width="26" height="18" rx="7" fill="#e9eef0" />
      <circle cx="26" cy="32" r="2.5" fill="#a32424" />
      <circle cx="38" cy="32" r="2.5" fill="#a32424" />
      <path d="M27 37h10" stroke="#526174" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 47h20" stroke="#d3b57d" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default function Chat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([{ role: "bot", text: WELCOME }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [conversationId, setConversationId] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const launcherRef = useRef(null);
  const recognitionRef = useRef(null);
  const voiceEnabledRef = useRef(true);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    } else if (wasOpenRef.current) {
      launcherRef.current?.focus();
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      setIsListening(false);
    }
    wasOpenRef.current = isOpen;
    if (!isOpen) {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return undefined;
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  useEffect(() => () => {
    recognitionRef.current?.abort();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  function speak(replyText) {
    if (!voiceEnabledRef.current || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    window.speechSynthesis.cancel();
    const clean = replyText.replace(/[#*_`>-]/g, "");
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "es-PE";
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function toggleVoiceOutput() {
    const enabled = !voiceEnabledRef.current;
    voiceEnabledRef.current = enabled;
    setVoiceEnabled(enabled);
    if (!enabled) {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }

  function toggleVoiceInput() {
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("El reconocimiento de voz no está disponible en este navegador. Prueba con Chrome o Edge.");
      return;
    }

    setVoiceError("");
    const recognition = new SpeechRecognition();
    recognition.lang = "es-PE";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript.trim();
      if (!transcript) {
        setVoiceError("No pude reconocer tu pregunta. Inténtalo otra vez.");
        return;
      }
      setInput(transcript);
      send(transcript);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === "aborted") {
        return;
      } else if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceError("No tengo permiso para usar el micrófono. Habilítalo en la configuración del navegador.");
      } else if (event.error === "no-speech") {
        setVoiceError("No escuché nada. Pulsa el micrófono e inténtalo otra vez.");
      } else if (event.error === "audio-capture") {
        setVoiceError("No se encontró un micrófono disponible en este dispositivo.");
      } else {
        setVoiceError("No se pudo reconocer el audio. Inténtalo nuevamente.");
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      if (recognitionRef.current === recognition) recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceError("No se pudo iniciar el micrófono. Verifica los permisos del navegador.");
    }
  }

  async function send(text) {
    const message = text.trim();
    if (!message || loading) return;
    setMessages((m) => [...m, { role: "user", text: message }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error de conexión.");
      setConversationId(data.conversationId);
      setMessages((m) => [...m, { role: "bot", text: data.reply }]);
      speak(data.reply);
    } catch (e) {
      setMessages((m) => [...m, { role: "bot", text: e.message, error: true }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat-widget">
      {isOpen && (
        <section className="chat" id="esparta-chat" role="dialog" aria-label="Asistente virtual de Academia Esparta">
            <header className="chat__head">
              <div className={`chat__avatar${loading ? " is-thinking" : ""}${isSpeaking ? " is-speaking" : ""}${isListening ? " is-listening" : ""}`} aria-hidden="true">
                <AssistantAvatar />
              </div>

              <div>
                <strong>Asistente Esparta</strong>
                <small>
                  <span className="chat__dot" aria-hidden="true" />
                  {loading ? "Consultando agente..." : isSpeaking ? "Respondiendo por voz..." : isListening ? "Escuchando tu pregunta..." : voiceEnabled ? "En línea · Listo para ayudarte" : "Voz desactivada · En línea"}
                </small>
              </div>
              <button
                className={`chat__voice-toggle${voiceEnabled ? "" : " is-muted"}`}
                type="button"
                onClick={toggleVoiceOutput}
                aria-label={voiceEnabled ? "Desactivar voz de respuestas" : "Activar voz de respuestas"}
                aria-pressed={voiceEnabled}
                title={voiceEnabled ? "Desactivar voz de respuestas" : "Activar voz de respuestas"}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                  {voiceEnabled ? (
                    <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>
                  ) : (
                    <path d="m16 9 5 6m0-6-5 6" />
                  )}
                </svg>
              </button>
              <button className="chat__close" type="button" onClick={() => setIsOpen(false)} aria-label="Cerrar asistente">
                &times;
              </button>
            </header>

            <div className="chat__list" ref={listRef} role="log" aria-live="polite">
              {messages.map((m, i) => (
                <div key={i} className={`msg msg--${m.role}${m.error ? " msg--error" : ""}`}>
                  {m.role === "bot" && !m.error ? (
                    <ReactMarkdown>{m.text}</ReactMarkdown>
                  ) : (
                    m.text
                  )}
                </div>
              ))}
              {loading && <p className="msg msg--bot msg--typing" aria-label="Escribiendo"><i /><i /><i /></p>}
            </div>

            {messages.length === 1 && (
              <div className="chat__quick">
                <p>Elige un tema o escribe tu consulta:</p>
                <div className="chat__chips">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)}>{s}</button>
                  ))}
                </div>
              </div>
            )}

            {voiceError && <p className="chat__voice-error" role="status">{voiceError}</p>}
            <form className="chat__form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
              <input ref={inputRef} value={input} onChange={(e) => { setInput(e.target.value); setVoiceError(""); }} placeholder="Escribe o habla tu consulta" maxLength={1000} aria-label="Tu consulta" />
              <button className={`chat__mic${isListening ? " is-listening" : ""}`} type="button" onClick={toggleVoiceInput} disabled={loading} aria-label={isListening ? "Detener grabación" : "Preguntar por voz"} aria-pressed={isListening}>
                {isListening ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" /></svg>
                )}
              </button>
              <button type="submit" disabled={loading || !input.trim()}>Enviar</button>
            </form>
        </section>
      )}

      <button
        ref={launcherRef}
        className={`chat-launcher${isOpen ? " chat-launcher--open" : ""}`}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Cerrar asistente virtual" : "Abrir asistente virtual"}
        aria-expanded={isOpen}
        aria-controls="esparta-chat"
      >
        <AssistantAvatar />
      </button>
    </div>
  );
}