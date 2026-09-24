export class InputValidator {
  /**
   * Validate IPv4 or IPv6 format
   */
  public static isValidIp(ip: string): boolean {
    if (!ip || typeof ip !== "string") return false;
    const cleanIp = ip.split(":")[0].trim();
    const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    const ipv6Regex = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
    return ipv4Regex.test(cleanIp) || ipv6Regex.test(cleanIp) || cleanIp === "localhost";
  }

  /**
   * Validate Hostname / Domain / IP
   */
  public static isValidHost(host: string): boolean {
    if (!host || typeof host !== "string") return false;
    const cleanHost = host.split(":")[0].trim();
    if (this.isValidIp(cleanHost)) return true;
    const hostnameRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    return hostnameRegex.test(cleanHost);
  }

  /**
   * Validate Port Number (1 - 65535)
   */
  public static isValidPort(port: number | string): boolean {
    const num = typeof port === "string" ? parseInt(port, 10) : port;
    return Number.isInteger(num) && num >= 1 && num <= 65535;
  }

  /**
   * Sanitize shell argument to prevent command injection
   */
  public static sanitizeShellArg(arg: string): string {
    if (!arg || typeof arg !== "string") return "";
    return arg.replace(/[`$&;|\\]/g, "");
  }

  /**
   * Validate password complexity (Min 8 chars, at least 1 letter, 1 number or special char)
   */
  public static validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
    if (!password || typeof password !== "string") {
      return { valid: false, reason: "Password tidak boleh kosong." };
    }
    if (password.length < 8) {
      return { valid: false, reason: "Password minimal harus memiliki 8 karakter." };
    }
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumberOrSymbol = /[0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
    if (!hasLetter || !hasNumberOrSymbol) {
      return { valid: false, reason: "Password harus mengandung kombinasi huruf dan angka/simbol." };
    }
    return { valid: true };
  }
}
