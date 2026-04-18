import { useRef, useState, useEffect, useCallback } from "react";
import { Button } from "./Button";

interface Props {
  onPhotosChange: (files: File[]) => void;
}

const SLOTS = [
  { label: "Front",        icon: "😐", hint: "Look straight at the camera",          arrow: null    },
  { label: "Slight Left",  icon: "👈", hint: "Turn your head slightly to the left",   arrow: "left"  },
  { label: "Slight Right", icon: "👉", hint: "Turn your head slightly to the right",  arrow: "right" },
  { label: "Tilt Up",      icon: "⬆️", hint: "Tilt your chin slightly upward",        arrow: "up"    },
  { label: "Tilt Down",    icon: "⬇️", hint: "Tilt your chin slightly downward",      arrow: "down"  },
  { label: "Relaxed",      icon: "🙂", hint: "Relax — slight smile is fine",          arrow: null    },
];

export function CameraCapture({ onPhotosChange }: Props) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // One file per slot (null = not yet taken)
  const [slots, setSlots]           = useState<(File | null)[]>(Array(SLOTS.length).fill(null));
  const [previews, setPreviews]     = useState<(string | null)[]>(Array(SLOTS.length).fill(null));
  const [activeSlot, setActiveSlot] = useState<number | null>(null); // which slot is being captured
  const [cameraOn, setCameraOn]     = useState(false);
  const [countdown, setCountdown]   = useState<number | null>(null);
  const [flash, setFlash]           = useState(false);
  const [error, setError]           = useState("");

  const currentGuide = activeSlot !== null ? SLOTS[activeSlot] : null;
  const filledCount  = slots.filter(Boolean).length;
  const allFilled    = filledCount === SLOTS.length;

  // ── Attach stream after video element mounts ──────────────────────────────
  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraOn]);

  useEffect(() => () => stopCamera(), []);

  // Notify parent after slots state settles (avoids setState-during-render warning)
  useEffect(() => {
    onPhotosChange(slots.filter(Boolean) as File[]);
  }, [slots]); // eslint-disable-line react-hooks/exhaustive-deps

  const startCamera = useCallback(async (slotIndex: number) => {
    setError("");
    setActiveSlot(slotIndex);
    if (streamRef.current) {
      // camera already running, just switch active slot
      setCameraOn(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
    } catch (e: any) {
      setActiveSlot(null);
      if (e?.name === "NotAllowedError") {
        setError("Camera permission denied. Allow camera access in your browser settings.");
      } else if (e?.name === "NotFoundError") {
        setError("No camera found on this device.");
      } else {
        setError("Could not start camera. Please try again.");
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
    setActiveSlot(null);
    setCountdown(null);
  }, []);

  const captureFrame = useCallback(() => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || activeSlot === null || video.readyState < 2) return;

    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d")!;
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    ctx.restore();

    canvas.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `face_slot${activeSlot}_${Date.now()}.jpg`, { type: "image/jpeg" });
      const previewUrl = URL.createObjectURL(blob);

      setSlots(prev => {
        const next = [...prev];
        next[activeSlot] = file;
        return next;
      });
      setPreviews(prev => {
        const next = [...prev];
        // revoke old preview URL to avoid memory leak
        if (next[activeSlot]) URL.revokeObjectURL(next[activeSlot]!);
        next[activeSlot] = previewUrl;
        return next;
      });

      setFlash(true);
      setTimeout(() => setFlash(false), 250);

      // Auto-advance to next empty slot, or stop if all filled
      const nextEmpty = slots.findIndex((s, i) => i > activeSlot && s === null);
      if (nextEmpty !== -1) {
        setActiveSlot(nextEmpty);
      } else {
        // check from beginning for any remaining empty
        const firstEmpty = slots.findIndex((s, i) => i !== activeSlot && s === null);
        if (firstEmpty !== -1) {
          setActiveSlot(firstEmpty);
        } else {
          stopCamera();
        }
      }
    }, "image/jpeg", 0.92);
  }, [activeSlot, slots, onPhotosChange, stopCamera]);

  const startCountdown = useCallback(() => {
    let count = 3;
    setCountdown(count);
    const id = setInterval(() => {
      count -= 1;
      setCountdown(count);
      if (count === 0) {
        clearInterval(id);
        setCountdown(null);
        captureFrame();
      }
    }, 1000);
  }, [captureFrame]);

  return (
    <div className="space-y-4">
      {/* Slot grid */}
      <div className="grid grid-cols-3 gap-2">
        {SLOTS.map((slot, i) => {
          const preview = previews[i];
          const isCurrent = activeSlot === i && cameraOn;
          return (
            <button
              key={i}
              onClick={() => startCamera(i)}
              className={`relative rounded-xl overflow-hidden border-2 transition-all aspect-square flex flex-col items-center justify-center text-center
                ${isCurrent ? "border-indigo-500 ring-2 ring-indigo-400/40" : preview ? "border-emerald-400" : "border-dashed border-gray-300 hover:border-indigo-400 bg-gray-50"}`}
            >
              {preview ? (
                <>
                  <img src={preview} alt={slot.label} className="w-full h-full object-cover" style={{ transform: "scaleX(-1)" }} />
                  {/* Retake overlay on hover */}
                  <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                    <span className="text-white text-lg">🔄</span>
                    <span className="text-white text-xs font-medium">Retake</span>
                  </div>
                  {/* Done badge */}
                  <div className="absolute top-1 right-1 bg-emerald-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">✓</div>
                </>
              ) : (
                <div className="p-2">
                  <span className="text-2xl block mb-1">{slot.icon}</span>
                  <span className="text-xs text-gray-500 font-medium">{slot.label}</span>
                  {isCurrent && <span className="block text-xs text-indigo-600 mt-1">● Live</span>}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Progress */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>{filledCount} / {SLOTS.length} photos taken</span>
        <span className={filledCount >= SLOTS.length ? "text-emerald-600 font-semibold" : "text-amber-600 font-semibold"}>
          {allFilled ? "✓ All angles captured" : `${SLOTS.length - filledCount} remaining`}
        </span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-1.5">
        <div
          className="h-1.5 rounded-full transition-all duration-500"
          style={{
            width: `${(filledCount / SLOTS.length) * 100}%`,
            background: allFilled ? "linear-gradient(to right,#10b981,#34d399)" : "linear-gradient(to right,#f59e0b,#fbbf24)",
          }}
        />
      </div>

      {/* Camera viewfinder */}
      {cameraOn && currentGuide && (
        <div className="space-y-2">
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-center gap-3">
            <span className="text-2xl">{currentGuide.icon}</span>
            <div>
              <p className="text-sm font-semibold text-indigo-700">{currentGuide.label}</p>
              <p className="text-xs text-gray-500">{currentGuide.hint}</p>
            </div>
          </div>

          <div className="relative rounded-xl overflow-hidden bg-black" style={{ aspectRatio: "4/3" }}>
            <video
              ref={videoRef}
              autoPlay muted playsInline
              style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)", display: "block" }}
            />

            {/* Oval guide */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div style={{
                width: "44%", height: "74%",
                border: "3px solid rgba(255,255,255,0.85)",
                borderRadius: "50%",
                boxShadow: "0 0 0 9999px rgba(0,0,0,0.38)",
              }} />
            </div>

            {/* Direction arrow */}
            {currentGuide.arrow && (
              <span className="absolute text-white text-5xl font-bold animate-bounce pointer-events-none"
                style={{
                  ...(currentGuide.arrow === "left"  && { left: "6%",   top: "50%",    transform: "translateY(-50%)" }),
                  ...(currentGuide.arrow === "right" && { right: "6%",  top: "50%",    transform: "translateY(-50%)" }),
                  ...(currentGuide.arrow === "up"    && { top: "6%",    left: "50%",   transform: "translateX(-50%)" }),
                  ...(currentGuide.arrow === "down"  && { bottom: "6%", left: "50%",   transform: "translateX(-50%)" }),
                }}
              >
                {currentGuide.arrow === "left" && "←"}
                {currentGuide.arrow === "right" && "→"}
                {currentGuide.arrow === "up" && "↑"}
                {currentGuide.arrow === "down" && "↓"}
              </span>
            )}

            {/* Countdown */}
            {countdown !== null && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 pointer-events-none">
                <span className="text-white font-bold" style={{ fontSize: "6rem" }}>
                  {countdown === 0 ? "📸" : countdown}
                </span>
              </div>
            )}

            {flash && <div className="absolute inset-0 bg-white/70 pointer-events-none" />}

            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3 pointer-events-none">
              <p className="text-white text-xs text-center">
                Center your face in the oval · Good lighting · No hat or mask
              </p>
            </div>
          </div>

          <canvas ref={canvasRef} className="hidden" />

          <div className="flex gap-2">
            <Button className="flex-1" onClick={startCountdown} disabled={countdown !== null}>
              {countdown !== null ? `Capturing in ${countdown}...` : "📸 Capture (3s)"}
            </Button>
            <Button variant="ghost" onClick={captureFrame} disabled={countdown !== null}>Snap</Button>
            <Button variant="danger" onClick={stopCamera}>Close</Button>
          </div>
        </div>
      )}

      {error && <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3"><p className="text-xs text-red-600">{error}</p></div>}
    </div>
  );
}
