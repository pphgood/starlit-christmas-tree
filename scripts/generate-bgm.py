"""
Synthesize a lush 32.0-second 48kHz Stereo Christmas Music Box + Cinematic Pad + Synced SFX soundtrack.
Exact timestamps match src/director/ShowcaseDirector.js!
"""
import math
import os
import struct
import wave

SR = 48000
DURATION = 32.0
N = int(SR * DURATION)

# Check if numpy is available for fast vectorized synthesis
try:
    import numpy as np
    HAS_NP = True
except ImportError:
    HAS_NP = False


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def synthesize_numpy():
    left = np.zeros(N, dtype=np.float64)
    right = np.zeros(N, dtype=np.float64)
    t_all = np.arange(N, dtype=np.float64) / SR

    rng = np.random.default_rng(20261225)

    def add_note(start_s, dur_s, freq, amp=0.14, pan=0.0, kind="celesta"):
        i0 = max(0, int(start_s * SR))
        i1 = min(N, int((start_s + dur_s) * SR))
        if i1 <= i0:
            return
        lt = np.arange(i1 - i0, dtype=np.float64) / SR
        if kind == "celesta":
            env = np.minimum(1.0, lt / 0.008) * np.exp(-lt * (2.6 / max(0.35, dur_s * 0.45)))
            sig = (
                1.0 * np.sin(2 * np.pi * freq * lt)
                + 0.32 * np.sin(2 * np.pi * freq * 2.0 * lt) * np.exp(-lt * 4.5)
                + 0.14 * np.sin(2 * np.pi * freq * 3.0 * lt) * np.exp(-lt * 7.0)
                + 0.06 * np.sin(2 * np.pi * freq * 5.0 * lt) * np.exp(-lt * 11.0)
            )
        elif kind == "harp":
            env = np.minimum(1.0, lt / 0.012) * np.exp(-lt * 2.2)
            sig = (
                1.0 * np.sin(2 * np.pi * freq * lt)
                + 0.45 * np.sin(2 * np.pi * freq * 2.0 * lt) * np.exp(-lt * 3.2)
                + 0.18 * np.sin(2 * np.pi * freq * 3.0 * lt) * np.exp(-lt * 5.0)
            )
        elif kind == "pad":
            atk = np.minimum(1.0, lt / 0.75)
            rel = np.minimum(1.0, np.maximum(0.0, (dur_s - lt) / 0.9))
            env = atk * rel
            vib = 1.0 + 0.0025 * np.sin(2 * np.pi * 4.8 * lt)
            sig = (
                0.65 * np.sin(2 * np.pi * freq * vib * lt)
                + 0.35 * np.sin(2 * np.pi * freq * 1.003 * lt + 0.5)
                + 0.22 * np.sin(2 * np.pi * freq * 2.0 * lt)
            )
        else:  # bell chime
            env = np.minimum(1.0, lt / 0.005) * np.exp(-lt * 1.65)
            sig = (
                1.0 * np.sin(2 * np.pi * freq * lt)
                + 0.38 * np.sin(2 * np.pi * freq * 2.756 * lt) * np.exp(-lt * 3.5)
                + 0.18 * np.sin(2 * np.pi * freq * 5.404 * lt) * np.exp(-lt * 6.5)
            )

        out = sig * env * amp
        gl = math.sqrt(0.5 * (1.0 - pan))
        gr = math.sqrt(0.5 * (1.0 + pan))
        left[i0:i1] += out * gl
        right[i0:i1] += out * gr

    def add_filtered_noise(start_s, dur_s, amp, f_low, f_high, pan=0.0, shape="swoosh"):
        i0 = max(0, int(start_s * SR))
        i1 = min(N, int((start_s + dur_s) * SR))
        if i1 <= i0:
            return
        L = i1 - i0
        lt = np.arange(L, dtype=np.float64) / SR
        noise = rng.standard_normal(L)
        # Simple resonant bandpass via FFT
        freqs = np.fft.rfftfreq(L, 1.0 / SR)
        spec = np.fft.rfft(noise)
        mask = np.exp(-0.5 * ((freqs - (f_low + f_high) * 0.5) / max(40.0, (f_high - f_low) * 0.45)) ** 2)
        filtered = np.fft.irfft(spec * mask, n=L)
        filtered /= max(1e-6, np.max(np.abs(filtered)))

        if shape == "swoosh":
            env = np.sin(np.pi * lt / dur_s) ** 1.6
        elif shape == "burst":
            env = np.minimum(1.0, lt / 0.015) * np.exp(-lt * (5.2 / max(0.2, dur_s)))
        elif shape == "click":
            env = np.exp(-lt * 95.0)
        else:
            env = np.sin(np.pi * lt / dur_s)

        out = filtered * env * amp
        gl = math.sqrt(0.5 * (1.0 - pan))
        gr = math.sqrt(0.5 * (1.0 + pan))
        left[i0:i1] += out * gl
        right[i0:i1] += out * gr

    # 1) Warm Orchestral String Pad Progression (8 bars x 4s = 32s, F major / D minor nostalgic winter harmony)
    chords = [
        (0.0, 4.4, [53, 60, 65, 69], 0.085),    # Fmaj7
        (4.0, 4.5, [50, 57, 62, 65], 0.095),    # Dm7
        (8.0, 4.5, [46, 53, 58, 62], 0.075),    # Bbmaj7 (intimate for 3D card)
        (12.0, 4.5, [48, 55, 60, 64], 0.070),   # Cadd9
        (16.0, 4.5, [53, 60, 65, 69], 0.080),   # Fmaj7 (open card glow)
        (20.0, 4.5, [46, 53, 58, 65], 0.105),   # Bbmaj9 (3D Heart emotional lift)
        (24.0, 4.5, [48, 55, 60, 67], 0.115),   # Csus4 -> C (Wish Lanterns)
        (28.0, 4.2, [53, 60, 65, 69, 72], 0.125), # Grand Fmaj9 Finale
    ]
    for st, dur, notes, amp in chords:
        for idx, m in enumerate(notes):
            pan = -0.35 + (idx / max(1, len(notes) - 1)) * 0.7
            add_note(st, dur, midi_to_hz(m), amp=amp * 0.42, pan=pan, kind="pad")

    # 2) Dreamy Winter Music Box / Celesta Melody (96 BPM, step = 0.3125s / 0.625s)
    beat = 0.625  # 96 BPM
    melody = [
        # Act 1 (0.6s - 4.5s): Awakened sparkle motif
        (1.0, 77, 1.3), (1.625, 81, 1.2), (2.25, 84, 1.6), (2.875, 88, 1.8), (3.5, 84, 1.4), (4.125, 81, 1.3),
        # Act 2 (4.5s - 9.0s): Shimmering ascent & galaxy swell
        (4.75, 79, 1.3), (5.06, 81, 1.1), (5.375, 84, 1.5), (6.0, 86, 1.6), (6.625, 84, 1.4),
        (7.25, 81, 1.4), (7.875, 79, 1.4), (8.5, 77, 1.6),
        # Act 3 (9.0s - 20.5s): Delicate intimate Music Box lullaby during 3D Wax-Seal Card
        (9.375, 74, 1.6), (10.0, 77, 1.5), (10.625, 81, 1.8), (11.25, 86, 2.0),
        (12.18, 84, 1.5), (12.81, 81, 1.4), (13.44, 79, 1.8), (14.375, 76, 1.6),
        (15.0, 77, 1.7), (15.625, 81, 1.6), (16.25, 84, 2.0), (16.875, 89, 2.2),
        (17.81, 88, 1.6), (18.44, 84, 1.6), (19.06, 81, 1.8), (19.69, 79, 1.6),
        # Act 4 (20.6s - 26.5s): Warm Heartbeat & Wish Lanterns soaring theme
        (20.625, 81, 1.6), (21.25, 86, 1.8), (21.875, 89, 2.0), (22.5, 88, 1.6), (23.125, 86, 1.5), (23.75, 84, 1.8),
        (24.375, 86, 1.6), (25.0, 88, 1.6), (25.625, 91, 2.0), (26.25, 89, 1.8),
        # Act 5 (26.5s - 31.8s): Festive Finale Resolution
        (26.875, 88, 1.8), (27.5, 84, 1.8), (28.125, 89, 2.6), (28.75, 84, 2.2), (29.375, 81, 2.4), (30.0, 89, 3.2),
    ]
    for idx, (st, midi, dur) in enumerate(melody):
        pan = math.sin(idx * 0.7) * 0.38
        amp = 0.145 if 9.0 <= st <= 20.5 else 0.165
        add_note(st, dur, midi_to_hz(midi), amp=amp, pan=pan, kind="celesta")
        # Gentle octave-below harp accompaniment on alternating beats
        if idx % 2 == 0:
            add_note(st + 0.04, dur * 1.1, midi_to_hz(midi - 12), amp=0.075, pan=-pan * 0.7, kind="harp")

    # 3) Sparkling Harp Arpeggios at key emotional rises
    arp_runs = [
        (0.95, [65, 69, 72, 77, 81, 84, 89]),      # Tree birth sparkle
        (5.05, [62, 69, 74, 77, 81, 86, 93]),      # Aurora skin shift
        (15.05, [65, 69, 72, 76, 81, 84]),         # 3D Card opening
        (24.0, [67, 72, 76, 79, 84, 88, 91]),      # Wish lanterns release
        (28.0, [65, 72, 77, 81, 84, 89, 96]),      # Finale title reveal
    ]
    for start_t, seq in arp_runs:
        for j, m in enumerate(seq):
            add_note(start_t + j * 0.075, 1.8, midi_to_hz(m), amp=0.09, pan=-0.45 + j * 0.15, kind="harp")

    # 4) Exact Frame-Synced Cinematic SFX
    # Terminal keystrokes (0.18s - 0.85s)
    for k in range(10):
        add_filtered_noise(0.18 + k * 0.068, 0.035, 0.045, 2200, 4800, pan=-0.3, shape="click")

    # Comet launch swoosh (0.85s)
    add_filtered_noise(0.85, 1.15, 0.12, 600, 2800, pan=0.0, shape="swoosh")

    # Galaxy vortex deep swell (6.9s)
    add_filtered_noise(6.85, 1.45, 0.16, 120, 620, pan=0.0, shape="swoosh")

    # Wax seal golden crack + crystal sparkle (11.15s)
    add_filtered_noise(11.15, 0.14, 0.14, 1800, 5600, pan=0.0, shape="burst")
    for j, m in enumerate([89, 93, 96, 101]):
        add_note(11.20 + j * 0.055, 1.4, midi_to_hz(m), amp=0.09, pan=-0.2 + j * 0.14, kind="bell")

    # Cotton-paper card opening soft swoosh (15.10s)
    add_filtered_noise(15.10, 0.95, 0.095, 850, 2600, pan=0.1, shape="swoosh")

    # Heartbeat sub pulse (21.1s & 22.3s)
    for hb in [21.1, 22.3]:
        add_note(hb, 0.55, 62.0, amp=0.14, pan=0.0, kind="pad")
        add_note(hb + 0.22, 0.45, 55.0, amp=0.11, pan=0.0, kind="pad")

    # Festive Fireworks bursts (synced exactly to ShowcaseDirector fwSchedule!)
    fw_times = [26.55, 27.15, 27.85, 28.65, 29.35, 30.15]
    fw_pans = [-0.45, 0.45, 0.0, -0.5, 0.48, -0.15]
    for ft, fp in zip(fw_times, fw_pans):
        add_filtered_noise(ft, 0.72, 0.18, 90, 420, pan=fp, shape="burst")     # Warm boom
        add_filtered_noise(ft + 0.08, 0.95, 0.09, 3200, 8200, pan=fp, shape="burst")  # Sparkle crackle
        add_note(ft + 0.03, 1.6, midi_to_hz(93), amp=0.075, pan=fp, kind="bell")

    # 5) Lush Stereo Concert Hall Reverb (multi-tap feedback delay)
    wet_l = np.zeros(N, dtype=np.float64)
    wet_r = np.zeros(N, dtype=np.float64)
    taps = [(0.043, 0.26), (0.079, 0.21), (0.131, 0.17), (0.217, 0.13), (0.341, 0.09)]
    for delay_s, gain in taps:
        d = int(delay_s * SR)
        wet_l[d:] += right[:-d] * gain
        wet_r[d:] += left[:-d] * gain

    left = left + wet_l * 0.72
    right = right + wet_r * 0.72

    # Gentle fade-in (0.3s) and smooth fade-out (1.6s at end)
    fade_in = np.minimum(1.0, t_all / 0.35)
    fade_out = np.minimum(1.0, np.maximum(0.0, (DURATION - t_all) / 1.6))
    left *= fade_in * fade_out
    right *= fade_in * fade_out

    # Soft limiter & normalize to -1.2 dBFS
    peak = max(1e-6, float(max(np.max(np.abs(left)), np.max(np.abs(right)))))
    scale = 0.87 / peak
    left = np.tanh(left * scale * 1.15) * 0.92
    right = np.tanh(right * scale * 1.15) * 0.92

    interleaved = np.empty(N * 2, dtype=np.int16)
    interleaved[0::2] = np.clip(left * 32767.0, -32768, 32767).astype(np.int16)
    interleaved[1::2] = np.clip(right * 32767.0, -32768, 32767).astype(np.int16)
    return interleaved.tobytes()


def main():
    out_dir = os.path.join(os.path.dirname(__file__), "..", "output")
    os.makedirs(out_dir, exist_ok=True)
    out_wav = os.path.join(out_dir, "soundtrack.wav")

    if not HAS_NP:
        raise RuntimeError("numpy is required for fast soundtrack synthesis")

    pcm_bytes = synthesize_numpy()
    with wave.open(out_wav, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm_bytes)

    print(f"Generated stereo soundtrack: {os.path.abspath(out_wav)} ({DURATION:.1f}s @ {SR}Hz)")


if __name__ == "__main__":
    main()
