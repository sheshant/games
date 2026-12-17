"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./sl.module.css";

// Rotation that brings each face to the front. Opposite faces add up to 7.
const FACE_ROT: Record<number, [number, number]> = {
  1: [0, 0],
  6: [0, 180],
  3: [0, -90],
  4: [0, 90],
  2: [-90, 0],
  5: [90, 0],
};

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACE_CLASS: Record<number, string> = {
  1: styles.f1,
  2: styles.f2,
  3: styles.f3,
  4: styles.f4,
  5: styles.f5,
  6: styles.f6,
};

export const ROLL_MS = 1000;

type Props = {
  /** Face to land on. */
  value: number;
  /** Increment to throw the dice (both for your own roll and to replay the opponent's). */
  throwKey: number;
  canRoll: boolean;
  onRoll: () => void;
  label: string;
  /** True when the label is addressed to this player ("Your roll"), to colour it. */
  mine?: boolean;
  hint?: string;
};

export default function Dice({ value, throwKey, canRoll, onRoll, label, mine, hint }: Props) {
  const [rot, setRot] = useState<[number, number]>(FACE_ROT[value] ?? [0, 0]);
  const [shaking, setShaking] = useState(false);
  const [landed, setLanded] = useState(false);
  const turns = useRef(0);
  const [motionReady, setMotionReady] = useState(false);
  const [motionSupported, setMotionSupported] = useState(false);
  const lastShake = useRef(0);
  const rollRef = useRef(onRoll);
  const canRef = useRef(canRoll);

  useEffect(() => {
    rollRef.current = onRoll;
    canRef.current = canRoll;
  });

  // Throw: spin a few whole turns plus the target face, always forwards so it never unwinds.
  useEffect(() => {
    if (throwKey === 0) return;
    turns.current += 2 + Math.floor(Math.random() * 2);
    const [x, y] = FACE_ROT[value];
    const extraX = 360 * turns.current;
    const extraY = 360 * (turns.current + 1);
    const frame = requestAnimationFrame(() => {
      setLanded(false);
      setRot([x + extraX, y + extraY]);
    });
    const t = setTimeout(() => {
      setLanded(true);
      navigator.vibrate?.(35);
    }, ROLL_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(t);
    };
  }, [throwKey, value]);

  useEffect(() => {
    const touch = typeof window !== "undefined" && "DeviceMotionEvent" in window && matchMedia("(pointer: coarse)").matches;
    const raf = requestAnimationFrame(() => setMotionSupported(touch));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Shake the phone to roll.
  useEffect(() => {
    if (!motionReady) return;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.acceleration;
      if (!a) return;
      const force = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      const now = Date.now();
      if (force > 16 && canRef.current && now - lastShake.current > 1500) {
        lastShake.current = now;
        rollRef.current();
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
  }, [motionReady]);

  async function enableMotion() {
    const DM = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof DM.requestPermission === "function") {
      const res = await DM.requestPermission().catch(() => "denied");
      if (res !== "granted") return;
    }
    setMotionReady(true);
  }

  const release = () => {
    if (!shaking) return;
    setShaking(false);
    if (canRoll) onRoll();
  };

  const tossStyle = throwKey > 0 ? { animationDuration: `${ROLL_MS}ms` } : undefined;

  return (
    <div className={`${styles.diceArea} ${canRoll ? styles.diceAreaReady : ""}`}>
      <button
        type="button"
        className={`${styles.diceButton} ${canRoll ? styles.diceReady : ""}`}
        disabled={!canRoll}
        aria-label={canRoll ? "Roll the dice" : label}
        onPointerDown={(e) => {
          if (!canRoll) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setShaking(true);
        }}
        onPointerUp={release}
        onPointerCancel={() => setShaking(false)}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && canRoll && !e.repeat) {
            e.preventDefault();
            onRoll();
          }
        }}
      >
        {/* Keyed by throwKey so the toss and its shadow restart on every throw. */}
        <span key={`s${throwKey}`} className={`${styles.shadow} ${throwKey > 0 ? styles.shadowToss : ""}`} style={tossStyle} />
        <span className={`${styles.diceShake} ${shaking ? styles.shaking : ""} ${landed ? styles.landed : ""}`}>
          <span key={`t${throwKey}`} className={throwKey > 0 ? styles.toss : undefined} style={tossStyle}>
            <span className={styles.diceScene}>
              <span
                className={styles.cube}
                style={{ transform: `rotateX(${rot[0]}deg) rotateY(${rot[1]}deg)`, transitionDuration: `${ROLL_MS}ms` }}
              >
                {[1, 2, 3, 4, 5, 6].map((f) => (
                  <span key={f} className={`${styles.face} ${FACE_CLASS[f]}`}>
                    {Array.from({ length: 9 }, (_, i) => (
                      <span key={i} className={PIPS[f].includes(i) ? styles.pip : undefined} />
                    ))}
                  </span>
                ))}
              </span>
            </span>
          </span>
        </span>
      </button>
      <div className={styles.diceText}>
        <p className={`${styles.diceLabel} ${mine ? styles.diceLabelMine : ""}`} aria-live="polite">
          {label}
        </p>
        {canRoll && <p className={styles.diceHint}>Hold to shake, let go to throw.</p>}
        {!canRoll && hint && <p className={styles.diceHint}>{hint}</p>}
        {motionSupported && !motionReady && (
          <button type="button" className={styles.linkButton} onClick={enableMotion}>
            Turn on shake-to-roll
          </button>
        )}
      </div>
    </div>
  );
}
