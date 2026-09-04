/**
 * Sound Alert Synthesizer for Server Incidents
 * Generates rich, lightweight, multi-frequency audio using Web Audio API
 */

export type AlertSoundType = 
  | "siren" 
  | "siren_ambulance_wail"
  | "siren_rapid_yelp"
  | "siren_air_raid"
  | "siren_hi_lo"
  | "siren_fire_alarm"
  | "digital_beep" 
  | "radar_ping" 
  | "arcade_alarm" 
  | "soft_chime"
  | "klaxon"
  | "sci_fi_warp"
  | "cyber_glitch"
  | "zen_chime"
  | "nuclear_alarm";

export interface SoundPresetInfo {
  id: AlertSoundType;
  labelKey: string;
  defaultLabel: string;
  desc: string;
  category: "siren" | "modern" | "classic" | "ambient";
}

export const SOUND_PRESETS: SoundPresetInfo[] = [
  // --- Dedicated Siren Variants ---
  {
    id: "siren",
    labelKey: "sound_siren",
    defaultLabel: "Emergency Siren (Dual-Tone)",
    desc: "Industrial urgent alert with two pitch-dropping pulses",
    category: "siren"
  },
  {
    id: "siren_ambulance_wail",
    labelKey: "sound_siren_ambulance_wail",
    defaultLabel: "Ambulance / Police Wail Siren",
    desc: "Smooth undulating up-down emergency vehicle wail (650Hz - 1150Hz)",
    category: "siren"
  },
  {
    id: "siren_rapid_yelp",
    labelKey: "sound_siren_rapid_yelp",
    defaultLabel: "Emergency Rapid Yelp Siren",
    desc: "Fast triple-pulse emergency vehicle yelp for high-priority outages",
    category: "siren"
  },
  {
    id: "siren_air_raid",
    labelKey: "sound_siren_air_raid",
    defaultLabel: "Mechanical Air Raid / Tornado Siren",
    desc: "Low roaring rotary motor siren with authentic mechanical buildup",
    category: "siren"
  },
  {
    id: "siren_hi_lo",
    labelKey: "sound_siren_hi_lo",
    defaultLabel: "European Two-Tone Hi-Lo Siren",
    desc: "Classic alternating two-tone European emergency horn (880Hz / 660Hz)",
    category: "siren"
  },
  {
    id: "siren_fire_alarm",
    labelKey: "sound_siren_fire_alarm",
    defaultLabel: "Building Fire Alarm Evacuation Horn",
    desc: "Standard Code-3 evacuation pulse pattern with sharp piercing buzzer",
    category: "siren"
  },

  // --- High-Tech & Digital ---
  {
    id: "digital_beep",
    labelKey: "sound_digital_beep",
    defaultLabel: "High-Tech Digital Beep",
    desc: "Rapid rising futuristic triple-beep (1046Hz -> 1318Hz -> 1568Hz)",
    category: "modern"
  },
  {
    id: "cyber_glitch",
    labelKey: "sound_cyber_glitch",
    defaultLabel: "Cyberpunk Synth Burst",
    desc: "Rapid 4-tap staccato square-wave synth pulse",
    category: "modern"
  },
  {
    id: "sci_fi_warp",
    labelKey: "sound_sci_fi_warp",
    defaultLabel: "Sci-Fi Warp Glissando",
    desc: "High-tech downward frequency warp sweep with modulation",
    category: "modern"
  },

  // --- Classic & Industrial ---
  {
    id: "klaxon",
    labelKey: "sound_klaxon",
    defaultLabel: "Industrial Ship Klaxon",
    desc: "Low-frequency resonant industrial horn blast (440Hz / 330Hz buzz)",
    category: "classic"
  },
  {
    id: "nuclear_alarm",
    labelKey: "sound_nuclear_alarm",
    defaultLabel: "Hazard Nuclear Pulsar",
    desc: "Alternating 3-stage oscillating hazard warning alarm",
    category: "classic"
  },
  {
    id: "arcade_alarm",
    labelKey: "sound_arcade_alarm",
    defaultLabel: "Retro Arcade Alarm",
    desc: "Sweeping frequency waveform alarm with classic synth tone",
    category: "classic"
  },

  // --- Ambient & Discreet ---
  {
    id: "radar_ping",
    labelKey: "sound_radar_ping",
    defaultLabel: "Submarine Radar Ping",
    desc: "Crisp, resonant sonar ping with a deep decaying trail",
    category: "ambient"
  },
  {
    id: "soft_chime",
    labelKey: "sound_soft_chime",
    defaultLabel: "Soft Bell / Marimba Chime",
    desc: "Discreet harmonic two-tone chime for quiet office environments",
    category: "ambient"
  },
  {
    id: "zen_chime",
    labelKey: "sound_zen_chime",
    defaultLabel: "Crystal / Zen Water Ping",
    desc: "Ultra-clean high-frequency crystal bell droplet ping (1760Hz)",
    category: "ambient"
  }
];

