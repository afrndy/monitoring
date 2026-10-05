import dgram from "dgram";

export class SnmpService {
  /**
   * Encodes a standard SNMP v1/v2c GetRequest PDU for OID 1.3.6.1.2.1.1.1.0 (sysDescr.0)
   */
  static buildGetRequest(
    community: string = "public",
    version: "v1" | "v2c" | string = "v2c",
    reqId: number = 0x12345678
  ): Buffer {
    const commBytes = Buffer.from(community || "public", "utf8");
    // OID: 1.3.6.1.2.1.1.1.0 (sysDescr.0) -> [0x2b, 0x06, 0x01, 0x02, 0x01, 0x01, 0x01, 0x00]
    const oidBytes = Buffer.from([0x2b, 0x06, 0x01, 0x02, 0x01, 0x01, 0x01, 0x00]);
    const oidTlv = Buffer.concat([Buffer.from([0x06, oidBytes.length]), oidBytes]);
    const nullTlv = Buffer.from([0x05, 0x00]);
    const varBindContent = Buffer.concat([oidTlv, nullTlv]);
    const varBind = Buffer.concat([Buffer.from([0x30, varBindContent.length]), varBindContent]);
    const varBindList = Buffer.concat([Buffer.from([0x30, varBind.length]), varBind]);

    const reqIdBuf = Buffer.alloc(4);
    reqIdBuf.writeUInt32BE(reqId >>> 0, 0);
    const reqIdTlv = Buffer.concat([Buffer.from([0x02, 0x04]), reqIdBuf]);
    const errStatusTlv = Buffer.from([0x02, 0x01, 0x00]);
    const errIndexTlv = Buffer.from([0x02, 0x01, 0x00]);

    const pduContent = Buffer.concat([reqIdTlv, errStatusTlv, errIndexTlv, varBindList]);
    const pdu = Buffer.concat([Buffer.from([0xa0, pduContent.length]), pduContent]);

    const verByte = version === "v1" ? 0x00 : 0x01;
    const verTlv = Buffer.from([0x02, 0x01, verByte]);
    const commTlv = Buffer.concat([Buffer.from([0x04, commBytes.length]), commBytes]);

    const msgContent = Buffer.concat([verTlv, commTlv, pdu]);
    return Buffer.concat([Buffer.from([0x30, msgContent.length]), msgContent]);
  }

  /**
   * Probes a remote SNMP host on UDP port 161 (or custom port)
   */
  static probe(
    host: string,
    port: number = 161,
    community: string = "public",
    version: string = "v2c",
    timeoutMs: number = 2500
  ): Promise<{ isOnline: boolean; latency: number; message: string }> {
    return new Promise((resolve) => {
      const cleanHost = (host || "").split(":")[0].trim();
      if (!cleanHost) {
        return resolve({ isOnline: false, latency: -1, message: "Invalid host / IP address provided" });
      }

      const socket = dgram.createSocket("udp4");
      let isResolved = false;
      const startTime = Date.now();
      const reqId = Math.floor(Math.random() * 0x7fffffff);
      const packet = this.buildGetRequest(community || "public", version || "v2c", reqId);

      const cleanup = () => {
        try {
          socket.removeAllListeners();
          socket.close();
        } catch (_) {}
      };

      const retryTimer = setTimeout(() => {
        if (!isResolved) {
          try {
            socket.send(packet, port, cleanHost);
          } catch (_) {}
        }
      }, Math.max(300, Math.floor(timeoutMs / 2)));

      const timer = setTimeout(() => {
        if (!isResolved) {
          isResolved = true;
          clearTimeout(retryTimer);
          cleanup();
          resolve({
            isOnline: false,
            latency: -1,
            message: `SNMP agent on ${cleanHost}:${port} did not respond (timeout ${timeoutMs}ms with community '${community || "public"}')`
          });
        }
      }, timeoutMs);

      socket.on("error", (err) => {
        if (!isResolved) {
          isResolved = true;
          clearTimeout(retryTimer);
          clearTimeout(timer);
          cleanup();
          resolve({
            isOnline: false,
            latency: -1,
            message: `SNMP UDP socket error on ${cleanHost}:${port}: ${err.message}`
          });
        }
      });

      socket.on("message", (msg) => {
        if (!isResolved) {
          isResolved = true;
          clearTimeout(retryTimer);
          clearTimeout(timer);
          const latency = Math.max(1, Date.now() - startTime);
          cleanup();

          if (msg.length > 2 && msg[0] === 0x30) {
            resolve({
              isOnline: true,
              latency,
              message: `SNMP Agent verified on ${cleanHost}:${port} (${latency}ms, community '${community || "public"}')`
            });
          } else {
            resolve({
              isOnline: false,
              latency: -1,
              message: `Received invalid response from SNMP port ${port} on ${cleanHost}`
            });
          }
        }
      });

      try {
        socket.send(packet, port, cleanHost, (sendErr) => {
          if (sendErr && !isResolved) {
            isResolved = true;
            clearTimeout(retryTimer);
            clearTimeout(timer);
            cleanup();
            resolve({
              isOnline: false,
              latency: -1,
              message: `Failed to dispatch SNMP query to ${cleanHost}:${port}: ${sendErr.message}`
            });
          }
        });
      } catch (e: any) {
        if (!isResolved) {
          isResolved = true;
          clearTimeout(retryTimer);
          clearTimeout(timer);
          cleanup();
          resolve({
            isOnline: false,
            latency: -1,
            message: `Failed to initiate SNMP probe: ${e.message}`
          });
        }
      }
    });
  }
}
