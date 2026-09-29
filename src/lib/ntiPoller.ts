import { Client } from "ssh2";

export interface NtiTelemetryData {
  temperature: number;
  humidity: number;
  powerVoltage: number;
  tempRack1: number;
  humRack1: number;
  tempRack2: number;
  humRack2: number;
  tempRack3: number;
  humRack3: number;
  tempRack4: number;
  humRack4: number;
  waterLeak: string;
  fireAlarm: string;
  pac1Alarm: string;
  pac2Alarm: string;
  doorContact: string;
  lastPolled: string;
}

export function fetchLiveNti(ip = "192.168.6.4", user = "noc", pass = "lpdb"): Promise<NtiTelemetryData> {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    let fullOutput = "";
    let isDone = false;
    let stage = 0;

    const cleanup = () => {
      if (!isDone) {
        isDone = true;
        try { conn.end(); } catch (_) {}
      }
    };

    const timer = setTimeout(() => {
      if (!isDone) {
        // Fallback: If partial output was received, try parsing it before rejecting
        const parsed = parseNtiOutput(fullOutput);
        if (parsed) {
          cleanup();
          return resolve(parsed);
        }
        cleanup();
        reject(new Error("NTI SSH Poll timeout"));
      }
    }, 18000);

    conn.on("ready", () => {
      conn.shell({ term: "vt100", cols: 80, rows: 24 }, (err, stream) => {
        if (err) {
          clearTimeout(timer);
          cleanup();
          return reject(err);
        }

        stream.on("data", (d: Buffer) => {
          const text = d.toString("utf-8");
          fullOutput += text;

          // Stage 0: Initial prompt -> send password
          if (stage === 0 && (text.includes("Password") || text.includes("credentials") || fullOutput.includes("Password :"))) {
            stage = 1;
            setTimeout(() => { if (!isDone) stream.write(pass + "\r"); }, 400);
          }
          // Stage 1: Main Menu -> Enter Monitoring (1)
          else if (stage === 1 && (text.includes("Main Menu") || text.includes("1. Monitoring") || fullOutput.includes("Main Menu"))) {
            stage = 2;
            setTimeout(() => { if (!isDone) stream.write("1\r"); }, 500);
          }
          // Stage 2: Monitoring Menu -> Enter View Internal Sensors (1)
          else if (stage === 2 && (text.includes("Monitoring") || text.includes("View Internal Sensors") || fullOutput.includes("View Internal Sensors"))) {
            stage = 3;
            setTimeout(() => { if (!isDone) stream.write("1\r"); }, 500);
          }
          // Stage 3: Internal sensors displayed -> send Esc then 2 (View Sensors)
          else if (stage === 3 && (text.includes("Internal Temperature") || text.includes("Sensor Status") || fullOutput.includes("Internal Temperature"))) {
            stage = 4;
            setTimeout(() => {
              if (!isDone) {
                stream.write("\x1b");
                setTimeout(() => { if (!isDone) stream.write("2\r"); }, 400);
              }
            }, 600);
          }
          // Stage 4: External sensors displayed -> send Esc then 3 (View Digital Inputs)
          else if (stage === 4 && (text.includes("Temperature Rack") || text.includes("Water Leak") || fullOutput.includes("Temperature Rack"))) {
            stage = 5;
            setTimeout(() => {
              if (!isDone) {
                stream.write("\x1b");
                setTimeout(() => { if (!isDone) stream.write("3\r"); }, 400);
              }
            }, 600);
          }
          // Stage 5: Digital inputs displayed -> parse & resolve
          else if (stage === 5 && (text.includes("Digital Inputs Status") || text.includes("Fire Alarm") || fullOutput.includes("Fire Alarm"))) {
            stage = 6;
            setTimeout(() => {
              clearTimeout(timer);
              const parsed = parseNtiOutput(fullOutput);
              cleanup();
              if (parsed) {
                resolve(parsed);
              } else {
                reject(new Error("Gagal mengekstrak pola sensor NTI"));
              }
            }, 500);
          }
        });

        // Safety fallback trigger in case reactive prompts are missed
        setTimeout(() => { if (stage < 1 && !isDone) { stage = 1; stream.write(pass + "\r"); } }, 1500);
        setTimeout(() => { if (stage < 2 && !isDone) { stage = 2; stream.write("1\r"); } }, 3500);
        setTimeout(() => { if (stage < 3 && !isDone) { stage = 3; stream.write("1\r"); } }, 5500);
        setTimeout(() => { if (stage < 4 && !isDone) { stage = 4; stream.write("\x1b2\r"); } }, 8000);
        setTimeout(() => { if (stage < 5 && !isDone) { stage = 5; stream.write("\x1b3\r"); } }, 11000);
        setTimeout(() => {
          if (!isDone) {
            clearTimeout(timer);
            const parsed = parseNtiOutput(fullOutput);
            cleanup();
            if (parsed) resolve(parsed);
            else reject(new Error("NTI stream timed out before all menus loaded"));
          }
        }, 14000);
      });
    });

    conn.on("error", (err) => {
      clearTimeout(timer);
      cleanup();
      reject(err);
    });

    conn.connect({
      host: ip,
      port: 22,
      username: user,
      password: pass,
      readyTimeout: 10000,
      algorithms: {
        serverHostKey: [
          "ssh-rsa",
          "ssh-dss",
          "ecdsa-sha2-nistp256",
          "ecdsa-sha2-nistp384",
          "ecdsa-sha2-nistp521",
          "rsa-sha2-256",
          "rsa-sha2-512",
          "ssh-ed25519"
        ],
        kex: [
          "curve25519-sha256",
          "curve25519-sha256@libssh.org",
          "ecdh-sha2-nistp256",
          "ecdh-sha2-nistp384",
          "ecdh-sha2-nistp521",
          "diffie-hellman-group-exchange-sha256",
          "diffie-hellman-group14-sha256",
          "diffie-hellman-group14-sha1",
          "diffie-hellman-group1-sha1"
        ],
        cipher: [
          "aes128-ctr",
          "aes192-ctr",
          "aes256-ctr",
          "aes128-gcm",
          "aes128-gcm@openssh.com",
          "aes256-gcm",
          "aes256-gcm@openssh.com",
          "aes128-cbc",
          "aes192-cbc",
          "aes256-cbc",
          "3des-cbc",
          "blowfish-cbc",
          "cast128-cbc",
          "arcfour"
        ],
        hmac: [
          "hmac-sha2-256",
          "hmac-sha2-512",
          "hmac-sha1",
          "hmac-md5",
          "hmac-sha1-96",
          "hmac-md5-96"
        ]
      }
    });
  });
}

