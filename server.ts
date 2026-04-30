import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || "projecthub-secret-key-123";
const PORT = 3000;

// Database setup
const db = new Database("projecthub.db");

// Initialize database schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT CHECK(role IN ('admin', 'member')) DEFAULT 'member',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    owner_id INTEGER NOT NULL,
    status TEXT CHECK(status IN ('active', 'completed', 'at_risk')) DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(owner_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    assigned_to INTEGER,
    status TEXT CHECK(status IN ('todo', 'in_progress', 'completed')) DEFAULT 'todo',
    due_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(project_id) REFERENCES projects(id),
    FOREIGN KEY(assigned_to) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS project_members (
    project_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    PRIMARY KEY(project_id, user_id),
    FOREIGN KEY(project_id) REFERENCES projects(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // --- Auth Middleware ---
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: "Access denied" });

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.status(403).json({ error: "Invalid token" });
      req.user = user;
      next();
    });
  };

  const isAdmin = (req: any, res: any, next: any) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: "Admin access required" });
    next();
  };

  // --- Auth Routes ---
  app.post("/api/auth/signup", async (req, res) => {
    const { email, password, name, role } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const stmt = db.prepare("INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, ?)");
      const result = stmt.run(email, hashedPassword, name, role || 'member');
      const token = jwt.sign({ id: result.lastInsertRowid, email, role: role || 'member', name }, JWT_SECRET);
      res.json({ token, user: { id: result.lastInsertRowid, email, name, role: role || 'member' } });
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT') {
        res.status(400).json({ error: "Email already exists" });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
    if (!user) return res.status(400).json({ error: "User not found" });

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(400).json({ error: "Invalid password" });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  });

  // --- Project Routes ---
  app.get("/api/projects", authenticateToken, (req: any, res) => {
    const projects = db.prepare(`
      SELECT p.*, u.name as owner_name 
      FROM projects p 
      JOIN users u ON p.owner_id = u.id
      WHERE p.owner_id = ? OR p.id IN (SELECT project_id FROM project_members WHERE user_id = ?)
    `).all(req.user.id, req.user.id);
    res.json(projects);
  });

  app.post("/api/projects", authenticateToken, isAdmin, (req: any, res) => {
    const { name, description } = req.body;
    const stmt = db.prepare("INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)");
    const result = stmt.run(name, description, req.user.id);
    res.json({ id: result.lastInsertRowid, name, description, owner_id: req.user.id });
  });

  // --- Task Routes ---
  app.get("/api/tasks", authenticateToken, (req: any, res) => {
    const tasks = db.prepare(`
      SELECT t.*, p.name as project_name, u.name as assigned_name
      FROM tasks t
      JOIN projects p ON t.project_id = p.id
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.assigned_to = ? OR p.owner_id = ?
    `).all(req.user.id, req.user.id);
    res.json(tasks);
  });

  app.post("/api/tasks", authenticateToken, isAdmin, (req: any, res) => {
    const { project_id, title, description, assigned_to, due_date } = req.body;
    const stmt = db.prepare("INSERT INTO tasks (project_id, title, description, assigned_to, due_date) VALUES (?, ?, ?, ?, ?)");
    const result = stmt.run(project_id, title, description, assigned_to, due_date);
    res.json({ id: result.lastInsertRowid, title, status: 'todo' });
  });

  app.patch("/api/tasks/:id", authenticateToken, (req: any, res) => {
    const { status } = req.body;
    const { id } = req.params;
    
    // Authorization: Member can only update their own assigned tasks or if they are admin
    const task = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as any;
    if (!task) return res.status(404).json({ error: "Task not found" });

    if (req.user.role !== 'admin' && task.assigned_to !== req.user.id) {
       return res.status(403).json({ error: "Not authorized to update this task" });
    }

    db.prepare("UPDATE tasks SET status = ? WHERE id = ?").run(status, id);
    res.json({ success: true });
  });

  app.get("/api/users", authenticateToken, (req, res) => {
    const users = db.prepare("SELECT id, name, email, role FROM users").all();
    res.json(users);
  });

  app.get("/api/dashboard/stats", authenticateToken, (req: any, res) => {
    const totalTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? OR project_id IN (SELECT id FROM projects WHERE owner_id = ?)").get(req.user.id, req.user.id) as any;
    const completedTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status = 'completed' AND (assigned_to = ? OR project_id IN (SELECT id FROM projects WHERE owner_id = ?))").get(req.user.id, req.user.id) as any;
    const overdueTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status != 'completed' AND due_date < DATE('now') AND (assigned_to = ? OR project_id IN (SELECT id FROM projects WHERE owner_id = ?))").get(req.user.id, req.user.id) as any;
    
    res.json({
      totalTasks: totalTasks.count,
      completedTasks: completedTasks.count,
      overdueTasks: overdueTasks.count,
      progress: totalTasks.count > 0 ? Math.round((completedTasks.count / totalTasks.count) * 100) : 0
    });
  });

  // --- Vite / Static Assets ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
