// @ts-nocheck

import { useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { initialLots } from "./data/data.ts";

import Login from "./components/Login.tsx";
import Header from "./components/Header.tsx";
import Sidebar from "./components/Sidebar.tsx";

import Dashboard from "./pages/Dashboard.tsx";
import Loteos from "./pages/Loteos.tsx";
import Manzanas from "./pages/Manzanas.tsx";
import Lots from "./pages/Lots.tsx";
import Clients from "./pages/Clients.tsx";
import Sales from "./pages/Sales.tsx";
import Collections from "./pages/Collections.tsx";
import Reports from "./pages/Reports.tsx";
import Profile from "./pages/Profile.tsx";
import ClientProfile from "./pages/ClientProfile.tsx";

import Users from "./components/Users.tsx";

import "./App.css";

// =====================================================
// RUTAS
// =====================================================

const viewToPath = {
  dashboard: "/dashboard",
  loteos: "/loteos",
  manzanas: "/manzanas",
  lotes: "/lotes",
  clientes: "/clientes",
  ventas: "/ventas",
  cobranzas: "/cobranzas",
  reportes: "/reportes",
  perfil: "/perfil",
  usuarios: "/usuarios",
};

const pathToView = Object.fromEntries(
  Object.entries(viewToPath).map(([key, path]) => [path, key]),
);

// =====================================================
// APP SHELL - ADMINISTRADOR
// =====================================================

function AppShell({
  role,
  setRole,

  lots,
  setLots,

  loteos,
  setLoteos,

  manzanas,
  setManzanas,
}) {
  const [sidebar, setSidebar] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const view = pathToView[location.pathname] || "dashboard";

  const setView = (next) => {
    navigate(viewToPath[next] || "/dashboard");
  };

  const logout = () => {
    setRole(null);
    navigate("/");
  };

  return (
    <div className="app-container">
      <div className="app-layout">
        {/* =================================================
            SIDEBAR
        ================================================= */}

        <div
          className={`app-sidebar-wrapper ${
            sidebar ? "app-sidebar-open" : "app-sidebar-closed"
          }`}
        >
          <Sidebar
            view={view}
            setView={setView}
            onClose={() => setSidebar(false)}
          />
        </div>

        {/* =================================================
            CONTENIDO
        ================================================= */}

        <div className="app-content">
          <Header
            onMenu={() => setSidebar(true)}
            onProfile={() => setView("perfil")}
            onLogout={logout}
            role={role}
          />

          <main className="app-main">
            <Routes>
              {/* ==============================
                  DASHBOARD
              ============================== */}

              <Route
                path="/dashboard"
                element={<Dashboard setView={setView} manzanas={manzanas} />}
              />

              {/* ==============================
                  LOTEO
              ============================== */}

              <Route
                path="/loteos"
                element={<Loteos loteos={loteos} setLoteos={setLoteos} />}
              />

              {/* ==============================
                  MANZANAS
              ============================== */}

              <Route
                path="/manzanas"
                element={
                  <Manzanas
                    manzanas={manzanas}
                    setManzanas={setManzanas}
                    setView={setView}
                    loteos={loteos}
                  />
                }
              />

              {/* ==============================
                  LOTES
              ============================== */}

              <Route
                path="/lotes"
                element={
                  <Lots
                    lots={lots}
                    setLots={setLots}
                    manzanas={manzanas}
                    loteos={loteos}
                  />
                }
              />

              {/* ==============================
                  CLIENTES
              ============================== */}

              <Route path="/clientes" element={<Clients setView={setView} />} />

              {/* ==============================
                  VENTAS
              ============================== */}

              <Route
                path="/ventas"
                element={
                  <Sales
                    loteos={loteos}
                    manzanas={manzanas}
                    lots={lots}
                    setLots={setLots}
                    onSuccess={() => setView("ventas")}
                    onCancel={() => setView("clientes")}
                  />
                }
              />

              {/* ==============================
                  COBRANZAS
              ============================== */}

              <Route path="/cobranzas" element={<Collections />} />

              {/* ==============================
                  REPORTES
              ============================== */}

              <Route path="/reportes" element={<Reports />} />

              {/* ==============================
                  USUARIOS
              ============================== */}

              <Route path="/usuarios" element={<Users setView={setView} />} />

              {/* ==============================
                  PERFIL
              ============================== */}

              <Route
                path="/perfil"
                element={
                  <Profile
                    onBack={() => setView("dashboard")}
                    onLogout={logout}
                  />
                }
              />

              {/* ==============================
                  DEFAULT
              ============================== */}

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// SHELL - COBRANZAS
// =====================================================

function CobranzasShell({ setRole }) {
  const navigate = useNavigate();

  const logout = () => {
    setRole(null);
    navigate("/");
  };

  return (
    <div className="app-container">
      <div className="app-layout">
        <div className="app-content">
          <Header
            onMenu={() => {}}
            onProfile={() => {}}
            onLogout={logout}
            role="COBRANZA"
          />

          <main className="app-main">
            <Collections />
          </main>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// APP - USUARIOS AUTENTICADOS
// =====================================================

function AuthenticatedApp({ role, setRole }) {
  /*
   * =====================================================
   * ESTADO GLOBAL DE LOTES
   * =====================================================
   */

  const [lots, setLots] = useState(initialLots);

  /*
   * =====================================================
   * ESTADO GLOBAL DE LOTEOS
   * =====================================================
   */

  const [loteos, setLoteos] = useState(["Balcarce Norte"]);

  /*
   * =====================================================
   * ESTADO GLOBAL DE MANZANAS
   * =====================================================
   */

  const [manzanas, setManzanas] = useState([
    {
      name: "Manzana A",
      loteo: "Balcarce Norte",
      circunscripcion: "F",
      seccion: "A",
      quinta: "10",
      parcela: "1",
    },

    {
      name: "Manzana B",
      loteo: "Balcarce Norte",
      circunscripcion: "G",
      seccion: "B",
      quinta: "11",
      parcela: "2",
    },

    {
      name: "Manzana C",
      loteo: "Balcarce Norte",
      circunscripcion: "H",
      seccion: "C",
      quinta: "12",
      parcela: "3",
    },
  ]);

  const navigate = useNavigate();

  // ===================================================
  // ROL COBRANZA
  // ===================================================

  if (role === "COBRANZA") {
    return <CobranzasShell setRole={setRole} />;
  }

  // ===================================================
  // ROL CLIENTE
  // ===================================================

  if (role === "CLIENTE") {
    return (
      <ClientProfile
        onLogout={() => {
          setRole(null);
          navigate("/");
        }}
      />
    );
  }

  // ===================================================
  // ROL ADMINISTRADOR
  // ===================================================

  if (role === "ADMINISTRADOR") {
    return (
      <AppShell
        role={role}
        setRole={setRole}
        lots={lots}
        setLots={setLots}
        loteos={loteos}
        setLoteos={setLoteos}
        manzanas={manzanas}
        setManzanas={setManzanas}
      />
    );
  }

  // ===================================================
  // ROL DESCONOCIDO
  // ===================================================

  return <Navigate to="/" replace />;
}

// =====================================================
// ROOT
// =====================================================

function Root() {
  const [role, setRole] = useState(null);

  const navigate = useNavigate();

  // ===================================================
  // LOGIN
  // ===================================================

  if (!role) {
    return (
      <Routes>
        <Route
          path="*"
          element={
            <Login
              onLogin={(selectedRole) => {
                const r = String(selectedRole || "").trim();

                setRole(r);

                // ================================
                // COBRANZA
                // ================================

                if (r === "COBRANZA") {
                  navigate("/cobranzas");
                  return;
                }

                // ================================
                // CLIENTE
                // ================================

                if (r === "CLIENTE") {
                  navigate("/perfil");
                  return;
                }

                // ================================
                // ADMINISTRADOR
                // ================================

                if (r === "ADMINISTRADOR") {
                  navigate("/dashboard");
                  return;
                }

                // ================================
                // ROL NO VÁLIDO
                // ================================

                setRole(null);
                navigate("/");
              }}
            />
          }
        />
      </Routes>
    );
  }

  // ===================================================
  // USUARIO AUTENTICADO
  // ===================================================

  return <AuthenticatedApp role={role} setRole={setRole} />;
}

// =====================================================
// APP
// =====================================================

export default function App() {
  return (
    <BrowserRouter>
      <Root />
    </BrowserRouter>
  );
}
