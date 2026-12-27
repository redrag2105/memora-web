"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useSoundwaveRecorder(onFile: (audio: Blob) => void) {
  const active = useRef<{ recorder: MediaRecorder; timer: number; stream: MediaStream; elapsed: number; started?: number }>(null);
  const generation = useRef(0);
  const [status, setStatus] = useState<"idle" | "requesting" | "recording" | "paused" | "stopping">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => () => {
    generation.current++;
    const capture = active.current;
    if (capture) {
      window.clearInterval(capture.timer);
      if (capture.recorder.state !== "inactive") capture.recorder.stop();
      capture.stream.getTracks().forEach((track) => track.stop());
      active.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    const capture = active.current;
    if (capture && capture.recorder.state !== "inactive") {
      window.clearInterval(capture.timer);
      setStatus("stopping");
      capture.recorder.stop();
    }
  }, []);

  useEffect(() => {
    function onVisibility() { if (document.visibilityState === "hidden") stop(); }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [stop]);

  function togglePause() {
    const capture = active.current;
    if (!capture) return;
    if (capture.recorder.state === "recording" && capture.started !== undefined) {
      capture.recorder.pause();
      capture.elapsed += performance.now() - capture.started;
      capture.started = undefined;
      setElapsed(capture.elapsed);
      setStatus("paused");
    } else if (capture.recorder.state === "paused") {
      capture.recorder.resume();
      capture.started = performance.now();
      setStatus("recording");
    }
  }

  async function start() {
    if (status !== "idle" || active.current) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Recording is unavailable in this browser. Upload an audio file instead.");
      return;
    }
    const attempt = ++generation.current;
    setStatus("requesting");
    setElapsed(0);
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (attempt !== generation.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mimeType = ["audio/mp4", "audio/webm;codecs=opus", "audio/ogg;codecs=opus"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      let failed = false;
      const finish = () => {
        window.clearInterval(timer);
        stream?.getTracks().forEach((track) => track.stop());
        if (attempt === generation.current) { active.current = null; setStatus("idle"); }
      };
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onerror = () => {
        failed = true;
        if (attempt === generation.current) setError("Recording stopped unexpectedly. Try again or upload audio.");
        chunks.length = 0;
        finish();
      };
      recorder.onstop = () => {
        finish();
        if (attempt !== generation.current || failed) return;
        if (chunks.length) onFile(new Blob(chunks, { type: recorder.mimeType }));
        else setError("The recording is empty. Record at least three seconds or upload an audio file.");
      };
      recorder.start(250);
      const timer = window.setInterval(() => {
        const capture = active.current;
        if (capture?.started === undefined) return;
        const elapsedMs = capture.elapsed + performance.now() - capture.started;
        setElapsed(Math.min(elapsedMs, 30_000));
        if (elapsedMs >= 30_000) stop();
      }, 100);
      active.current = { recorder, stream, elapsed: 0, started: performance.now(), timer };
      setStatus("recording");
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      if (attempt !== generation.current) return;
      setStatus("idle");
      setError(cause instanceof DOMException && cause.name === "NotAllowedError"
        ? "Microphone access was denied. Allow access in your browser or upload audio."
        : "The microphone could not start. Try again or upload audio.");
    }
  }

  return { status, elapsed, error, start, stop, togglePause, clearError: () => setError("") };
}
