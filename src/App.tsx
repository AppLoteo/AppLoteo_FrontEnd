// @ts-nocheck

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import Login from "./components/Login.tsx";
import Header from "./components/Header.tsx";
import Sidebar from "./components/Sidebar.tsx";

import Dashboard from "./pages/Dashboard.tsx";
import Loteos from "./pages/Loteos.tsx";
import Manzanas from "./pages/Manzanas.tsx";
import Lots from "./pages/Lots.tsx";
import Clients from "./pages/Clients.tsx";
import Sales from "./pages/Sales.tsx";
import Reservas from "./pages/Reservas.tsx";
import Collections from "./pages/Collections.tsx";
import Reports from "./pages/Reports.tsx";
import Profile from "./pages/Profile.tsx";
import ClientProfile from "./pages/ClientProfile.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import PlanesPago from "./pages/PlanesPago.tsx";

import Users from "./components/Users.tsx";

import * as api from "./lib/api.ts";
import {
  canonicalRole,
  ADMIN_SHELL_ROLES,
  isCobranza,
  isCliente,
  usesAdminShell as roleUsesAdminShell,
  landingPathForRole,
  navKeysForRole,
  canAccessView,
  canCreateLote as roleCanCreateLote,
} from "./lib/roles.ts";

import "./App.css";

// =====================================================
// RUTAS
// =====================================================

const viewToPath = {
  dashboard: "/dashboard",
  loteos: "/loteos",
  manzanas: "/manzanas",
  lotes: "/lotes",
  reservas: "/reservas",
  clientes: "/clientes",
  ventas: "/ventas",
  cobranzas: "/cobranzas",
  reportes: "/reportes",
  perfil: "/perfil",
  usuarios: "/usuarios",
  herramientas: "/herramientas",
};

const pathToView = Object.fromEntries(
  Object.entries(viewToPath).map(([key, path]) => [path, key]),
);

// =====================================================
// APP SHELL - PANEL ADMINISTRATIVO
// =====================================================

