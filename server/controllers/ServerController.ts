import { Express, Request, Response } from "express";
import { ServerRepository } from "../repositories/ServerRepository";
import { SSHService } from "../services/SSHService";

export class ServerController {
  constructor(private repo: ServerRepository, private sshService: SSHService) {}

  public registerRoutes(app: Express): void {
    app.post("/api/ssh/test-credentials", async (req: Request, res: Response) => {
      const result = await this.sshService.testConnection(req.body || {});
      if (result.success) {
        return res.json(result);
      }
      return res.status(400).json(result);
    });

    app.post("/api/servers/:id/ssh-credentials", (req: Request, res: Response) => {
      const success = this.repo.saveSshCredentials(req.params.id, req.body || {});
      if (success) {
        const server = this.repo.findById(req.params.id);
        return res.json({ success: true, server });
      }
      return res.status(404).json({ success: false, error: "Server tidak ditemukan" });
    });
  }
}
