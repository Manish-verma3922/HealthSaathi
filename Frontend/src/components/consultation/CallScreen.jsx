import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { useRingTone } from "./useRingTone";

const Avatar = ({ person, size = "h-24 w-24 text-3xl" }) =>
  person?.profileImage ? (
    <img src={person.profileImage} alt="" className={`${size} rounded-full object-cover ring-4 ring-white/20`} />
  ) : (
    <span className={`${size} flex items-center justify-center rounded-full bg-emerald-700 font-bold text-white ring-4 ring-white/20`}>
      {person?.name?.[0]?.toUpperCase() ?? "?"}
    </span>
  );

const StreamVideo = ({ stream, muted = false, className }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
};

const formatDuration = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

// Counts up from 00:00; it remounts (and restarts) each time a call connects.
const CallTimer = () => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return formatDuration(seconds);
};

const RoundButton = ({ label, onClick, className, children }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label} className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition ${className}`}>
    {children}
  </button>
);

// Full-screen call view: ringing, incoming, connecting and in-call states.
const CallScreen = ({ call, other }) => {
  const { phase, kind, localStream, remoteStream, muted, cameraOff } = call;
  useRingTone(phase === "incoming");

  if (phase === "idle") return null;
  const isVideo = kind === "video";
  const statusText = {
    incoming: `Incoming ${isVideo ? "video" : "voice"} call…`,
    outgoing: "Ringing…",
    connecting: "Connecting…",
    connected: <CallTimer />,
  }[phase];
  const showRemoteVideo = isVideo && phase === "connected" && remoteStream?.getVideoTracks().length > 0;

  return (
    <div role="dialog" aria-label="Call" className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white">
      {showRemoteVideo ? (
        <StreamVideo stream={remoteStream} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          {/* Voice calls (and video before it connects) still need the remote audio. */}
          {remoteStream && <StreamVideo stream={remoteStream} className="hidden" />}
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <Avatar person={other} />
            <p className="text-2xl font-bold">{other?.name}</p>
            <p className="text-sm text-slate-300">{statusText}</p>
          </div>
        </>
      )}

      {showRemoteVideo && (
        <div className="absolute left-0 right-0 top-0 bg-linear-to-b from-black/60 to-transparent p-4">
          <p className="font-bold">{other?.name}</p>
          <p className="text-sm text-slate-200">{statusText}</p>
        </div>
      )}

      {isVideo && localStream && !cameraOff && phase !== "incoming" && (
        <StreamVideo stream={localStream} muted className="absolute bottom-28 right-4 h-40 w-28 rounded-2xl border-2 border-white/30 object-cover shadow-xl sm:h-48 sm:w-36" />
      )}

      <div className="relative z-10 flex items-center justify-center gap-5 pb-10 pt-4">
        {phase === "incoming" ? (
          <>
            <RoundButton label="Decline" onClick={call.decline} className="bg-red-600 hover:bg-red-700"><PhoneOff size={24} /></RoundButton>
            <RoundButton label="Answer" onClick={call.accept} className="animate-pulse bg-green-600 hover:bg-green-700">
              {isVideo ? <Video size={24} /> : <Phone size={24} />}
            </RoundButton>
          </>
        ) : (
          <>
            <RoundButton label={muted ? "Unmute" : "Mute"} onClick={call.toggleMute} className={muted ? "bg-white/90" : "bg-white/20 hover:bg-white/30"}>
              {muted ? <MicOff size={22} className="text-slate-900" /> : <Mic size={22} />}
            </RoundButton>
            {isVideo && (
              <RoundButton label={cameraOff ? "Turn camera on" : "Turn camera off"} onClick={call.toggleCamera} className={cameraOff ? "bg-white/90" : "bg-white/20 hover:bg-white/30"}>
                {cameraOff ? <VideoOff size={22} className="text-slate-900" /> : <Video size={22} />}
              </RoundButton>
            )}
            <RoundButton label="End call" onClick={call.hangUp} className="bg-red-600 hover:bg-red-700"><PhoneOff size={24} /></RoundButton>
          </>
        )}
      </div>
    </div>
  );
};

export default CallScreen;
