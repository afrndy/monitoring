import express, { Express } from "express";
import { DatabaseService } from "./services/DatabaseService";
import { JsonFileStorage } from "./repositories/JsonFileStorage";
import { ServerRepository } from "./repositories/ServerRepository";
import { SSHService } from "./services/SSHService";
import { NotificationService } from "./services/NotificationService";
import { ServerController } from "./controllers/ServerController";
import { AuthController } from "./controllers/AuthController";
import { SlaController } from "./controllers/SlaController";
import { NotificationController } from "./controllers/NotificationController";
import { DatabaseQueryController } from "./controllers/DatabaseQueryController";
import { SslController } from "./controllers/SslController";
import { MaintenanceController } from "./controllers/MaintenanceController";
import { AnomalyController } from "./controllers/AnomalyController";
import { SecurityShieldController } from "./controllers/SecurityShieldController";
import { HttpSyntheticController } from "./controllers/HttpSyntheticController";
import { PrometheusController } from "./controllers/PrometheusController";
import { requireAuth, requireRole } from "./middlewares/authMiddleware";
import { securityActionRateLimiter, reportRateLimiter } from "./middlewares/rateLimiter";

export class ServerApp {
  private app: Express;
  private dbService: DatabaseService;
  private storage: JsonFileStorage;
  private serverRepo: ServerRepository;
  private sshService: SSHService;
  private notificationService: NotificationService;

  private serverController: ServerController;
  private authController: AuthController;
  private slaController: SlaController;
  private notificationController: NotificationController;
  private databaseQueryController: DatabaseQueryController;
  private sslController: SslController;
  private maintenanceController: MaintenanceController;
  private anomalyController: AnomalyController;
  private securityShieldController: SecurityShieldController;
  private httpSyntheticController: HttpSyntheticController;
  private prometheusController: PrometheusController;

  constructor() {
    this.app = express();
    this.app.set("trust proxy", true);
    this.dbService = DatabaseService.getInstance();
    this.storage = new JsonFileStorage();
    this.serverRepo = new ServerRepository(this.storage);
    this.sshService = new SSHService();
    this.notificationService = new NotificationService();

    // Controllers
    this.serverController = new ServerController(this.serverRepo, this.sshService);
    this.authController = new AuthController(this.dbService);
    this.slaController = new SlaController(this.dbService);
    this.notificationController = new NotificationController(this.notificationService, this.dbService);
    this.databaseQueryController = new DatabaseQueryController(this.dbService, this.sshService);
    this.sslController = new SslController(this.dbService, this.notificationService);
    this.maintenanceController = new MaintenanceController(() => this.dbService.getData(), (d) => this.dbService.saveData(d));
    this.anomalyController = new AnomalyController(() => this.dbService.getData());
    this.securityShieldController = new SecurityShieldController(() => this.dbService.getData(), (d) => this.dbService.saveData(d));
    this.httpSyntheticController = new HttpSyntheticController(() => this.dbService.getData(), (d) => this.dbService.saveData(d));
    this.prometheusController = new PrometheusController(() => this.dbService.getData());
  }

  public registerRoutes(expressApp?: Express): void {
    const targetApp = expressApp || this.app;
    targetApp.set("trust proxy", true);
    
    // Register modular controllers
    this.authController.registerRoutes(targetApp);
    this.serverController.registerRoutes(targetApp);
    this.slaController.registerRoutes(targetApp);
    this.notificationController.registerRoutes(targetApp);
    this.databaseQueryController.registerRoutes(targetApp);
    this.sslController.registerRoutes(targetApp);

    // Register Maintenance routes
    targetApp.get("/api/maintenance/windows", requireAuth, this.maintenanceController.getWindows);
    targetApp.post("/api/maintenance/windows", requireAuth, requireRole("super_admin", "admin"), this.maintenanceController.createWindow);
    targetApp.put("/api/maintenance/windows/:id", requireAuth, requireRole("super_admin", "admin"), this.maintenanceController.updateWindow);
    targetApp.delete("/api/maintenance/windows/:id", requireAuth, requireRole("super_admin", "admin"), this.maintenanceController.deleteWindow);

    // Register Anomaly Detection routes
    targetApp.get("/api/anomalies", requireAuth, this.anomalyController.getAllAnomalies);
    targetApp.get("/api/anomalies/:serverId", requireAuth, this.anomalyController.getServerAnomalies);

    // Register 2FA & Security Shield routes
    targetApp.post("/api/auth/2fa/generate", requireAuth, this.securityShieldController.generate2faSecret);
    targetApp.post("/api/auth/2fa/verify", requireAuth, this.securityShieldController.verifyAndEnable2fa);
    targetApp.post("/api/auth/2fa/disable", requireAuth, this.securityShieldController.disable2fa);
    targetApp.post("/api/security/reset-2fa", requireAuth, requireRole("super_admin"), securityActionRateLimiter, this.securityShieldController.resetUser2fa);
    targetApp.get("/api/security/policy", requireAuth, this.securityShieldController.getSecurityPolicy);
    targetApp.post("/api/security/policy", requireAuth, requireRole("super_admin"), securityActionRateLimiter, this.securityShieldController.updateSecurityPolicy);
    targetApp.get("/api/security/login-audit", requireAuth, requireRole("super_admin", "admin"), this.securityShieldController.getSecurityAudit);
    targetApp.post("/api/security/unban-ip", requireAuth, requireRole("super_admin", "admin"), securityActionRateLimiter, this.securityShieldController.unbanIp);
    targetApp.post("/api/security/ban-ip", requireAuth, requireRole("super_admin", "admin"), securityActionRateLimiter, this.securityShieldController.banIp);
    targetApp.post("/api/reports/send-digest", requireAuth, requireRole("super_admin", "admin"), reportRateLimiter, this.securityShieldController.sendReportDigest);

    // Register Synthetic HTTP / Microservices routes
    targetApp.get("/api/synthetic/monitors", requireAuth, this.httpSyntheticController.getMonitors);
    targetApp.post("/api/synthetic/monitors", requireAuth, requireRole("super_admin", "admin"), this.httpSyntheticController.createMonitor);
    targetApp.put("/api/synthetic/monitors/:id", requireAuth, requireRole("super_admin", "admin"), this.httpSyntheticController.updateMonitor);
    targetApp.delete("/api/synthetic/monitors/:id", requireAuth, requireRole("super_admin", "admin"), this.httpSyntheticController.deleteMonitor);
    targetApp.post("/api/synthetic/test", requireAuth, this.httpSyntheticController.testProbe);

    // Register Prometheus Metrics Exporter route (/metrics)
    targetApp.get("/metrics", this.prometheusController.getMetrics);
  }



  public getExpressApp(): Express {
    return this.app;
  }

  public getNotificationService(): NotificationService {
    return this.notificationService;
  }

  public getDatabaseService(): DatabaseService {
    return this.dbService;
  }
}
