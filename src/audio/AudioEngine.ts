export class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private engineOsc: OscillatorNode | null = null
  private engineGain: GainNode | null = null
  private unlocked = false
  muted = false

  unlock(): void {
    if (this.unlocked) {
      void this.ctx?.resume()
      return
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.22
    this.master.connect(this.ctx.destination)
    this.engineOsc = this.ctx.createOscillator()
    this.engineOsc.type = 'sawtooth'
    this.engineOsc.frequency.value = 72
    this.engineGain = this.ctx.createGain()
    this.engineGain.gain.value = 0
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    this.engineOsc.connect(filter)
    filter.connect(this.engineGain)
    this.engineGain.connect(this.master)
    this.engineOsc.start()
    this.unlocked = true
    void this.ctx.resume()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.03)
    }
  }

  setEngine(speed: number, boosting: boolean, alive: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return
    const t = this.ctx.currentTime
    const pitch = 68 + speed * 3.4 + (boosting ? 28 : 0)
    this.engineOsc.frequency.setTargetAtTime(pitch, t, 0.05)
    this.engineGain.gain.setTargetAtTime(alive ? (boosting ? 0.055 : 0.032) : 0, t, 0.06)
  }

  private blip(freq: number, dur: number, type: OscillatorType, gain = 0.12, slide = 0): void {
    if (!this.ctx || !this.master || this.muted) return
    const t = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur)
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g)
    g.connect(this.master)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  boost(): void {
    this.blip(180, 0.22, 'sawtooth', 0.08, 220)
  }

  pickup(): void {
    this.blip(660, 0.12, 'triangle', 0.1, 240)
    this.blip(990, 0.16, 'sine', 0.07, 80)
  }

  ability(): void {
    this.blip(420, 0.14, 'square', 0.05, -80)
  }

  takedown(): void {
    this.blip(140, 0.28, 'sawtooth', 0.14, -70)
    this.blip(90, 0.32, 'square', 0.08, -30)
  }

  victory(): void {
    this.blip(392, 0.18, 'triangle', 0.1, 0)
    window.setTimeout(() => this.blip(523, 0.2, 'triangle', 0.1, 0), 140)
    window.setTimeout(() => this.blip(659, 0.32, 'triangle', 0.12, 0), 280)
  }

  defeat(): void {
    this.blip(220, 0.28, 'sine', 0.1, -80)
  }
}

export const audioEngine = new AudioEngine()
