import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import { useRealtimeEvent } from "../../realtime/useRealtime";

// A one-to-one audio/video call between the patient's and the doctor's browsers (WebRTC).
// The two browsers exchange their connection details ("signals") through our API, then
// audio and video flow directly between them.
//
// phase: idle → outgoing (ringing the other side) | incoming (they are calling) → connecting → connected

const FAST_POLL_MS = 1000;
const SLOW_POLL_MS = 4000;

const mediaError = (error) => {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    return "Calls need a secure (https) page or localhost, and a browser with camera support.";
  }
  if (error?.name === "NotAllowedError") return "Allow microphone and camera access for this site, then try again.";
  if (error?.name === "NotFoundError") return "No microphone or camera was found on this device.";
  if (error?.name === "NotReadableError") return "Your camera or microphone is being used by another app.";
  return error?.message || "The call could not be started.";
};

export const useCall = ({ appointmentId, token, iceServers, serverCall, myUserId }) => {
  const [phase, setPhase] = useState("idle");
  const [kind, setKind] = useState("video");
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [error, setError] = useState("");
  const [incoming, setIncoming] = useState(null);

  const pcRef = useRef(null);
  const callIdRef = useRef(null);
  const lastSignalRef = useRef("");
  const pendingCandidatesRef = useRef([]);
  const localRef = useRef(null);
  const phaseRef = useRef("idle");
  const handledCallRef = useRef(null);
  const base = `/consultations/${appointmentId}`;

  const setPhaseBoth = (next) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const cleanup = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current = null;
    callIdRef.current = null;
    lastSignalRef.current = "";
    pendingCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
    setIncoming(null);
    setPhaseBoth("idle");
  }, []);

  const sendSignal = useCallback((type, payload) =>
    api.post(`${base}/call/signals`, { callId: callIdRef.current, type, payload }, { token }).catch(() => {}),
  [base, token]);

  const createPeer = useCallback((stream) => {
    const pc = new RTCPeerConnection({ iceServers });
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) sendSignal("candidate", candidate.toJSON());
    };
    pc.ontrack = ({ streams }) => {
      if (streams[0]) setRemoteStream(streams[0]);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") setPhaseBoth("connected");
      if (pc.connectionState === "failed") {
        setError("The call could not connect. Check both internet connections and try again.");
      }
    };
    pcRef.current = pc;
    return pc;
  }, [iceServers, sendSignal]);

  const getMedia = async (callKind) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: callKind === "video" ? { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } : false,
    });
    localRef.current = stream;
    setLocalStream(stream);
    return stream;
  };

  const addCandidate = async (candidate) => {
    const pc = pcRef.current;
    if (!pc) return;
    if (!pc.remoteDescription) {
      pendingCandidatesRef.current.push(candidate);
      return;
    }
    await pc.addIceCandidate(candidate).catch(() => {});
  };

  const flushCandidates = async () => {
    const queued = pendingCandidatesRef.current;
    pendingCandidatesRef.current = [];
    for (const candidate of queued) await pcRef.current?.addIceCandidate(candidate).catch(() => {});
  };

  // Reads the other browser's signals and applies them.
  const pollSignals = useCallback(async () => {
    const callId = callIdRef.current;
    const pc = pcRef.current;
    if (!callId || !pc) return;
    const after = lastSignalRef.current ? `&after=${lastSignalRef.current}` : "";
    const { signals, call } = await api.get(`${base}/call/signals?callId=${callId}${after}`, { token });
    for (const signal of signals) {
      lastSignalRef.current = signal._id;
      if (signal.type === "offer" && !pc.remoteDescription) {
        await pc.setRemoteDescription(signal.payload);
        await flushCandidates();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSignal("answer", { type: answer.type, sdp: answer.sdp });
      } else if (signal.type === "answer" && !pc.remoteDescription) {
        await pc.setRemoteDescription(signal.payload);
        await flushCandidates();
        setPhaseBoth("connecting");
      } else if (signal.type === "candidate") {
        await addCandidate(signal.payload);
      }
    }
    if (call?.callId === callId && call.status === "ended") cleanup();
  }, [base, token, sendSignal, cleanup]);

  // The other browser sent connection details: read them at once instead of waiting for the next poll.
  useRealtimeEvent(["outgoing", "connecting", "connected"].includes(phase) ? "consultation:signal" : [], () => {
    pollSignals().catch(() => {});
  });

  // Keep polling signals while a call is set up or running.
  useEffect(() => {
    if (!["outgoing", "connecting", "connected"].includes(phase)) return undefined;
    let stopped = false;
    let timer;
    const tick = async () => {
      try {
        await pollSignals();
      } catch {
        // A missed poll is retried on the next tick.
      }
      if (!stopped) timer = setTimeout(tick, phaseRef.current === "connected" ? SLOW_POLL_MS : FAST_POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [phase, pollSignals]);

  // React to the call state the room polls from the server.
  useEffect(() => {
    if (!serverCall) return;
    const mine = String(serverCall.startedBy) === String(myUserId);
    if (serverCall.status === "ringing" && !mine && phaseRef.current === "idle" && handledCallRef.current !== serverCall.callId) {
      setIncoming(serverCall);
      setKind(serverCall.kind);
      setPhaseBoth("incoming");
    }
    if (serverCall.status === "ended" && serverCall.callId === (callIdRef.current ?? incoming?.callId)) {
      cleanup();
    }
  }, [serverCall, myUserId, incoming, cleanup]);

  const startCall = async (callKind) => {
    if (phaseRef.current !== "idle") return;
    setError("");
    setKind(callKind);
    try {
      const stream = await getMedia(callKind);
      const { call } = await api.post(`${base}/call`, { kind: callKind }, { token });
      callIdRef.current = call.callId;
      handledCallRef.current = call.callId;
      const pc = createPeer(stream);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendSignal("offer", { type: offer.type, sdp: offer.sdp });
      setPhaseBoth("outgoing");
    } catch (startError) {
      setError(startError.status ? startError.message : mediaError(startError));
      if (callIdRef.current) api.post(`${base}/call/end`, { callId: callIdRef.current }, { token }).catch(() => {});
      cleanup();
    }
  };

  const accept = async () => {
    if (!incoming) return;
    setError("");
    handledCallRef.current = incoming.callId;
    try {
      const stream = await getMedia(incoming.kind);
      await api.post(`${base}/call/answer`, { callId: incoming.callId }, { token });
      callIdRef.current = incoming.callId;
      createPeer(stream);
      setIncoming(null);
      setPhaseBoth("connecting");
    } catch (acceptError) {
      setError(acceptError.status ? acceptError.message : mediaError(acceptError));
      api.post(`${base}/call/end`, { callId: incoming.callId }, { token }).catch(() => {});
      cleanup();
    }
  };

  const hangUp = async () => {
    const callId = callIdRef.current ?? incoming?.callId;
    if (callId) handledCallRef.current = callId;
    cleanup();
    if (callId) await api.post(`${base}/call/end`, { callId }, { token }).catch(() => {});
  };

  const toggleMute = () => {
    const next = !muted;
    localRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next; });
    setMuted(next);
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    localRef.current?.getVideoTracks().forEach((track) => { track.enabled = !next; });
    setCameraOff(next);
  };

  // Leaving the page ends the call cleanly.
  useEffect(() => () => {
    const callId = callIdRef.current;
    if (callId) api.post(`${base}/call/end`, { callId }, { token }).catch(() => {});
    pcRef.current?.close();
    localRef.current?.getTracks().forEach((track) => track.stop());
  }, [base, token]);

  return {
    phase, kind, localStream, remoteStream, muted, cameraOff, error, incoming,
    startCall, accept, decline: hangUp, hangUp, toggleMute, toggleCamera, clearError: () => setError(""),
  };
};