export function playIncidentAudio(soundType: AlertSoundType = "siren") {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      ctx.resume();
    }

    const now = ctx.currentTime;

    if (soundType === "siren_ambulance_wail") {
      // Smooth undulating emergency vehicle wail
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(650, now);
      osc.frequency.linearRampToValueAtTime(1150, now + 0.35);
      osc.frequency.linearRampToValueAtTime(650, now + 0.7);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    } else if (soundType === "siren_rapid_yelp") {
      // 3 rapid emergency vehicle yelps
      [0, 0.16, 0.32].forEach(st => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(700, now + st);
        osc.frequency.exponentialRampToValueAtTime(1450, now + st + 0.12);
        gain.gain.setValueAtTime(0.15, now + st);
        gain.gain.exponentialRampToValueAtTime(0.001, now + st + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + st);
        osc.stop(now + st + 0.14);
      });
    } else if (soundType === "siren_air_raid") {
      // Deep mechanical air raid rotary siren
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sawtooth";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(280, now);
      osc1.frequency.exponentialRampToValueAtTime(720, now + 0.45);
      osc1.frequency.exponentialRampToValueAtTime(320, now + 0.9);
      osc2.frequency.setValueAtTime(284, now);
      osc2.frequency.exponentialRampToValueAtTime(724, now + 0.45);
      osc2.frequency.exponentialRampToValueAtTime(324, now + 0.9);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.95);
      osc2.stop(now + 0.95);
    } else if (soundType === "siren_hi_lo") {
      // European 2-tone siren (Hi - Lo - Hi)
      const tones = [
        { freq: 880, start: 0, dur: 0.22 },
        { freq: 660, start: 0.22, dur: 0.22 },
        { freq: 880, start: 0.44, dur: 0.25 },
      ];
      tones.forEach(t => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(t.freq, now + t.start);
        gain.gain.setValueAtTime(0.12, now + t.start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + t.start);
        osc.stop(now + t.start + t.dur);
      });
    } else if (soundType === "siren_fire_alarm") {
      // Code-3 fire alarm horn pulses (Beep - Beep - Beep)
      [0, 0.16, 0.32].forEach(st => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(940, now + st);
        gain.gain.setValueAtTime(0.16, now + st);
        gain.gain.exponentialRampToValueAtTime(0.001, now + st + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + st);
        osc.stop(now + st + 0.11);
      });
    } else if (soundType === "digital_beep") {
      // High-tech triple beep
      const notes = [
        { freq: 1046.5, start: 0, dur: 0.07 },
        { freq: 1318.5, start: 0.09, dur: 0.07 },
        { freq: 1568.0, start: 0.18, dur: 0.13 },
      ];
      notes.forEach(b => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(b.freq, now + b.start);
        gain.gain.setValueAtTime(0.14, now + b.start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + b.start + b.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + b.start);
        osc.stop(now + b.start + b.dur);
      });
    } else if (soundType === "radar_ping") {
      // Submarine sonar radar ping
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.55);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    } else if (soundType === "arcade_alarm") {
      // Retro arcade sweep
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.linearRampToValueAtTime(980, now + 0.16);
      osc.frequency.linearRampToValueAtTime(320, now + 0.32);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } else if (soundType === "soft_chime") {
      // Elegant marimba / harmonic bell chime
      const notes = [
        { freq: 523.25, start: 0, dur: 0.28 },
        { freq: 783.99, start: 0.08, dur: 0.35 },
      ];
      notes.forEach(b => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(b.freq, now + b.start);
        gain.gain.setValueAtTime(0.16, now + b.start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + b.start + b.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + b.start);
        osc.stop(now + b.start + b.dur);
      });
    } else if (soundType === "klaxon") {
      // Deep resonant industrial klaxon horn
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sawtooth";
      osc2.type = "square";
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(330, now);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.45);
      osc2.stop(now + 0.45);
    } else if (soundType === "sci_fi_warp") {
      // Sci-Fi laser frequency warp glissando
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(1600, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.35);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (soundType === "cyber_glitch") {
      // Rapid 4-tap cyberpunk synth pulse
      [0, 0.07, 0.14, 0.21].forEach((st, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(idx % 2 === 0 ? 880 : 1174, now + st);
        gain.gain.setValueAtTime(0.12, now + st);
        gain.gain.exponentialRampToValueAtTime(0.001, now + st + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + st);
        osc.stop(now + st + 0.05);
      });
    } else if (soundType === "zen_chime") {
      // Pure high crystal water bell
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(1760, now);
      osc2.frequency.setValueAtTime(2637, now);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.7);
      osc2.stop(now + 0.7);
    } else if (soundType === "nuclear_alarm") {
      // 3-phase oscillating hazard warning alarm
      [0, 0.18, 0.36].forEach((st, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(idx % 2 === 0 ? 659 : 880, now + st);
        gain.gain.setValueAtTime(0.14, now + st);
        gain.gain.exponentialRampToValueAtTime(0.001, now + st + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + st);
        osc.stop(now + st + 0.15);
      });
    } else {
      // Default: Dual-tone Emergency Siren
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sawtooth";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(880, now);
      osc1.frequency.exponentialRampToValueAtTime(440, now + 0.18);
      osc2.frequency.setValueAtTime(920, now + 0.22);
      osc2.frequency.exponentialRampToValueAtTime(440, now + 0.45);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.2);
      osc2.start(now + 0.22);
      osc2.stop(now + 0.45);
    }
  } catch (e) {}
}

export type NotificationSoundType = AlertSoundType;
export const NOTIFICATION_SOUND_PRESETS = SOUND_PRESETS;

export function playNotificationChime(soundType: AlertSoundType = "soft_chime") {
  playIncidentAudio(soundType);
}
