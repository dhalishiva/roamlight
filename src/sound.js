let ctx,
  level,
  noise,
  index = 0
function note() {
  if (!audio.on || document.hidden) return
  const now = ctx.currentTime
  const scale = [
    0, 7, 12, 16, 11, 7, -3, 4, 9, 14, 16, 11, -5, 2, 7, 11, 9, 2, -8, -1, 4, 7,
    14, 11,
  ]
  const pitch = scale[index++ % scale.length]
  const osc = ctx.createOscillator(),
    env = ctx.createGain()
  osc.frequency.value = 196 * 2 ** (pitch / 12)
  env.gain.setValueAtTime(0, now)
  env.gain.linearRampToValueAtTime(0.065, now + 0.33)
  env.gain.exponentialRampToValueAtTime(0.0001, now + 4)
  osc.connect(env).connect(level)
  osc.start()
  osc.stop(now + 4.1)
}
function breeze(freq, amp, duration) {
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    vol = ctx.createGain()
  source.buffer = noise
  source.loop = true
  filter.frequency.value = freq
  vol.gain.value = amp
  source.connect(filter).connect(vol).connect(level)
  source.start(0, Math.random())
  if (duration) {
    vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
    source.stop(ctx.currentTime + duration)
  }
}
export const audio = {
  on: false,
  toggle() {
    if (!ctx) {
      ctx = new AudioContext()
      level = ctx.createGain()
      level.connect(ctx.destination)
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const chan = noise.getChannelData(0)
      for (let i = 0; i < chan.length; i++) chan[i] = Math.random() * 2 - 1
      breeze(430, 0.1)
      setInterval(note, 1020)
    }
    this.on = !this.on
    this.visibility()
    if (this.on) note()
  },
  step() {
    if (this.on) breeze(610, 0.24, 0.15)
  },
  visibility() {
    if (ctx) {
      if (this.on && !document.hidden) ctx.resume()
      else ctx.suspend()
    }
  },
}