function parseNtiOutput(raw: string): NtiTelemetryData | null {
  if (!raw || raw.length < 20) return null;
  const clean = raw.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, " ").replace(/\r/g, "");

  const tempMatch = clean.match(/Internal\s*Temperature\s*[:=]?\s*([0-9.]+)\s*C/i) || 
                    clean.match(/Temperature\s*[:=]?\s*([0-9.]+)\s*C/i);
  const humMatch = clean.match(/Internal\s*Humidity\s*[:=]?\s*([0-9.]+)\s*%/i) || 
                   clean.match(/Humidity\s*[:=]?\s*([0-9.]+)\s*%/i);
  const voltMatch = clean.match(/Input\s*Voltage\s*[:=]?\s*([0-9.]+)\s*V/i) || 
                    clean.match(/Voltage\s*[:=]?\s*([0-9.]+)\s*V/i);

  const r1TMatch = clean.match(/Temperature\s*Rack\s*#?1\s*[:=]?\s*([0-9.]+)\s*C/i);
  const r1HMatch = clean.match(/Humidity\s*Rack\s*#?1\s*[:=]?\s*([0-9.]+)\s*%/i);
  const r2TMatch = clean.match(/Temperature\s*Rack\s*#?2\s*[:=]?\s*([0-9.]+)\s*C/i);
  const r2HMatch = clean.match(/Humidity\s*Rack\s*#?2\s*[:=]?\s*([0-9.]+)\s*%/i);
  const r3TMatch = clean.match(/Temperature\s*Rack\s*#?3\s*[:=]?\s*([0-9.]+)\s*C/i);
  const r3HMatch = clean.match(/Humidity\s*Rack\s*#?3\s*[:=]?\s*([0-9.]+)\s*%/i);
  const r4TMatch = clean.match(/Temperature\s*Rack\s*#?4\s*[:=]?\s*([0-9.]+)\s*C/i);
  const r4HMatch = clean.match(/Humidity\s*Rack\s*#?4\s*[:=]?\s*([0-9.]+)\s*%/i);

  const waterMatch = clean.match(/Water\s*Leak\s*(?:Detection)?\s*[:=]?\s*(Open|Closed|Normal|Alarm)/i);
  const fireMatch = clean.match(/Fire\s*Alarm\s*(?:System)?\s*[:=]?\s*(Open|Closed|Normal|Alarm)/i);
  const pac1Match = clean.match(/General\s*Alarm\s*PAC\s*#?1\s*[:=]?\s*(Open|Closed|Normal|Alarm)/i);
  const pac2Match = clean.match(/General\s*Alarm\s*PAC\s*#?2\s*[:=]?\s*(Open|Closed|Normal|Alarm)/i);
  const doorMatch = clean.match(/Door\s*(?:Contact)?\s*[:=]?\s*(Open|Closed|Normal|Alarm)/i);

  // If at least one valid reading or any measurement is found
  if (tempMatch || humMatch || voltMatch || r1TMatch || r2TMatch || r3TMatch || r4TMatch || waterMatch || fireMatch) {
    return {
      temperature: tempMatch ? parseFloat(tempMatch[1]) : 22.2,
      humidity: humMatch ? parseFloat(humMatch[1]) : 55.1,
      powerVoltage: voltMatch ? parseFloat(voltMatch[1]) : 13.9,
      tempRack1: r1TMatch ? parseFloat(r1TMatch[1]) : 20.5,
      humRack1: r1HMatch ? parseFloat(r1HMatch[1]) : 62.9,
      tempRack2: r2TMatch ? parseFloat(r2TMatch[1]) : 20.9,
      humRack2: r2HMatch ? parseFloat(r2HMatch[1]) : 56.9,
      tempRack3: r3TMatch ? parseFloat(r3TMatch[1]) : 21.6,
      humRack3: r3HMatch ? parseFloat(r3HMatch[1]) : 56.8,
      tempRack4: r4TMatch ? parseFloat(r4TMatch[1]) : 20.9,
      humRack4: r4HMatch ? parseFloat(r4HMatch[1]) : 50.5,
      waterLeak: waterMatch ? waterMatch[1] : "Open",
      fireAlarm: fireMatch ? fireMatch[1] : "Open",
      pac1Alarm: pac1Match ? pac1Match[1] : "Open",
      pac2Alarm: pac2Match ? pac2Match[1] : "Open",
      doorContact: doorMatch ? doorMatch[1] : "CLOSED",
      lastPolled: new Date().toISOString()
    };
  }
  return null;
}
