import confetti from 'canvas-confetti'

/**
 * Paleta de colores festivos basada en los tokens de marca del dashboard.
 */
const BRAND_CONFETTI_COLORS = ['#10069F', '#3EB7DE', '#22C55E', '#F59E0B', '#0284C7']

/**
 * Sonido sintetizado sutil de confirmación háptica utilizando la Web Audio API nativa.
 * No requiere descargar archivos de audio externos (0 bytes de assets).
 */
export function playHapticSound(type: 'click' | 'complete' | 'all-done' = 'click') {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return
    const ctx = new AudioContextClass()
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.connect(gain)
    gain.connect(ctx.destination)

    const now = ctx.currentTime

    if (type === 'click') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(440, now)
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.04)
      gain.gain.setValueAtTime(0.04, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
      osc.start(now)
      osc.stop(now + 0.04)
      osc.onended = () => {
        void ctx.close().catch(() => {})
      }
    } else if (type === 'complete') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(587.33, now) // D5
      osc.frequency.setValueAtTime(880, now + 0.06) // A5
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16)
      osc.start(now)
      osc.stop(now + 0.16)
      osc.onended = () => {
        void ctx.close().catch(() => {})
      }
    } else if (type === 'all-done') {
      const chords = [523.25, 659.25, 783.99, 1046.5] // C Major arpeggio
      chords.forEach((freq, idx) => {
        const subOsc = ctx.createOscillator()
        const subGain = ctx.createGain()
        subOsc.type = 'sine'
        subOsc.frequency.setValueAtTime(freq, now + idx * 0.06)
        subGain.gain.setValueAtTime(0.07, now + idx * 0.06)
        subGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.22)
        subOsc.connect(subGain)
        subGain.connect(ctx.destination)
        subOsc.start(now + idx * 0.06)
        subOsc.stop(now + idx * 0.06 + 0.22)
        if (idx === chords.length - 1) {
          subOsc.onended = () => {
            void ctx.close().catch(() => {})
          }
        }
      })
    }
  } catch {
    // Silently ignore if audio permissions are blocked
  }
}

/**
 * Explosión sutil y elegante de confeti al completar una tarea individual.
 */
export function celebrateTaskDone(x = 0.5, y = 0.5) {
  playHapticSound('complete')
  try {
    void confetti({
      particleCount: 28,
      spread: 55,
      startVelocity: 22,
      origin: { x, y },
      colors: BRAND_CONFETTI_COLORS,
      disableForReducedMotion: true,
      scalar: 0.85,
    })
  } catch {
    // ignore
  }
}

/**
 * Celebración apoteósica para cuando se completan todas las tareas del día o se vacía una columna.
 */
export function celebrateAllDone() {
  playHapticSound('all-done')
  try {
    const end = Date.now() + 800
    const frame = () => {
      void confetti({
        particleCount: 16,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 },
        colors: BRAND_CONFETTI_COLORS,
        disableForReducedMotion: true,
      })
      void confetti({
        particleCount: 16,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 },
        colors: BRAND_CONFETTI_COLORS,
        disableForReducedMotion: true,
      })
      if (Date.now() < end) {
        requestAnimationFrame(frame)
      }
    }
    frame()
  } catch {
    // ignore
  }
}
