import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  LayoutDashboard, 
  FolderKanban, 
  CheckSquare, 
  Users, 
  Plus, 
  LogOut,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Menu,
  X,
  ChevronRight
} from "lucide-react";
import { fetchWithToken } from "./lib/api";

type View = "dashboard" | "projects" | "tasks" | "team" | "login" | "signup";

export default function App() {
  const [view, setView] = useState<View>("login");
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (savedUser && token) {
      setUser(JSON.parse(savedUser));
      setView("dashboard");
    }
    setLoading(false);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
    setView("login");
  };

  if (loading) return <div className="h-screen flex items-center justify-center font-display">Loading...</div>;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {user && (
        <Sidebar currentView={view} onViewChange={setView} user={user} onLogout={handleLogout} />
      )}
      
      <main className="flex-1 p-6 md:p-10 overflow-auto">
        <AnimatePresence mode="wait">
          {!user ? (
            <div key="auth" className="h-full flex items-center justify-center">
              {view === "login" ? (
                <Login onAuth={(u) => { setUser(u); setView("dashboard"); }} onToggle={() => setView("signup")} />
              ) : (
                <Signup onAuth={(u) => { setUser(u); setView("dashboard"); }} onToggle={() => setView("login")} />
              )}
            </div>
          ) : (
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {view === "dashboard" && <Dashboard user={user} />}
              {view === "projects" && <Projects user={user} />}
              {view === "tasks" && <Tasks user={user} />}
              {view === "team" && <Team user={user} />}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function Sidebar({ currentView, onViewChange, user, onLogout }: any) {
  const [isOpen, setIsOpen] = useState(false);
  
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "projects", label: "Projects", icon: FolderKanban },
    { id: "tasks", label: "My Tasks", icon: CheckSquare },
    { id: "team", label: "Team", icon: Users },
  ];

  const NavContent = () => (
    <div className="flex flex-col h-full uppercase tracking-tighter">
      <div className="p-8">
        <h1 className="text-xl font-bold flex items-center gap-2 text-slate-800">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <FolderKanban size={18} className="text-white" />
          </div>
          ProjexHub
        </h1>
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => { onViewChange(item.id); setIsOpen(false); }}
            className={`sidebar-link w-full ${
              currentView === item.id ? "sidebar-link-active" : ""
            }`}
          >
            <item.icon size={18} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-4 mt-auto">
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center font-bold text-primary">
              {user.name.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate text-slate-800">{user.name}</p>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">{user.role} Access</p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="w-full text-left text-xs font-bold text-slate-400 hover:text-red-500 transition-colors uppercase tracking-widest pl-1"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="md:hidden flex items-center justify-between p-4 bg-white border-b border-slate-200 sticky top-0 z-50">
        <h1 className="text-xl font-display font-bold text-navy">ProjectHub</h1>
        <button onClick={() => setIsOpen(!isOpen)} className="p-2">
          {isOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden md:block w-72 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <NavContent />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 md:hidden"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-72 bg-white z-50 md:hidden shadow-2xl"
            >
              <NavContent />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function Login({ onAuth, onToggle }: any) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    try {
      const data = await fetchWithToken("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      onAuth(data.user);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-sm bg-white p-10 rounded-2xl shadow-xl border border-slate-200"
    >
      <div className="mb-8 text-center">
        <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
          <FolderKanban className="text-white" size={24} />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">ProjexFlow</h2>
        <p className="text-slate-500 text-sm mt-1">Enterprise Project Management</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-lg text-[13px] font-medium leading-relaxed">{error}</div>}
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Work Email</label>
          <input 
            type="email" 
            required 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Password</label>
          <input 
            type="password" 
            required 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
          />
        </div>
        <button className="w-full py-3 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary-hover shadow-lg shadow-blue-100 active:scale-95 transition-all mt-2">
          Verify Identities
        </button>
      </form>

      <p className="mt-6 text-center text-slate-500 text-sm">
        Don't have an account?{" "}
        <button onClick={onToggle} className="text-navy font-bold hover:underline">Sign up</button>
      </p>
    </motion.div>
  );
}

function Signup({ onAuth, onToggle }: any) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("member");
  const [error, setError] = useState("");

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    try {
      const data = await fetchWithToken("/auth/signup", {
        method: "POST",
        body: JSON.stringify({ email, password, name, role }),
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      onAuth(data.user);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-sm bg-white p-10 rounded-2xl shadow-xl border border-slate-200"
    >
      <div className="mb-8 text-center">
        <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
          <FolderKanban className="text-white" size={24} />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Onboard Node</h2>
        <p className="text-slate-500 text-sm mt-1">Register new administrative credentials</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-lg text-[13px] font-medium leading-relaxed">{error}</div>}
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Legal Name</label>
          <input 
            type="text" 
            required 
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Professional Email</label>
          <input 
            type="email" 
            required 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Secure Passkey</label>
          <input 
            type="password" 
            required 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Access Tier</label>
          <select 
            value={role} 
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm"
          >
            <option value="member">Network Member</option>
            <option value="admin">Root Admin</option>
          </select>
        </div>
        <button className="w-full py-3 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary-hover shadow-lg shadow-blue-100 active:scale-95 transition-all mt-4">
          Establish Connection
        </button>
      </form>

      <p className="mt-6 text-center text-slate-500 text-sm">
        Already have an account?{" "}
        <button onClick={onToggle} className="text-navy font-bold hover:underline">Log in</button>
      </p>
    </motion.div>
  );
}

function Dashboard({ user }: any) {
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    fetchWithToken("/dashboard/stats").then(setStats);
  }, []);

  if (!stats) return <div className="animate-pulse">Loading dashboard...</div>;

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Project Overview</h2>
          <p className="text-slate-500 text-sm mt-1">{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-6">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total Tasks</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-bold text-slate-800">{stats.totalTasks}</h3>
            <span className="text-blue-600 text-xs font-bold leading-none bg-blue-50 px-2 py-1 rounded">On Track</span>
          </div>
        </div>

        <div className="card p-6">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Tasks Completed</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-bold text-slate-800">{stats.completedTasks}</h3>
            <span className="text-emerald text-xs font-bold leading-none">{stats.progress}% Done</span>
          </div>
        </div>

        <div className="card p-6">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">At Risk Today</p>
          <div className="flex items-end justify-between text-red-600">
            <h3 className="text-3xl font-bold">{stats.overdueTasks}</h3>
            <AlertCircle size={20} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800">Team Progress</h3>
            <div className="bg-slate-100 rounded-lg p-1 flex gap-1">
              <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1 mx-2">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${stats.progress}%` }}
                  className="bg-primary h-full rounded-full"
                />
              </div>
            </div>
          </div>
          
          <div className="card overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
              <h4 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Recent Activity</h4>
              <button className="text-xs font-bold text-primary">View Full History</button>
            </div>
            <div className="divide-y divide-slate-100">
              {[
                { user: "Marcus Chen", action: "pushed code to", target: "Branding Redesign", time: "24m ago", status: "high" },
                { user: "Sarah Smith", action: "left feedback on", target: "Dashboard UI", time: "2h ago", status: "med" },
                { user: "System", action: "automated report for", target: "Marketing Q4", time: "5h ago", status: "low" }
              ].map((item, i) => (
                <div key={i} className="p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-400 text-xs">
                    {item.user.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-slate-600">
                      <strong className="text-slate-800">{item.user}</strong> {item.action} <span className="text-primary font-medium">{item.target}</span>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5 uppercase font-bold">{item.time}</p>
                  </div>
                  <span className={`status-pill status-${item.status}`}>{item.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="font-bold text-slate-800">Quick Stats</h3>
          <div className="card p-6 space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-emerald"></div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">System Load</p>
              </div>
              <p className="text-sm text-slate-600">Backend performance is <strong>Normal</strong>. 0 incidents flagged in last 24h.</p>
            </div>
            
            <div className="border-t border-slate-100 pt-6">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-primary"></div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">New Member</p>
              </div>
              <p className="text-sm text-slate-600">A new observer role was added to the <strong>Core Development</strong> team.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Projects({ user }: any) {
  const [projects, setProjects] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  useEffect(() => {
    fetchWithToken("/projects").then(setProjects);
  }, []);

  const handleAdd = async (e: any) => {
    e.preventDefault();
    try {
      const p = await fetchWithToken("/projects", {
        method: "POST",
        body: JSON.stringify({ name: newName, description: newDesc }),
      });
      setProjects([...projects, p]);
      setShowAdd(false);
      setNewName("");
      setNewDesc("");
    } catch (err: any) { alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-display font-bold text-navy">Projects</h2>
        {user.role === 'admin' && (
          <button 
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 bg-navy text-white px-5 py-2.5 rounded-xl font-bold shadow-lg hover:bg-slate-800 active:scale-95 transition-all"
          >
            <Plus size={20} />
            New Project
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((p) => (
          <div key={p.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
            <div className={`absolute top-0 left-0 w-1.5 h-full ${p.status === 'at_risk' ? 'bg-red-400' : p.status === 'completed' ? 'bg-emerald' : 'bg-blue-400'}`} />
            <h3 className="font-display font-bold text-xl text-navy mb-2">{p.name}</h3>
            <p className="text-sm text-slate-500 line-clamp-2 mb-4">{p.description}</p>
            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${
                p.status === 'at_risk' ? 'bg-red-50 text-red-600' : p.status === 'completed' ? 'bg-emerald/10 text-emerald' : 'bg-blue-50 text-blue-600'
              }`}>
                {p.status}
              </span>
              <p className="text-xs text-slate-400">Created {new Date(p.created_at).toLocaleDateString()}</p>
            </div>
          </div>
        ))}
        {projects.length === 0 && <p className="text-slate-500">No projects yet.</p>}
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl">
            <h3 className="text-2xl font-display font-bold text-navy mb-6">Create New Project</h3>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Project Name</label>
                <input required value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-navy" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
                <textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-navy h-24" />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-3 border border-slate-200 rounded-xl font-bold text-slate-500">Cancel</button>
                <button className="flex-1 py-3 bg-navy text-white rounded-xl font-bold">Create</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function Tasks({ user }: any) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [taskForm, setTaskForm] = useState({ project_id: "", title: "", description: "", assigned_to: "", due_date: "" });
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  useEffect(() => {
    fetchWithToken("/tasks").then(setTasks);
    if (user.role === 'admin') {
      fetchWithToken("/projects").then(setProjects);
      fetchWithToken("/users").then(setUsers);
    }
  }, []);

  const handleStatusChange = async (tid: number, status: string) => {
    try {
      await fetchWithToken(`/tasks/${tid}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setTasks(tasks.map(t => t.id === tid ? { ...t, status } : t));
    } catch (err: any) { alert(err.message); }
  };

  const handleAddTask = async (e: any) => {
    e.preventDefault();
    try {
      const t = await fetchWithToken("/tasks", {
        method: "POST",
        body: JSON.stringify(taskForm),
      });
      setTasks([...tasks, { ...t, project_name: projects.find(p => p.id == taskForm.project_id)?.name }]);
      setShowAdd(false);
      setTaskForm({ project_id: "", title: "", description: "", assigned_to: "", due_date: "" });
    } catch (err: any) { alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-display font-bold text-navy">My Tasks</h2>
        {user.role === 'admin' && (
          <button 
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 bg-navy text-white px-5 py-2.5 rounded-xl font-bold shadow-lg active:scale-95"
          >
            <Plus size={20} />
            Assign Task
          </button>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="px-6 py-3 font-bold uppercase tracking-wider text-[11px]">Task Priority</th>
                <th className="px-6 py-3 font-bold uppercase tracking-wider text-[11px]">Project Source</th>
                <th className="px-6 py-3 font-bold uppercase tracking-wider text-[11px]">Lifecycle</th>
                <th className="px-6 py-3 font-bold uppercase tracking-wider text-[11px] text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tasks.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-6 py-4">
                    <p className="font-semibold text-slate-800">{t.title}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-bold uppercase">Deadline: {new Date(t.due_date).toLocaleDateString()}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="bg-slate-100 px-2 py-1 rounded text-xs font-medium text-slate-600">{t.project_name}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`status-pill ${
                      t.status === 'completed' ? 'status-low' : t.status === 'in_progress' ? 'status-med' : 'status-high'
                    }`}>
                      {t.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <select 
                      value={t.status}
                      onChange={(e) => handleStatusChange(t.id, e.target.value)}
                      className="text-xs font-bold text-primary bg-transparent border-none focus:ring-0 cursor-pointer p-0"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </td>
                </tr>
              ))}
              {tasks.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-slate-400">No tasks assigned to you.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl">
            <h3 className="text-2xl font-display font-bold text-navy mb-6">Assign New Task</h3>
            <form onSubmit={handleAddTask} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Project</label>
                <select required value={taskForm.project_id} onChange={(e) => setTaskForm({...taskForm, project_id: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white">
                  <option value="">Select Project</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Task Title</label>
                <input required value={taskForm.title} onChange={(e) => setTaskForm({...taskForm, title: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Assign To</label>
                <select required value={taskForm.assigned_to} onChange={(e) => setTaskForm({...taskForm, assigned_to: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white">
                  <option value="">Select Member</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Due Date</label>
                <input type="date" required value={taskForm.due_date} onChange={(e) => setTaskForm({...taskForm, due_date: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-slate-200" />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-3 border border-slate-200 rounded-xl font-bold text-slate-500">Cancel</button>
                <button className="flex-1 py-3 bg-navy text-white rounded-xl font-bold">Assign</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function Team({ user: currentUser }: any) {
  const [members, setMembers] = useState<any[]>([]);

  useEffect(() => {
    fetchWithToken("/users").then(setMembers);
  }, []);

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-display font-bold text-navy">Team Members</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {members.map((m) => (
          <div key={m.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className={`w-14 h-14 rounded-full flex items-center justify-center font-bold text-xl ${m.id === currentUser.id ? 'bg-navy text-white shadow-lg' : 'bg-slate-100 text-navy'}`}>
              {m.name.charAt(0)}
            </div>
            <div>
              <p className="font-display font-bold text-lg text-navy">{m.name}</p>
              <p className="text-xs text-slate-500">{m.email}</p>
              <span className={`inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${m.role === 'admin' ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-600'}`}>
                {m.role}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
