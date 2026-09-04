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

  constructor() {
    this.app = express();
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
  }

  public registerRoutes(expressApp?: Express): void {
    const targetApp = expressApp || this.app;
    
    // Register modular controllers
    this.authController.registerRoutes(targetApp);
    this.serverController.registerRoutes(targetApp);
    this.slaController.registerRoutes(targetApp);
    this.notificationController.registerRoutes(targetApp);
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
