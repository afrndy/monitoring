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

  constructor(getDbFn?: () => any, saveDbFn?: (d: any) => void) {
    this.app = express();
    this.app.set("trust proxy", true);
    this.dbService = DatabaseService.getInstance();
    this.storage = new JsonFileStorage();
    this.serverRepo = new ServerRepository(this.storage);
    this.sshService = new SSHService();
    this.notificationService = new NotificationService();

    const getDb = getDbFn || (() => this.dbService.getData());
    const saveDb = saveDbFn || ((d: any) => this.dbService.saveData(d));

    // Controllers
    this.serverController = new ServerController(this.serverRepo, this.sshService);
    this.authController = new AuthController(this.dbService);
    this.slaController = new SlaController(this.dbService);
    this.notificationController = new NotificationController(this.notificationService, this.dbService);
    this.databaseQueryController = new DatabaseQueryController(this.dbService, this.sshService);
    this.sslController = new SslController(this.dbService, this.notificationService);
    this.maintenanceController = new MaintenanceController(getDb, saveDb);
    this.anomalyController = new AnomalyController(getDb);
    this.securityShieldController = new SecurityShieldController(getDb, saveDb);
    this.httpSyntheticController = new HttpSyntheticController(getDb, saveDb);
    this.prometheusController = new PrometheusController(getDb);
  }

  public setDbHandlers(getDb: () => any, saveDb: (d: any) => void): void {
    this.maintenanceController = new MaintenanceController(getDb, saveDb);
    this.anomalyController = new AnomalyController(getDb);
    this.securityShieldController = new SecurityShieldController(getDb, saveDb);
    this.httpSyntheticController = new HttpSyntheticController(getDb, saveDb);
    this.prometheusController = new PrometheusController(getDb);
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
    targetApp.get("/api/maintenance/windows", requireAuth, (req, res) => this.maintenanceController.getWindows(req, res));
    targetApp.post("/api/maintenance/windows", requireAuth, requireRole("super_admin", "admin"), (req, res) => this.maintenanceController.createWindow(req, res));
    targetApp.put("/api/maintenance/windows/:id", requireAuth, requireRole("super_admin", "admin"), (req, res) => this.maintenanceController.updateWindow(req, res));
    targetApp.delete("/api/maintenance/windows/:id", requireAuth, requireRole("super_admin", "admin"), (req, res) => this.maintenanceController.deleteWindow(req, res));

    // Register Anomaly Detection routes
    targetApp.get("/api/anomalies", requireAuth, (req, res) => this.anomalyController.getAllAnomalies(req, res));
    targetApp.get("/api/anomalies/:serverId", requireAuth, (req, res) => this.anomalyController.getServerAnomalies(req, res));

    // Register 2FA & Security Shield routes
    targetApp.post("/api/auth/2fa/generate", requireAuth, (req, res) => this.securityShieldController.generate2faSecret(req, res));
    targetApp.post("/api/auth/2fa/verify", requireAuth, (req, res) => this.securityShieldController.verifyAndEnable2fa(req, res));
    targetApp.post("/api/auth/2fa/disable", requireAuth, (req, res) => this.securityShieldController.disable2fa(req, res));
    targetApp.post("/api/security/reset-2fa", requireAuth, requireRole("super_admin"), securityActionRateLimiter, (req, res) => this.securityShieldController.resetUser2fa(req, res));
    targetApp.get("/api/security/policy", requireAuth, (req, res) => this.securityShieldController.getSecurityPolicy(req, res));
    targetApp.post("/api/security/policy", requireAuth, requireRole("super_admin"), securityActionRateLimiter, (req, res) => this.securityShieldController.updateSecurityPolicy(req, res));
    targetApp.get("/api/security/login-audit", requireAuth, requireRole("super_admin", "admin"), (req, res) => this.securityShieldController.getSecurityAudit(req, res));
    targetApp.post("/api/security/unban-ip", requireAuth, requireRole("super_admin", "admin"), securityActionRateLimiter, (req, res) => this.securityShieldController.unbanIp(req, res));
    targetApp.post("/api/security/ban-ip", requireAuth, requireRole("super_admin", "admin"), securityActionRateLimiter, (req, res) => this.securityShieldController.banIp(req, res));
    targetApp.post("/api/reports/send-digest", requireAuth, requireRole("super_admin", "admin"), reportRateLimiter, (req, res) => this.securityShieldController.sendReportDigest(req, res));

    // Register Synthetic HTTP / Microservices routes
    targetApp.get("/api/synthetic/monitors", requireAuth, (req, res) => this.httpSyntheticController.getMonitors(req, res));
    targetApp.post("/api/synthetic/monitors", requireAuth, requireRole("super_admin", "admin"), (req, res) => this.httpSyntheticController.createMonitor(req, res));
    targetApp.put("/api/synthetic/monitors/:id", requireAuth, requireRole("super_admin", "admin"), (req, res) => this.httpSyntheticController.updateMonitor(req, res));
    targetApp.delete("/api/synthetic/monitors/:id", requireAuth, requireRole("super_admin", "admin"), (req, res) => this.httpSyntheticController.deleteMonitor(req, res));
    targetApp.post("/api/synthetic/test", requireAuth, (req, res) => this.httpSyntheticController.testProbe(req, res));

    // Register Prometheus Metrics Exporter route (/metrics)
    targetApp.get("/metrics", (req, res) => this.prometheusController.getMetrics(req, res));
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
