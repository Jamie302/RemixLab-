/**
 * Lightweight Web Audio synthesizer for rhythmic beat cues synced to sample clip BPM.
 * Keeps memory footprint tiny for low-end devices while giving real audio feedback on preview & export.
 */
class BeatAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private destNode: MediaStreamAudioDestinationNode | null = null;
  private lastBeatIndex = -1;
  private muted = false;
  private volume = 0.65;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getExportStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;
    if (!this.destNode) {
      this.destNode = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.destNode);
    }
    return this.destNode.stream;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public setVolume(vol01: number): void {
    this.volume = Math.max(0, Math.min(1, vol01));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public reset(): void {
    this.lastBeatIndex = -1;
  }

  public triggerAtTime(timeSec: number, bpm = 120, clipVolume01 = 0.8): void {
    if (this.muted && !this.destNode) return;
    const beatDur = 60 / Math.max(60, Math.min(180, bpm));
    const step = Math.floor(timeSec / (beatDur / 2)); // 8th-note groove
    if (step === this.lastBeatIndex || step < 0) return;
    this.lastBeatIndex = step;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const level = Math.max(0.05, Math.min(1, clipVolume01));

    if (step % 2 === 0) {
      // Soft tight kick
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(step % 4 === 0 ? 128 : 96, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
      g.gain.setValueAtTime(0.24 * level, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      // Crisp subtle hi-hat tick
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(6400, now);
      osc.frequency.exponentialRampToValueAtTime(1800, now + 0.03);
      g.gain.setValueAtTime(0.035 * level, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }
}

export const beatAudio = new BeatAudioEngine();