function AppShell({
  role,
  user,
  logout,

  loteos,
  loteosNames,
  selectedLoteo,
  setSelectedLoteo,

  manzanas,
  lots,
  servicios,

  onCreateLoteo,
  onUpdateLoteo,
  onDeleteLoteo,
  onCreateManzana,
  onUpdateManzana,
  onDeleteManzana,
  onCreateLote,
  onUpdateLote,
  onDeleteLote,
  onReloadLots,
}) {
  const [sidebar, setSidebar] = useState(false);
  // Filtro de lotes por manzana: se setea al clickear una manzana y
  // hace que la pantalla Lotes muestre solo los lotes de esa manzana.
  const [lotesManzanaFilter, setLotesManzanaFilter] = useState(null);

  const roleCanon = canonicalRole(role);
  const showSidebar = !(roleCanon === "COBRANZA" || roleCanon === "CLIENTE");

  const navigate = useNavigate();
  const location = useLocation();

  const view = pathToView[location.pathname] || "dashboard";

  // Menu permitido segun rol (ventas y cobranza ven un menu reducido)
  const allowedKeys = useMemo(() => navKeysForRole(role), [role]);
  const canCreateLote = roleCanCreateLote(role);
  const landing = landingPathForRole(role);
  const guardarRuta = (vista, elemento) =>
    canAccessView(role, vista) ? elemento : <Navigate to={landing} replace />;

  const setView = (next) => {
    // Al ir a Lotes desde el menu (no desde una manzana) limpiamos el filtro.
    if (next === "lotes") {
      setLotesManzanaFilter(null);
    }
    navigate(viewToPath[next] || landing);
  };

  const venderReserva = (reserva) => {
    setSelectedLoteo(reserva.loteoNombre || "");
    navigate(
      `/ventas?clienteId=${encodeURIComponent(reserva.clienteId)}&loteId=${encodeURIComponent(reserva.loteId)}`,
    );
  };

  // Ir a Lotes filtrando por una manzana puntual.
  const goToLotesDeManzana = (m) => {
    setLotesManzanaFilter({
      name: m?.name || "",
      loteo: m?.loteo || "",
    });
    navigate(viewToPath.lotes);
  };

  // Al elegir (o crear) un loteo, lo dejamos activo y vamos al "Resumen":
  // - ADMIN y la mayoria de roles -> Dashboard (resumen del loteo).
  // - VENTAS -> directo a la pantalla de Ventas de ese loteo.
  const handleSelectLoteoAndGo = (name) => {
    setSelectedLoteo(name);
    if (roleCanon === "VENTAS" || roleCanon === "VENTAS_COBRANZA")
      navigate(viewToPath.ventas);
    else navigate(viewToPath.dashboard);
  };

  const handleCreateLoteoAndGo = async (nombre, extra) => {
    await onCreateLoteo(nombre, extra);
    handleSelectLoteoAndGo(nombre);
  };

  // Datos filtrados por el loteo seleccionado (render según loteo)
  const manzanasDelLoteo = useMemo(() => {
    if (!selectedLoteo) return manzanas;
    return manzanas.filter(
      (m) =>
        String(m.loteo || "")
          .trim()
          .toLowerCase() === String(selectedLoteo).trim().toLowerCase(),
    );
  }, [manzanas, selectedLoteo]);

  const lotsDelLoteo = useMemo(() => {
    if (!selectedLoteo) return lots;
    return lots.filter(
      (l) =>
        String(l.loteo || "")
          .trim()
          .toLowerCase() === String(selectedLoteo).trim().toLowerCase(),
    );
  }, [lots, selectedLoteo]);

  return (
    <div className="app-container">
      <div className="app-layout">
        {showSidebar && (
          <div
            className={`app-sidebar-wrapper ${
              sidebar ? "app-sidebar-open" : "app-sidebar-closed"
            }`}
          >
            <Sidebar
              view={view}
              setView={setView}
              onClose={() => setSidebar(false)}
              allowedKeys={allowedKeys}
              hidden={allowedKeys.length <= 1}
            />
          </div>
        )}

        <div className="app-content">
          <Header
            showMenu={showSidebar && allowedKeys.length > 1}
            onMenu={() => setSidebar(true)}
            onProfile={() => setView("perfil")}
            onLogout={logout}
            role={role}
            loteos={loteosNames}
            selectedLoteo={selectedLoteo}
            onLoteoChange={setSelectedLoteo}
          />

          <main className="app-main">
            <Routes>
              {/* DASHBOARD / RESUMEN GENERAL: muestra TODOS los loteos
                  (selector propio e independiente de la navegacion). */}
              <Route
                path="/dashboard"
                element={guardarRuta(
                  "dashboard",
                  <Dashboard
                    user={user}
                    setView={setView}
                    manzanas={manzanas}
                    lots={lots}
                    loteos={loteosNames}
                    selectedLoteo={""}
                    onLoteoChange={setSelectedLoteo}
                  />,
                )}
              />

              {/* LOTEOS */}
              <Route
                path="/loteos"
                element={guardarRuta(
                  "loteos",
                  <Loteos
                    loteos={loteos}
                    lots={lots}
                    onCreateLoteo={onCreateLoteo}
                    onUpdateLoteo={onUpdateLoteo}
                    onDeleteLoteo={onDeleteLoteo}
                  />,
                )}
              />

              {/* MANZANAS: todas, con selector propio e independiente. */}
              <Route
                path="/manzanas"
                element={guardarRuta(
                  "manzanas",
                  <Manzanas
                    manzanas={manzanas}
                    lots={lots}
                    onCreateManzana={onCreateManzana}
                    onUpdateManzana={onUpdateManzana}
                    onDeleteManzana={onDeleteManzana}
                    setView={setView}
                    loteos={loteosNames}
                    selectedLoteo={""}
                  />,
                )}
              />

              {/* LOTES: todos, con selector propio e independiente. */}
              <Route
                path="/lotes"
                element={guardarRuta(
                  "lotes",
                  <Lots
                    lots={lots}
                    manzanas={manzanas}
                    loteos={loteosNames}
                    selectedLoteo={""}
                    servicios={servicios}
                    onCreateLote={onCreateLote}
                    onUpdateLote={onUpdateLote}
                    onDeleteLote={onDeleteLote}
                    canCreate={canCreateLote}
                  />,
                )}
              />

              <Route
                path="/clientes"
                element={guardarRuta("clientes", <Clients />)}
              />

              <Route
                path="/reservas"
                element={guardarRuta(
                  "reservas",
                  <Reservas
                    onReloadLots={onReloadLots}
                    onVender={venderReserva}
                    role={role}
                  />,
                )}
              />

              <Route
                path="/ventas"
                element={guardarRuta(
                  "ventas",
                  <Sales
                    loteos={loteosNames}
                    manzanas={manzanasDelLoteo}
                    lots={lotsDelLoteo}
                    onReloadLots={onReloadLots}
                    onSuccess={() => setView("ventas")}
                    onCancel={() => setView("clientes")}
                  />,
                )}
              />

              <Route
                path="/cobranzas"
                element={guardarRuta("cobranzas", <Collections />)}
              />

              <Route
                path="/reportes"
                element={guardarRuta("reportes", <Reports />)}
              />

              <Route
                path="/usuarios"
                element={guardarRuta("usuarios", <Users setView={setView} />)}
              />

              <Route
                path="/herramientas"
                element={guardarRuta("herramientas", <PlanesPago />)}
              />

              <Route
                path="/perfil"
                element={guardarRuta(
                  "perfil",
                  <Profile
                    user={user}
                    onBack={() => navigate(landing)}
                    onLogout={logout}
                  />,
                )}
              />

              <Route path="*" element={<Navigate to={landing} replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// APP - USUARIOS AUTENTICADOS
// =====================================================

function AuthenticatedApp({ user, logout }) {
  const navigate = useNavigate();

  const role = canonicalRole(user?.role);

  // ---------------------------------------------------
  // ESTADO GLOBAL DE DATOS (traidos del backend)
  // ---------------------------------------------------
  const [loteos, setLoteos] = useState([]); // [{id, nombre, ...}]
  const [manzanas, setManzanas] = useState([]);
  const [lots, setLots] = useState([]);
  const [servicios, setServicios] = useState([]); // [{id, nombre}]
  const [selectedLoteo, setSelectedLoteo] = useState("");
  const [loadError, setLoadError] = useState("");

  const loteosNames = useMemo(() => loteos.map((l) => l.nombre), [loteos]);

  // Mapa nombre -> id (para resolver loteoId al crear manzanas)
  const loteoIdByName = useMemo(() => {
    const map = {};
    for (const l of loteos) map[String(l.nombre).trim().toLowerCase()] = l.id;
    return map;
  }, [loteos]);

  // Mapa (loteo + manzana) -> manzanaId (para resolver al crear lotes)
  const manzanaIdByKey = useMemo(() => {
    const map = {};
    for (const m of manzanas) {
      const key = `${String(m.loteo).trim().toLowerCase()}|${String(m.name)
        .trim()
        .toLowerCase()}`;
      map[key] = m.id;
    }
    return map;
  }, [manzanas]);

  // Cliente ve solo su perfil; el resto (admin, ventas, cobranza,
  // reportes y cualquier rol desconocido) necesita los datos de
  // loteos/manzanas/lotes para el panel.
  const needsData = !isCliente(role);

  // ---------------------------------------------------
  // CARGA DE DATOS
  // ---------------------------------------------------
  const reloadLoteos = useCallback(async () => {
    const data = await api.getLoteos();
    setLoteos(data.map(api.mapLoteo));
  }, []);

  const reloadManzanas = useCallback(async () => {
    const data = await api.getManzanas();
    setManzanas(data.map(api.mapManzana));
  }, []);

  const reloadLots = useCallback(async () => {
    const data = await api.getLotes();
    setLots(data.map(api.mapLote));
  }, []);

  const reloadServicios = useCallback(async () => {
    const data = await api.getServicios();
    setServicios(data.map(api.mapServicio));
  }, []);

  useEffect(() => {
    if (!needsData) return;
    let cancelled = false;
    (async () => {
      try {
        setLoadError("");
        await Promise.all([reloadLoteos(), reloadManzanas(), reloadLots()]);
        // Los servicios solo los puede listar el admin; si falla
        // (otro rol) simplemente quedan vacios y no rompe nada.
        reloadServicios();
      } catch (err) {
        if (!cancelled)
          setLoadError(
            err?.message ||
              "No se pudieron cargar los datos. Verificá que el backend esté corriendo.",
          );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [needsData, reloadLoteos, reloadManzanas, reloadLots]);

  // Seleccionar el primer loteo por defecto
  useEffect(() => {
    if (!selectedLoteo && loteosNames.length > 0) {
      setSelectedLoteo(loteosNames[0]);
    }
  }, [loteosNames, selectedLoteo]);

  // ---------------------------------------------------
  // HANDLERS DE CREACIÓN / EDICIÓN (contra el backend)
  // ---------------------------------------------------
  const onCreateLoteo = useCallback(
    async (nombre, extra = {}) => {
      await api.createLoteo({
        nombre: String(nombre).trim(),
        descripcion: extra.descripcion ?? null,
        ubicacion: extra.ubicacion ?? "",
      });
      await reloadLoteos();
    },
    [reloadLoteos],
  );

  const onUpdateLoteo = useCallback(
    async (id, data = {}) => {
      const payload = {};
      if (data.nombre != null) payload.nombre = String(data.nombre).trim();
      if (data.descripcion !== undefined)
        payload.descripcion = data.descripcion || null;
      if (data.ubicacion !== undefined)
        payload.ubicacion = data.ubicacion || "";
      await api.updateLoteo(id, payload);
      await reloadLoteos();
    },
    [reloadLoteos],
  );

  const onDeleteLoteo = useCallback(
    async (id) => {
      await api.deleteLoteo(id);
      await reloadLoteos();
    },
    [reloadLoteos],
  );

  const onCreateManzana = useCallback(
    async (manzana) => {
      const loteoId = loteoIdByName[String(manzana.loteo).trim().toLowerCase()];
      if (!loteoId) throw new Error("El loteo seleccionado no existe.");
      await api.createManzana({
        loteoId,
        nombre: manzana.name,
        circunscripcion: manzana.circunscripcion || null,
        seccion: manzana.seccion || null,
        quinta: manzana.quinta || null,
        parcela: manzana.parcela || null,
        callePar1: manzana.calle_par_1 || "",
        callePar2: manzana.calle_par_2 || "",
        calleImpar1: manzana.calle_impar_1 || "",
        calleImpar2: manzana.calle_impar_2 || "",
      });
      await reloadManzanas();
    },
    [loteoIdByName, reloadManzanas],
  );

  const onUpdateManzana = useCallback(
    async (id, manzana) => {
      const payload = {
        nombre: manzana.name,
        circunscripcion: manzana.circunscripcion || null,
        seccion: manzana.seccion || null,
        quinta: manzana.quinta || null,
        parcela: manzana.parcela || null,
        callePar1: manzana.calle_par_1 || "",
        callePar2: manzana.calle_par_2 || "",
        calleImpar1: manzana.calle_impar_1 || "",
        calleImpar2: manzana.calle_impar_2 || "",
      };
      const loteoId = loteoIdByName[String(manzana.loteo).trim().toLowerCase()];
      if (loteoId) payload.loteoId = loteoId;
      await api.updateManzana(id, payload);
      await reloadManzanas();
    },
    [loteoIdByName, reloadManzanas],
  );

  const onDeleteManzana = useCallback(
    async (id) => {
      await api.deleteManzana(id);
      await reloadManzanas();
    },
    [reloadManzanas],
  );

  const resolveManzanaId = useCallback(
    (loteo, block) => {
      const key = `${String(loteo).trim().toLowerCase()}|manzana ${String(block)
        .trim()
        .toLowerCase()}`;
      return manzanaIdByKey[key];
    },
    [manzanaIdByKey],
  );

  const onCreateLote = useCallback(
    async (lot) => {
      const manzanaId = resolveManzanaId(lot.loteo, lot.block);
      if (!manzanaId)
        throw new Error(
          `No se encontró la manzana ${lot.block} en el loteo ${lot.loteo}.`,
        );
      await api.createLote({
        manzanaId,
        nombre: lot.id,
        largo: Number(lot.largo) || 0,
        ancho: Number(lot.ancho) || 0,
        precio: api.parsePrice(lot.price),
        estado: api.estadoFromLabel(lot.status),
        calle_1: lot.direccion || null,
        calle_2: lot.entre_calle_1 || null,
        calle_3: lot.entre_calle_2 || null,
        parcela: lot.parcela || null,
        serviciosIds: Array.isArray(lot.serviciosIds) ? lot.serviciosIds : [],
      });
      await reloadLots();
    },
    [resolveManzanaId, reloadLots],
  );

  const onUpdateLote = useCallback(
    async (backId, lot) => {
      const payload = {
        nombre: lot.id,
        largo: Number(lot.largo) || 0,
        ancho: Number(lot.ancho) || 0,
        precio: api.parsePrice(lot.price),
        estado: api.estadoFromLabel(lot.status),
        calle_1: lot.direccion || null,
        calle_2: lot.entre_calle_1 || null,
        calle_3: lot.entre_calle_2 || null,
        parcela: lot.parcela || null,
        serviciosIds: Array.isArray(lot.serviciosIds) ? lot.serviciosIds : [],
      };
      const manzanaId = resolveManzanaId(lot.loteo, lot.block);
      if (manzanaId) payload.manzanaId = manzanaId;
      await api.updateLote(backId, payload);
      await reloadLots();
    },
    [resolveManzanaId, reloadLots],
  );

  const onDeleteLote = useCallback(
    async (backId) => {
      await api.deleteLote(backId);
      await reloadLots();
    },
    [reloadLots],
  );

  // ---------------------------------------------------
  // ROL CLIENTE
  // ---------------------------------------------------
  if (isCliente(role)) {
    return <ClientProfile onLogout={logout} />;
  }

  // ---------------------------------------------------
  // RESTO DE ROLES -> PANEL (con menu segun rol)
  // admin y reportes: menu completo.
  // ventas: clientes, lotes (sin crear) y ventas.
  // cobranza: clientes, lotes y cobranzas.
  // Un rol desconocido tambien cae aca (nunca queda afuera).
  // ---------------------------------------------------
  {
    return (
      <>
        {loadError && (
          <div
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              padding: "0.75rem 1rem",
              textAlign: "center",
              fontSize: "0.9rem",
            }}
          >
            {loadError}
          </div>
        )}
        <AppShell
          role={role}
          user={user}
          logout={logout}
          loteos={loteos}
          loteosNames={loteosNames}
          selectedLoteo={selectedLoteo}
          setSelectedLoteo={setSelectedLoteo}
          manzanas={manzanas}
          lots={lots}
          servicios={servicios}
          onCreateLoteo={onCreateLoteo}
          onUpdateLoteo={onUpdateLoteo}
          onDeleteLoteo={onDeleteLoteo}
          onCreateManzana={onCreateManzana}
          onUpdateManzana={onUpdateManzana}
          onDeleteManzana={onDeleteManzana}
          onCreateLote={onCreateLote}
          onUpdateLote={onUpdateLote}
          onDeleteLote={onDeleteLote}
          onReloadLots={reloadLots}
        />
      </>
    );
  }
}

// =====================================================
// ROOT
// =====================================================

function Root() {
  const [user, setUser] = useState(() => api.getStoredUser());
  const navigate = useNavigate();

  const logout = useCallback(() => {
    api.clearSession();
    setUser(null);
    navigate("/");
  }, [navigate]);

  // Cuando el token vence, la capa de API dispara "loteo:session-expired".
  // Ahi cerramos la sesion y volvemos al login automaticamente.
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      navigate("/");
    };
    window.addEventListener("loteo:session-expired", onExpired);
    return () => window.removeEventListener("loteo:session-expired", onExpired);
  }, [navigate]);

  const handleLogin = useCallback(
    (loggedUser) => {
      setUser(loggedUser);
      // El rol lo define el backend. Vamos directo a la pantalla
      // que corresponde; ningun rol queda afuera del sistema.
      navigate(landingPathForRole(loggedUser?.role));
    },
    [navigate],
  );

  // ---------------------------------------------------
  // LOGIN
  // ---------------------------------------------------
  if (!user) {
    return (
      <Routes>
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="*" element={<Login key="login" onLogin={handleLogin} />} />
      </Routes>
    );
  }

  // ---------------------------------------------------
  // USUARIO AUTENTICADO
  // ---------------------------------------------------
  return <AuthenticatedApp user={user} logout={logout} />;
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
