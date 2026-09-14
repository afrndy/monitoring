import tls from "tls";
import net from "net";

export interface SslCertInfo {
  host: string;
  port: number;
  valid: boolean;
  subject?: any;
  issuer?: string;
  validFrom?: string;
  validTo?: string;
  daysRemaining?: number;
  isExpired: boolean;
  isWarning: boolean; // <= 30 days
  isCritical: boolean; // <= 7 days
  error?: string;
}

export class SslScannerService {
  /**
   * Probes a remote TLS/SSL host and inspects the certificate validity & expiration.
   */
  public async probeCertificate(host: string, port: number = 443, timeoutMs: number = 8000): Promise<SslCertInfo> {
    return new Promise((resolve) => {
      const cleanHost = host.split(":")[0].trim();
      let resolved = false;

      const finish = (result: SslCertInfo) => {
        if (!resolved) {
          resolved = true;
          resolve(result);
        }
      };

      try {
        const socket = tls.connect(
          {
            host: cleanHost,
            port: port,
            servername: cleanHost,
            rejectUnauthorized: false,
            timeout: timeoutMs
          },
          () => {
            try {
              const cert = socket.getPeerCertificate(true);
              if (!cert || Object.keys(cert).length === 0) {
                socket.destroy();
                return finish({
                  host: cleanHost,
                  port,
                  valid: false,
                  isExpired: true,
                  isWarning: false,
                  isCritical: false,
                  error: "Tidak ada sertifikat SSL/TLS ditemukan pada host ini"
                });
              }

              const validTo = cert.valid_to ? new Date(cert.valid_to).toISOString() : undefined;
              const validFrom = cert.valid_from ? new Date(cert.valid_from).toISOString() : undefined;
              
              let daysRemaining: number | undefined = undefined;
              let isExpired = false;
              let isWarning = false;
              let isCritical = false;

              if (validTo) {
                const expiryTime = new Date(validTo).getTime();
                const diffMs = expiryTime - Date.now();
                daysRemaining = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                isExpired = daysRemaining <= 0;
                isCritical = daysRemaining > 0 && daysRemaining <= 7;
                isWarning = daysRemaining > 7 && daysRemaining <= 30;
              }

              let issuerStr: string | undefined = undefined;
              if (cert.issuer) {
                const issuerO = Array.isArray(cert.issuer.O) ? cert.issuer.O.join(", ") : cert.issuer.O;
                const issuerCN = Array.isArray(cert.issuer.CN) ? cert.issuer.CN.join(", ") : cert.issuer.CN;
                issuerStr = issuerO || issuerCN || JSON.stringify(cert.issuer);
              }

              socket.destroy();
              return finish({
                host: cleanHost,
                port,
                valid: !isExpired,
                subject: cert.subject,
                issuer: issuerStr,
                validFrom,
                validTo,
                daysRemaining,
                isExpired,
                isWarning,
                isCritical
              });
            } catch (err: any) {
              socket.destroy();
              return finish({
                host: cleanHost,
                port,
                valid: false,
                isExpired: true,
                isWarning: false,
                isCritical: false,
                error: err.message || "Gagal memproses sertifikat SSL"
              });
            }
          }
        );

        socket.on("error", (err) => {
          socket.destroy();
          finish({
            host: cleanHost,
            port,
            valid: false,
            isExpired: true,
            isWarning: false,
            isCritical: false,
            error: `Koneksi TLS gagal: ${err.message}`
          });
        });

        socket.on("timeout", () => {
          socket.destroy();
          finish({
            host: cleanHost,
            port,
            valid: false,
            isExpired: true,
            isWarning: false,
            isCritical: false,
            error: "Timeout saat menghubungi port SSL (443)"
          });
        });
      } catch (err: any) {
        finish({
          host: cleanHost,
          port,
          valid: false,
          isExpired: true,
          isWarning: false,
          isCritical: false,
          error: err.message
        });
      }
    });
  }
}
