import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BarChart3,
  Bold,
  Building2,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Download,
  Edit,
  Eye,
  FileBarChart,
  FileText,
  Globe2,
  GraduationCap,
  Image as ImageIcon,
  Italic,
  Lightbulb,
  Link as LinkIcon,
  List,
  ListOrdered,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  PlusCircle,
  Redo2,
  RefreshCw,
  Save,
  Search,
  Settings,
  Table2,
  Trash2,
  Underline,
  Undo2,
  Upload,
  User,
  UserCog,
  Users,
} from "lucide-react";
import { Bar, Line, Pie } from "react-chartjs-2";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import {
  BarElement,
  BarController,
  CategoryScale,
  Chart as ChartJS,
  ArcElement,
  LinearScale,
  Legend,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import "leaflet/dist/leaflet.css";
import {
  buildBmiSummary,
  buildBmiGrowthChartModel,
  calculateAgeOnDate,
  calculateBmi,
  evaluateAnthropometricStatus,
} from "./anthropometry";
import "./styles.css";

ChartJS.register(CategoryScale, LinearScale, BarController, BarElement, LineController, LineElement, PointElement, ArcElement, Tooltip, Legend);

const apiBase = "";
const authStorageKey = "abdesm-auth-token";
const authUserStorageKey = "abdesm-auth-user";
const consentStorageKey = "abdesm-login-consent";
const dataCacheStorageKey = "abdesm-data-cache";
const offlineQueueStorageKey = "abdesm-offline-evaluation-queue";
const nutritionEvaluationFiltersStorageKey = "abdesm-nutrition-evaluation-filters";
const appBuildStorageKey = "abdesm-app-build-id";
const appBuildId = typeof __APP_BUILD_ID__ === "undefined" ? "local-dev" : String(__APP_BUILD_ID__);
const emptyNutritionEvaluationFilters = { schoolId: "", grade: "", shift: "", classroom: "", search: "" };
const nutritionEvaluationPageSize = 60;
const schoolReportPrintChunkSize = 16;
function chunkArray(items, size) {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

const emptyData = {
  schools: [],
  students: [],
  users: [],
  years: [],
  campaigns: [],
  nutritionists: [],
  evaluations: [],
  news: [],
  activeUsers: [],
  newsSource: {
    label: "CFN - Conselho Federal de Nutrição",
    url: "https://cfn.org.br/noticias/",
  },
  dashboard: {
    schools: 0,
    students: 0,
    nutritionists: 0,
    users: 0,
    studentsByYear: [],
    topSchools: [],
    recentEvaluations: [],
  },
  settings: {
    systemName: "NUTRATIVA",
    version: "2026.06 Local",
    timezone: "America/Sao_Paulo",
    language: "pt-BR",
    maintenanceMode: false,
    sidebarColor: "Verde grafite",
    logo: "",
    companyName: "",
    tradeName: "",
    document: "",
    phone: "",
    email: "",
    address: "",
  },
};

const defaultConsentState = {
  optionalCookiesAccepted: false,
  locationAccepted: false,
  location: null,
  installAccepted: false,
  installedAt: "",
  dismissedOptional: false,
};

const DataContext = React.createContext(null);

const adminMenu = [
  { label: "Dashboard", icon: BarChart3, path: "/dashboard" },
  { label: "Escolas", icon: Building2, children: [["Lista", "/escolas"], ["Cadastro", "/escolas/create"]] },
  { label: "Alunos", icon: GraduationCap, children: [["Lista", "/alunos"], ["Cadastro", "/alunos/create"]] },
  { label: "Usuarios", icon: Users, children: [["Lista", "/usuarios"], ["Cadastro", "/usuarios/create"]] },
  { label: "Anos Letivos", icon: CalendarDays, children: [["Lista", "/anos"], ["Cadastro", "/anos/create"]] },
  { label: "Campanhas", icon: Megaphone, children: [["Lista", "/campanhas"], ["Cadastro", "/campanhas/create"]] },
  { label: "Vinculo", icon: UserCog, children: [["Lista", "/nutricionistas"], ["Cadastro", "/nutricionistas/create"]] },
  { label: "Relatorios", icon: FileText, path: "/relatorios" },
];

const nutritionistMenu = [
  { label: "Dashboard", icon: BarChart3, path: "/dashboard" },
  { label: "Escolas", icon: Building2, path: "/escolas" },
  { label: "Avaliacoes", icon: ClipboardList, path: "/avaliacoes" },
];

const educationTypeOptions = [
  ["", "Selecione"],
  ["Educacao Infantil", "Educacao Infantil"],
  ["Ensino Fundamental I", "Ensino Fundamental I"],
  ["Ensino Fundamental II", "Ensino Fundamental II"],
  ["Ensino Medio", "Ensino Medio"],
  ["EJA", "EJA"],
];

const gradesByEducationType = {
  "Educacao Infantil": ["Bercario", "Maternal", "Maternal I", "Maternal II", "Maternalzinho", "Nivel 1", "Nivel 2", "Nivel 3", "Nivel 4", "Nivel 5"],
  "Ensino Fundamental I": ["1o Ano", "2o Ano", "3o Ano", "4o Ano", "5o Ano"],
  "Ensino Fundamental II": ["6o Ano", "7o Ano", "8o Ano", "9o Ano"],
  "Ensino Medio": ["1o Ano", "2o Ano", "3o Ano"],
  EJA: ["Modulo I", "Modulo II", "Modulo III", "Modulo IV", "Modulo V", "Modulo VI", "Modulo VII", "Modulo VIII", "Modulo IX", "Modulo X"],
};

const evaluationSectionDefaults = {
  eatingHabits: {
    enabled: false,
    friedFoods: false,
    skipMeals: false,
    sweets: false,
    lowWater: false,
    dailyFruit: false,
    notes: "",
  },
  medications: {
    enabled: false,
    items: "",
    notes: "",
  },
  allergies: {
    enabled: false,
    lactose: false,
    gluten: false,
    eggs: false,
    peanuts: false,
    dyes: false,
    notes: "",
  },
  record24h: {
    enabled: false,
    breakfast: "",
    morningSnack: "",
    lunch: "",
    afternoonSnack: "",
    dinner: "",
    supper: "",
    beverages: "",
  },
  familyHistory: {
    enabled: false,
    notes: "",
  },
  clinicalSigns: {
    enabled: false,
    notes: "",
  },
  diagnosis: {
    enabled: false,
    notes: "",
  },
  mealPlan: {
    enabled: false,
    preset: "Plano Equilibrado",
    customFoods: "",
    breakfast: "",
    snacks: "",
    lunchDinner: "",
    beverages: "",
    weeklyPlan: "",
  },
};

const schoolCsvAliases = {
  name: ["nome", "nome da escola", "escola", "school"],
  zone: ["zona", "zone"],
  cep: ["cep", "codigo postal", "postal code"],
  street: ["rua", "logradouro", "endereco", "street"],
  number: ["numero", "num", "number"],
  district: ["bairro", "distrito", "district"],
  city: ["cidade", "municipio", "city"],
  state: ["estado", "uf", "state"],
};

const studentCsvAliases = {
  name: ["nome", "nome completo", "aluno", "student"],
  cpf: ["cpf"],
  birthDate: ["data de nascimento", "nascimento", "birthdate", "data_nascimento"],
  sex: ["sexo", "sex"],
  phone: ["telefone", "fone", "celular", "phone"],
  email: ["email", "e-mail"],
  responsible: ["responsavel", "responsavel legal", "pai_mae", "guardian"],
  school: ["escola", "school", "nome da escola"],
  schoolId: ["escola id", "schoolid", "school id", "id escola", "escola_id", "school_id"],
  registration: ["matricula", "registro", "registration"],
  shift: ["turno", "shift"],
  educationType: ["tipo de ensino", "ensino", "modalidade", "modalidade de ensino", "educationtype", "education type", "tipo_ensino"],
  grade: ["serie", "série", "ano", "grade"],
  classroom: ["turma", "class", "sala"],
};

function useRoute() {
  const [route, setRoute] = useState(() => window.location.hash.replace("#", "") || "/login");
  useEffect(() => {
    const update = () => setRoute(window.location.hash.replace("#", "") || "/login");
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return [route, (path) => { window.location.hash = path; }];
}

function useAppData() {
  const context = React.useContext(DataContext);
  if (!context) throw new Error("DataContext indisponivel");
  return context;
}

function isAppInstalled() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator?.standalone === true;
}

function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  let refreshing = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(appBuildId)}`).then((registration) => {
      registration.update?.();
      if (registration.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
    }).catch(() => undefined);
  });
}

function readJsonStorage(key, fallback) {
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage cleanup failures.
    }
    return false;
  }
}

function syncAppBuildVersion() {
  if (typeof window === "undefined") return false;
  const previousBuildId = window.localStorage.getItem(appBuildStorageKey);
  const hasNewBuild = !!previousBuildId && previousBuildId !== appBuildId;

  if (hasNewBuild) {
    window.localStorage.removeItem(dataCacheStorageKey);
  }

  window.localStorage.setItem(appBuildStorageKey, appBuildId);
  return hasNewBuild;
}

function clearAppShellCaches() {
  if (typeof window === "undefined" || !("caches" in window)) return;
  window.caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith("nutrativa-shell-")).map((key) => window.caches.delete(key))))
    .catch(() => undefined);
}

function waitForNextPaint() {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.requestAnimationFrame) {
      window.setTimeout(resolve, 0);
      return;
    }
    window.requestAnimationFrame(() => window.setTimeout(resolve, 0));
  });
}

function normalizeAppData(payload = emptyData) {
  return { ...emptyData, ...payload, settings: { ...emptyData.settings, ...(payload.settings || {}) } };
}

function getNetworkErrorMessage(error) {
  const message = String(error?.message || error || "");
  if (error?.name === "TypeError" || /load failed|failed to fetch|networkerror|internet|network/i.test(message)) {
    return "Sem conexao com o servidor. A acao foi guardada para sincronizar automaticamente.";
  }
  return "";
}

function createOfflineId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return "offline-" + crypto.randomUUID();
  return "offline-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function mergeEvaluationsWithLocalQueue(evaluations = [], queue = []) {
  const merged = evaluations.slice();
  queue.forEach((item) => {
    if (item.operation === "deleteEvaluation") {
      const index = merged.findIndex((evaluation) => String(evaluation.id) === String(item.id));
      if (index >= 0) merged.splice(index, 1);
      return;
    }
    if (item.operation !== "upsertEvaluation" || !item.payload) return;
    const nextEvaluation = { ...item.payload, offlinePending: true };
    const index = merged.findIndex((evaluation) => String(evaluation.id) === String(nextEvaluation.id));
    if (index >= 0) merged[index] = nextEvaluation;
    else merged.push(nextEvaluation);
  });
  return merged;
}

function App() {
  const [route, go] = useRoute();
  const [detectedNewBuild] = useState(() => syncAppBuildVersion());
  const [offlineQueue, setOfflineQueue] = useState(() => readJsonStorage(offlineQueueStorageKey, []));
  const [data, setData] = useState(() => {
    const cached = readJsonStorage(dataCacheStorageKey, null);
    const queue = readJsonStorage(offlineQueueStorageKey, []);
    if (!cached) return emptyData;
    const normalized = normalizeAppData(cached);
    return { ...normalized, evaluations: mergeEvaluationsWithLocalQueue(normalized.evaluations || [], queue) };
  });
  const [toast, setToast] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [authToken, setAuthToken] = useState(() => window.localStorage.getItem(authStorageKey) || "");
  const [currentUser, setCurrentUser] = useState(() => readJsonStorage(authUserStorageKey, null));
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [isInstallingApp, setIsInstallingApp] = useState(false);
  const [consentState, setConsentState] = useState(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(consentStorageKey) || "null");
      return saved ? { ...defaultConsentState, ...saved } : defaultConsentState;
    } catch {
      return defaultConsentState;
    }
  });
  const activeCampaign = useMemo(() => getActiveCampaign(data.campaigns), [data.campaigns]);
  const appInstallReady = isAppInstalled() || consentState.installAccepted;

  const showToast = (text, type = "success") => {
    setToast({ text, type, id: Date.now() });
  };

  const persistCurrentUser = (user) => {
    if (user) writeJsonStorage(authUserStorageKey, user);
    else window.localStorage.removeItem(authUserStorageKey);
    setCurrentUser(user || null);
  };

  const persistOfflineQueue = (nextQueue) => {
    writeJsonStorage(offlineQueueStorageKey, nextQueue);
    setOfflineQueue(nextQueue);
    return nextQueue;
  };

  const applyLocalEvaluation = (evaluation) => {
    setData((current) => ({
      ...current,
      evaluations: mergeEvaluationsWithLocalQueue(
        (current.evaluations || []).filter((item) => String(item.id) !== String(evaluation.id)),
        [{ operation: "upsertEvaluation", payload: evaluation }],
      ),
    }));
  };

  const removeLocalEvaluation = (id) => {
    setData((current) => ({
      ...current,
      evaluations: (current.evaluations || []).filter((evaluation) => String(evaluation.id) !== String(id)),
    }));
  };

  const queueOfflineEvaluation = (payload) => {
    const evaluation = { ...payload, id: payload.id || createOfflineId(), offlinePending: true, updatedAt: new Date().toISOString() };
    const nextQueue = [
      ...offlineQueue.filter((item) => !(item.operation === "upsertEvaluation" && String(item.payload?.id) === String(evaluation.id)) && !(item.operation === "deleteEvaluation" && String(item.id) === String(evaluation.id))),
      { id: evaluation.id, operation: "upsertEvaluation", payload: evaluation, queuedAt: new Date().toISOString() },
    ];
    persistOfflineQueue(nextQueue);
    applyLocalEvaluation(evaluation);
    return evaluation;
  };

  const queueOfflineDeleteEvaluation = (id) => {
    const nextQueue = [
      ...offlineQueue.filter((item) => String(item.id) !== String(id) && String(item.payload?.id) !== String(id)),
      { id, operation: "deleteEvaluation", queuedAt: new Date().toISOString() },
    ];
    persistOfflineQueue(nextQueue);
    removeLocalEvaluation(id);
  };

  const persistAuthToken = (token) => {
    if (token) window.localStorage.setItem(authStorageKey, token);
    else window.localStorage.removeItem(authStorageKey);
    setAuthToken(token || "");
  };

  const persistConsentState = (nextState) => {
    window.localStorage.setItem(consentStorageKey, JSON.stringify(nextState));
    setConsentState(nextState);
  };

  const clearSession = () => {
    persistAuthToken("");
    persistCurrentUser(null);
    setData(emptyData);
    setApiUnavailable(false);
    setIsBootstrapping(false);
  };

  const updateConsentState = (updates) => {
    const nextState = typeof updates === "function" ? updates(consentState) : { ...consentState, ...updates };
    persistConsentState(nextState);
    return nextState;
  };

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const readError = async (response, fallback) => {
    try {
      const payload = await response.json();
      return payload.error || fallback;
    } catch {
      return fallback;
    }
  };

  const apiFetch = async (path, options = {}, { token = authToken, allowUnauthorized = false } = {}) => {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${apiBase}${path}`, { cache: "no-store", ...options, headers: { "Cache-Control": "no-cache", ...headers } });
    if (response.status === 401 && !allowUnauthorized) {
      clearSession();
      setLoginError("Sua sessao expirou. Entre novamente.");
      go("/login");
      showToast("Sua sessao expirou. Entre novamente.", "error");
    }
    return response;
  };

  const refresh = async (token = authToken) => {
    if (!token) {
      setData(emptyData);
      setApiUnavailable(false);
      setIsBootstrapping(false);
      return false;
    }

    setIsBootstrapping(true);
    try {
      const response = await apiFetch("/api/bootstrap", {}, { token });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error("API indisponivel");
      const payload = await response.json();
      const normalized = normalizeAppData(payload);
      setData({ ...normalized, evaluations: mergeEvaluationsWithLocalQueue(normalized.evaluations || [], offlineQueue) });
      writeJsonStorage(dataCacheStorageKey, payload);
      setApiUnavailable(false);
      return true;
    } catch {
      const cached = readJsonStorage(dataCacheStorageKey, null);
      if (cached) {
        const normalized = normalizeAppData(cached);
        setData({ ...normalized, evaluations: mergeEvaluationsWithLocalQueue(normalized.evaluations || [], offlineQueue) });
      }
      setApiUnavailable(true);
      return false;
    } finally {
      setIsBootstrapping(false);
    }
  };

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      if (!authToken) {
        setAuthReady(true);
        return;
      }

      setIsAuthenticating(true);
      try {
        const response = await apiFetch("/api/auth/me", {}, { token: authToken, allowUnauthorized: true });
        if (!active) return;
        if (!response.ok) {
          clearSession();
          setAuthReady(true);
          return;
        }

        const payload = await response.json();
        if (!active) return;
        persistCurrentUser(payload.user);
        setLoginError("");
        await refresh(authToken);
      } catch (error) {
        if (!active) return;
        if (getNetworkErrorMessage(error) && currentUser) {
          await refresh(authToken);
          setLoginError("");
          return;
        }
        clearSession();
        setLoginError("Nao foi possivel validar sua sessao.");
      } finally {
        if (!active) return;
        setIsAuthenticating(false);
        setAuthReady(true);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!apiUnavailable || !authToken || !currentUser) return undefined;

    let stopped = false;
    const retryBootstrap = () => {
      if (stopped || document.visibilityState === "hidden") return;
      refresh(authToken);
    };

    const intervalId = window.setInterval(retryBootstrap, 15000);
    window.addEventListener("focus", retryBootstrap);
    window.addEventListener("online", retryBootstrap);
    retryBootstrap();

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", retryBootstrap);
      window.removeEventListener("online", retryBootstrap);
    };
  }, [apiUnavailable, authToken, currentUser]);

  useEffect(() => {
    if (!authReady) return;
    if (currentUser && route === "/login") go("/dashboard");
    if (!currentUser && route !== "/login") go("/login");
  }, [authReady, currentUser, route, go]);

  useEffect(() => {
    const systemName = data.settings?.systemName || "NUTRATIVA";
    const viewLabel = currentUser ? resolveRouteLabel(route) : "Login";
    document.title = `${systemName} | ${viewLabel}`;
  }, [currentUser, data.settings, route]);

  useEffect(() => {
    registerServiceWorker();
  }, []);

  useEffect(() => {
    if (!detectedNewBuild) return;
    clearAppShellCaches();
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "SKIP_WAITING" });
    }
  }, [detectedNewBuild]);

  useEffect(() => {
    if (isAppInstalled() && !consentState.installAccepted) {
      updateConsentState((current) => ({
        ...current,
        installAccepted: true,
        installedAt: current.installedAt || new Date().toISOString(),
      }));
    }
  }, [consentState.installAccepted]);

  useEffect(() => {
    const captureInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPromptEvent(event);
    };
    const confirmInstalled = () => {
      setInstallPromptEvent(null);
      updateConsentState((current) => ({
        ...current,
        installAccepted: true,
        installedAt: new Date().toISOString(),
      }));
      showToast("Aplicativo instalado. O login foi liberado neste dispositivo.");
    };

    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", confirmInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
      window.removeEventListener("appinstalled", confirmInstalled);
    };
  }, []);

  const requestRealLocation = async () => {
    if (!("geolocation" in navigator)) {
      throw new Error("Este navegador nao suporta geolocalizacao.");
    }

    return await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            capturedAt: new Date().toISOString(),
          });
        },
        () => reject(new Error("Nao foi possivel coletar a localizacao real deste acesso.")),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    });
  };

  const acceptLocationConsent = async () => {
    try {
      const location = await requestRealLocation();
      updateConsentState((current) => ({
        ...current,
        optionalCookiesAccepted: true,
        dismissedOptional: false,
        locationAccepted: true,
        location,
      }));
      setLoginError("");
      showToast("Localizacao coletada. O login foi liberado.");
      return true;
    } catch (error) {
      setLoginError(error.message || "Nao foi possivel liberar o login.");
      showToast(error.message || "Nao foi possivel liberar o login.", "error");
      return false;
    }
  };


  const acceptInstallConsent = async () => {
    if (isAppInstalled()) {
      updateConsentState((current) => ({
        ...current,
        installAccepted: true,
        installedAt: current.installedAt || new Date().toISOString(),
      }));
      setLoginError("");
      showToast("Aplicativo ja instalado. O login foi liberado neste dispositivo.");
      return true;
    }

    if (!installPromptEvent) {
      const confirmed = window.confirm("O navegador ainda nao liberou a instalacao automatica.\n\nPara instalar manualmente:\n1. Clique no icone de instalar na barra do navegador ou abra o menu.\n2. Escolha Instalar aplicativo ou Adicionar a tela inicial.\n3. Abra o NUTRATIVA pelo aplicativo instalado.\n\nConfirma que autorizou/realizou a instalacao neste dispositivo?");
      if (!confirmed) {
        const message = "A instalacao do aplicativo precisa ser autorizada para liberar o login.";
        setLoginError(message);
        showToast(message, "error");
        return false;
      }

      updateConsentState((current) => ({
        ...current,
        installAccepted: true,
        installedAt: new Date().toISOString(),
      }));
      setLoginError("");
      showToast("Instalacao autorizada neste dispositivo. O login foi liberado.");
      return true;
    }

    setIsInstallingApp(true);
    try {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice.outcome !== "accepted") {
        const message = "A instalacao do aplicativo precisa ser aceita para liberar o login.";
        setLoginError(message);
        showToast(message, "error");
        return false;
      }

      setInstallPromptEvent(null);
      updateConsentState((current) => ({
        ...current,
        installAccepted: true,
        installedAt: new Date().toISOString(),
      }));
      setLoginError("");
      showToast("Instalacao autorizada. O login foi liberado neste dispositivo.");
      return true;
    } catch (error) {
      setLoginError(error.message || "Nao foi possivel iniciar a instalacao do aplicativo.");
      showToast(error.message || "Nao foi possivel iniciar a instalacao do aplicativo.", "error");
      return false;
    } finally {
      setIsInstallingApp(false);
    }
  };
  const rejectOptionalCookies = () => {
    updateConsentState((current) => ({
      ...current,
      optionalCookiesAccepted: false,
      dismissedOptional: true,
    }));
    setLoginError("O login continua bloqueado ate a coleta de localizacao ser aceita.");
    showToast("Cookies opcionais recusados. Aceite a localizacao para continuar.", "error");
  };

  const authenticate = async ({ login, password }) => {
    if (!consentState.locationAccepted || !consentState.location) {
      const message = "Aceite a coleta de localizacao para liberar o login.";
      setLoginError(message);
      showToast(message, "error");
      return false;
    }

    if (!appInstallReady) {
      const message = "Instale o aplicativo neste dispositivo para liberar o login.";
      setLoginError(message);
      showToast(message, "error");
      return false;
    }

    setIsAuthenticating(true);
    setLoginError("");
    try {
      const response = await fetch(`${apiBase}/api/auth/login`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
        body: JSON.stringify({
          login,
          password,
          consent: {
            optionalCookiesAccepted: consentState.optionalCookiesAccepted,
            locationAccepted: consentState.locationAccepted,
            installAccepted: appInstallReady,
          },
          location: consentState.location,
        }),
      });
      if (!response.ok) {
        setLoginError(await readError(response, "Nao foi possivel entrar."));
        return false;
      }

      const payload = await response.json();
      persistAuthToken(payload.token);
      persistCurrentUser(payload.user);
      const synced = await refresh(payload.token);
      showToast(synced ? "Login realizado com sucesso." : "Login realizado. Tentando sincronizar dados do servidor.");
      go("/dashboard");
      return true;
    } catch {
      setLoginError("Nao foi possivel conectar com a API local.");
      return false;
    } finally {
      setIsAuthenticating(false);
      setAuthReady(true);
    }
  };

  const logout = async () => {
    try {
      if (authToken) {
        await apiFetch("/api/auth/logout", { method: "POST" }, { allowUnauthorized: true });
      }
    } finally {
      clearSession();
      setLoginError("");
      go("/login");
      showToast("Sessao encerrada com sucesso.");
    }
  };

  const saveRecord = async (collection, payload, id) => {
    if (collection === "campaigns") {
      const validationError = validateCampaignRecord(payload);
      if (validationError) {
        showToast(validationError, "error");
        return false;
      }

      const nextCampaign = id ? { ...(findById(data.campaigns, id) || {}), ...payload, id } : payload;
      const blockingCampaign = isCampaignClosed(nextCampaign) ? null : getBlockingCampaign(data.campaigns, nextCampaign);
      if (blockingCampaign) {
        showToast(`A campanha "${blockingCampaign.name}" ainda nao foi finalizada. Feche a campanha atual antes de criar uma nova.`, "error");
        return false;
      }
    }

    if (collection === "evaluations" && !activeCampaign) {
      showToast("Nenhuma campanha ativa foi encontrada. O administrador precisa cadastrar uma campanha com data de inicio e fim para liberar as avaliacoes.", "error");
      return false;
    }

    try {
      const response = await apiFetch(`/api/${collection}${id ? `/${id}` : ""}`, {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error(await readError(response, "Nao foi possivel salvar o registro."));
      await refresh();
      showToast("Registro salvo com sucesso.");
      return true;
    } catch (error) {
      if (getNetworkErrorMessage(error) && collection === "evaluations") {
        queueOfflineEvaluation({ ...payload, id: id || payload.id || createOfflineId() });
        showToast("Avaliacao salva offline. Ela sera sincronizada automaticamente quando a conexao voltar.");
        return true;
      }
      showToast(error.message || "Falha ao salvar registro.", "error");
      return false;
    }
  };

  const deleteRecord = async (collection, id) => {
    if (!window.confirm("Excluir este registro?")) return;
    try {
      const response = await apiFetch(`/api/${collection}/${id}`, { method: "DELETE" });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error("Nao foi possivel excluir o registro.");
      await refresh();
      showToast("Registro excluido com sucesso.");
      return true;
    } catch (error) {
      showToast(error.message || "Falha ao excluir registro.", "error");
      return false;
    }
  };

  const clearCollection = async (collection) => {
    try {
      const response = await apiFetch(`/api/${collection}`, { method: "DELETE" });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error("Nao foi possivel limpar os registros.");
      await refresh();
      showToast("Registros removidos com sucesso.");
      return true;
    } catch (error) {
      showToast(error.message || "Falha ao limpar registros.", "error");
      return false;
    }
  };

  const clearStudentsBySchool = async (schoolId) => {
    if (!schoolId) {
      showToast("Selecione uma escola para limpar os alunos dela.", "error");
      return false;
    }

    try {
      const response = await apiFetch(`/api/students?schoolId=${encodeURIComponent(schoolId)}`, { method: "DELETE" });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error(await readError(response, "Nao foi possivel limpar os alunos desta escola."));
      await refresh();
      showToast("Alunos da escola selecionada removidos com sucesso.");
      return true;
    } catch (error) {
      showToast(error.message || "Falha ao limpar alunos da escola.", "error");
      return false;
    }
  };

  const clearStudentsByIds = async (studentIds = []) => {
    const ids = [...new Set(studentIds.map((id) => String(id || "").trim()).filter(Boolean))];
    if (!ids.length) {
      showToast("Nenhum aluno foi encontrado para remover.", "error");
      return false;
    }

    try {
      const response = await apiFetch("/api/students", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error(await readError(response, "Nao foi possivel limpar a lista selecionada."));
      const payload = await response.json().catch(() => ({}));
      await refresh();
      showToast(`${payload.deleted || ids.length} aluno(s) removido(s) com sucesso.`);
      return true;
    } catch (error) {
      showToast(error.message || "Falha ao limpar a lista selecionada.", "error");
      return false;
    }
  };

  const importRecords = async (collection, payloads, options = {}) => {
    const onProgress = typeof options.onProgress === "function" ? options.onProgress : null;
    if (!payloads.length) {
      showToast("Nenhum registro valido foi encontrado no arquivo.", "error");
      onProgress?.({ total: 0, processed: 0, imported: 0, failed: 0, done: true });
      return { ok: false, imported: 0, failed: 0 };
    }

    let imported = 0;
    let failed = 0;
    onProgress?.({ total: payloads.length, processed: 0, imported, failed, done: false });
    await waitForNextPaint();

    for (const [index, payload] of payloads.entries()) {
      const response = await apiFetch(`/api/${collection}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        const result = { ok: false, imported, failed: payloads.length - imported };
        onProgress?.({ total: payloads.length, processed: payloads.length, imported, failed: result.failed, done: true });
        return result;
      }

      if (!response.ok) failed += 1;
      else imported += 1;

      onProgress?.({
        total: payloads.length,
        processed: index + 1,
        imported,
        failed,
        done: index + 1 === payloads.length,
      });
      if ((index + 1) % 5 === 0 || index + 1 === payloads.length) await waitForNextPaint();
    }

    await refresh();
    if (failed) showToast(`Importacao concluida: ${imported} registro(s) importado(s) e ${failed} falha(s).`, "error");
    else showToast(`${imported} registro(s) importado(s) com sucesso.`);
    return { ok: failed === 0, imported, failed };
  };

  const syncOfflineQueue = async (token = authToken) => {
    const queue = readJsonStorage(offlineQueueStorageKey, []);
    if (!token || !queue.length) return;

    const remaining = [];
    let synced = 0;
    for (const item of queue) {
      try {
        if (item.operation === "deleteEvaluation") {
          const response = await apiFetch("/api/evaluations/" + item.id, { method: "DELETE" }, { token });
          if (response.status === 404 || response.status === 204 || response.ok) synced += 1;
          else remaining.push(item);
          continue;
        }

        if (item.operation === "upsertEvaluation" && item.payload) {
          const payload = { ...item.payload };
          delete payload.offlinePending;
          const id = payload.id;
          const usePost = String(id || "").startsWith("offline-");
          let response = await apiFetch("/api/evaluations" + (usePost ? "" : "/" + id), {
            method: usePost ? "POST" : "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }, { token });
          if (response.status === 404 && !usePost) {
            response = await apiFetch("/api/evaluations", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            }, { token });
          }
          if (response.ok) synced += 1;
          else remaining.push(item);
          continue;
        }
      } catch {
        remaining.push(item);
      }
    }

    persistOfflineQueue(remaining);
    if (synced) {
      await refresh(token);
      showToast(synced + " avaliacao(oes) offline sincronizada(s).");
    }
  };

  const startEvaluation = async (payload) => {
    if (!activeCampaign) {
      showToast("Nenhuma campanha ativa foi encontrada. O administrador precisa cadastrar uma campanha com data de inicio e fim para liberar as avaliacoes.", "error");
      return false;
    }

    try {
      const response = await apiFetch("/api/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error(await readError(response, "Nao foi possivel iniciar o atendimento."));
      const savedEvaluation = await response.json();
      await refresh();
      showToast("Atendimento iniciado. O aluno agora aparece como em avaliacao para os demais nutricionistas.");
      return savedEvaluation;
    } catch (error) {
      if (getNetworkErrorMessage(error)) {
        const offlineEvaluation = queueOfflineEvaluation(payload);
        showToast("Atendimento iniciado offline. Ele sera sincronizado quando a conexao voltar.");
        return offlineEvaluation;
      }
      showToast(error.message || "Falha ao iniciar atendimento.", "error");
      return false;
    }
  };

  const releaseEvaluation = async (id) => {
    if (!id) return true;

    try {
      const response = await apiFetch(`/api/evaluations/${id}`, { method: "DELETE" });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error(await readError(response, "Nao foi possivel liberar o atendimento."));
      await refresh();
      showToast("Atendimento liberado.");
      return true;
    } catch (error) {
      if (getNetworkErrorMessage(error)) {
        queueOfflineDeleteEvaluation(id);
        showToast("Atendimento liberado offline. A liberacao sera sincronizada quando a conexao voltar.");
        return true;
      }
      showToast(error.message || "Falha ao liberar atendimento.", "error");
      return false;
    }
  };

  const saveSettings = async (payload) => {
    try {
      const response = await apiFetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) return false;
      if (!response.ok) throw new Error("Nao foi possivel salvar as configuracoes.");
      await refresh();
      showToast("Configuracoes salvas com sucesso.");
      return true;
    } catch (error) {
      showToast(error.message || "Falha ao salvar configuracoes.", "error");
      return false;
    }
  };

  const changeOwnPassword = async ({ currentPassword, password }) => {
    try {
      const response = await apiFetch("/api/auth/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, password }),
      });
      if (response.status === 401) {
        const message = await readError(response, "Senha atual invalida.");
        showToast(message, "error");
        return false;
      }
      if (!response.ok) {
        throw new Error(await readError(response, "Nao foi possivel alterar a senha."));
      }
      const payload = await response.json();
      if (payload.user) persistCurrentUser(payload.user);
      await refresh();
      showToast("Senha alterada com sucesso.");
      return true;
    } catch (error) {
      showToast(error.message || "Falha ao alterar senha.", "error");
      return false;
    }
  };

  const resetUserPassword = async (userId, password) => {
    try {
      const response = await apiFetch(`/api/users/${userId}/password`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.status === 401) return false;
      if (!response.ok) {
        throw new Error(await readError(response, "Nao foi possivel redefinir a senha."));
      }
      await refresh();
      showToast("Senha redefinida com sucesso.");
      return true;
    } catch (error) {
      showToast(error.message || "Falha ao redefinir senha.", "error");
      return false;
    }
  };

  useEffect(() => {
    if (!authToken) return undefined;
    const handleOnline = () => syncOfflineQueue(authToken);
    window.addEventListener("online", handleOnline);
    if (navigator.onLine) syncOfflineQueue(authToken);
    return () => window.removeEventListener("online", handleOnline);
  }, [authToken, offlineQueue.length]);

  if (!authReady) return <AuthLoading message={authToken ? "Validando sessao..." : "Preparando acesso..."} />;
  if (!currentUser) {
    return (
      <Login
        onLogin={authenticate}
        onAcceptConsent={acceptLocationConsent}
        onAcceptInstall={acceptInstallConsent}
        onRejectOptional={rejectOptionalCookies}
        consentState={consentState}
        error={loginError}
        isSubmitting={isAuthenticating}
        installReady={appInstallReady}
        installPromptAvailable={!!installPromptEvent || isAppInstalled()}
        isInstallingApp={isInstallingApp}
      />
    );
  }

  return (
    <DataContext.Provider value={{ currentUser, data, activeCampaign, refresh, saveRecord, deleteRecord, clearCollection, clearStudentsBySchool, clearStudentsByIds, importRecords, startEvaluation, releaseEvaluation, saveSettings, changeOwnPassword, resetUserPassword, showToast, logout }}>
      <Shell route={route} go={go} onLogout={logout}>
        {toast && <div className={`toast ${toast.type}`}>{toast.text}</div>}
        {isBootstrapping && <div className="alert">Carregando dados do sistema...</div>}
        {apiUnavailable && (
          <div className="alert error api-offline-alert">
            <span>Sem conexao com o servidor. O sistema pode continuar usando os dados deste dispositivo e sincronizara quando voltar.</span>
            <button className="btn outline" type="button" onClick={() => refresh(authToken)} disabled={isBootstrapping}>
              <RefreshCw size={17} />
              {isBootstrapping ? "Sincronizando..." : "Tentar sincronizar"}
            </button>
          </div>
        )}
        {offlineQueue.length > 0 && <div className="alert warn">{offlineQueue.length} acao(oes) offline aguardando sincronizacao.</div>}
        <Page route={route} go={go} />
      </Shell>
    </DataContext.Provider>
  );
}

function BrandMark({ small = false, src = "" }) {
  if (src) {
    return <img className={`brand-logo ${small ? "brand-logo-small" : ""}`} src={src} alt="Logo do sistema" />;
  }

  return (
    <div className={`brand-mark ${small ? "brand-mark-small" : ""}`}>
      <span />
      <Lightbulb size={small ? 21 : 34} strokeWidth={2.4} />
    </div>
  );
}

function AuthLoading({ message }) {
  return (
    <main className="login-screen">
      <section className="login-panel">
        <BrandMark />
        <div className="login-card">
          <h1>{message}</h1>
        </div>
      </section>
    </main>
  );
}

function Login({ onLogin, onAcceptConsent, onAcceptInstall, onRejectOptional, consentState, error, isSubmitting, installReady, installPromptAvailable, isInstallingApp }) {
  const submit = async (event) => {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    await onLogin({ login: values.login, password: values.password });
  };

  const loginEnabled = consentState.locationAccepted && !!consentState.location && installReady;

  return (
    <main className="login-screen">
      <section className="login-panel">
        <BrandMark />
        <form className="login-card" onSubmit={submit}>
          <h1>NUTRATIVA</h1>
          <p className="login-hint">Entre com suas credenciais para acessar a central de operacoes nutricionais.</p>
          <label className="input-icon">
            <input name="login" type="text" placeholder="Digite seu login" autoComplete="username" required />
            <User size={18} />
          </label>
          <label className="input-icon">
            <input name="password" type="password" placeholder="Digite sua senha" autoComplete="current-password" required />
            <Lock size={18} />
          </label>
          <ConsentStatus consentState={consentState} installReady={installReady} />
          {error && <div className="alert error login-alert">{error}</div>}
          <div className="login-row">
            <label className="checkline"><input type="checkbox" /> <span>Lembrar de mim</span></label>
            <button className="btn primary" type="submit" disabled={isSubmitting || !loginEnabled}><LogIn size={17} /> {isSubmitting ? "Entrando..." : "Entrar"}</button>
          </div>
          <button type="button" className="forgot">Esqueceu sua senha?</button>
        </form>
      </section>
      {(!consentState.locationAccepted || !installReady) && <CookieBar consentState={consentState} installReady={installReady} installPromptAvailable={installPromptAvailable} isInstallingApp={isInstallingApp} onAccept={onAcceptConsent} onAcceptInstall={onAcceptInstall} onRejectOptional={onRejectOptional} />}
    </main>
  );
}

function ConsentStatus({ consentState, installReady }) {
  const locationReady = consentState.locationAccepted && !!consentState.location;
  if (locationReady && installReady) {
    return <div className="alert success login-alert">Localizacao validada e aplicativo instalado. O login esta liberado para este dispositivo.</div>;
  }

  if (consentState.dismissedOptional) {
    return <div className="alert error login-alert">Cookies opcionais foram recusados. Aceite a localizacao e instale o aplicativo para liberar o acesso.</div>;
  }

  if (locationReady) {
    return <div className="alert consent-alert login-alert">Localizacao validada. Instale o aplicativo para habilitar o login.</div>;
  }

  return <div className="alert consent-alert login-alert">Aceite a coleta de localizacao real e instale o aplicativo para habilitar o login.</div>;
}

function Shell({ route, go, onLogout, children }) {
  const { data, currentUser } = useAppData();
  const pageLabel = resolveRouteLabel(route);
  const menuItems = getMenuForUser(currentUser);
  const brandName = data.settings.tradeName || data.settings.systemName || "NUTRATIVA";
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand" onClick={() => go("/dashboard")}>
          <BrandMark small src={data.settings.logo} />
          <div>
            <strong>{brandName}</strong>
          </div>
        </div>
        <nav>
          {menuItems.map((item) => <MenuItem key={item.label} item={item} route={route} go={go} />)}
        </nav>
        <div className="sidebar-bottom">
          <div className="news">
            <span>RADAR NUTRI</span>
            <a className="news-source" href={data.newsSource?.url} target="_blank" rel="noreferrer">{data.newsSource?.label || "Atualizacoes oficiais do CFN"}</a>
            <NewsCarousel items={data.news || []} />
          </div>
          <button className={`side-link ${route === "/configuracoes" ? "active" : ""}`} onClick={() => go("/configuracoes")}>
            <Settings size={19} /> Ajustes
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-main">
            <button className="icon-btn topbar-menu" title="Menu"><Menu size={21} /></button>
            <div className="topbar-copy">
              <strong>{pageLabel}</strong>
              <span>{formatHeaderDate(new Date())}</span>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="topbar-status"><span />Operacao ativa</div>
            <button className="profile" onClick={() => go("/profile")}><span className="avatar"><User size={16} /></span> {currentUser?.name || "Usuario"}</button>
            <button className="profile logout-btn" onClick={onLogout}><LogOut size={16} /> Sair</button>
          </div>
        </header>
        <main className="content">{children}</main>
        <footer><span>(c) 2026 NUTRATIVA</span><em>Painel local para operacao e monitoramento nutricional</em></footer>
      </div>
    </div>
  );
}

function MenuItem({ item, route, go }) {
  const Icon = item.icon;
  const active = item.path === route || item.children?.some((child) => child[1] === route);
  if (!item.children) {
    return <button className={`side-link ${active ? "active" : ""}`} onClick={() => go(item.path)}><Icon size={19} /> {item.label}</button>;
  }
  return (
    <div className={`menu-group ${active ? "open" : ""}`}>
      <button className="side-link parent" type="button" onClick={() => go(item.children[0][1])}><Icon size={19} /> {item.label}<ChevronDown size={16} /></button>
      <div className="submenu">
        {item.children.map(([label, path]) => (
          <button key={path} className={route === path ? "active" : ""} onClick={() => go(path)}>
            {label === "Lista" ? <List size={16} /> : <PlusCircle size={16} />} {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function NewsCarousel({ items }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  useEffect(() => {
    if (items.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % items.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [items]);

  if (!items.length) {
    return <p>Sem noticias no momento.</p>;
  }

  const currentItem = items[activeIndex];

  return (
    <div className="news-carousel">
      <a className="news-item compact" href={currentItem.link} target="_blank" rel="noreferrer">
        <strong>{currentItem.title}</strong>
        <small>{formatNewsDate(currentItem.date)}</small>
        <p>{currentItem.excerpt}</p>
      </a>
      {items.length > 1 && (
        <div className="news-dots" aria-label="Navegacao das noticias">
          {items.slice(0, 4).map((item, index) => (
            <button
              key={item.link}
              className={`news-dot ${index === activeIndex ? "active" : ""}`}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Exibir noticia ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Page({ route, go }) {
  const { currentUser } = useAppData();
  const id = editId(route);
  if (route === "/dashboard") return <Dashboard go={go} />;
  if (route === "/profile") return <Profile />;
  if (route === "/escolas") return <Schools go={go} />;
  if (route === "/escolas/create") return <SchoolForm go={go} />;
  if (route.match(/^\/escolas\/.+\/edit$/)) return <SchoolForm id={id} go={go} />;
  if (route.match(/^\/escolas\/.+$/)) return <SchoolDetail id={route.split("/")[2]} go={go} />;
  if (route === "/alunos") return <Students go={go} />;
  if (route === "/alunos/create") return <StudentForm go={go} />;
  if (route.match(/^\/alunos\/.+\/edit$/)) return <StudentForm id={id} go={go} />;
  if (route === "/usuarios") return <UsersPage go={go} />;
  if (route === "/usuarios/create") return <UserForm go={go} />;
  if (route.match(/^\/usuarios\/.+\/edit$/)) return <UserForm id={id} go={go} />;
  if (route === "/anos") return <Years go={go} />;
  if (route === "/anos/create") return <YearForm go={go} />;
  if (route.match(/^\/anos\/.+\/edit$/)) return <YearForm id={id} go={go} />;
  if (route === "/campanhas") return <Campaigns go={go} />;
  if (route === "/campanhas/create") return <CampaignForm go={go} />;
  if (route.match(/^\/campanhas\/.+\/edit$/)) return <CampaignForm id={id} go={go} />;
  if (route === "/nutricionistas") return <Nutritionists go={go} />;
  if (route === "/nutricionistas/create") return <NutritionistForm go={go} />;
  if (route.match(/^\/nutricionistas\/.+\/edit$/)) return <NutritionistForm id={id} go={go} />;
  if (route === "/avaliacoes") return <NutritionEvaluationsPage go={go} />;
  if (route.match(/^\/avaliacoes\/.+$/)) return <NutritionEvaluationForm studentId={route.split("/")[2]} go={go} />;
  if (route === "/relatorios/nutricionista") return <NutritionEvaluationsPage go={go} />;
  if (route.match(/^\/relatorios\/nutricionista\/.+$/)) return <NutritionEvaluationsPage go={go} />;
  if (route === "/relatorios") return currentUser?.profile === "Nutricionista" ? <NutritionEvaluationsPage go={go} /> : <Reports go={go} />;
  if (route === "/relatorios/escolas") return <ReportSchools />;
  if (route === "/relatorios/avaliacoes") return <ReportEvaluations />;
  if (route === "/relatorios/individual") return <ReportIndividual go={go} />;
  if (route.match(/^\/relatorios\/individual\/.+$/)) return <AdminIndividualReportDetail evaluationId={route.split("/")[3]} go={go} />;
  if (route === "/relatorios/campanha") return <ReportCampaign />;
  if (route === "/configuracoes") return <SettingsPage />;
  return <Dashboard go={go} />;
}

function editId(route) {
  const parts = route.split("/");
  return parts.length >= 4 ? parts[2] : undefined;
}

function PageCard({ title, crumb, children, icon, className = "" }) {
  const isReportPage = className.split(" ").includes("report-page");
  return (
    <section className={`page-card ${className}`.trim()}>
      <div className="page-head">
        <div className="page-title-wrap">
          {isReportPage && <ReportHeaderLogo />}
          <h1>{icon}{title}</h1>
        </div>
        <div className="crumb">Dashboard {crumb ? `/ ${crumb}` : ""}</div>
      </div>
      {isReportPage && (
        <div className="report-print-header">
          <ReportHeaderLogo />
          <h2>{title}</h2>
        </div>
      )}
      {children}
    </section>
  );
}

function Dashboard({ go }) {
  const { data, currentUser, refresh } = useAppData();
  if (currentUser?.profile === "Nutricionista") {
    return <NutritionistDashboard go={go} />;
  }

  useEffect(() => {
    let stopped = false;
    const refreshDashboard = () => {
      if (stopped || document.visibilityState === "hidden") return;
      refresh();
    };

    const intervalId = window.setInterval(refreshDashboard, 30000);
    window.addEventListener("focus", refreshDashboard);
    window.addEventListener("online", refreshDashboard);

    return () => {
      stopped = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshDashboard);
      window.removeEventListener("online", refreshDashboard);
    };
  }, []);
  const studentsByYear = data.dashboard.studentsByYear || [];
  const finalizedEvaluations = useMemo(() => (data.evaluations || []).filter(isEvaluationFinalized), [data.evaluations]);
  const evaluationsByMonth = useMemo(() => {
    const months = new Map();
    finalizedEvaluations.forEach((evaluation) => {
      const dateValue = evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt;
      const date = new Date(dateValue);
      const sortKey = Number.isNaN(date.getTime()) ? "9999-99" : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const label = formatMonthYear(dateValue);
      const current = months.get(sortKey) || { sortKey, label, total: 0 };
      current.total += 1;
      months.set(sortKey, current);
    });
    return Array.from(months.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [finalizedEvaluations]);
  const recentFinalizedEvaluations = useMemo(() => finalizedEvaluations
    .slice()
    .sort((a, b) => new Date(b.evaluatedAt || b.updatedAt || b.createdAt) - new Date(a.evaluatedAt || a.updatedAt || a.createdAt))
    .slice(0, 5), [finalizedEvaluations]);
  const chartData = useMemo(() => ({
    labels: studentsByYear.map((item) => item.label),
    datasets: [{ label: "Total de Alunos", data: studentsByYear.map((item) => item.total), backgroundColor: "#68b35a", borderColor: "#3d8f41", borderWidth: 1, borderRadius: 10 }],
  }), [studentsByYear]);
  const evaluationMonthChartData = useMemo(() => ({
    labels: evaluationsByMonth.map((item) => item.label),
    datasets: [{ label: "Avaliacoes finalizadas", data: evaluationsByMonth.map((item) => item.total), backgroundColor: "#5aa65a", borderColor: "#356f3b", borderWidth: 1, borderRadius: 10 }],
  }), [evaluationsByMonth]);
  return (
    <PageCard title="Central de Operacoes" crumb="Admin / Dashboard">
      <div className="alert success">Ambiente administrativo ativo. Perfil conectado: <b>{currentUser?.profile || "Administrador"}</b>.</div>
      <div className="stats">
        <Stat tone="amber" icon={Building2} value={data.dashboard.schools} label="Escolas Cadastradas" onClick={() => go("/escolas")} />
        <Stat tone="blue" icon={GraduationCap} value={data.dashboard.students} label="Alunos Cadastrados" onClick={() => go("/alunos")} />
        <Stat tone="emerald" icon={UserCog} value={data.dashboard.nutritionists} label="Nutricionistas" onClick={() => go("/nutricionistas")} />
        <Stat tone="rose" icon={Users} value={data.dashboard.users} label="Contas Ativas" onClick={() => go("/usuarios")} />
      </div>
      <div className="grid two">
        <Panel title="Alunos por Ano Letivo">{studentsByYear.length ? <div className="chart-box"><Bar data={chartData} options={chartOptions} /></div> : <EmptyState text="Nenhum dado disponivel." />}</Panel>
        <Panel title="Avaliacoes por Mes">{evaluationsByMonth.length ? <div className="chart-box"><Bar data={evaluationMonthChartData} options={chartOptions} /></div> : <EmptyState text="Nenhum dado disponivel." />}</Panel>
        <Panel title="Top 5 Escolas com mais alunos"><Table headers={["Escola", "Total de Alunos"]} rows={(data.dashboard.topSchools || []).map((s) => [s.name, s.students || 0])} empty="Nenhuma escola cadastrada." /></Panel>
        <Panel title="Ultimas Avaliacoes Realizadas">
          <Table
            headers={["Aluno", "Escola", "Data", "Nutricionista"]}
            rows={recentFinalizedEvaluations.map((evaluation) => [
              evaluation.studentName || findById(data.students, evaluation.studentId)?.name || "-",
              evaluation.schoolName || findById(data.schools, evaluation.schoolId)?.name || "-",
              formatDateTime(evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt),
              evaluation.nutritionistName || "-",
            ])}
            empty="Nenhuma avaliacao registrada."
          />
        </Panel>
      </div>
      <Panel title="Mapa de Acessos em Tempo Real">
        <ConnectedUsersMap users={data.activeUsers || []} />
      </Panel>
    </PageCard>
  );
}

function NutritionistDashboard({ go }) {
  const { data, currentUser, activeCampaign } = useAppData();
  const context = useMemo(() => getNutritionistContext(data, currentUser), [data, currentUser]);
  const campaignEvaluations = useMemo(() => getEvaluationsForCampaign(context.myEvaluations, activeCampaign).filter(isEvaluationFinalized), [context.myEvaluations, activeCampaign]);
  const campaignEvaluationByStudentId = useMemo(() => indexEvaluationsByStudent(campaignEvaluations), [campaignEvaluations]);
  const pendingStudents = context.linkedStudents.filter((student) => !campaignEvaluationByStudentId[student.id]).length;
  const evaluationsBySchool = context.linkedSchools.map((school) => [
    school.name,
    campaignEvaluations.filter((evaluation) => String(evaluation.schoolId) === String(school.id)).length,
  ]);
  const evaluationsByMonth = Object.entries(campaignEvaluations.reduce((acc, evaluation) => {
    const label = formatMonthYear(evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt);
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {}));
  const studentsBySex = Object.entries(context.linkedStudents.reduce((acc, student) => {
    const label = student.sex || "Nao informado";
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {}));

  return (
    <PageCard title="Dashboard - Nutricionista" crumb="Nutricionista / Dashboard">
      <div className="alert success">Bem-vindo, <b>{currentUser?.name}</b>. Este painel exibe apenas escolas, alunos e avaliacoes vinculadas ao seu atendimento.</div>
      {activeCampaign && (
        <div className="alert success">
          Campanha ativa: <strong>{activeCampaign.name}</strong> | Periodo de {formatDate(activeCampaign.startDate)} ate {formatDate(activeCampaign.endDate)}.
        </div>
      )}
      <div className="stats">
        <Stat tone="blue" icon={GraduationCap} value={context.linkedStudents.length} label="Alunos Vinculados" onClick={() => go("/avaliacoes")} />
        <Stat tone="emerald" icon={ClipboardList} value={campaignEvaluations.length} label="Avaliacoes Finalizadas" onClick={() => go("/avaliacoes")} />
        <Stat tone="amber" icon={Building2} value={context.linkedSchools.length} label="Escolas Vinculadas" onClick={() => go("/escolas")} />
        <Stat tone="rose" icon={UserCog} value={pendingStudents} label="Alunos Pendentes" onClick={() => go("/avaliacoes")} />
      </div>
      <div className="grid two">
        <Panel title="Avaliacoes por Escola">
          <Table headers={["Escola", "Avaliacoes"]} rows={evaluationsBySchool} empty="Nenhuma escola vinculada." />
        </Panel>
        <Panel title="Avaliacoes por Mes">
          <Table headers={["Mes", "Total"]} rows={evaluationsByMonth} empty="Nenhuma avaliacao registrada ainda." />
        </Panel>
        <Panel title="Status das Avaliacoes">
          <Table
            headers={["Status", "Total"]}
            rows={[
              ["Finalizadas", campaignEvaluations.length],
              ["Pendentes", pendingStudents],
            ]}
            empty="Nenhum dado disponivel."
          />
        </Panel>
        <Panel title="Distribuicao por Sexo">
          <Table headers={["Sexo", "Alunos"]} rows={studentsBySex} empty="Nenhum dado disponivel." />
        </Panel>
      </div>
    </PageCard>
  );
}

function NutritionEvaluationsPage({ go }) {
  const { data, currentUser, activeCampaign, startEvaluation, releaseEvaluation, showToast } = useAppData();
  const context = useMemo(() => getNutritionistContext(data, currentUser), [data, currentUser]);
  const currentUserRecord = findById(data.users, currentUser?.id);
  const filtersStorageKey = `${nutritionEvaluationFiltersStorageKey}:${currentUser?.id || "anon"}`;
  const [filters, setFilters] = useState(() => readJsonStorage(filtersStorageKey, emptyNutritionEvaluationFilters));
  const [visibleStudentsCount, setVisibleStudentsCount] = useState(nutritionEvaluationPageSize);

  useEffect(() => {
    writeJsonStorage(filtersStorageKey, filters);
  }, [filtersStorageKey, filters]);
  const campaignEvaluations = useMemo(() => getEvaluationsForCampaign(data.evaluations, activeCampaign), [data.evaluations, activeCampaign]);
  const campaignEvaluationByStudentId = useMemo(() => indexEvaluationsByStudent(campaignEvaluations), [campaignEvaluations]);
  const studentsForAttendance = useMemo(
    () => context.linkedStudents.filter((student) => !isEvaluationFinalized(campaignEvaluationByStudentId[student.id])),
    [context.linkedStudents, campaignEvaluationByStudentId],
  );

  const filteredStudents = useMemo(() => {
    const search = normalizeCsvKey(filters.search);
    return studentsForAttendance.filter((student) => {
      const school = findById(data.schools, student.schoolId);
      const matchesSearch = !search || [
        student.name,
        student.registration,
        student.responsible,
        school?.name,
      ].some((value) => normalizeCsvKey(value).includes(search));
      const matchesSchool = !filters.schoolId || String(student.schoolId) === String(filters.schoolId);
      const matchesGrade = !filters.grade || String(student.grade) === String(filters.grade);
      const matchesShift = !filters.shift || String(student.shift) === String(filters.shift);
      const matchesClassroom = !filters.classroom || String(student.classroom) === String(filters.classroom);
      return matchesSearch && matchesSchool && matchesGrade && matchesShift && matchesClassroom;
    });
  }, [studentsForAttendance, data.schools, filters]);

  const visibleStudents = useMemo(() => filteredStudents.slice(0, visibleStudentsCount), [filteredStudents, visibleStudentsCount]);
  const hiddenStudentsCount = Math.max(filteredStudents.length - visibleStudents.length, 0);

  useEffect(() => {
    setVisibleStudentsCount(nutritionEvaluationPageSize);
  }, [filtersStorageKey, filters.schoolId, filters.grade, filters.shift, filters.classroom, filters.search, studentsForAttendance.length]);

  const gradeOptions = [["", "Todas as series"], ...uniqueValues(studentsForAttendance.map((student) => student.grade)).map((value) => [value, value])];
  const shiftOptions = [["", "Todos os turnos"], ...uniqueValues(studentsForAttendance.map((student) => student.shift)).map((value) => [value, value])];
  const classroomOptions = [["", "Todas as turmas"], ...uniqueValues(studentsForAttendance.map((student) => student.classroom)).map((value) => [value, value])];

  const beginAttendance = async (student, evaluation) => {
    const ownedInProgress = evaluation && isEvaluationInProgress(evaluation) && String(evaluation.nutritionistUserId) === String(currentUser?.id);
    if (ownedInProgress) {
      go("/avaliacoes/" + student.id);
      return;
    }

    if (evaluation && isEvaluationInProgress(evaluation)) {
      showToast("Aluno em avaliação por " + (evaluation.nutritionistName || "outro nutricionista") + ".", "error");
      return;
    }

    const school = findById(data.schools, student.schoolId);
    const started = await startEvaluation(createEvaluationStartPayload({
      student,
      school,
      currentUser,
      nutritionistLink: context.nutritionistLink,
      userRecord: currentUserRecord,
      activeCampaign,
    }));
    if (started) go("/avaliacoes/" + student.id);
  };

  if (!context.nutritionistLink) {
    return <PageCard title="Avaliacoes" crumb="Nutricionista / Avaliacoes"><EmptyState text="Nenhum vinculo de nutricionista foi encontrado para o seu usuario." /></PageCard>;
  }

  if (!activeCampaign) {
    const latestCampaign = getLatestCampaign(data.campaigns);
    return (
      <PageCard title="Alunos para Avaliacao" crumb="Nutricionista / Avaliacoes">
        <div className="alert error">
          Nenhuma campanha ativa foi encontrada. O administrador precisa cadastrar uma campanha com data de inicio e fim vigente para liberar as avaliacoes.
          {latestCampaign ? " Ultima campanha registrada: " + latestCampaign.name + " (" + formatDate(latestCampaign.startDate) + " a " + formatDate(latestCampaign.endDate) + ")." : ""}
        </div>
        <EmptyState text="As avaliacoes estao bloqueadas ate que exista uma campanha ativa." />
      </PageCard>
    );
  }

  return (
    <PageCard title="Alunos para Avaliacao" crumb="Nutricionista / Avaliacoes">
      <div className="alert success">
        Campanha ativa: <strong>{activeCampaign.name}</strong> | Periodo de {formatDate(activeCampaign.startDate)} ate {formatDate(activeCampaign.endDate)}.
      </div>
      {!studentsForAttendance.length && (
        <div className="alert success">
          Todos os alunos vinculados ao seu atendimento ja foram avaliados nesta campanha.
        </div>
      )}
      <div className="students-filter-panel nutrition-filters">
        <div className="students-filter-grid">
          <SelectField
            label="Escola"
            name="nutrition-school-filter"
            options={[["", "Todas as escolas"], ...context.linkedSchools.map((school) => [school.id, school.name])]}
            value={filters.schoolId}
            onChange={(event) => setFilters((current) => ({ ...current, schoolId: event.target.value }))}
            compact
          />
          <SelectField
            label="Serie"
            name="nutrition-grade-filter"
            options={gradeOptions}
            value={filters.grade}
            onChange={(event) => setFilters((current) => ({ ...current, grade: event.target.value }))}
            compact
          />
          <SelectField
            label="Turno"
            name="nutrition-shift-filter"
            options={shiftOptions}
            value={filters.shift}
            onChange={(event) => setFilters((current) => ({ ...current, shift: event.target.value }))}
            compact
          />
          <SelectField
            label="Turma"
            name="nutrition-classroom-filter"
            options={classroomOptions}
            value={filters.classroom}
            onChange={(event) => setFilters((current) => ({ ...current, classroom: event.target.value }))}
            compact
          />
          <label className="field wide">
            <span>Buscar</span>
            <input
              value={filters.search}
              onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
              placeholder="Buscar aluno, responsavel ou escola"
            />
          </label>
        </div>
        <div className="students-filter-actions">
          <button className="btn outline muted-btn" type="button" onClick={() => setFilters({ ...emptyNutritionEvaluationFilters })}>Limpar</button>
        </div>
        <p className="students-filter-summary">
          Exibindo {visibleStudents.length} de {filteredStudents.length} aluno(s). Use os filtros para encontrar mais rapido ou carregue mais alunos abaixo.
        </p>
      </div>
      <DataBlock>
        <Table
          headers={["Nome", "Serie", "Turma", "Escola", "Status", "Nutricionista", "Acoes"]}
          rows={visibleStudents.map((student) => {
            const school = findById(data.schools, student.schoolId);
            const evaluation = campaignEvaluationByStudentId[student.id];
            const inProgress = isEvaluationInProgress(evaluation);
            const ownedInProgress = inProgress && String(evaluation.nutritionistUserId) === String(currentUser?.id);
            const lockedByOther = inProgress && !ownedInProgress;
            const statusLabel = lockedByOther ? "Aluno em avaliação" : ownedInProgress ? "Em avaliação por você" : "Disponível";
            return [
              student.name,
              student.grade || "-",
              student.classroom || "-",
              school?.name || "-",
              <span className={"status-chip " + (lockedByOther ? "blocked" : inProgress ? "warning" : "available")}>{statusLabel}</span>,
              evaluation?.nutritionistName || currentUser?.name || "-",
              <div className="actions">
                {lockedByOther ? (
                  <button className="mini muted" type="button" disabled>Em avaliação</button>
                ) : ownedInProgress ? (
                  <>
                    <button className="mini warn" type="button" onClick={() => beginAttendance(student, evaluation)}>Continuar</button>
                    <button className="mini secondary" type="button" onClick={() => releaseEvaluation(evaluation.id)}>Liberar</button>
                  </>
                ) : (
                  <button className="mini warn" type="button" onClick={() => beginAttendance(student, evaluation)}>Avaliar</button>
                )}
              </div>,
            ];
          })}
          empty={studentsForAttendance.length ? "Nenhum aluno pendente foi encontrado para os filtros selecionados." : "Todos os alunos vinculados ja foram avaliados nesta campanha."}
        />
        {hiddenStudentsCount > 0 && (
          <div className="load-more-row">
            <span>{hiddenStudentsCount} aluno(s) ainda oculto(s) para proteger o desempenho do celular.</span>
            <button
              className="btn outline muted-btn"
              type="button"
              onClick={() => setVisibleStudentsCount((current) => current + nutritionEvaluationPageSize)}
            >
              Carregar mais {Math.min(nutritionEvaluationPageSize, hiddenStudentsCount)}
            </button>
          </div>
        )}
      </DataBlock>
    </PageCard>
  );
}

function NutritionEvaluationForm({ studentId, go }) {
  const { data, currentUser, saveRecord, startEvaluation, releaseEvaluation, activeCampaign, showToast } = useAppData();
  const context = useMemo(() => getNutritionistContext(data, currentUser), [data, currentUser]);
  const startAttemptedRef = useRef(false);
  const startedEvaluationRef = useRef(null);
  const campaignEvaluations = useMemo(() => getEvaluationsForCampaign(data.evaluations, activeCampaign), [data.evaluations, activeCampaign]);
  const student = findById(context.linkedStudents, studentId);
  const school = student ? findById(data.schools, student.schoolId) : null;
  const currentUserRecord = findById(data.users, currentUser?.id);
  const existingEvaluation = campaignEvaluations.find((evaluation) => String(evaluation.studentId) === String(studentId));
  const ownsExistingEvaluation = existingEvaluation && String(existingEvaluation.nutritionistUserId) === String(currentUser?.id);
  const lockedByOther = existingEvaluation && isEvaluationInProgress(existingEvaluation) && !ownsExistingEvaluation;
  const finalizedByOther = existingEvaluation && isEvaluationFinalized(existingEvaluation) && !ownsExistingEvaluation;
  const [draft, setDraft] = useState(() => createEvaluationDraft(existingEvaluation, student, currentUser, context.nutritionistLink, school, currentUserRecord));

  useEffect(() => {
    setDraft(createEvaluationDraft(existingEvaluation, student, currentUser, context.nutritionistLink, school, currentUserRecord));
  }, [existingEvaluation, student, currentUser, context.nutritionistLink, school, currentUserRecord]);

  useEffect(() => {
    if (!student || !activeCampaign || existingEvaluation || startAttemptedRef.current) return;
    startAttemptedRef.current = true;
    startEvaluation(createEvaluationStartPayload({
      student,
      school,
      currentUser,
      nutritionistLink: context.nutritionistLink,
      userRecord: currentUserRecord,
      activeCampaign,
    })).then((started) => {
      if (!started) {
        go("/avaliacoes");
        return;
      }
      startedEvaluationRef.current = started;
    });
  }, [activeCampaign, context.nutritionistLink, currentUser, currentUserRecord, existingEvaluation, go, school, startEvaluation, student]);

  const evaluatedAt = draft.evaluatedAt || existingEvaluation?.evaluatedAt || new Date().toISOString();
  const anthropometryResult = useMemo(() => evaluateAnthropometricStatus({
    weight: draft.anthropometry?.weight,
    height: draft.anthropometry?.height,
    birthDate: student?.birthDate,
    evaluationDate: evaluatedAt,
    sex: student?.sex,
    schoolId: student?.schoolId,
    schoolName: school?.name,
    grade: student?.grade,
    classroom: student?.classroom,
  }), [draft.anthropometry?.height, draft.anthropometry?.weight, evaluatedAt, school?.name, student?.birthDate, student?.classroom, student?.grade, student?.schoolId, student?.sex]);

  const bmi = anthropometryResult.bmiDisplay || calculateBmi(draft.anthropometry?.weight, draft.anthropometry?.height);

  if (!student) {
    return <PageCard title="Avaliacao Nutricional" crumb="Nutricionista / Avaliacoes"><EmptyState text="Este aluno nao esta vinculado ao seu atendimento nutricional." /></PageCard>;
  }

  if (!activeCampaign) {
    return (
      <PageCard title="Avaliacao Nutricional" crumb="Nutricionista / Avaliacoes">
        <div className="alert error">
          Esta avaliacao esta bloqueada porque nao existe campanha ativa com data de inicio e fim vigente.
        </div>
        <div className="form-actions">
          <button className="btn outline muted-btn" type="button" onClick={() => go("/avaliacoes")}>Voltar</button>
        </div>
      </PageCard>
    );
  }

  if (lockedByOther || finalizedByOther) {
    const message = lockedByOther
      ? "Este aluno está em avaliação por " + (existingEvaluation.nutritionistName || "outro nutricionista") + "."
      : "Este aluno já teve a avaliação finalizada nesta campanha por " + (existingEvaluation.nutritionistName || "outro nutricionista") + ".";
    return (
      <PageCard title="Avaliacao Nutricional" crumb="Nutricionista / Avaliacoes">
        <div className="alert warn">{message}</div>
        <div className="form-actions">
          <button className="btn outline muted-btn" type="button" onClick={() => go("/avaliacoes")}>Voltar</button>
        </div>
      </PageCard>
    );
  }

  const leaveEvaluation = async () => {
    const attendanceEvaluation = existingEvaluation || startedEvaluationRef.current;
    const ownsAttendance = attendanceEvaluation && String(attendanceEvaluation.nutritionistUserId) === String(currentUser?.id);
    if (ownsAttendance && isEvaluationInProgress(attendanceEvaluation)) {
      const released = await releaseEvaluation(attendanceEvaluation.id);
      if (!released) return;
    }
    go("/avaliacoes");
  };

  const updateAnthropometry = (field, value) => {
    setDraft((current) => ({
      ...current,
      anthropometry: { ...current.anthropometry, [field]: value },
    }));
  };

  const updateSection = (section, field, value) => {
    setDraft((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [section]: { ...current.sections[section], [field]: value },
      },
    }));
  };

  const toggleSection = (section) => {
    setDraft((current) => ({
      ...current,
      sections: {
        ...current.sections,
        [section]: { ...current.sections[section], enabled: !current.sections[section].enabled },
      },
    }));
  };

  const saveEvaluation = async () => {
    if (anthropometryResult.errors.length) {
      showToast(anthropometryResult.errors.join(" "), "error");
      return;
    }

    const nowIso = new Date().toISOString();
    const payload = {
      ...draft,
      status: "Finalizada",
      studentId: student.id,
      schoolId: student.schoolId,
      studentName: student.name,
      studentGrade: student.grade,
      studentClassroom: student.classroom,
      studentShift: student.shift,
      schoolName: school?.name || "",
      campaignId: activeCampaign.id,
      campaignName: activeCampaign.name,
      campaignStartDate: activeCampaign.startDate,
      campaignEndDate: activeCampaign.endDate,
      nutritionistUserId: currentUser.id,
      nutritionistId: context.nutritionistLink?.id || currentUser.id,
      nutritionistName: currentUser.name,
      crn: context.nutritionistLink?.crn || currentUserRecord?.crn || "",
      anthropometry: {
        ...draft.anthropometry,
        heightMeters: anthropometryResult.heightMeters ?? null,
        bmiValue: anthropometryResult.bmi ?? null,
        bmi,
      },
      birthDate: student.birthDate || "",
      sex: anthropometryResult.normalizedSex || student.sex || "",
      ageYears: anthropometryResult.age?.years ?? null,
      ageMonths: anthropometryResult.age?.totalMonths ?? null,
      ageLabel: anthropometryResult.age?.label || "",
      interpretationMethod: anthropometryResult.methodLabel || "",
      typeClassification: anthropometryResult.typeClassification || "",
      referenceAnthropometric: anthropometryResult.referenceLabel || "",
      zScore: anthropometryResult.zScore ?? null,
      percentile: anthropometryResult.percentile ?? null,
      nutritionalClassification: anthropometryResult.classificationLabel || "",
      nutritionalAlert: anthropometryResult.needsTechnicalReview,
      technicalObservation: anthropometryResult.technicalReviewMessage || "",
      technicalAlerts: anthropometryResult.alerts || [],
      resultDisclaimer: anthropometryResult.disclaimer,
      evaluatedAt: nowIso,
      updatedAt: nowIso,
    };

    const saved = await saveRecord("evaluations", payload, existingEvaluation?.id || startedEvaluationRef.current?.id);
    if (saved) go("/avaliacoes");
  };

  return (
    <PageCard title="Avaliacao Nutricional do Aluno" crumb="Nutricionista / Avaliacoes">
      <div className="evaluation-actions">
        <button className="btn outline muted-btn" type="button" onClick={leaveEvaluation}>Sair do Atendimento</button>
        <button className="btn primary" type="button" onClick={saveEvaluation}><Save size={16} /> Salvar Avaliacao</button>
      </div>

      <div className="evaluation-grid">
        <section className="form-section">
          <h2>Dados do Aluno</h2>
          <div className="form-grid">
            <ReadOnlyField label="Nome" value={student.name} />
            <ReadOnlyField label="Sexo" value={anthropometryResult.normalizedSex || student.sex || "-"} />
            <ReadOnlyField label="Data de Nascimento" value={formatDate(student.birthDate) || "-"} />
            <ReadOnlyField label="Idade na Avaliacao" value={anthropometryResult.age?.label || "-"} />
            <ReadOnlyField label="Escola" value={school?.name || "-"} wide />
            <ReadOnlyField label="Serie / Turma" value={`${student.grade || "-"} - ${student.classroom || "-"}`} wide />
          </div>
        </section>

        <section className="form-section">
          <h2>Antropometria</h2>
          <div className="form-grid">
            <label className="field">
              <span>Peso (kg)</span>
              <input value={draft.anthropometry.weight} onChange={(event) => updateAnthropometry("weight", event.target.value)} placeholder="Ex: 32.5" />
            </label>
            <label className="field">
              <span>Altura (cm)</span>
              <input value={draft.anthropometry.height} onChange={(event) => updateAnthropometry("height", event.target.value)} placeholder="Ex: 128" />
            </label>
            <ReadOnlyField label="IMC (calculado)" value={bmi || "-"} />
            <ReadOnlyField label="Metodo" value={anthropometryResult.methodLabel || "-"} />
            <ReadOnlyField label="Classificacao" value={anthropometryResult.classificationLabel || "-"} />
            <ReadOnlyField label="Referencia" value={anthropometryResult.referenceLabel || "-"} />
            <label className="field">
              <span>Circunferencia Abdominal (cm)</span>
              <input value={draft.anthropometry.waist} onChange={(event) => updateAnthropometry("waist", event.target.value)} placeholder="Ex: 58" />
            </label>
            {!anthropometryResult.typeClassification || anthropometryResult.typeClassification === "ADULTO_IMC" ? null : (
              <>
                <ReadOnlyField label="Escore-z" value={anthropometryResult.zScoreDisplay || "-"} />
                <ReadOnlyField label="Percentil" value={anthropometryResult.percentileDisplay || "-"} />
              </>
            )}
          </div>
          {anthropometryResult.errors.length > 0 && (
            <div className="alert error">
              <strong>Validacao obrigatoria:</strong> {anthropometryResult.errors.join(" ")}
            </div>
          )}
          {anthropometryResult.alerts.length > 0 && (
            <div className="alert warn">
              <strong>Alerta tecnico:</strong> {anthropometryResult.alerts.join(" ")}
            </div>
          )}
          <div className="alert success">
            <strong>Aviso:</strong> {anthropometryResult.disclaimer}
          </div>
        </section>

        <NutritionSectionCard title="Habitos Alimentares" enabled={draft.sections.eatingHabits.enabled} onToggle={() => toggleSection("eatingHabits")}>
          <div className="section-checklist">
            <CheckItem label="Come muitas frituras" checked={draft.sections.eatingHabits.friedFoods} onChange={(checked) => updateSection("eatingHabits", "friedFoods", checked)} />
            <CheckItem label="Pula refeicoes" checked={draft.sections.eatingHabits.skipMeals} onChange={(checked) => updateSection("eatingHabits", "skipMeals", checked)} />
            <CheckItem label="Consome muitos doces" checked={draft.sections.eatingHabits.sweets} onChange={(checked) => updateSection("eatingHabits", "sweets", checked)} />
            <CheckItem label="Bebe pouca agua" checked={draft.sections.eatingHabits.lowWater} onChange={(checked) => updateSection("eatingHabits", "lowWater", checked)} />
            <CheckItem label="Consome frutas diariamente" checked={draft.sections.eatingHabits.dailyFruit} onChange={(checked) => updateSection("eatingHabits", "dailyFruit", checked)} />
          </div>
          <TextAreaField label="Observacoes" value={draft.sections.eatingHabits.notes} onChange={(value) => updateSection("eatingHabits", "notes", value)} />
        </NutritionSectionCard>

        <NutritionSectionCard title="Uso de Medicamentos" enabled={draft.sections.medications.enabled} onToggle={() => toggleSection("medications")}>
          <TextAreaField label="Medicamentos em uso" value={draft.sections.medications.items} onChange={(value) => updateSection("medications", "items", value)} placeholder="Ex: Ritalina, Vitamina D, Omega 3" />
          <TextAreaField label="Observacoes" value={draft.sections.medications.notes} onChange={(value) => updateSection("medications", "notes", value)} />
        </NutritionSectionCard>

        <NutritionSectionCard title="Alergias / Intolerancias" enabled={draft.sections.allergies.enabled} onToggle={() => toggleSection("allergies")}>
          <div className="section-checklist">
            <CheckItem label="Lactose" checked={draft.sections.allergies.lactose} onChange={(checked) => updateSection("allergies", "lactose", checked)} />
            <CheckItem label="Gluten" checked={draft.sections.allergies.gluten} onChange={(checked) => updateSection("allergies", "gluten", checked)} />
            <CheckItem label="Ovos" checked={draft.sections.allergies.eggs} onChange={(checked) => updateSection("allergies", "eggs", checked)} />
            <CheckItem label="Amendoim" checked={draft.sections.allergies.peanuts} onChange={(checked) => updateSection("allergies", "peanuts", checked)} />
            <CheckItem label="Corantes artificiais" checked={draft.sections.allergies.dyes} onChange={(checked) => updateSection("allergies", "dyes", checked)} />
          </div>
          <TextAreaField label="Observacoes" value={draft.sections.allergies.notes} onChange={(value) => updateSection("allergies", "notes", value)} />
        </NutritionSectionCard>

        <NutritionSectionCard title="Recordatorio Alimentar - Ultimas 24h" enabled={draft.sections.record24h.enabled} onToggle={() => toggleSection("record24h")}>
          <div className="evaluation-subgrid">
            <TextAreaField label="Cafe da Manha" value={draft.sections.record24h.breakfast} onChange={(value) => updateSection("record24h", "breakfast", value)} wide={false} />
            <TextAreaField label="Lanche da Manha" value={draft.sections.record24h.morningSnack} onChange={(value) => updateSection("record24h", "morningSnack", value)} wide={false} />
            <TextAreaField label="Almoco" value={draft.sections.record24h.lunch} onChange={(value) => updateSection("record24h", "lunch", value)} wide={false} />
            <TextAreaField label="Lanche da Tarde" value={draft.sections.record24h.afternoonSnack} onChange={(value) => updateSection("record24h", "afternoonSnack", value)} wide={false} />
            <TextAreaField label="Jantar" value={draft.sections.record24h.dinner} onChange={(value) => updateSection("record24h", "dinner", value)} wide={false} />
            <TextAreaField label="Ceia" value={draft.sections.record24h.supper} onChange={(value) => updateSection("record24h", "supper", value)} wide={false} />
          </div>
          <TextAreaField label="Bebidas" value={draft.sections.record24h.beverages} onChange={(value) => updateSection("record24h", "beverages", value)} />
        </NutritionSectionCard>

        <NutritionSectionCard title="Historico Familiar" enabled={draft.sections.familyHistory.enabled} onToggle={() => toggleSection("familyHistory")}>
          <TextAreaField label="Historico Familiar" value={draft.sections.familyHistory.notes} onChange={(value) => updateSection("familyHistory", "notes", value)} />
        </NutritionSectionCard>

        <NutritionSectionCard title="Sinais Clinicos Observados" enabled={draft.sections.clinicalSigns.enabled} onToggle={() => toggleSection("clinicalSigns")}>
          <TextAreaField label="Sinais Clinicos Observados" value={draft.sections.clinicalSigns.notes} onChange={(value) => updateSection("clinicalSigns", "notes", value)} />
        </NutritionSectionCard>

        <NutritionSectionCard title="Laudo / Diagnostico Nutricional" enabled={draft.sections.diagnosis.enabled} onToggle={() => toggleSection("diagnosis")}>
          <TextAreaField label="Laudo / Diagnostico Nutricional" value={draft.sections.diagnosis.notes} onChange={(value) => updateSection("diagnosis", "notes", value)} />
        </NutritionSectionCard>

        <NutritionSectionCard title="Plano Alimentar Interativo" enabled={draft.sections.mealPlan.enabled} onToggle={() => toggleSection("mealPlan")}>
          <label className="field">
            <span>Plano rapido</span>
            <select value={draft.sections.mealPlan.preset} onChange={(event) => updateSection("mealPlan", "preset", event.target.value)}>
              {["Plano Equilibrado", "Plano Hipocalorico", "Plano Proteico", "Plano Infantil", "Plano Personalizado"].map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <TextAreaField label="Alimentos personalizados" value={draft.sections.mealPlan.customFoods} onChange={(value) => updateSection("mealPlan", "customFoods", value)} />
          <div className="evaluation-subgrid">
            <TextAreaField label="Cafe da Manha / Lanches" value={draft.sections.mealPlan.breakfast} onChange={(value) => updateSection("mealPlan", "breakfast", value)} wide={false} />
            <TextAreaField label="Lanches complementares" value={draft.sections.mealPlan.snacks} onChange={(value) => updateSection("mealPlan", "snacks", value)} wide={false} />
            <TextAreaField label="Almoco / Jantar" value={draft.sections.mealPlan.lunchDinner} onChange={(value) => updateSection("mealPlan", "lunchDinner", value)} wide={false} />
            <TextAreaField label="Bebidas / Ceia" value={draft.sections.mealPlan.beverages} onChange={(value) => updateSection("mealPlan", "beverages", value)} wide={false} />
          </div>
          <TextAreaField label="Plano semanal sugerido" value={draft.sections.mealPlan.weeklyPlan} onChange={(value) => updateSection("mealPlan", "weeklyPlan", value)} placeholder="Segunda: ...&#10;Terca: ...&#10;Quarta: ..." />
        </NutritionSectionCard>
      </div>
    </PageCard>
  );
}

function NutritionistReportsPage({ go }) {
  const { data, currentUser, refresh } = useAppData();
  const context = useMemo(() => getNutritionistContext(data, currentUser), [data, currentUser]);

  return (
    <PageCard title="Relatorio do Nutricionista" crumb="Nutricionista / Relatorio" className="report-page">
      <div className="alert success">Os relatorios abaixo exibem somente avaliacoes realizadas por voce e incluem a identificacao profissional com CRN no fechamento.</div>
      <DataBlock>
        <Table
          headers={["Aluno", "Escola", "Serie", "Data", "Status", "Acoes"]}
          rows={context.myEvaluations.filter(isEvaluationFinalized).map((evaluation) => [
            evaluation.studentName || findById(data.students, evaluation.studentId)?.name || "-",
            evaluation.schoolName || findById(data.schools, evaluation.schoolId)?.name || "-",
            evaluation.studentGrade || "-",
            formatDateTime(evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt),
            evaluation.status || "Finalizada",
            <div className="actions">
              <button className="mini info" type="button" onClick={() => go(`/relatorios/nutricionista/${evaluation.id}`)}>Ver Relatorio</button>
              <button className="mini secondary" type="button" onClick={() => go(`/avaliacoes/${evaluation.studentId}`)}>Editar</button>
            </div>,
          ])}
          empty="Nenhuma avaliacao sua foi registrada ainda."
        />
      </DataBlock>
      <ReportCompanyFooter />
    </PageCard>
  );
}

function NutritionistReportDetail({ evaluationId, go, scope = "nutritionist" }) {
  const { data, currentUser, refresh } = useAppData();
  const context = useMemo(() => getNutritionistContext(data, currentUser), [data, currentUser]);
  const evaluations = scope === "admin" ? (data.evaluations || []) : context.myEvaluations;
  const evaluation = evaluations.find((item) => String(item.id) === String(evaluationId));
  const student = evaluation ? findById(data.students, evaluation.studentId) : null;
  const school = evaluation ? findById(data.schools, evaluation.schoolId) : null;
  const campaign = evaluation ? findCampaignForEvaluation(data.campaigns, evaluation) : null;
  const anthropometryResult = useMemo(() => evaluateAnthropometricStatus({
    weight: evaluation?.anthropometry?.weight,
    height: evaluation?.anthropometry?.height,
    birthDate: evaluation?.birthDate || student?.birthDate,
    evaluationDate: evaluation?.evaluatedAt || evaluation?.updatedAt || evaluation?.createdAt,
    sex: evaluation?.sex || student?.sex,
    schoolId: evaluation?.schoolId,
    schoolName: evaluation?.schoolName || school?.name,
    grade: evaluation?.studentGrade || student?.grade,
    classroom: evaluation?.studentClassroom || student?.classroom,
  }), [evaluation, school?.name, student?.birthDate, student?.classroom, student?.grade, student?.sex]);
  const bmiSummary = useMemo(() => buildBmiSummary(anthropometryResult), [anthropometryResult]);
  const pageTitle = scope === "admin" ? "Relatorio Nutricional Individual" : "Relatorio do Nutricionista";
  const crumb = scope === "admin" ? "Admin / Relatorios" : "Nutricionista / Relatorio";
  const backRoute = scope === "admin" ? "/relatorios/individual" : "/avaliacoes";

  if (!evaluation) {
    return <PageCard title={pageTitle} crumb={crumb} className="report-page"><EmptyState text="Relatorio nao encontrado ou sem permissao de acesso." /></PageCard>;
  }

  const detailItems = [
    { label: "Sexo", value: anthropometryResult.normalizedSex || evaluation.sex || student?.sex, hideOnPrint: true },
    { label: "Nascimento", value: formatDate(student?.birthDate), hideOnPrint: true },
    { label: "Idade na avaliacao", value: anthropometryResult.age?.label || formatAge(student?.birthDate, evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt), hideOnPrint: true },
    { label: "Turno", value: student?.shift, hideOnPrint: true },
    { label: "Peso", value: hasContent(evaluation.anthropometry?.weight) ? `${evaluation.anthropometry.weight} kg` : "" },
    { label: "Altura", value: hasContent(evaluation.anthropometry?.height) ? `${evaluation.anthropometry.height} cm` : "" },
    { label: "IMC", value: anthropometryResult.bmiDisplay || evaluation.anthropometry?.bmi },
    { label: "Metodo", value: anthropometryResult.methodLabel, hideOnPrint: true },
    { label: "Classificacao", value: anthropometryResult.classificationLabel },
    { label: "Referencia", value: anthropometryResult.referenceLabel, hideOnPrint: true },
    { label: "Escore-z", value: anthropometryResult.zScoreDisplay, hideOnPrint: true },
    { label: "Percentil", value: anthropometryResult.percentileDisplay, hideOnPrint: true },
    { label: "Circ. Abdominal", value: hasContent(evaluation.anthropometry?.waist) ? `${evaluation.anthropometry.waist} cm` : "", hideOnPrint: true },
  ].filter((item) => hasContent(item.value));

  const eatingHabitsItems = buildEatingHabitsReport(evaluation.sections?.eatingHabits);
  const eatingHabitsNotes = evaluation.sections?.eatingHabits?.notes;
  const hasEatingHabits = eatingHabitsItems.length > 0 || hasContent(eatingHabitsNotes);

  const medicationItems = evaluation.sections?.medications?.items;
  const medicationNotes = evaluation.sections?.medications?.notes;
  const hasMedications = hasContent(medicationItems) || hasContent(medicationNotes);

  const allergyItems = buildAllergiesReport(evaluation.sections?.allergies);
  const allergyNotes = evaluation.sections?.allergies?.notes;
  const hasAllergies = allergyItems.length > 0 || hasContent(allergyNotes);

  const record24hItems = [
    { label: "Cafe da Manha", value: evaluation.sections?.record24h?.breakfast },
    { label: "Lanche da Manha", value: evaluation.sections?.record24h?.morningSnack },
    { label: "Almoco", value: evaluation.sections?.record24h?.lunch },
    { label: "Lanche da Tarde", value: evaluation.sections?.record24h?.afternoonSnack },
    { label: "Jantar", value: evaluation.sections?.record24h?.dinner },
    { label: "Ceia", value: evaluation.sections?.record24h?.supper },
    { label: "Bebidas", value: evaluation.sections?.record24h?.beverages, wide: true },
  ].filter((item) => hasContent(item.value));

  const mealPlanItems = [
    { label: "Plano Base", value: evaluation.sections?.mealPlan?.preset },
    { label: "Alimentos Personalizados", value: evaluation.sections?.mealPlan?.customFoods, wide: true },
    { label: "Cafe da Manha / Lanches", value: evaluation.sections?.mealPlan?.breakfast },
    { label: "Lanches complementares", value: evaluation.sections?.mealPlan?.snacks },
    { label: "Almoco / Jantar", value: evaluation.sections?.mealPlan?.lunchDinner },
    { label: "Bebidas / Ceia", value: evaluation.sections?.mealPlan?.beverages },
    { label: "Plano semanal sugerido", value: evaluation.sections?.mealPlan?.weeklyPlan, wide: true },
  ].filter((item) => hasContent(item.value));

  const campaignName = evaluation.campaignName || campaign?.name || "";
  const campaignStartDate = evaluation.campaignStartDate || campaign?.startDate || "";
  const campaignEndDate = evaluation.campaignEndDate || campaign?.endDate || "";
  const campaignPeriod = campaignStartDate && campaignEndDate ? `${formatDate(campaignStartDate)} ate ${formatDate(campaignEndDate)}` : "";

  return (
    <PageCard title="Relatorio da Avaliacao Nutricional" crumb={crumb} className="report-page">
      <div className="evaluation-actions">
        <button className="btn outline muted-btn" type="button" onClick={() => go(backRoute)}>Voltar</button>
        <button className="btn outline success-text" type="button" onClick={() => window.print()}>Imprimir</button>
      </div>
      <div className="report-sheet">
        <div className="report-header">
          <div className="report-header-title">
            <ReportHeaderLogo />
            <div>
              <h2>Avaliacao Nutricional do Aluno</h2>
              <p>{evaluation.studentName || student?.name}</p>
            </div>
          </div>
          <div className="report-meta">
            <span>Data da avaliacao: {formatDateTime(evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt)}</span>
            <span>Escola: {evaluation.schoolName || school?.name || "-"}</span>
            <span>Serie / Turma: {evaluation.studentGrade || student?.grade || "-"} - {student?.classroom || "-"}</span>
            {hasContent(campaignName) && <span>Campanha: {campaignName}</span>}
            {hasContent(campaignPeriod) && <span>Periodo da campanha: {campaignPeriod}</span>}
          </div>
        </div>

        {!!detailItems.length && (
          <div className="report-grid-detail">
            {detailItems.map((item) => <ReportInfo key={item.label} label={item.label} value={item.value} wide={item.wide} className={item.hideOnPrint ? "print-hidden" : ""} />)}
          </div>
        )}

        <PediatricGrowthCharts anthropometryResult={anthropometryResult} />

        {bmiSummary && (
          <section className="bmi-summary">
            <div className="bmi-summary-header">
              <div>
                <span className="bmi-eyebrow">Resultados do IMC</span>
                <h3>{bmiSummary.title}</h3>
                <p>{bmiSummary.subtitle}</p>
              </div>
              <div className="bmi-summary-badges">
                <div className={`bmi-badge tone-${bmiSummary.tone}`}>
                  <span>Classificacao</span>
                  <strong>{bmiSummary.label}</strong>
                </div>
                <div className="bmi-badge neutral">
                  <span>IMC</span>
                  <strong>{bmiSummary.valueLabel}</strong>
                </div>
              </div>
            </div>

            <div className="bmi-scale-block">
              <div className="bmi-scale">
                {bmiSummary.legend.map((item) => (
                  <span key={item.label} className={`bmi-scale-band ${item.tone}`} />
                ))}
                <span className="bmi-scale-marker" style={{ left: `${bmiSummary.markerPercent}%` }} />
              </div>
              <div className="bmi-scale-legend">
                {bmiSummary.legend.map((item) => (
                  <div key={item.label} className="bmi-legend-item">
                    <span className={`bmi-dot ${item.tone}`} />
                    <div>
                      <strong>{item.range}</strong>
                      <small>{item.label}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bmi-summary-copy">
              <div className="bmi-copy-card">
                <h4>O que isso significa para a familia?</h4>
                <p>{bmiSummary.description}</p>
              </div>
              <div className="bmi-copy-card">
                <h4>Orientacao inicial</h4>
                <p>{bmiSummary.guidance}</p>
              </div>
            </div>

            <div className={`bmi-alert tone-${bmiSummary.tone}`}>
              <strong>Importante:</strong> {bmiSummary.note}
            </div>
            {anthropometryResult.alerts.length > 0 && (
              <div className="bmi-report-alerts">
                <strong>Alertas tecnicos</strong>
                <ul className="report-list">
                  {anthropometryResult.alerts.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            )}
          </section>
        )}

        <ReportSection title="Habitos Alimentares" enabled={evaluation.sections?.eatingHabits?.enabled && hasEatingHabits}>
          {!!eatingHabitsItems.length && (
            <ul className="report-list">
              {eatingHabitsItems.map((item) => <li key={item}>{item}</li>)}
            </ul>
          )}
          {hasContent(eatingHabitsNotes) && <p>{eatingHabitsNotes}</p>}
        </ReportSection>

        <ReportSection title="Uso de Medicamentos" enabled={evaluation.sections?.medications?.enabled && hasMedications}>
          {hasContent(medicationItems) && <p>{medicationItems}</p>}
          {hasContent(medicationNotes) && <p>{medicationNotes}</p>}
        </ReportSection>

        <ReportSection title="Alergias / Intolerancias" enabled={evaluation.sections?.allergies?.enabled && hasAllergies}>
          {!!allergyItems.length && (
            <ul className="report-list">
              {allergyItems.map((item) => <li key={item}>{item}</li>)}
            </ul>
          )}
          {hasContent(allergyNotes) && <p>{allergyNotes}</p>}
        </ReportSection>

        <ReportSection title="Recordatorio Alimentar - Ultimas 24h" enabled={evaluation.sections?.record24h?.enabled && record24hItems.length > 0}>
          <div className="report-grid-detail">
            {record24hItems.map((item) => <ReportInfo key={item.label} label={item.label} value={item.value} wide={item.wide} />)}
          </div>
        </ReportSection>

        <ReportSection title="Historico Familiar" enabled={evaluation.sections?.familyHistory?.enabled && hasContent(evaluation.sections?.familyHistory?.notes)}>
          <p>{evaluation.sections?.familyHistory?.notes}</p>
        </ReportSection>

        <ReportSection title="Sinais Clinicos Observados" enabled={evaluation.sections?.clinicalSigns?.enabled && hasContent(evaluation.sections?.clinicalSigns?.notes)}>
          <p>{evaluation.sections?.clinicalSigns?.notes}</p>
        </ReportSection>

        <ReportSection title="Laudo / Diagnostico Nutricional" enabled={evaluation.sections?.diagnosis?.enabled && hasContent(evaluation.sections?.diagnosis?.notes)}>
          <p>{evaluation.sections?.diagnosis?.notes}</p>
        </ReportSection>

        <ReportSection title="Plano Alimentar Interativo" enabled={evaluation.sections?.mealPlan?.enabled && mealPlanItems.length > 0}>
          <div className="report-grid-detail">
            {mealPlanItems.map((item) => <ReportInfo key={item.label} label={item.label} value={item.value} wide={item.wide} />)}
          </div>
        </ReportSection>

        <div className="report-signature">
          <strong>{evaluation.nutritionistName || currentUser.name}</strong>
          <span>CRN: {evaluation.crn || "Nao informado"}</span>
          <small>Assinatura do nutricionista responsavel pela avaliacao realizada</small>
        </div>
        <ReportCompanyFooter />
      </div>
    </PageCard>
  );
}

function AdminIndividualReportDetail({ evaluationId, go }) {
  return <NutritionistReportDetail evaluationId={evaluationId} go={go} scope="admin" />;
}

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { labels: { color: "#53704d", boxWidth: 18, boxHeight: 18 } } },
  scales: {
    x: { ticks: { color: "#66805f", maxRotation: 45, minRotation: 45 }, grid: { color: "rgba(124, 152, 111, .14)" } },
    y: { ticks: { color: "#66805f" }, grid: { color: "rgba(124, 152, 111, .14)" } },
  },
};

function Stat({ icon: Icon, value, label, onClick, tone = "amber" }) {
  return (
    <button className={`stat tone-${tone}`} onClick={onClick}>
      <div>
        <em>Visao geral</em>
        <b>{value}</b>
        <span>{label}</span>
        <small>Acessar</small>
      </div>
      <Icon size={54} />
    </button>
  );
}

function ConnectedUsersMap({ users }) {
  const markers = useMemo(() => normalizeActiveUsersForMap(users), [users]);

  if (!markers.length) {
    return <EmptyState text="Nenhum usuario conectado com localizacao registrada no momento." />;
  }

  const center = markers.length === 1
    ? [markers[0].location.latitude, markers[0].location.longitude]
    : [
        markers.reduce((sum, item) => sum + item.location.latitude, 0) / markers.length,
        markers.reduce((sum, item) => sum + item.location.longitude, 0) / markers.length,
      ];

  return (
    <div className="connected-map-layout">
      <div className="map-shell">
        <MapContainer center={center} zoom={markers.length === 1 ? 12 : 5} scrollWheelZoom className="real-map">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {markers.map((item) => (
            <CircleMarker
              key={item.user.id}
              center={[item.location.latitude, item.location.longitude]}
              radius={10}
              pathOptions={{ color: "#ee3153", fillColor: "#12a8bd", fillOpacity: 0.85, weight: 2 }}
            >
              <Popup>
                <strong>{item.user.name}</strong>
                <br />
                {item.user.profile || "Usuario"}
                <br />
                {item.user.login}
                <br />
                {formatDateTime(item.location.capturedAt)}
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <div className="connected-users-list">
        {markers.map((item) => (
          <div key={item.user.id} className="connected-user-card">
            <strong>{item.user.name}</strong>
            <span>{item.user.profile || "Usuario"}</span>
            <small>{item.user.login}</small>
            <small>{formatDateTime(item.location.capturedAt)}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function Schools({ go }) {
  const { data, currentUser, deleteRecord, importRecords, showToast } = useAppData();
  const context = useMemo(() => getNutritionistContext(data, currentUser), [data, currentUser]);
  const visibleSchools = currentUser?.profile === "Nutricionista" ? context.linkedSchools : data.schools;
  const importInputRef = useRef(null);
  const [importStatus, setImportStatus] = useState(null);

  const openImportDialog = () => {
    if (importStatus?.active) {
      showToast("Aguarde a importacao atual terminar.", "error");
      return;
    }
    importInputRef.current?.click();
  };

  const downloadCsvTemplate = () => {
    const csvContent = buildSchoolCsvTemplate();
    const blob = new Blob([`﻿${csvContent}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelo-importacao-escolas.csv";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event) => {
    const [file] = Array.from(event.target.files || []);
    event.target.value = "";
    if (!file) return;

    try {
      setImportStatus({ active: true, stage: "Lendo arquivo", fileName: file.name, total: 0, processed: 0, imported: 0, failed: 0, percent: 0, startedAt: Date.now(), elapsedSeconds: 0 });
      await waitForNextPaint();
      const text = await file.text();
      const rows = parseCsv(text);
      if (!rows.length) {
        showToast("O arquivo CSV esta vazio ou sem linhas de dados.", "error");
        setImportStatus(null);
        return;
      }

      setImportStatus((current) => ({ ...(current || {}), active: true, stage: "Validando linhas", total: rows.length, processed: 0, percent: 0 }));
      await waitForNextPaint();
      const payloads = [];
      const errors = [];

      rows.forEach((row, index) => {
        const rowNumber = index + 2;
        try {
          payloads.push(normalizeSchoolCsvRow(row));
        } catch (error) {
          errors.push(`Linha ${rowNumber}: ${error.message}`);
        }
      });

      if (!payloads.length) {
        showToast(errors.length ? `Nenhum registro valido foi encontrado. ${errors[0]}` : "Nenhum registro valido foi encontrado no arquivo.", "error");
        setImportStatus(null);
        return;
      }

      if (errors.length) {
        showToast(`${payloads.length} escola(s) valida(s). ${errors.slice(0, 2).join(" | ")}`, "error");
      }

      setImportStatus((current) => ({ ...(current || {}), active: true, stage: "Enviando escolas", total: payloads.length, processed: 0, imported: 0, failed: 0, percent: 0 }));
      await waitForNextPaint();
      await importRecords("schools", payloads, {
        onProgress: ({ total, processed, imported, failed, done }) => {
          const percent = total ? Math.round((processed / total) * 100) : 0;
          setImportStatus((current) => {
            const startedAt = current?.startedAt || Date.now();
            return {
              ...(current || {}),
              active: !done,
              stage: done ? "Importacao concluida" : "Enviando escolas",
              total,
              processed,
              imported,
              failed,
              percent,
              startedAt,
              elapsedSeconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
            };
          });
        },
      });
      window.setTimeout(() => setImportStatus(null), 3500);
    } catch {
      showToast("Nao foi possivel ler o arquivo CSV.", "error");
      setImportStatus(null);
    }
  };

  return (
    <PageCard title="Escolas" crumb={currentUser?.profile === "Nutricionista" ? "Nutricionista / Escolas" : "Escolas"}>
      {currentUser?.profile !== "Nutricionista" && (
        <Toolbar>
          <button className="btn success" onClick={() => go("/escolas/create")}><PlusCircle size={17} /> Nova Escola</button>
          <button className="btn success" type="button" onClick={openImportDialog} disabled={importStatus?.active}><Upload size={17} /> {importStatus?.active ? "Importando..." : "Importar CSV"}</button>
          <button className="btn outline info" type="button" onClick={downloadCsvTemplate}><Download size={17} /> Baixar Modelo CSV</button>
        </Toolbar>
      )}
      {importStatus && <CsvImportProgress status={importStatus} />}
      {currentUser?.profile !== "Nutricionista" && <input ref={importInputRef} type="file" accept=".csv,text/csv" hidden onChange={handleImportFile} />}
      {currentUser?.profile === "Nutricionista" && <div className="alert success">A listagem abaixo mostra apenas as escolas vinculadas ao seu atendimento nutricional.</div>}
      <SearchBox placeholder="Buscar por nome, cidade, bairro ou rua" />
      <DataBlock>
        <Table
          headers={["ID", "Nome", "Estado", "Cidade", "Zona", "Acoes"]}
          rows={visibleSchools.map((school) => [
            school.schoolCode || "-",
            school.name,
            school.state,
            school.city,
            school.zone,
            currentUser?.profile === "Nutricionista"
              ? <Actions view={() => go(`/escolas/${school.id}`)} noView={false} />
              : <Actions view={() => go(`/escolas/${school.id}`)} edit={() => go(`/escolas/${school.id}/edit`)} remove={() => deleteRecord("schools", school.id)} />,
          ])}
          empty={currentUser?.profile === "Nutricionista" ? "Nenhuma escola vinculada ao seu usuario." : "Nenhuma escola cadastrada."}
        />
      </DataBlock>
    </PageCard>
  );
}

function SchoolForm({ id, go }) {
  const { data, saveRecord } = useAppData();
  const school = findById(data.schools, id);
  return (
    <RecordForm
      title={id ? "Editar Escola" : "Nova Escola"}
      crumb="Escolas"
      collection="schools"
      id={id}
      initial={school}
      go={go}
      back="/escolas"
      normalize={(values) => values}
      saveRecord={saveRecord}
    >
      <FormSection title="Informacoes da Escola">
        <Field name="name" label="Nome da Escola" wide required defaultValue={school?.name} />
        <SelectField name="zone" label="Zona" options={["", "Urbana", "Rural"]} defaultValue={school?.zone} />
        <Field name="cep" label="CEP" defaultValue={school?.cep} />
        <Field name="street" label="Rua" wide defaultValue={school?.street} />
        <Field name="number" label="Numero" defaultValue={school?.number} />
        <Field name="district" label="Bairro" defaultValue={school?.district} />
        <Field name="city" label="Cidade" defaultValue={school?.city} />
        <Field name="state" label="Estado" defaultValue={school?.state} />
      </FormSection>
    </RecordForm>
  );
}

function SchoolDetail({ id, go }) {
  const { data } = useAppData();
  const school = findById(data.schools, id);
  if (!school) return <PageCard title="Escola" crumb="Escolas / Detalhes"><EmptyState text="Escola nao encontrada." /></PageCard>;
  const studentCount = data.students.filter((student) => String(student.schoolId) === String(school.id)).length;
  return (
    <PageCard title={school.name} crumb="Escolas / Detalhes">
      <Toolbar><button className="btn warning" onClick={() => go(`/escolas/${school.id}/edit`)}><Edit size={17} /> Editar</button></Toolbar>
      <div className="detail-grid">
        <Info label="ID da Escola" value={school.schoolCode || "-"} />
        <Info label="Estado" value={school.state || "-"} />
        <Info label="Cidade" value={school.city || "-"} />
        <Info label="Zona" value={school.zone || "-"} />
        <Info label="Total de Alunos" value={studentCount} />
      </div>
    </PageCard>
  );
}

function Students({ go }) {
  const { data, deleteRecord, clearCollection, clearStudentsBySchool, clearStudentsByIds, importRecords, showToast } = useAppData();
  const importInputRef = useRef(null);
  const [showClearWarning, setShowClearWarning] = useState(false);
  const [clearScope, setClearScope] = useState("all");
  const [importStatus, setImportStatus] = useState(null);
  const schoolName = (id) => findById(data.schools, id)?.name || "";
  const csvColumnOrder = "nome, cpf, data_nascimento, sexo, telefone, email, responsavel, escola_id, matricula, tipo_ensino, serie, turma, turno";
  const [draftFilters, setDraftFilters] = useState({
    search: "",
    schoolId: "",
    grade: "",
    classroom: "",
    shift: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    schoolId: "",
    grade: "",
    classroom: "",
    shift: "",
  });

  const gradeFilterOptions = [["", "Todas as series"], ...uniqueValues(data.students.map((student) => student.grade)).map((value) => [value, value])];
  const classroomFilterOptions = [["", "Todas as turmas"], ...uniqueValues(data.students.map((student) => student.classroom)).map((value) => [value, value])];
  const shiftFilterOptions = [["", "Todos os turnos"], ...uniqueValues(data.students.map((student) => student.shift)).map((value) => [value, value])];

  const filteredStudents = useMemo(() => {
    const search = normalizeCsvKey(appliedFilters.search);
    return data.students.filter((student) => {
      const matchesSearch = !search || [
        student.name,
        student.responsible,
        student.registration,
        schoolName(student.schoolId),
      ].some((value) => normalizeCsvKey(value).includes(search));
      const matchesSchool = !appliedFilters.schoolId || String(student.schoolId) === String(appliedFilters.schoolId);
      const matchesGrade = !appliedFilters.grade || student.grade === appliedFilters.grade;
      const matchesClassroom = !appliedFilters.classroom || student.classroom === appliedFilters.classroom;
      const matchesShift = !appliedFilters.shift || student.shift === appliedFilters.shift;
      return matchesSearch && matchesSchool && matchesGrade && matchesClassroom && matchesShift;
    });
  }, [appliedFilters, data.schools, data.students]);
  const hasActiveStudentFilters = Object.values(appliedFilters).some((value) => String(value || "").trim());

  const applyFilters = () => {
    setAppliedFilters(draftFilters);
  };

  const clearFilters = () => {
    const emptyFilters = { search: "", schoolId: "", grade: "", classroom: "", shift: "" };
    setDraftFilters({ ...emptyFilters });
    setAppliedFilters({ ...emptyFilters });
    setShowClearWarning(false);
    setClearScope("all");
    showToast("Filtros limpos. Nenhum aluno foi apagado.");
  };

  const openImportDialog = () => {
    if (importStatus?.active) {
      showToast("Aguarde a importacao atual terminar.", "error");
      return;
    }
    if (!data.schools.length) {
      showToast("Cadastre pelo menos uma escola antes de importar alunos.", "error");
      return;
    }
    importInputRef.current?.click();
  };

  const downloadCsvTemplate = () => {
    const csvContent = buildStudentCsvTemplate(data.schools);
    const blob = new Blob([`\uFEFF${csvContent}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "modelo-importacao-alunos.csv";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event) => {
    const [file] = Array.from(event.target.files || []);
    event.target.value = "";
    if (!file) return;

    try {
      if (!data.schools.length) {
        showToast("Cadastre pelo menos uma escola antes de importar alunos.", "error");
        return;
      }

      setImportStatus({ active: true, stage: "Lendo arquivo", fileName: file.name, total: 0, processed: 0, imported: 0, failed: 0, percent: 0, startedAt: Date.now(), elapsedSeconds: 0 });
      await waitForNextPaint();
      const text = await file.text();
      const rows = parseCsv(text);
      if (!rows.length) {
        showToast("O arquivo CSV esta vazio ou sem linhas de dados.", "error");
        setImportStatus(null);
        return;
      }

      setImportStatus((current) => ({ ...(current || {}), active: true, stage: "Validando linhas", total: rows.length, processed: 0, percent: 0 }));
      await waitForNextPaint();

      const payloads = [];
      const errors = [];
      let skippedDuplicates = 0;
      const existingKeys = new Set(data.students.flatMap(studentDuplicateKeys));
      const importedKeys = new Set();

      rows.forEach((row, index) => {
        const rowNumber = index + 2;
        try {
          const payload = normalizeStudentCsvRow(row, data.schools);
          const keys = studentDuplicateKeys(payload);
          const isDuplicate = keys.some((key) => existingKeys.has(key) || importedKeys.has(key));

          if (isDuplicate) {
            skippedDuplicates += 1;
            return;
          }

          keys.forEach((key) => importedKeys.add(key));
          payloads.push(payload);
        } catch (error) {
          errors.push(`Linha ${rowNumber}: ${error.message}`);
        }
      });

      if (!payloads.length) {
        const duplicateMessage = skippedDuplicates ? `${skippedDuplicates} aluno(s) duplicado(s) ignorado(s).` : "";
        showToast(errors.length ? `Nenhum registro novo foi encontrado. ${duplicateMessage} ${errors[0]}`.trim() : duplicateMessage || "Nenhum registro valido foi encontrado no arquivo.", "error");
        setImportStatus(null);
        return;
      }

      if (errors.length || skippedDuplicates) {
        const notices = [];
        if (skippedDuplicates) notices.push(`${skippedDuplicates} duplicado(s) ignorado(s)`);
        if (errors.length) notices.push(errors.slice(0, 2).join(" | "));
        showToast(`${payloads.length} aluno(s) novo(s) valido(s). ${notices.join(" | ")}`, errors.length ? "error" : "success");
      }
      setImportStatus((current) => ({ ...(current || {}), active: true, stage: "Enviando alunos", total: payloads.length, processed: 0, imported: 0, failed: 0, percent: 0 }));
      await waitForNextPaint();
      await importRecords("students", payloads, {
        onProgress: ({ total, processed, imported, failed, done }) => {
          const percent = total ? Math.round((processed / total) * 100) : 0;
          setImportStatus((current) => {
            const startedAt = current?.startedAt || Date.now();
            return {
              ...(current || {}),
              active: !done,
              stage: done ? "Importacao concluida" : "Enviando alunos",
              total,
              processed,
              imported,
              failed,
              percent,
              startedAt,
              elapsedSeconds: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
            };
          });
        },
      });
      window.setTimeout(() => setImportStatus(null), 3500);
    } catch {
      showToast("Nao foi possivel ler o arquivo CSV.", "error");
      setImportStatus(null);
    }
  };

  const selectedSchoolForClear = findById(data.schools, appliedFilters.schoolId);
  const selectedSchoolStudentCount = selectedSchoolForClear ? data.students.filter((student) => String(student.schoolId) === String(selectedSchoolForClear.id)).length : 0;
  const clearTargetCount = clearScope === "filtered" ? filteredStudents.length : clearScope === "school" ? selectedSchoolStudentCount : data.students.length;

  const clearStudents = async () => {
    if (!data.students.length) {
      showToast("Nao ha alunos cadastrados para remover.", "error");
      return;
    }
    setClearScope(hasActiveStudentFilters ? "filtered" : "all");
    setShowClearWarning(true);
  };

  const confirmClearStudents = async () => {
    let cleared = false;
    if (clearScope === "school") {
      if (!selectedSchoolForClear) {
        showToast("Selecione uma escola para limpar os alunos dela.", "error");
        return;
      }
      if (!selectedSchoolStudentCount) {
        showToast("Nao ha alunos cadastrados nesta escola.", "error");
        return;
      }
      cleared = await clearStudentsBySchool(selectedSchoolForClear.id);
    } else if (clearScope === "filtered") {
      if (!filteredStudents.length) {
        showToast("Nenhum aluno foi encontrado na lista filtrada.", "error");
        return;
      }
      cleared = await clearStudentsByIds(filteredStudents.map((student) => student.id));
    } else {
      cleared = await clearCollection("students");
    }
    if (cleared) setShowClearWarning(false);
  };

  return (
    <PageCard title="Alunos" crumb="Alunos">
      <Toolbar>
        <button className="btn success" onClick={() => go("/alunos/create")}><PlusCircle size={17} /> Novo Aluno</button>
        <button className="btn success" type="button" onClick={openImportDialog} disabled={importStatus?.active}><Upload size={17} /> {importStatus?.active ? "Importando..." : "Importar CSV"}</button>
        <button className="btn outline info" type="button" onClick={downloadCsvTemplate}><Download size={17} /> Baixar Modelo CSV</button>
        <button className="btn danger" type="button" onClick={clearStudents}><Trash2 size={17} /> Apagar alunos</button>
      </Toolbar>
      {importStatus && <CsvImportProgress status={importStatus} />}
      {showClearWarning && (
        <div className="danger-overlay" role="dialog" aria-modal="true" aria-labelledby="clear-students-title">
          <div className="danger-box">
            <div>
              <strong id="clear-students-title">Atencao ao apagar alunos</strong>
              <p>Escolha se deseja apagar todos os alunos, apenas a lista filtrada atual ou os alunos da escola selecionada.</p>
              <label className="field">
                <span>Escopo da exclusao</span>
                <select value={clearScope} onChange={(event) => setClearScope(event.target.value)}>
                  <option value="all">Todos os alunos cadastrados ({data.students.length})</option>
                  <option value="filtered" disabled={!hasActiveStudentFilters}>Apenas a lista filtrada atual ({filteredStudents.length})</option>
                  <option value="school" disabled={!selectedSchoolForClear}>Apenas escola selecionada{selectedSchoolForClear ? ": " + selectedSchoolForClear.name + " (" + selectedSchoolStudentCount + ")" : ""}</option>
                </select>
              </label>
              <p>Esta acao apagara permanentemente {clearTargetCount} aluno(s).</p>
            </div>
            <div className="danger-box-actions">
              <button className="btn outline muted-btn" type="button" onClick={() => setShowClearWarning(false)}>Cancelar</button>
              <button className="btn danger" type="button" onClick={confirmClearStudents} disabled={!clearTargetCount}><Trash2 size={17} /> Confirmar exclusao</button>
            </div>
          </div>
        </div>
      )}
      <details className="csv-guide">
        <summary>Instrucoes Importantes do CSV <span>Clique para ver o formato obrigatorio</span></summary>
        <div className="csv-guide-body">
          <p>Antes de importar, confira o modelo do arquivo. Colunas fora do padrao causam erro.</p>
          <div className="csv-example">
            <strong>Ordem das colunas</strong>
            <code>{csvColumnOrder}</code>
          </div>
          <div className="csv-rules">
            <strong>Regras</strong>
            <ul>
              <li>Somente `nome`, `escola_id`, `tipo_ensino`, `serie` e `turno` sao obrigatorios.</li>
              <li>`cpf`, `data_nascimento`, `sexo`, `telefone`, `email`, `responsavel`, `matricula` e `turma` podem ficar em branco.</li>
              <li>O campo `escola_id` deve existir no cadastro de escolas.</li>
              <li>`tipo_ensino` e `serie` devem seguir a lista do sistema.</li>
              <li>`turno` deve ser `Manha`, `Tarde`, `Noite` ou `Integral`.</li>
              <li>Se informar `sexo`, use `Masculino`, `Feminino` ou `Outro`.</li>
            </ul>
          </div>
          <div className="csv-example">
            <strong>Exemplo</strong>
            <code>{buildStudentCsvExample(data.schools)}</code>
          </div>
        </div>
      </details>
      <input ref={importInputRef} type="file" accept=".csv,text/csv" hidden onChange={handleImportFile} />
      <div className="students-filter-panel">
        <div className="students-filter-grid">
          <label className="field wide">
            <span>Buscar</span>
            <input
              value={draftFilters.search}
              onChange={(event) => setDraftFilters((current) => ({ ...current, search: event.target.value }))}
              placeholder="Buscar por nome, responsavel, matricula ou escola"
            />
          </label>
          <SelectField
            label="Escola"
            name="student-school-filter"
            options={[["", "Todas as escolas"], ...data.schools.map((school) => [school.id, school.name])]}
            value={draftFilters.schoolId}
            onChange={(event) => setDraftFilters((current) => ({ ...current, schoolId: event.target.value }))}
            compact
          />
          <SelectField
            label="Serie"
            name="student-grade-filter"
            options={gradeFilterOptions}
            value={draftFilters.grade}
            onChange={(event) => setDraftFilters((current) => ({ ...current, grade: event.target.value }))}
            compact
          />
          <SelectField
            label="Turma"
            name="student-classroom-filter"
            options={classroomFilterOptions}
            value={draftFilters.classroom}
            onChange={(event) => setDraftFilters((current) => ({ ...current, classroom: event.target.value }))}
            compact
          />
          <SelectField
            label="Turno"
            name="student-shift-filter"
            options={shiftFilterOptions}
            value={draftFilters.shift}
            onChange={(event) => setDraftFilters((current) => ({ ...current, shift: event.target.value }))}
            compact
          />
        </div>
        <div className="students-filter-actions">
          <button className="btn primary" type="button" onClick={applyFilters}><Search size={16} /> Buscar</button>
          <button className="btn outline muted-btn" type="button" onClick={clearFilters}>Limpar filtros</button>
        </div>
        <p className="students-filter-summary">
          Exibindo {filteredStudents.length} de {data.students.length} aluno(s). O botao Apagar alunos pode remover todos ou somente esta lista filtrada.
        </p>
      </div>
      <DataBlock>
        <Table
          headers={["Nome", "Responsavel", "Serie", "Turma", "Turno", "Matricula", "Escola", "Acoes"]}
          rows={filteredStudents.map((student) => [
            student.name,
            student.responsible,
            student.grade,
            student.classroom,
            student.shift,
            student.registration,
            schoolName(student.schoolId),
            <Actions noView edit={() => go(`/alunos/${student.id}/edit`)} remove={() => deleteRecord("students", student.id)} />,
          ])}
          empty="Nenhum aluno encontrado para os filtros selecionados."
        />
      </DataBlock>
    </PageCard>
  );
}

function StudentForm({ id, go }) {
  const { data, saveRecord } = useAppData();
  const student = findById(data.students, id);
  const [educationType, setEducationType] = useState(student?.educationType || "");
  const gradeOptions = [["", "Selecione"], ...(gradesByEducationType[educationType] || []).map((grade) => [grade, grade])];
  const defaultGrade = (gradesByEducationType[educationType] || []).includes(student?.grade) ? student.grade : "";
  return (
    <RecordForm title={id ? "Editar Aluno" : "Novo Aluno"} crumb="Alunos" collection="students" id={id} initial={student} go={go} back="/alunos" saveRecord={saveRecord}>
      <FormSection title="Dados Pessoais">
        <Field name="name" label="Nome Completo" wide required defaultValue={student?.name} />
        <Field name="cpf" label="CPF" defaultValue={student?.cpf} />
        <Field name="birthDate" label="Data de Nascimento" type="date" defaultValue={student?.birthDate} />
        <SelectField name="sex" label="Sexo" options={["", "Masculino", "Feminino", "Outro"]} defaultValue={student?.sex} />
        <Field name="phone" label="Telefone" defaultValue={student?.phone} />
        <Field name="email" label="E-mail" type="email" defaultValue={student?.email} />
        <Field name="responsible" label="Responsavel" defaultValue={student?.responsible} />
        <Field name="photo" label="Foto" type="file" />
      </FormSection>
      <FormSection title="Vinculo Escolar">
        <SelectField name="schoolId" label="Escola" options={[["", "Selecione"], ...data.schools.map((school) => [school.id, formatSchoolLabel(school)])]} wide required defaultValue={student?.schoolId} />
        <Field name="registration" label="Matricula" defaultValue={student?.registration} />
        <SelectField name="shift" label="Turno" options={["", "Manha", "Tarde", "Noite", "Integral"]} defaultValue={student?.shift} />
        <SelectField
          name="educationType"
          label="Tipo de Ensino"
          options={educationTypeOptions}
          defaultValue={student?.educationType}
          required
          onChange={(event) => setEducationType(event.target.value)}
        />
        <SelectField key={educationType || "empty-grade"} name="grade" label="Serie" options={gradeOptions} defaultValue={defaultGrade} required />
        <Field name="classroom" label="Turma" defaultValue={student?.classroom} />
      </FormSection>
    </RecordForm>
  );
}

function UsersPage({ go }) {
  const { data, currentUser, deleteRecord, resetUserPassword, showToast } = useAppData();
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const openResetPassword = (user) => {
    setResetTarget(user);
    setNewPassword("");
    setConfirmPassword("");
  };

  const closeResetPassword = () => {
    setResetTarget(null);
    setNewPassword("");
    setConfirmPassword("");
  };

  const submitResetPassword = async () => {
    if (!resetTarget) return;
    if (!newPassword.trim()) {
      showToast("Informe a nova senha do usuario.", "error");
      return;
    }
    if (newPassword.trim().length < 6) {
      showToast("A nova senha deve ter pelo menos 6 caracteres.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("A confirmacao da senha nao confere.", "error");
      return;
    }

    const updated = await resetUserPassword(resetTarget.id, newPassword.trim());
    if (updated) closeResetPassword();
  };

  return (
    <PageCard title="Gerenciar Usuarios" crumb="Usuarios">
      <Toolbar><button className="btn success" onClick={() => go("/usuarios/create")}><PlusCircle size={17} /> Novo Usuario</button></Toolbar>
      {currentUser?.profile === "Administrador" && resetTarget && (
        <div className="password-reset-box">
          <div className="password-reset-copy">
            <strong>Redefinir senha de {resetTarget.name}</strong>
            <p>Defina uma nova senha para este usuario. A senha anterior sera substituida imediatamente.</p>
          </div>
          <div className="password-reset-fields">
            <label className="field">
              <span>Nova Senha</span>
              <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Digite a nova senha" />
            </label>
            <label className="field">
              <span>Confirmar Nova Senha</span>
              <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repita a nova senha" />
            </label>
          </div>
          <div className="password-reset-actions">
            <button className="btn outline muted-btn" type="button" onClick={closeResetPassword}>Cancelar</button>
            <button className="btn primary" type="button" onClick={submitResetPassword}><Lock size={16} /> Salvar Nova Senha</button>
          </div>
        </div>
      )}
      <SearchBox placeholder="Buscar" />
      <DataBlock>
        <Table
          headers={["Nome", "Email", "CPF", "Telefone", "Perfil", "Acoes"]}
          rows={data.users.map((user) => [
            user.name,
            user.email,
            user.cpf || "-",
            user.phone || "-",
            user.profile,
            <Actions
              noView
              edit={() => go(`/usuarios/${user.id}/edit`)}
              remove={() => deleteRecord("users", user.id)}
              extra={currentUser?.profile === "Administrador" ? { label: "Resetar Senha", onClick: () => openResetPassword(user) } : null}
            />,
          ])}
          empty="Nenhum usuario cadastrado."
        />
      </DataBlock>
    </PageCard>
  );
}

function CsvImportProgress({ status }) {
  const percent = Math.max(0, Math.min(100, Number(status?.percent || 0)));
  const processed = Number(status?.processed || 0);
  const total = Number(status?.total || 0);
  const isDone = !status?.active;

  return (
    <div className={`csv-import-progress ${isDone ? "done" : "active"}`} role="status" aria-live="polite" aria-label="Progresso da importacao CSV">
      <div className="csv-import-progress-card">
        <div className="csv-import-progress-head">
          <div>
            <small>{status.fileName || "Arquivo CSV"}</small>
            <strong>{status.stage || "Importando CSV"}</strong>
          </div>
          <b>{percent}%</b>
        </div>
        <div className="csv-import-counter">
          <span>{processed}</span>
          <small>de {total || "..."} registros processados</small>
        </div>
        <div className="csv-import-bar"><span style={{ width: `${percent}%` }} /></div>
        <div className="csv-import-meta">
          <span>{status.imported || 0} importados</span>
          <span>{status.failed || 0} falhas</span>
          <span>{status.elapsedSeconds || 0}s decorridos</span>
        </div>
        {!isDone && <p className="csv-import-wait">Aguarde, nao feche esta tela ate finalizar.</p>}
      </div>
    </div>
  );
}

function UserForm({ id, go }) {
  const { data, saveRecord } = useAppData();
  const user = findById(data.users, id);
  const [profile, setProfile] = useState(user?.profile || "");
  const [login, setLogin] = useState(user?.login || user?.email || "");
  const isEditing = !!id;
  return (
    <RecordForm
      title={id ? "Editar Usuario" : "Novo Usuario"}
      crumb="Usuarios"
      collection="users"
      id={id}
      initial={user}
      go={go}
      back="/usuarios"
      saveRecord={saveRecord}
      normalize={(values) => ({
        ...values,
        login: String(values.login || values.email || "").trim(),
      })}
    >
      <FormSection title="Informacoes do Usuario">
        <Field name="name" label="Nome" required defaultValue={user?.name} />
        <Field name="email" label="E-mail" type="email" required defaultValue={user?.email} />
        <label className="field">
          <span>Login</span>
          <input name="login" value={login} onChange={(event) => setLogin(event.target.value)} required placeholder="Usuario para acesso ao sistema" />
        </label>
        <Field name="cpf" label="CPF" defaultValue={user?.cpf} />
        {!isEditing && <Field name="password" label="Senha Inicial" type="password" required />}
        <Field name="phone" label="Telefone" defaultValue={user?.phone} />
        <SelectField
          name="profile"
          label="Perfil"
          options={["", "Administrador", "Nutricionista", "Monitor"]}
          required
          value={profile}
          onChange={(event) => setProfile(event.target.value)}
        />
        {profile === "Nutricionista" && <Field name="crn" label="CRN" defaultValue={user?.crn} required />}
        <Field name="photo" label="Foto do Usuario (opcional)" type="file" />
        {isEditing && <p className="muted wide">Para trocar a senha deste usuario, utilize a acao `Resetar Senha` na lista de usuarios.</p>}
      </FormSection>
    </RecordForm>
  );
}

function Years({ go }) {
  const { data, deleteRecord } = useAppData();
  return (
    <SimpleList
      title="Anos Letivos"
      crumb="Anos Letivos"
      action="Novo Ano Letivo"
      onAction={() => go("/anos/create")}
      headers={["Ano", "Ativo", "Acoes"]}
      rows={data.years.map((year) => [year.year, truthy(year.active) ? "Ativo" : "Inativo", <Actions noView edit={() => go(`/anos/${year.id}/edit`)} remove={() => deleteRecord("years", year.id)} />])}
      search="Buscar ano..."
      empty="Nenhum ano letivo cadastrado."
    />
  );
}

function YearForm({ id, go }) {
  const { data, saveRecord } = useAppData();
  const year = findById(data.years, id);
  return (
    <RecordForm title={id ? "Editar Ano Letivo" : "Novo Ano Letivo"} crumb="Anos Letivos" collection="years" id={id} initial={year} go={go} back="/anos" saveRecord={saveRecord} normalize={(values) => ({ ...values, active: values.active === "true" })}>
      <FormSection title="Informacoes do Ano Letivo">
        <Field name="year" label="Ano" required defaultValue={year?.year} />
        <SelectField name="active" label="Ativo" options={[["true", "Sim"], ["false", "Nao"]]} defaultValue={String(year?.active ?? true)} />
      </FormSection>
    </RecordForm>
  );
}

function Campaigns({ go }) {
  const { data, deleteRecord, saveRecord, showToast } = useAppData();
  const blockingCampaign = getBlockingCampaign(data.campaigns);
  const closeCampaign = async (campaign) => {
    if (!campaign || isCampaignClosed(campaign)) return;
    if (!window.confirm(`Encerrar a campanha "${campaign.name}" agora?`)) return;

    await saveRecord("campaigns", {
      ...campaign,
      status: "Fechada",
      updatedAt: new Date().toISOString(),
    }, campaign.id);
  };

  return (
    <PageCard title="Campanhas" crumb="Campanhas">
      <Toolbar>
        <button
          className="btn success"
          type="button"
          disabled={!!blockingCampaign}
          onClick={() => {
            if (blockingCampaign) {
              showToast(`A campanha "${blockingCampaign.name}" ainda nao foi finalizada.`, "error");
              return;
            }
            go("/campanhas/create");
          }}
        >
          <PlusCircle size={17} /> Nova Campanha
        </button>
      </Toolbar>
      {blockingCampaign && (
        <div className="alert error">
          A campanha <strong>{blockingCampaign.name}</strong> ainda nao foi finalizada. Uma nova campanha so pode ser criada apos o encerramento da atual.
        </div>
      )}
      <SearchBox placeholder="Buscar campanha..." />
      <DataBlock>
        <Table
          headers={["Nome", "Ano Letivo", "Inicio", "Fim", "Status", "Acoes"]}
          rows={data.campaigns.map((campaign) => [
            campaign.name,
            campaign.year,
            formatDate(campaign.startDate),
            formatDate(campaign.endDate),
            getCampaignStatusLabel(campaign),
            <Actions
              noView
              edit={() => go(`/campanhas/${campaign.id}/edit`)}
              remove={() => deleteRecord("campaigns", campaign.id)}
              extra={isCampaignClosed(campaign) ? null : { label: "Encerrar", onClick: () => closeCampaign(campaign) }}
            />,
          ])}
          empty="Nenhuma campanha cadastrada."
        />
      </DataBlock>
    </PageCard>
  );
}

function CampaignForm({ id, go }) {
  const { data, saveRecord } = useAppData();
  const campaign = findById(data.campaigns, id);
  const blockingCampaign = getBlockingCampaign(data.campaigns, { id });

  if (!id && blockingCampaign) {
    return (
      <PageCard title="Nova Campanha" crumb="Campanhas">
        <div className="alert error">
          A campanha <strong>{blockingCampaign.name}</strong> ainda nao foi finalizada. Finalize a campanha atual antes de cadastrar uma nova.
        </div>
        <div className="form-actions">
          <button className="btn outline muted-btn" type="button" onClick={() => go("/campanhas")}>Voltar para Campanhas</button>
          <button className="btn primary" type="button" onClick={() => go(`/campanhas/${blockingCampaign.id}/edit`)}>Editar Campanha Atual</button>
        </div>
      </PageCard>
    );
  }

  return (
    <RecordForm title={id ? "Editar Campanha" : "Nova Campanha"} crumb="Campanhas" collection="campaigns" id={id} initial={campaign} go={go} back="/campanhas" saveRecord={saveRecord}>
      <FormSection title="Informacoes da Campanha">
        <Field name="name" label="Nome" required defaultValue={campaign?.name} />
        <SelectField name="year" label="Ano Letivo" options={[["", "-- Selecione --"], ...data.years.map((year) => [year.year, year.year])]} defaultValue={campaign?.year} required />
        <Field name="startDate" label="Data Inicio" type="date" defaultValue={campaign?.startDate} required />
        <Field name="endDate" label="Data Fim" type="date" defaultValue={campaign?.endDate} required />
        <SelectField name="status" label="Status" options={["Pendente", "Aberta", "Fechada"]} defaultValue={campaign?.status || "Pendente"} />
      </FormSection>
    </RecordForm>
  );
}

function Nutritionists({ go }) {
  const { data, deleteRecord } = useAppData();
  return (
    <PageCard title="Vinculo" crumb="Vinculo">
      <Toolbar><button className="btn success" onClick={() => go("/nutricionistas/create")}><PlusCircle size={17} /> Novo Nutricionista</button></Toolbar>
      <div className="filters two"><SearchBox placeholder="Nome, CPF, CRN ou telefone" /><SelectField label="Escola" options={["Todas as escolas", ...data.schools.map((school) => formatSchoolLabel(school))]} compact /></div>
      <div className="nutri-grid">
        {data.nutritionists.length ? data.nutritionists.map((item) => (
          <NutriCard key={item.id} item={item} edit={() => go(`/nutricionistas/${item.id}/edit`)} remove={() => deleteRecord("nutritionists", item.id)} />
        )) : <EmptyState text="Nenhum nutricionista vinculado." />}
      </div>
    </PageCard>
  );
}

function NutritionistForm({ id, go }) {
  const { data, saveRecord } = useAppData();
  const item = findById(data.nutritionists, id);
  const [selectedSchoolIds, setSelectedSchoolIds] = useState(() => item?.schoolIds || []);

  useEffect(() => {
    setSelectedSchoolIds(item?.schoolIds || []);
  }, [item?.id]);

  return (
    <RecordForm
      title={id ? "Editar Nutricionista" : "Novo Nutricionista"}
      crumb="Vinculo"
      collection="nutritionists"
      id={id}
      initial={item}
      go={go}
      back="/nutricionistas"
      saveRecord={saveRecord}
      normalize={(values) => ({
        ...values,
        name: findById(data.users, values.userId)?.name || values.name || "",
        schoolIds: Array.isArray(values.schoolIds) ? values.schoolIds : values.schoolIds ? [values.schoolIds] : [],
      })}
    >
      <FormSection title="Informacoes do Nutricionista">
        <SelectField name="userId" label="Usuario" options={[["", "Selecione..."], ...data.users.map((u) => [u.id, u.name])]} required defaultValue={item?.userId} />
        <Field name="phone" label="Telefone" defaultValue={item?.phone} />
        <Field name="crn" label="CRN" defaultValue={item?.crn} />
        <SchoolAssignmentsField
          label="Escolas"
          name="schoolIds"
          schools={data.schools}
          selectedSchoolIds={selectedSchoolIds}
          onChange={setSelectedSchoolIds}
        />
      </FormSection>
    </RecordForm>
  );
}

function Reports({ go }) {
  const cards = [
    ["Por Escolas (Estado, Cidade, Zona)", Building2, "/relatorios/escolas"],
    ["Avaliacoes (Com filtros avancados)", ClipboardList, "/relatorios/avaliacoes"],
    ["Individual (Dados completos)", GraduationCap, "/relatorios/individual"],
    ["Campanha (Graficos e estatisticas)", FileBarChart, "/relatorios/campanha"],
  ];
  return (
    <PageCard title="Relatorios Nutricionais" crumb="Admin / Relatorios" icon={<BarChart3 className="title-icon" />}>
      <div className="report-grid">{cards.map(([label, Icon, path]) => <button key={path} className="report-card" onClick={() => go(path)}><Icon size={34} /><span>{label}</span></button>)}</div>
    </PageCard>
  );
}

function ReportSchools() {
  const { data } = useAppData();
  const [filters, setFilters] = useState({
    state: "",
    city: "",
    zone: "",
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const resizeCharts = () => {
      window.requestAnimationFrame(() => {
        Object.values(ChartJS.instances || {}).forEach((chart) => chart?.resize?.());
      });
    };

    window.addEventListener("beforeprint", resizeCharts);
    window.addEventListener("afterprint", resizeCharts);
    return () => {
      window.removeEventListener("beforeprint", resizeCharts);
      window.removeEventListener("afterprint", resizeCharts);
    };
  }, []);

  const schoolReportRows = useMemo(() => {
    const grouped = new Map((data.schools || []).map((school) => [school.id, {
      schoolId: school.id,
      schoolName: school.name || "-",
      state: school.state || "",
      city: school.city || "",
      zone: school.zone || "",
      studentCount: 0,
      evaluatedStudentIds: new Set(),
      evaluationCount: 0,
      bmiValues: [],
      latestCampaign: "",
      latestEvaluationDate: "",
    }]));

    for (const student of data.students || []) {
      const current = grouped.get(student.schoolId);
      if (current) current.studentCount += 1;
    }

    for (const evaluation of (data.evaluations || []).filter(isEvaluationFinalized)) {
      const current = grouped.get(evaluation.schoolId);
      if (!current) continue;

      current.evaluationCount += 1;
      if (evaluation.studentId || evaluation.id) {
        current.evaluatedStudentIds.add(String(evaluation.studentId || evaluation.id));
      }

      const bmiValue = Number(String(evaluation?.anthropometry?.bmi || "").replace(",", "."));
      if (Number.isFinite(bmiValue) && bmiValue > 0) {
        current.bmiValues.push(bmiValue);
      }

      const latestDate = evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt || "";
      if (!current.latestEvaluationDate || new Date(latestDate) > new Date(current.latestEvaluationDate)) {
        current.latestEvaluationDate = latestDate;
        current.latestCampaign = evaluation.campaignName || current.latestCampaign || "-";
      }
    }

    return Array.from(grouped.values())
      .map((item) => ({
        ...item,
        evaluatedStudentCount: item.evaluatedStudentIds.size,
        coverageRate: item.studentCount ? item.evaluatedStudentIds.size / item.studentCount : 0,
        averageBmi: item.bmiValues.length ? (item.bmiValues.reduce((sum, value) => sum + value, 0) / item.bmiValues.length) : null,
      }))
      .sort((left, right) => left.schoolName.localeCompare(right.schoolName, "pt-BR"));
  }, [data.evaluations, data.schools, data.students]);

  const availableStates = useMemo(() => uniqueValues(schoolReportRows.map((item) => item.state)), [schoolReportRows]);
  const stateFilteredRows = useMemo(() => (
    filters.state
      ? schoolReportRows.filter((item) => item.state === filters.state)
      : schoolReportRows
  ), [filters.state, schoolReportRows]);
  const availableCities = useMemo(() => uniqueValues(stateFilteredRows.map((item) => item.city)), [stateFilteredRows]);
  const cityFilteredRows = useMemo(() => (
    filters.city
      ? stateFilteredRows.filter((item) => item.city === filters.city)
      : stateFilteredRows
  ), [filters.city, stateFilteredRows]);
  const availableZones = useMemo(() => uniqueValues(cityFilteredRows.map((item) => item.zone)), [cityFilteredRows]);

  const filteredRows = useMemo(() => cityFilteredRows.filter((item) => (
    !filters.zone || item.zone === filters.zone
  )), [cityFilteredRows, filters.zone]);

  const summary = useMemo(() => filteredRows.reduce((acc, item) => ({
    schools: acc.schools + 1,
    students: acc.students + item.studentCount,
    evaluatedStudents: acc.evaluatedStudents + item.evaluatedStudentCount,
    evaluations: acc.evaluations + item.evaluationCount,
  }), { schools: 0, students: 0, evaluatedStudents: 0, evaluations: 0 }), [filteredRows]);

  const coveragePercent = summary.students ? Math.round((summary.evaluatedStudents / summary.students) * 100) : 0;
  const pendingStudents = Math.max(summary.students - summary.evaluatedStudents, 0);
  const chartRows = useMemo(() => filteredRows.filter((item) => item.studentCount || item.evaluatedStudentCount || item.evaluationCount), [filteredRows]);
  const bmiChartRows = useMemo(() => filteredRows.filter((item) => Number.isFinite(item.averageBmi)), [filteredRows]);
  const maxStudentCount = useMemo(() => Math.max(1, ...chartRows.map((item) => item.studentCount), ...chartRows.map((item) => item.evaluatedStudentCount)), [chartRows]);
  const maxAverageBmi = useMemo(() => Math.max(1, ...bmiChartRows.map((item) => item.averageBmi || 0)), [bmiChartRows]);
  const studentPrintChunks = useMemo(() => chunkArray(chartRows, schoolReportPrintChunkSize), [chartRows]);

  const coverageChartData = useMemo(() => ({
    labels: ["Avaliados", "Nao avaliados"],
    datasets: [{
      data: [summary.evaluatedStudents, pendingStudents],
      backgroundColor: ["#72b763", "#f1c86a"],
      borderColor: ["#4f9448", "#d9a93e"],
      borderWidth: 1,
    }],
  }), [pendingStudents, summary.evaluatedStudents]);

  const studentChartData = useMemo(() => ({
    labels: chartRows.map((item) => item.schoolName),
    datasets: [
      { label: "Alunos cadastrados", data: chartRows.map((item) => item.studentCount), backgroundColor: "#72b763", borderColor: "#4f9448", borderWidth: 1, borderRadius: 8 },
      { label: "Alunos avaliados", data: chartRows.map((item) => item.evaluatedStudentCount), backgroundColor: "#f0b95d", borderColor: "#d49335", borderWidth: 1, borderRadius: 8 },
    ],
  }), [chartRows]);

  const bmiChartData = useMemo(() => ({
    labels: bmiChartRows.map((item) => item.schoolName),
    datasets: [{ label: "IMC medio", data: bmiChartRows.map((item) => Number(item.averageBmi.toFixed(2))), backgroundColor: "#68a99d", borderColor: "#4c8f84", borderWidth: 1, borderRadius: 8 }],
  }), [bmiChartRows]);

  const coverageChartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "bottom", labels: { color: "#476347", boxWidth: 12, boxHeight: 12 } },
      tooltip: { callbacks: { label: (context) => `${context.label}: ${context.parsed} aluno(s)` } },
    },
  }), []);

  const schoolChartOptions = useMemo(() => ({
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "bottom", labels: { color: "#476347", boxWidth: 12, boxHeight: 12 } },
      tooltip: { callbacks: { label: (context) => `${context.dataset.label}: ${context.parsed.x}` } },
    },
    scales: {
      x: { beginAtZero: true, ticks: { precision: 0, color: "#6f8268" }, grid: { color: "rgba(111,143,98,.12)" } },
      y: { ticks: { color: "#4d654b", font: { size: 11 } }, grid: { display: false } },
    },
  }), []);

  const bmiChartOptions = useMemo(() => ({
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (context) => `IMC medio: ${Number(context.parsed.x || 0).toFixed(2)}` } },
    },
    scales: {
      x: { beginAtZero: true, ticks: { color: "#6f8268" }, grid: { color: "rgba(111,143,98,.12)" } },
      y: { ticks: { color: "#4d654b", font: { size: 11 } }, grid: { display: false } },
    },
  }), []);

  const updateFilter = (field, value) => {
    setFilters((current) => {
      if (field === "state") return { state: value, city: "", zone: "" };
      if (field === "city") return { ...current, city: value, zone: "" };
      return { ...current, [field]: value };
    });
  };

  const resetFilters = () => {
    setFilters({ state: "", city: "", zone: "" });
  };

  return (
    <PageCard title="Relatorio por Escola (IMC)" crumb="Relatorios" icon={<ClipboardList className="title-icon" />} className="report-page">
      <div className="report-filter">
        <SelectField label="Estado" value={filters.state} onChange={(event) => updateFilter("state", event.target.value)} options={[["", "Todos os estados"], ...availableStates.map((value) => [value, value])]} />
        <SelectField label="Cidade" value={filters.city} onChange={(event) => updateFilter("city", event.target.value)} options={[["", "Todas as cidades"], ...availableCities.map((value) => [value, value])]} />
        <SelectField label="Zona" value={filters.zone} onChange={(event) => updateFilter("zone", event.target.value)} options={[["", "Todas as zonas"], ...availableZones.map((value) => [value, value])]} />
        <div className="button-row">
          <button className="btn outline danger-text" type="button" onClick={() => window.print()}>PDF</button>
          <button className="btn outline success-text" type="button" onClick={() => window.print()}>Imprimir</button>
          <button className="btn outline primary-text" type="button" onClick={resetFilters}>Limpar</button>
        </div>
      </div>

      <div className="school-report-summary">
        <div className="report-metric">
          <span>Escolas no filtro</span>
          <strong>{summary.schools}</strong>
        </div>
        <div className="report-metric">
          <span>Alunos cadastrados</span>
          <strong>{summary.students}</strong>
        </div>
        <div className="report-metric">
          <span>Alunos avaliados</span>
          <strong>{summary.evaluatedStudents}</strong>
        </div>
        <div className="report-metric">
          <span>Cobertura</span>
          <strong>{coveragePercent}%</strong>
        </div>
      </div>

      <div className="school-report-charts">
        <Panel title="Cobertura das Avaliacoes">
          {summary.students ? (
            <div className="chart-box school-report-chart pie-chart">
              <Pie data={coverageChartData} options={coverageChartOptions} />
            </div>
          ) : <EmptyState text="Nenhum aluno encontrado para os filtros selecionados." />}
        </Panel>
        <Panel title="Cadastrados x Avaliados por Escola">
          {chartRows.length ? <div className="chart-box school-report-chart"><Bar data={studentChartData} options={schoolChartOptions} /></div> : <EmptyState text="Nenhum aluno encontrado para os filtros selecionados." />}
        </Panel>
        <Panel title="IMC Medio por Escola">
          {bmiChartRows.length ? <div className="chart-box school-report-chart compact-chart"><Bar data={bmiChartData} options={bmiChartOptions} /></div> : <EmptyState text="Nenhum IMC encontrado para os filtros selecionados." />}
        </Panel>
      </div>

      <section className="school-report-print-charts">
        <div className="print-chart-card coverage-card">
          <h2>Cobertura das Avaliacoes</h2>
          <div className="print-coverage-layout">
            <div className="print-pie" style={{ "--coverage-deg": `${coveragePercent * 3.6}deg` }} aria-hidden="true" />
            <div className="print-chart-legend">
              <span><i className="legend-green" /> Avaliados: {summary.evaluatedStudents}</span>
              <span><i className="legend-yellow" /> Nao avaliados: {pendingStudents}</span>
              <strong>{coveragePercent}% de cobertura</strong>
            </div>
          </div>
        </div>

        {studentPrintChunks.map((rows, chunkIndex) => (
          <div className="print-chart-card" key={`students-print-${chunkIndex}`}>
            <h2>Cadastrados x Avaliados por Escola{chunkIndex ? ` - continuacao ${chunkIndex + 1}` : ""}</h2>
            <div className="print-bar-list">
              {rows.map((item) => (
                <div className="print-bar-row" key={`students-${item.schoolId}`}>
                  <span className="print-bar-label">{item.schoolName}</span>
                  <div className="print-bar-stack">
                    <div className="print-track">
                      <div className="print-bar registered" style={{ width: `${Math.max((item.studentCount / maxStudentCount) * 100, item.studentCount ? 2 : 0)}%` }} />
                    </div>
                    <div className="print-track">
                      <div className="print-bar evaluated" style={{ width: `${Math.max((item.evaluatedStudentCount / maxStudentCount) * 100, item.evaluatedStudentCount ? 2 : 0)}%` }} />
                    </div>
                  </div>
                  <span className="print-bar-values">{item.studentCount} / {item.evaluatedStudentCount}</span>
                </div>
              ))}
            </div>
            {chunkIndex === 0 && (
              <div className="print-chart-legend horizontal">
                <span><i className="legend-green" /> Cadastrados</span>
                <span><i className="legend-yellow" /> Avaliados</span>
              </div>
            )}
          </div>
        ))}

        <div className="print-chart-card">
          <h2>IMC Medio por Escola</h2>
          <div className="print-bar-list">
            {bmiChartRows.map((item) => (
              <div className="print-bar-row" key={`bmi-${item.schoolId}`}>
                <span className="print-bar-label">{item.schoolName}</span>
                <div className="print-track">
                  <div className="print-bar bmi" style={{ width: `${Math.max(((item.averageBmi || 0) / maxAverageBmi) * 100, 2)}%` }} />
                </div>
                <span className="print-bar-values">{item.averageBmi.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {filteredRows.length ? (
        <>
          <section className="school-report-print-schools">
            <h2>Escolas</h2>
            <ul>
              {filteredRows.map((item) => <li key={item.schoolId}>{item.schoolName}</li>)}
            </ul>
          </section>
          <div className="school-report-table">
            <DataBlock>
              <Table
                headers={["Escola", "Cadastrados", "Avaliados", "Cobertura", "Avaliacoes", "IMC Medio", "Ultima Campanha", "Ultima Avaliacao"]}
                rows={filteredRows.map((item) => [
                  item.schoolName,
                  item.studentCount,
                  item.evaluatedStudentCount,
                  `${Math.round(item.coverageRate * 100)}%`,
                  item.evaluationCount,
                  Number.isFinite(item.averageBmi) ? item.averageBmi.toFixed(2) : "-",
                  item.latestCampaign || "-",
                  formatDateTime(item.latestEvaluationDate) || "-",
                ])}
                empty="Nenhuma escola encontrada para os filtros selecionados."
              />
            </DataBlock>
          </div>
        </>
      ) : (
        <div className="alert warning-light">Nenhuma escola encontrada para os filtros selecionados.</div>
      )}
      <ReportCompanyFooter />
    </PageCard>
  );
}

function ReportEvaluations() {
  const { data, showToast } = useAppData();
  const [filters, setFilters] = useState({
    reportType: "Simples",
    schoolId: "",
    classroom: "",
    grade: "",
    sex: "",
    minBmi: "",
    maxBmi: "",
    startDate: "",
    endDate: "",
  });

  const evaluationRows = useMemo(() => (data.evaluations || []).filter(isEvaluationFinalized).map((evaluation) => {
    const student = findById(data.students || [], evaluation.studentId);
    const school = findById(data.schools || [], evaluation.schoolId || student?.schoolId);
    const evaluatedAt = evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt || "";
    const anthropometryResult = evaluateAnthropometricStatus({
      weight: evaluation?.anthropometry?.weight,
      height: evaluation?.anthropometry?.height,
      birthDate: student?.birthDate,
      sex: evaluation.sex || student?.sex,
      evaluationDate: evaluatedAt,
      schoolId: school?.id || evaluation.schoolId,
      schoolName: evaluation.schoolName || school?.name,
      grade: evaluation.studentGrade || student?.grade,
      classroom: evaluation.studentClassroom || student?.classroom,
    });
    const bmiValue = Number(String(evaluation?.anthropometry?.bmi || evaluation?.bmi || anthropometryResult.bmi || "").replace(",", "."));

    return {
      evaluation,
      student,
      school,
      studentName: evaluation.studentName || student?.name || "-",
      registration: student?.registration || evaluation.registration || "-",
      responsible: student?.responsible || "-",
      schoolId: school?.id || evaluation.schoolId || "",
      schoolName: evaluation.schoolName || school?.name || "-",
      classroom: evaluation.studentClassroom || student?.classroom || "",
      grade: evaluation.studentGrade || student?.grade || "",
      shift: evaluation.studentShift || student?.shift || "",
      sex: evaluation.sex || student?.sex || "",
      campaignName: evaluation.campaignName || findCampaignForEvaluation(data.campaigns || [], evaluation)?.name || "-",
      nutritionistName: evaluation.nutritionistName || "-",
      classification: evaluation.nutritionalClassification || evaluation.classification || anthropometryResult.classificationLabel || "Nao informada",
      bmiValue: Number.isFinite(bmiValue) ? bmiValue : null,
      evaluatedAt,
      evaluationDate: String(evaluatedAt || "").slice(0, 10),
    };
  }), [data.campaigns, data.evaluations, data.schools, data.students]);

  const schoolOptions = useMemo(() => [["", "Todas as escolas"], ...(data.schools || []).map((school) => [school.id, school.name])], [data.schools]);
  const classroomOptions = useMemo(() => [["", "Todas as turmas"], ...uniqueValues(evaluationRows.filter((item) => !filters.schoolId || String(item.schoolId) === String(filters.schoolId)).map((item) => item.classroom)).map((value) => [value, value])], [evaluationRows, filters.schoolId]);
  const gradeOptions = useMemo(() => [["", "Todas as series"], ...uniqueValues(evaluationRows.filter((item) => !filters.schoolId || String(item.schoolId) === String(filters.schoolId)).map((item) => item.grade)).map((value) => [value, value])], [evaluationRows, filters.schoolId]);
  const sexOptions = useMemo(() => [["", "Todos"], ...uniqueValues(evaluationRows.map((item) => item.sex)).map((value) => [value, value])], [evaluationRows]);

  const updateFilter = (field, value) => {
    setFilters((current) => {
      if (field === "schoolId") return { ...current, schoolId: value, classroom: "", grade: "" };
      return { ...current, [field]: value };
    });
  };

  const clearFilters = () => {
    setFilters({ reportType: "Simples", schoolId: "", classroom: "", grade: "", sex: "", minBmi: "", maxBmi: "", startDate: "", endDate: "" });
  };

  const filteredRows = useMemo(() => evaluationRows.filter((item) => {
    if (filters.schoolId && String(item.schoolId) !== String(filters.schoolId)) return false;
    if (filters.classroom && item.classroom !== filters.classroom) return false;
    if (filters.grade && item.grade !== filters.grade) return false;
    if (filters.sex && item.sex !== filters.sex) return false;
    if (filters.minBmi && (!Number.isFinite(item.bmiValue) || item.bmiValue < Number(filters.minBmi))) return false;
    if (filters.maxBmi && (!Number.isFinite(item.bmiValue) || item.bmiValue > Number(filters.maxBmi))) return false;
    if (filters.startDate && (!item.evaluationDate || item.evaluationDate < filters.startDate)) return false;
    if (filters.endDate && (!item.evaluationDate || item.evaluationDate > filters.endDate)) return false;
    return true;
  }), [evaluationRows, filters]);

  const summary = useMemo(() => {
    const students = new Set(filteredRows.map((item) => String(item.evaluation.studentId || item.student?.id || item.evaluation.id)).filter(Boolean));
    const schools = new Set(filteredRows.map((item) => String(item.schoolId || item.schoolName)).filter(Boolean));
    const bmiValues = filteredRows.map((item) => item.bmiValue).filter(Number.isFinite);
    return {
      evaluations: filteredRows.length,
      students: students.size,
      schools: schools.size,
      averageBmi: bmiValues.length ? bmiValues.reduce((sum, value) => sum + value, 0) / bmiValues.length : null,
    };
  }, [filteredRows]);

  const rowsByClassification = useMemo(() => Object.entries(filteredRows.reduce((acc, item) => {
    const label = item.classification || "Nao informada";
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {})).sort((left, right) => right[1] - left[1]), [filteredRows]);

  const simpleRows = useMemo(() => filteredRows.map((item) => [
    item.studentName,
    item.schoolName,
    item.grade || "-",
    item.classroom || "-",
    Number.isFinite(item.bmiValue) ? item.bmiValue.toFixed(2) : "-",
    item.classification,
    formatDateTime(item.evaluatedAt),
  ]), [filteredRows]);

  const analyticRows = useMemo(() => filteredRows.map((item) => [
    item.studentName,
    item.registration,
    item.responsible,
    item.schoolName,
    item.grade || "-",
    item.classroom || "-",
    item.shift || "-",
    item.sex || "-",
    item.campaignName,
    Number.isFinite(item.bmiValue) ? item.bmiValue.toFixed(2) : "-",
    item.classification,
    item.nutritionistName,
    formatDateTime(item.evaluatedAt),
  ]), [filteredRows]);

  const reportHeaders = filters.reportType === "Analitico"
    ? ["Aluno", "Matricula", "Responsavel", "Escola", "Serie", "Turma", "Turno", "Sexo", "Campanha", "IMC", "Classificacao", "Nutricionista", "Data"]
    : ["Aluno", "Escola", "Serie", "Turma", "IMC", "Classificacao", "Data"];
  const reportRows = filters.reportType === "Analitico" ? analyticRows : simpleRows;

  const exportCsv = () => {
    if (!filteredRows.length) {
      showToast("Nenhuma avaliacao encontrada para exportar.", "error");
      return;
    }
    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [reportHeaders, ...reportRows].map((row) => row.map(escapeCsv).join(";")).join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `relatorio-avaliacoes-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <PageCard title="Relatorio de Avaliacoes por Aluno" crumb="Relatorios" icon={<ClipboardList className="title-icon" />} className="report-page">
      <div className="report-filter">
        <SelectField label="Tipo de Relatorio" value={filters.reportType} onChange={(event) => updateFilter("reportType", event.target.value)} options={["Simples", "Analitico"]} />
        <SelectField label="Escola" value={filters.schoolId} onChange={(event) => updateFilter("schoolId", event.target.value)} options={schoolOptions} />
        <SelectField label="Turma" value={filters.classroom} onChange={(event) => updateFilter("classroom", event.target.value)} options={classroomOptions} />
        <SelectField label="Serie" value={filters.grade} onChange={(event) => updateFilter("grade", event.target.value)} options={gradeOptions} />
        <SelectField label="Sexo" value={filters.sex} onChange={(event) => updateFilter("sex", event.target.value)} options={sexOptions} />
        <label className="field">
          <span>IMC minimo</span>
          <input type="number" min="0" step="0.01" value={filters.minBmi} onChange={(event) => updateFilter("minBmi", event.target.value)} placeholder="Todos" />
        </label>
        <label className="field">
          <span>IMC maximo</span>
          <input type="number" min="0" step="0.01" value={filters.maxBmi} onChange={(event) => updateFilter("maxBmi", event.target.value)} placeholder="Todos" />
        </label>
        <label className="field">
          <span>Data Inicio</span>
          <input type="date" value={filters.startDate} onChange={(event) => updateFilter("startDate", event.target.value)} />
        </label>
        <label className="field">
          <span>Data Fim</span>
          <input type="date" value={filters.endDate} onChange={(event) => updateFilter("endDate", event.target.value)} />
        </label>
        <div className="button-row">
          <button className="btn outline primary-text" type="button"><Search size={16} /> Filtrar</button>
          <button className="btn outline danger-text" type="button" onClick={() => window.print()}>PDF</button>
          <button className="btn outline success-text" type="button" onClick={exportCsv}>CSV</button>
          <button className="btn outline muted-btn" type="button" onClick={clearFilters}>Limpar</button>
        </div>
      </div>

      {filteredRows.length ? (
        <>
          <div className="school-report-summary">
            <div className="report-metric"><span>Avaliacoes</span><strong>{summary.evaluations}</strong></div>
            <div className="report-metric"><span>Alunos</span><strong>{summary.students}</strong></div>
            <div className="report-metric"><span>Escolas</span><strong>{summary.schools}</strong></div>
            <div className="report-metric"><span>IMC Medio</span><strong>{Number.isFinite(summary.averageBmi) ? summary.averageBmi.toFixed(2) : "-"}</strong></div>
          </div>
          <Panel title="Classificacao Nutricional">
            <Table headers={["Classificacao", "Total"]} rows={rowsByClassification.map(([label, total]) => [label, total])} empty="Nenhuma classificacao encontrada." />
          </Panel>
          <DataBlock>
            <Table headers={reportHeaders} rows={reportRows} empty="Nenhuma avaliacao encontrada com os criterios selecionados." />
          </DataBlock>
        </>
      ) : (
        <div className="alert warning-light">Nenhuma avaliacao encontrada com os criterios selecionados.</div>
      )}
      <ReportCompanyFooter />
    </PageCard>
  );
}

function ReportIndividual({ go }) {
  const { data } = useAppData();
  const [filters, setFilters] = useState({
    school: "",
    campaign: "",
    shift: "",
    grade: "",
    classroom: "",
    sex: "",
    student: "",
    startDate: "",
    endDate: "",
  });

  const evaluationRows = useMemo(() => (data.evaluations || []).filter(isEvaluationFinalized).map((evaluation) => {
    const student = findById(data.students, evaluation.studentId);
    const school = findById(data.schools, evaluation.schoolId);
    return {
      evaluation,
      student,
      school,
      schoolName: evaluation.schoolName || school?.name || "-",
      campaignName: evaluation.campaignName || findCampaignForEvaluation(data.campaigns, evaluation)?.name || "-",
      shift: evaluation.studentShift || student?.shift || "",
      grade: evaluation.studentGrade || student?.grade || "",
      classroom: evaluation.studentClassroom || student?.classroom || "",
      sex: evaluation.sex || student?.sex || "",
      studentName: evaluation.studentName || student?.name || "-",
      evaluatedAt: evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt || "",
    };
  }), [data.campaigns, data.evaluations, data.schools, data.students]);

  const schoolOptions = useMemo(() => [["", "Todas as escolas"], ...uniqueValues(evaluationRows.map((item) => item.schoolName)).map((value) => [value, value])], [evaluationRows]);
  const campaignOptions = useMemo(() => [["", "Todas as campanhas"], ...uniqueValues(evaluationRows.map((item) => item.campaignName)).map((value) => [value, value])], [evaluationRows]);
  const shiftOptions = useMemo(() => [["", "Todos os turnos"], ...uniqueValues(evaluationRows.map((item) => item.shift)).map((value) => [value, value])], [evaluationRows]);
  const gradeOptions = useMemo(() => [["", "Todas as series"], ...uniqueValues(evaluationRows.map((item) => item.grade)).map((value) => [value, value])], [evaluationRows]);
  const classroomOptions = useMemo(() => [["", "Todas as turmas"], ...uniqueValues(evaluationRows.map((item) => item.classroom)).map((value) => [value, value])], [evaluationRows]);
  const sexOptions = useMemo(() => [["", "Todos os sexos"], ...uniqueValues(evaluationRows.map((item) => item.sex)).map((value) => [value, value])], [evaluationRows]);
  const studentOptions = useMemo(() => [["", "Todos os alunos"], ...uniqueValues(evaluationRows.map((item) => item.studentName)).map((value) => [value, value])], [evaluationRows]);

  const filteredRows = useMemo(() => evaluationRows.filter((item) => {
    const evaluationDate = String(item.evaluatedAt || "").slice(0, 10);
    if (filters.school && item.schoolName !== filters.school) return false;
    if (filters.campaign && item.campaignName !== filters.campaign) return false;
    if (filters.shift && item.shift !== filters.shift) return false;
    if (filters.grade && item.grade !== filters.grade) return false;
    if (filters.classroom && item.classroom !== filters.classroom) return false;
    if (filters.sex && item.sex !== filters.sex) return false;
    if (filters.student && item.studentName !== filters.student) return false;
    if (filters.startDate && (!evaluationDate || evaluationDate < filters.startDate)) return false;
    if (filters.endDate && (!evaluationDate || evaluationDate > filters.endDate)) return false;
    return true;
  }), [evaluationRows, filters]);

  const updateFilter = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }));
  };

  const clearFilters = () => {
    setFilters({
      school: "",
      campaign: "",
      shift: "",
      grade: "",
      classroom: "",
      sex: "",
      student: "",
      startDate: "",
      endDate: "",
    });
  };

  return (
    <PageCard title="Relatorio Nutricional Individual" crumb="Admin / Relatorios" icon={<ClipboardList className="title-icon" />} className="report-page">
      <div className="report-filter">
        <SelectField label="Escola" value={filters.school} onChange={(event) => updateFilter("school", event.target.value)} options={schoolOptions} />
        <SelectField label="Campanha" value={filters.campaign} onChange={(event) => updateFilter("campaign", event.target.value)} options={campaignOptions} />
        <SelectField label="Turno" value={filters.shift} onChange={(event) => updateFilter("shift", event.target.value)} options={shiftOptions} />
        <SelectField label="Serie" value={filters.grade} onChange={(event) => updateFilter("grade", event.target.value)} options={gradeOptions} />
        <SelectField label="Turma" value={filters.classroom} onChange={(event) => updateFilter("classroom", event.target.value)} options={classroomOptions} />
        <SelectField label="Sexo" value={filters.sex} onChange={(event) => updateFilter("sex", event.target.value)} options={sexOptions} />
        <label className="field">
          <span>Data Inicio</span>
          <input type="date" value={filters.startDate} onChange={(event) => updateFilter("startDate", event.target.value)} />
        </label>
        <label className="field">
          <span>Data Fim</span>
          <input type="date" value={filters.endDate} onChange={(event) => updateFilter("endDate", event.target.value)} />
        </label>
        <SelectField label="Aluno" value={filters.student} onChange={(event) => updateFilter("student", event.target.value)} options={studentOptions} />
        <div className="button-row">
          <button className="btn outline primary-text" type="button" onClick={clearFilters}>Limpar</button>
          <button className="btn outline success-text" type="button" onClick={() => window.print()}>Imprimir</button>
        </div>
      </div>
      <DataBlock>
        <Table
          headers={["Aluno", "Escola", "Campanha", "Serie", "Turno", "Data", "Acoes"]}
          rows={filteredRows.map((item) => [
            item.studentName,
            item.schoolName,
            item.campaignName,
            item.grade || "-",
            item.shift || "-",
            formatDateTime(item.evaluatedAt),
            <div className="actions">
              <button className="mini info" type="button" onClick={() => go(`/relatorios/individual/${item.evaluation.id}`)}>Ver Relatorio</button>
            </div>,
          ])}
          empty="Nenhuma avaliacao encontrada com os criterios selecionados."
        />
      </DataBlock>
      <ReportCompanyFooter />
    </PageCard>
  );
}

function ReportCampaign() {
  const { data } = useAppData();
  const [filters, setFilters] = useState({
    state: "",
    city: "",
    zone: "",
    schoolId: "",
    campaignId: "",
    startDate: "",
    endDate: "",
  });

  useEffect(() => {
    if (!data.campaigns?.length) return;
    setFilters((current) => {
      if (current.campaignId || current.startDate || current.endDate) return current;
      const defaultCampaign = getActiveCampaign(data.campaigns) || getLatestCampaign(data.campaigns);
      if (!defaultCampaign) return current;
      return {
        ...current,
        campaignId: defaultCampaign.id,
        startDate: defaultCampaign.startDate || "",
        endDate: defaultCampaign.endDate || "",
      };
    });
  }, [data.campaigns]);

  const selectedCampaign = useMemo(() => findById(data.campaigns || [], filters.campaignId), [data.campaigns, filters.campaignId]);
  const filteredSchoolsForOptions = useMemo(() => (data.schools || []).filter((school) => {
    if (filters.state && school.state !== filters.state) return false;
    if (filters.city && school.city !== filters.city) return false;
    if (filters.zone && school.zone !== filters.zone) return false;
    return true;
  }), [data.schools, filters.city, filters.state, filters.zone]);

  const stateOptions = useMemo(() => [["", "Todos os estados"], ...uniqueValues((data.schools || []).map((school) => school.state)).map((value) => [value, value])], [data.schools]);
  const cityOptions = useMemo(() => [["", "Todas as cidades"], ...uniqueValues((data.schools || []).filter((school) => !filters.state || school.state === filters.state).map((school) => school.city)).map((value) => [value, value])], [data.schools, filters.state]);
  const zoneOptions = useMemo(() => [["", "Todas as zonas"], ...uniqueValues((data.schools || []).filter((school) => (!filters.state || school.state === filters.state) && (!filters.city || school.city === filters.city)).map((school) => school.zone)).map((value) => [value, value])], [data.schools, filters.city, filters.state]);
  const schoolOptions = useMemo(() => [["", "Todas as escolas"], ...filteredSchoolsForOptions.map((school) => [school.id, school.name])], [filteredSchoolsForOptions]);
  const campaignOptions = useMemo(() => [["", "Todas as campanhas"], ...(data.campaigns || []).map((campaign) => [campaign.id, campaign.name])], [data.campaigns]);

  const updateFilter = (field, value) => {
    setFilters((current) => {
      if (field === "state") return { ...current, state: value, city: "", zone: "", schoolId: "" };
      if (field === "city") return { ...current, city: value, zone: "", schoolId: "" };
      if (field === "zone") return { ...current, zone: value, schoolId: "" };
      if (field === "campaignId") {
        const nextCampaign = findById(data.campaigns || [], value);
        return {
          ...current,
          campaignId: value,
          startDate: nextCampaign?.startDate || "",
          endDate: nextCampaign?.endDate || "",
        };
      }
      return { ...current, [field]: value };
    });
  };

  const clearFilters = () => {
    setFilters({ state: "", city: "", zone: "", schoolId: "", campaignId: "", startDate: "", endDate: "" });
  };

  const evaluationRows = useMemo(() => (data.evaluations || []).filter(isEvaluationFinalized).map((evaluation) => {
    const student = findById(data.students || [], evaluation.studentId);
    const school = findById(data.schools || [], evaluation.schoolId || student?.schoolId);
    const campaign = findCampaignForEvaluation(data.campaigns || [], evaluation);
    const evaluatedAt = evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt || "";
    const anthropometryResult = evaluateAnthropometricStatus({
      weight: evaluation?.anthropometry?.weight,
      height: evaluation?.anthropometry?.height,
      birthDate: student?.birthDate,
      sex: evaluation.sex || student?.sex,
      evaluationDate: evaluatedAt,
      schoolId: school?.id || evaluation.schoolId,
      schoolName: evaluation.schoolName || school?.name,
      grade: evaluation.studentGrade || student?.grade,
      classroom: evaluation.studentClassroom || student?.classroom,
    });
    const bmiValue = Number(String(evaluation?.anthropometry?.bmi || evaluation?.bmi || anthropometryResult.bmi || "").replace(",", "."));
    const classification = evaluation.nutritionalClassification || evaluation.classification || anthropometryResult.classificationLabel || "Nao informada";
    const selectedCampaignIdentityMatch = selectedCampaign && (
      String(evaluation.campaignId || "") === String(selectedCampaign.id) ||
      normalizeCsvKey(evaluation.campaignName) === normalizeCsvKey(selectedCampaign.name)
    );

    return {
      evaluation,
      student,
      school,
      schoolId: school?.id || evaluation.schoolId || "",
      schoolName: evaluation.schoolName || school?.name || "-",
      state: school?.state || "",
      city: school?.city || "",
      zone: school?.zone || "",
      campaign,
      campaignName: evaluation.campaignName || campaign?.name || "-",
      selectedCampaignIdentityMatch,
      studentName: evaluation.studentName || student?.name || "-",
      grade: evaluation.studentGrade || student?.grade || "",
      shift: evaluation.studentShift || student?.shift || "",
      classification,
      bmiValue: Number.isFinite(bmiValue) ? bmiValue : null,
      evaluatedAt,
      evaluationDate: String(evaluatedAt || "").slice(0, 10),
    };
  }), [data.campaigns, data.evaluations, data.schools, data.students, selectedCampaign]);

  const filteredRows = useMemo(() => {
    const dateFilterIsCampaignPeriod = selectedCampaign && filters.startDate === (selectedCampaign.startDate || "") && filters.endDate === (selectedCampaign.endDate || "");

    return evaluationRows.filter((item) => {
      if (filters.state && item.state !== filters.state) return false;
      if (filters.city && item.city !== filters.city) return false;
      if (filters.zone && item.zone !== filters.zone) return false;
      if (filters.schoolId && String(item.schoolId) !== String(filters.schoolId)) return false;
      if (selectedCampaign && !item.selectedCampaignIdentityMatch && (
        item.evaluation.campaignId || item.evaluation.campaignName || !isEvaluationInCampaign(item.evaluation, selectedCampaign)
      )) return false;

      const shouldApplyDateFilter = !dateFilterIsCampaignPeriod || !item.selectedCampaignIdentityMatch;
      if (shouldApplyDateFilter && filters.startDate && (!item.evaluationDate || item.evaluationDate < filters.startDate)) return false;
      if (shouldApplyDateFilter && filters.endDate && (!item.evaluationDate || item.evaluationDate > filters.endDate)) return false;
      return true;
    });
  }, [evaluationRows, filters.city, filters.endDate, filters.schoolId, filters.startDate, filters.state, filters.zone, selectedCampaign]);

  const schoolScopeIds = useMemo(() => new Set((data.schools || []).filter((school) => {
    if (filters.state && school.state !== filters.state) return false;
    if (filters.city && school.city !== filters.city) return false;
    if (filters.zone && school.zone !== filters.zone) return false;
    if (filters.schoolId && String(school.id) !== String(filters.schoolId)) return false;
    return true;
  }).map((school) => String(school.id))), [data.schools, filters.city, filters.schoolId, filters.state, filters.zone]);

  const summary = useMemo(() => {
    const evaluatedStudentIds = new Set(filteredRows.map((item) => String(item.evaluation.studentId || item.student?.id || item.evaluation.id)).filter(Boolean));
    const studentsInScope = (data.students || []).filter((student) => !schoolScopeIds.size || schoolScopeIds.has(String(student.schoolId)));
    const bmiValues = filteredRows.map((item) => item.bmiValue).filter(Number.isFinite);
    return {
      schools: new Set(filteredRows.map((item) => item.schoolId).filter(Boolean)).size || schoolScopeIds.size,
      students: studentsInScope.length,
      evaluatedStudents: evaluatedStudentIds.size,
      evaluations: filteredRows.length,
      averageBmi: bmiValues.length ? bmiValues.reduce((sum, value) => sum + value, 0) / bmiValues.length : null,
    };
  }, [data.students, filteredRows, schoolScopeIds]);

  const coveragePercent = summary.students ? Math.round((summary.evaluatedStudents / summary.students) * 100) : 0;

  const rowsBySchool = useMemo(() => {
    const grouped = new Map();
    filteredRows.forEach((item) => {
      const key = item.schoolId || item.schoolName;
      const current = grouped.get(key) || { schoolName: item.schoolName, evaluations: 0, students: new Set(), bmiValues: [] };
      current.evaluations += 1;
      if (item.evaluation.studentId || item.student?.id) current.students.add(String(item.evaluation.studentId || item.student.id));
      if (Number.isFinite(item.bmiValue)) current.bmiValues.push(item.bmiValue);
      grouped.set(key, current);
    });
    return Array.from(grouped.values()).map((item) => ({
      ...item,
      evaluatedStudents: item.students.size,
      averageBmi: item.bmiValues.length ? item.bmiValues.reduce((sum, value) => sum + value, 0) / item.bmiValues.length : null,
    })).sort((left, right) => right.evaluations - left.evaluations || left.schoolName.localeCompare(right.schoolName, "pt-BR"));
  }, [filteredRows]);

  const rowsByClassification = useMemo(() => Object.entries(filteredRows.reduce((acc, item) => {
    const label = item.classification || "Nao informada";
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {})).sort((left, right) => right[1] - left[1]), [filteredRows]);

  const rowsByGrade = useMemo(() => Object.entries(filteredRows.reduce((acc, item) => {
    const label = item.grade || "Nao informada";
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {})).sort((left, right) => left[0].localeCompare(right[0], "pt-BR", { numeric: true })), [filteredRows]);

  const studentRows = useMemo(() => [...filteredRows]
    .sort((left, right) => left.schoolName.localeCompare(right.schoolName, "pt-BR")
      || left.studentName.localeCompare(right.studentName, "pt-BR")
      || String(right.evaluatedAt || "").localeCompare(String(left.evaluatedAt || ""))), [filteredRows]);

  const reportScope = [
    ["Estado", filters.state || "Todos"],
    ["Cidade", filters.city || "Todas"],
    ["Zona", filters.zone || "Todas"],
    ["Escola", findById(data.schools || [], filters.schoolId)?.name || "Todas"],
    ["Campanha", selectedCampaign?.name || "Todas"],
    ["Período", `${formatDate(filters.startDate) || "Início livre"} a ${formatDate(filters.endDate) || "Fim livre"}`],
  ];

  return (
    <PageCard title="Resumo de Campanha Nutricional" crumb="Relatorios" icon={<ClipboardList className="title-icon" />} className="report-page campaign-report-page">
      <div className="report-filter">
        <SelectField label="Estado" value={filters.state} onChange={(event) => updateFilter("state", event.target.value)} options={stateOptions} />
        <SelectField label="Cidade" value={filters.city} onChange={(event) => updateFilter("city", event.target.value)} options={cityOptions} />
        <SelectField label="Zona" value={filters.zone} onChange={(event) => updateFilter("zone", event.target.value)} options={zoneOptions} />
        <SelectField label="Escola" value={filters.schoolId} onChange={(event) => updateFilter("schoolId", event.target.value)} options={schoolOptions} />
        <SelectField label="Campanha" value={filters.campaignId} onChange={(event) => updateFilter("campaignId", event.target.value)} options={campaignOptions} />
        <label className="field">
          <span>Data Inicio</span>
          <input type="date" value={filters.startDate} onChange={(event) => updateFilter("startDate", event.target.value)} />
        </label>
        <label className="field">
          <span>Data Fim</span>
          <input type="date" value={filters.endDate} onChange={(event) => updateFilter("endDate", event.target.value)} />
        </label>
        <div className="button-row">
          <button className="btn outline primary-text" type="button"> <Search size={16} /> Filtrar</button>
          <button className="btn outline success-text" type="button" onClick={clearFilters}>Limpar</button>
          <button className="btn outline danger-text" type="button" onClick={() => window.print()}>Gerar PDF</button>
        </div>
      </div>

      <div className="campaign-print-scope" aria-label="Filtros aplicados ao relatório">
        {reportScope.map(([label, value]) => <span key={label}><strong>{label}:</strong> {value}</span>)}
      </div>

      {filteredRows.length ? (
        <>
          <div className="school-report-summary">
            <div className="report-metric"><span>Escolas avaliadas</span><strong>{summary.schools}</strong></div>
            <div className="report-metric"><span>Alunos avaliados</span><strong>{summary.evaluatedStudents}</strong></div>
            <div className="report-metric"><span>Avaliacoes</span><strong>{summary.evaluations}</strong></div>
            <div className="report-metric"><span>Cobertura</span><strong>{coveragePercent}%</strong></div>
          </div>

          <div className="grid two campaign-report-grid">
            <Panel title="Resumo por Escola">
              <Table
                headers={["Escola", "Alunos", "Avaliacoes", "IMC Medio"]}
                rows={rowsBySchool.map((item) => [item.schoolName, item.evaluatedStudents, item.evaluations, Number.isFinite(item.averageBmi) ? item.averageBmi.toFixed(2) : "-"])}
                empty="Nenhuma escola encontrada no periodo."
              />
            </Panel>
            <Panel title="Classificacao Nutricional">
              <Table
                headers={["Classificacao", "Total"]}
                rows={rowsByClassification.map(([label, total]) => [label, total])}
                empty="Nenhuma classificacao encontrada."
              />
            </Panel>
          </div>

          <div className="grid two campaign-report-grid">
            <Panel title="Avaliacoes por Serie">
              <Table
                headers={["Serie", "Avaliacoes"]}
                rows={rowsByGrade.map(([label, total]) => [label, total])}
                empty="Nenhuma serie encontrada."
              />
            </Panel>
            <Panel title="Indicadores Gerais">
              <Table
                headers={["Indicador", "Valor"]}
                rows={[
                  ["Campanha", selectedCampaign?.name || "Todas as campanhas"],
                  ["Periodo", `${formatDate(filters.startDate) || "Inicio livre"} a ${formatDate(filters.endDate) || "Fim livre"}`],
                  ["Alunos cadastrados no filtro", summary.students],
                  ["IMC medio", Number.isFinite(summary.averageBmi) ? summary.averageBmi.toFixed(2) : "-"],
                ]}
              />
            </Panel>
          </div>

          <h2 className="campaign-students-title">Avaliações dos alunos <span>({studentRows.length})</span></h2>
          <DataBlock>
            <Table
              headers={["Aluno", "Escola", "Serie", "Classificacao", "IMC", "Data"]}
              rows={studentRows.map((item) => [
                item.studentName,
                item.schoolName,
                item.grade || "-",
                item.classification || "-",
                Number.isFinite(item.bmiValue) ? item.bmiValue.toFixed(2) : "-",
                formatDateTime(item.evaluatedAt),
              ])}
              empty="Nenhuma avaliacao encontrada para gerar o resumo."
            />
          </DataBlock>
        </>
      ) : (
        <div className="alert warning-light">Nenhuma avaliacao encontrada para gerar o resumo.</div>
      )}
      <ReportCompanyFooter />
    </PageCard>
  );
}

function ReportFrame({ title, fields, actions, empty }) {
  const { data } = useAppData();
  return (
    <PageCard title={title} crumb="Relatorios" icon={<ClipboardList className="title-icon" />} className="report-page">
      <div className="report-filter">
        {fields.map((field) => field.includes("Data") ? <Field key={field} label={field} type="date" /> : <SelectField key={field} label={field} options={optionFor(field, data)} />)}
        <div className="button-row">{actions.map((label, index) => <button key={label} className={`btn ${index === 0 ? "outline primary-text" : label.includes("PDF") ? "outline danger-text" : "outline success-text"}`}>{label === "Filtrar" && <Search size={16} />}{label}</button>)}</div>
      </div>
      <div className="alert warning-light">{empty}</div>
      <ReportCompanyFooter />
    </PageCard>
  );
}

function SettingsPage() {
  const { data, saveSettings } = useAppData();
  const settings = data.settings;
  const submit = async (event) => {
    event.preventDefault();
    await saveSettings(await readSettingsForm(event.currentTarget, settings));
  };
  return (
    <PageCard title="Preferencias da Plataforma" crumb="Configuracoes">
      <form onSubmit={submit}>
        <FormSection title="Identidade e Branding">
          <Field name="systemName" label="Nome do Sistema" defaultValue={settings.systemName} />
          <Field name="logo" label="Logo do Sistema" type="file" />
          <Field name="favicon" label="Favicon" type="file" />
          <Field name="loginBackground" label="Imagem de Fundo do Login" type="file" />
          <Field name="backgroundBlur" label="Blur do Fundo (px)" type="range" defaultValue={settings.backgroundBlur || 7} />
          <Field name="backgroundBrightness" label="Brilho do Fundo" type="range" defaultValue={settings.backgroundBrightness || 30} />
        </FormSection>
        <FormSection title="Informacoes da Organizacao">
          <Field name="companyName" label="Nome da Empresa" defaultValue={settings.companyName} />
          <Field name="tradeName" label="Nome Fantasia" defaultValue={settings.tradeName} />
          <Field name="document" label="CNPJ/CPF" defaultValue={settings.document} />
          <Field name="email" label="E-mail" type="email" defaultValue={settings.email} />
          <Field name="phone" label="Telefone/WhatsApp" defaultValue={settings.phone} />
          <Field name="address" label="Endereco" wide defaultValue={settings.address} />
          <Field name="site" label="Site Oficial" defaultValue={settings.site} />
        </FormSection>
        <FormSection title="Experiencia da Plataforma">
          <SelectField name="language" label="Idioma Padrao" options={["pt-BR", "en-US"]} defaultValue={settings.language} />
          <SelectField name="timezone" label="Fuso Horario" options={["America/Sao_Paulo", "America/Manaus", "America/Cuiaba", "UTC"]} defaultValue={settings.timezone} />
          <SelectField name="maintenanceMode" label="Modo de Manutencao" options={[["false", "Desativado"], ["true", "Ativado"]]} defaultValue={String(settings.maintenanceMode)} />
          <ColorChoices defaultValue={settings.sidebarColor} />
        </FormSection>
        <FormSection title="Integracoes">
          <Field name="smtpHost" label="SMTP Host" defaultValue={settings.smtpHost} />
          <Field name="smtpPort" label="SMTP Port" defaultValue={settings.smtpPort} />
          <Field name="smtpUser" label="SMTP User" defaultValue={settings.smtpUser} />
          <Field name="smtpPassword" label="SMTP Password" type="password" defaultValue={settings.smtpPassword} />
          <Field name="googleMapsApi" label="API Google Maps" defaultValue={settings.googleMapsApi} />
          <Field name="aiApi" label="API IA" defaultValue={settings.aiApi} />
        </FormSection>
        <FormSection title="Mensagem de Boas-vindas">
          <SelectField name="bannerActive" label="Banner Ativo" options={[["false", "Nao"], ["true", "Sim"]]} defaultValue={String(settings.bannerActive || false)} />
          <EditorMock defaultValue={settings.bannerHtml} />
        </FormSection>
        <button className="btn primary save-wide" type="submit"><Save size={17} /> Salvar Preferencias</button>
      </form>
    </PageCard>
  );
}

function Profile() {
  const { currentUser, changeOwnPassword, showToast } = useAppData();

  const submit = async (event) => {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    const currentPassword = String(values.currentPassword || "");
    const password = String(values.password || "").trim();
    const confirmPassword = String(values.confirmPassword || "").trim();

    if (!currentPassword) {
      showToast("Informe a senha atual.", "error");
      return;
    }
    if (password.length < 6) {
      showToast("A nova senha deve ter pelo menos 6 caracteres.", "error");
      return;
    }
    if (password !== confirmPassword) {
      showToast("A confirmacao da senha nao confere.", "error");
      return;
    }

    const saved = await changeOwnPassword({ currentPassword, password });
    if (saved) event.currentTarget.reset();
  };

  return (
    <PageCard title="Meu Perfil" crumb="Profile">
      <form onSubmit={submit}>
        <FormSection title="Informacoes do Usuario">
          <Field label="Foto do perfil" type="file" />
          <Field label="Nome" defaultValue={currentUser?.name} disabled />
          <Field label="Login" defaultValue={currentUser?.login} disabled />
        </FormSection>
        <FormSection title="Alterar Senha">
          <p className="muted wide">Garanta que sua conta esteja protegida utilizando uma senha longa, segura e dificil de adivinhar.</p>
          <Field name="currentPassword" label="Senha Atual" type="password" required />
          <Field name="password" label="Nova Senha" type="password" required />
          <Field name="confirmPassword" label="Confirmar Nova Senha" type="password" required />
        </FormSection>
        <button className="floating-save" type="submit"><Save size={17} /> Salvar</button>
      </form>
    </PageCard>
  );
}

function ReadOnlyField({ label, value, wide }) {
  return <div className={`field readonly-field ${wide ? "wide" : ""}`}><span>{label}</span><div className="readonly-value">{value || "-"}</div></div>;
}

function TextAreaField({ label, value, onChange, placeholder = "", wide = true }) {
  return (
    <label className={`field ${wide ? "wide" : ""}`}>
      <span>{label}</span>
      <textarea value={value || ""} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} rows={4} />
    </label>
  );
}

function NutritionSectionCard({ title, enabled, onToggle, children }) {
  return (
    <section className={`form-section nutrition-section ${enabled ? "enabled" : "disabled"}`}>
      <div className="section-head">
        <h2>{title}</h2>
        <button className={`toggle-btn ${enabled ? "active" : ""}`} type="button" onClick={onToggle}>{enabled ? "Ativo" : "Inativo"}</button>
      </div>
      {enabled ? <div className="form-grid nutrition-section-body">{children}</div> : <div className="section-disabled-copy">Sessao opcional desativada para esta avaliacao.</div>}
    </section>
  );
}

function CheckItem({ label, checked, onChange }) {
  return (
    <label className="check-card">
      <input type="checkbox" checked={!!checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function ReportSection({ title, enabled, children }) {
  if (!enabled) return null;
  return (
    <section className="report-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function ReportInfo({ label, value, wide, className = "" }) {
  if (!hasContent(value)) return null;
  return (
    <div className={`report-info ${wide ? "wide" : ""} ${className}`.trim()}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ReportHeaderLogo() {
  const { data } = useAppData();
  const logo = data.settings?.logo;
  if (!logo) return null;
  return <img className="report-header-logo" src={logo} alt="Logo do sistema" />;
}

function ReportCompanyFooter() {
  const { data } = useAppData();
  const settings = data.settings || {};
  const companyName = hasContent(settings.companyName) ? settings.companyName : "";
  const items = [
    ["CNPJ/CPF", settings.document],
    ["Telefone/WhatsApp", settings.phone],
    ["E-mail", settings.email],
    ["Endereco", settings.address],
  ].filter(([, value]) => hasContent(value));

  if (!companyName && !items.length) return null;

  return (
    <div className="report-company-footer" aria-label="Informacoes da empresa">
      {companyName && <strong>{companyName}</strong>}
      {!!items.length && (
        <div>
          {items.map(([label, value]) => <span key={label}>{label}: {value}</span>)}
        </div>
      )}
    </div>
  );
}

function RecordForm({ title, crumb, collection, id, children, go, back, saveRecord, normalize = (values) => values }) {
  const submit = async (event) => {
    event.preventDefault();
    const values = normalize(readForm(event.currentTarget));
    const saved = await saveRecord(collection, values, id);
    if (saved) go(back);
  };
  return (
    <PageCard title={title} crumb={crumb}>
      <form onSubmit={submit}>
        {children}
        <div className="form-actions">
          <button className="btn outline muted-btn" type="button" onClick={() => go(back)}>Cancelar</button>
          <button className="btn primary" type="submit"><Save size={17} /> Salvar</button>
        </div>
      </form>
    </PageCard>
  );
}

function SimpleList({ title, crumb, action, onAction, headers, rows, search, empty }) {
  return (
    <PageCard title={title} crumb={crumb}>
      <Toolbar><button className="btn success" onClick={onAction}><PlusCircle size={17} /> {action}</button></Toolbar>
      <SearchBox placeholder={search} />
      <DataBlock><Table headers={headers} rows={rows} empty={empty} /></DataBlock>
    </PageCard>
  );
}

function Toolbar({ children }) {
  return <div className="toolbar">{children}</div>;
}

function SearchBox({ placeholder }) {
  return <div className="searchbox"><input placeholder={placeholder} /><button className="btn primary" type="button"><Search size={16} /> Buscar</button><button className="btn outline muted-btn" type="button">Limpar</button></div>;
}

function DataBlock({ children }) {
  return <div className="data-block">{children}</div>;
}

function Panel({ title, children }) {
  return <section className="panel"><h2>{title}</h2><div className="panel-body">{children}</div></section>;
}

function PediatricGrowthCharts({ anthropometryResult }) {
  const chartModel = useMemo(() => buildBmiGrowthChartModel(anthropometryResult), [anthropometryResult]);
  const isPrintMode = typeof window !== "undefined" && window.matchMedia && window.matchMedia("print").matches;

  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "nearest", intersect: false },
    animation: false,
    layout: { padding: isPrintMode ? { top: 4, right: 8, bottom: 10, left: 4 } : { top: 4, right: 8, bottom: 0, left: 4 } },
    plugins: {
      legend: {
        position: "bottom",
        align: "start",
        labels: {
          boxWidth: isPrintMode ? 8 : 12,
          boxHeight: isPrintMode ? 2 : 3,
          usePointStyle: false,
          color: "#476347",
          padding: isPrintMode ? 5 : 10,
          font: { size: isPrintMode ? 8 : 10 },
          filter(item) {
            return item.text !== "Avaliacao atual";
          },
        },
      },
      tooltip: {
        callbacks: {
          label(context) {
            const xValue = Number(context.parsed.x || 0).toFixed(2);
            const yValue = Number(context.parsed.y || 0).toFixed(2);
            return `${context.dataset.label}: ${yValue} IMC aos ${xValue} anos`;
          },
        },
      },
    },
    scales: {
      x: {
        type: "linear",
        title: { display: true, text: "Idade (anos)", color: "#476347", font: { size: isPrintMode ? 8 : 12 } },
        ticks: { color: "#6f8268", maxTicksLimit: isPrintMode ? 6 : 8, font: { size: isPrintMode ? 8 : 11 } },
        grid: { color: "rgba(111,143,98,.08)" },
      },
      y: {
        title: { display: true, text: "IMC", color: "#476347", font: { size: isPrintMode ? 8 : 12 } },
        ticks: { color: "#6f8268", maxTicksLimit: isPrintMode ? 6 : 7, font: { size: isPrintMode ? 8 : 11 } },
        grid: { color: "rgba(111,143,98,.08)" },
      },
    },
  }), [isPrintMode]);

  if (!anthropometryResult) return null;

  if (anthropometryResult.typeClassification === "ADULTO_IMC") {
    return (
      <section className="growth-chart-section">
        <div className="growth-chart-header">
          <div>
            <span className="bmi-eyebrow">Curvas de Crescimento</span>
            <h3>Grafico de percentil e escore-z nao se aplica ao IMC adulto</h3>
            <p>No adulto, o relatorio utiliza a classificacao fixa de IMC e nao a curva de IMC por idade e sexo.</p>
          </div>
        </div>
      </section>
    );
  }

  if (!chartModel) return null;

  return (
    <section className="growth-chart-section">
      <div className="growth-chart-header">
        <div>
          <span className="bmi-eyebrow">Curvas de Crescimento</span>
          <h3>{chartModel.title}</h3>
          <p>{chartModel.subtitle}</p>
        </div>
        <div className="growth-chart-summary">
          <span><strong>IMC:</strong> {anthropometryResult.bmiDisplay}</span>
          <span><strong>Percentil:</strong> {anthropometryResult.percentileDisplay || "-"}</span>
          <span><strong>Escore-z:</strong> {anthropometryResult.zScoreDisplay || "-"}</span>
        </div>
      </div>

      <div className="growth-chart-grid">
        <div className="growth-chart-card">
          <div className="growth-chart-card-head">
            <h4>Grafico Percentil</h4>
            <small>Curvas OMS/SBP em percentis para IMC por idade</small>
          </div>
          <div className="growth-chart-point-note">Ponto azul: avaliacao atual do aluno.</div>
          <div className="growth-chart-canvas">
            <Line data={{ datasets: chartModel.percentileChart.datasets }} options={chartOptions} />
          </div>
        </div>

        <div className="growth-chart-card">
          <div className="growth-chart-card-head">
            <h4>Grafico Escore-Z</h4>
            <small>Curvas OMS/SBP em escore-z para IMC por idade</small>
          </div>
          <div className="growth-chart-point-note">Ponto azul: avaliacao atual do aluno.</div>
          <div className="growth-chart-canvas">
            <Line data={{ datasets: chartModel.zScoreChart.datasets }} options={chartOptions} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Table({ headers, rows, empty = "Nenhum registro encontrado." }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>
          {rows.length ? rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} data-label={headers[cellIndex] || ""}>{cell}</td>)}</tr>) : (
            <tr><td colSpan={headers.length}><EmptyState text={empty} compact /></td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function EmptyState({ text, compact = false }) {
  return <div className={`empty-box ${compact ? "compact-empty" : ""}`}>{text}</div>;
}

function Actions({ view, edit, remove, noView, extra }) {
  const extraLabel = typeof extra === "string" ? extra : extra?.label;
  const extraAction = typeof extra === "object" ? extra?.onClick : undefined;
  return (
    <div className="actions">
      {!noView && view && <button className="mini info" type="button" onClick={view}><Eye size={14} /> Ver</button>}
      {edit && <button className="mini warn" type="button" onClick={edit}><Edit size={14} /> Editar</button>}
      {remove && <button className="mini danger" type="button" onClick={remove}><Trash2 size={14} /> Excluir</button>}
      {extraLabel && <button className="mini secondary" type="button" onClick={extraAction}>{extraLabel}</button>}
    </div>
  );
}

function FormSection({ title, children }) {
  return <section className="form-section"><h2>{title}</h2><div className="form-grid">{children}</div></section>;
}

function Field({ label, name, type = "text", wide, defaultValue = "", required, disabled }) {
  return <label className={`field ${wide ? "wide" : ""}`}><span>{label}</span><input name={name} type={type} defaultValue={defaultValue || ""} required={required} disabled={disabled} /></label>;
}

function SelectField({ label, name, options, wide, compact, defaultValue = "", required, onChange, value, disabled }) {
  return (
    <label className={`field ${wide ? "wide" : ""} ${compact ? "compact" : ""}`}>
      <span>{label}</span>
      <select name={name} defaultValue={value === undefined ? defaultValue || "" : undefined} value={value} required={required} onChange={onChange} disabled={disabled}>
        {options.map((option) => {
          const value = Array.isArray(option) ? option[0] : option;
          const text = Array.isArray(option) ? option[1] : option;
          return <option key={`${name || label}-${value}`} value={value}>{text || "Selecione"}</option>;
        })}
      </select>
    </label>
  );
}

function MultiSelect({ label, name, options, wide, defaultValue = [] }) {
  return (
    <label className={`field ${wide ? "wide" : ""}`}>
      <span>{label}</span>
      <select name={name} multiple size="8" defaultValue={defaultValue}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}

function SchoolAssignmentsField({ label, name, schools, selectedSchoolIds, onChange }) {
  const [pendingSchoolId, setPendingSchoolId] = useState("");
  const selectedSchools = selectedSchoolIds.map((schoolId) => findById(schools, schoolId)).filter(Boolean);
  const availableSchools = schools.filter((school) => !selectedSchoolIds.includes(school.id));

  const addSchool = () => {
    if (!pendingSchoolId) return;
    if (selectedSchoolIds.includes(pendingSchoolId)) {
      setPendingSchoolId("");
      return;
    }
    onChange([...selectedSchoolIds, pendingSchoolId]);
    setPendingSchoolId("");
  };

  const removeSchool = (schoolId) => {
    const school = findById(schools, schoolId);
    const confirmed = window.confirm(`Desvincular a escola "${formatSchoolLabel(school) || "Selecionada"}" deste nutricionista?`);
    if (!confirmed) return;
    onChange(selectedSchoolIds.filter((currentId) => String(currentId) !== String(schoolId)));
  };

  return (
    <div className="field wide">
      <span>{label}</span>
      <div className="school-assignments">
        <div className="school-assignment-add">
          <select value={pendingSchoolId} onChange={(event) => setPendingSchoolId(event.target.value)} disabled={!availableSchools.length}>
            <option value="">{availableSchools.length ? "Selecione uma escola para vincular" : "Todas as escolas ja estao vinculadas"}</option>
            {availableSchools.map((school) => <option key={school.id} value={school.id}>{formatSchoolLabel(school)}</option>)}
          </select>
          <button className="btn primary" type="button" onClick={addSchool} disabled={!pendingSchoolId}>
            <PlusCircle size={17} /> Vincular
          </button>
        </div>

        <div className="school-assignment-list">
          {selectedSchools.length ? selectedSchools.map((school) => (
            <div key={school.id} className="school-assignment-chip">
              <div>
                <strong>{formatSchoolLabel(school)}</strong>
                <small>Escola vinculada ao nutricionista</small>
              </div>
              <button className="mini danger" type="button" onClick={() => removeSchool(school.id)}>
                <Trash2 size={14} /> Desvincular
              </button>
              <input type="hidden" name={name} value={school.id} />
            </div>
          )) : <div className="school-assignment-empty">Nenhuma escola vinculada. Adicione uma escola para criar o vinculo.</div>}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return <div className="info-tile"><span>{label}</span><b>{value || "-"}</b></div>;
}

function NutriCard({ item, edit, remove }) {
  return (
    <article className="nutri-card">
      <h2>{item.name || "Nutricionista"}</h2>
      <p>{item.crn || "CRN nao informado"}</p>
      <p>{item.phone || "Telefone nao informado"}</p>
      <span>{(item.schoolIds || []).length} escolas vinculadas</span>
      <div className="actions card-actions">
        <button className="mini warn" type="button" onClick={edit}><Edit size={14} /> Editar</button>
        <button className="mini danger" type="button" onClick={remove}><Trash2 size={14} /> Excluir</button>
      </div>
    </article>
  );
}

function ColorChoices({ defaultValue }) {
  const colors = [["Amarelo queimado", "#5b3508"], ["Petroleo escuro", "#12363d"], ["Roxo escuro", "#2d163e"], ["Verde grafite", "#1c3b2c"], ["Bronze escuro", "#4a341d"], ["Vermelho escuro", "#4a1116"]];
  return <div className="colors wide">{colors.map(([name, color]) => <label key={name}><input name="sidebarColor" value={name} type="radio" defaultChecked={(defaultValue || "Amarelo queimado") === name} /><span style={{ background: color }} />{name}</label>)}</div>;
}

function EditorMock({ defaultValue }) {
  const tools = [Undo2, Redo2, Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, Table2, LinkIcon, ImageIcon, Globe2];
  return <div className="editor wide"><div>{tools.map((Icon, index) => <button key={index} title="Editor" type="button"><Icon size={15} /></button>)}</div><textarea name="bannerHtml" defaultValue={defaultValue || "<p>Bem-vindo ao NUTRATIVA.</p>"} /></div>;
}

function CookieBar({ consentState, installReady, installPromptAvailable, isInstallingApp, onAccept, onAcceptInstall, onRejectOptional }) {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <aside className="cookie">
      <b>Seguranca do dispositivo</b>
      <p>Usamos cookies essenciais para login, seguranca e funcionamento offline. Para liberar o acesso, autorize a localizacao real e instale o aplicativo neste dispositivo.</p>
      {showDetails && (
        <div className="cookie-details">
          <p>A localizacao e coletada somente no momento do login para registrar a origem do acesso. Sem essa coleta, o sistema nao libera a autenticacao.</p>
          <p>A instalacao cria um aplicativo no dispositivo e permite carregar a tela mesmo se a conexao cair. Sem instalar, o login continua bloqueado.</p>
          <p>Se voce recusar apenas os cookies opcionais, o login continua bloqueado ate aceitar a localizacao e autorizar a instalacao.</p>
          {consentState.locationAccepted && consentState.location && (
            <small>
              Localizacao validada: latitude {consentState.location.latitude.toFixed(5)}, longitude {consentState.location.longitude.toFixed(5)}.
            </small>
          )}
          {installReady && <small>Aplicativo instalado/autorizado neste dispositivo.</small>}
          {!installReady && !installPromptAvailable && <small>Se o prompt automatico nao aparecer, clique em Autorizar instalacao e confirme apos instalar pelo menu do navegador.</small>}
        </div>
      )}
      <button className="btn info" type="button" onClick={() => setShowDetails((value) => !value)}>
        {showDetails ? "Ocultar detalhes" : "Saiba mais"}
      </button>
      <button className="btn outline" type="button" onClick={onRejectOptional}>Recusar opcionais</button>
      <button className="btn success" type="button" onClick={onAccept}>
        {consentState.locationAccepted ? "Atualizar localizacao" : "Aceitar localizacao"}
      </button>
      {!installReady && (
        <button className="btn primary" type="button" onClick={onAcceptInstall} disabled={isInstallingApp}>
          {isInstallingApp ? "Instalando..." : installPromptAvailable ? "Instalar aplicativo" : "Autorizar instalacao"}
        </button>
      )}
    </aside>
  );
}
function buildSchoolCsvTemplate() {
  const header = "nome;zona;cep;rua;numero;bairro;cidade;estado";
  return `${header}
${buildSchoolCsvExample(";")}`;
}

function buildSchoolCsvExample(delimiter = ", ") {
  return [
    "CRECHE EXEMPLO",
    "Urbana",
    "50000-000",
    "Rua Principal",
    "123",
    "Centro",
    "Recife",
    "PE",
  ].join(delimiter);
}

function buildStudentCsvTemplate(schools) {
  const header = "nome;cpf;data_nascimento;sexo;telefone;email;responsavel;escola_id;matricula;tipo_ensino;serie;turma;turno";
  const example = buildStudentCsvExample(schools, ";");
  return `${header}\n${example}`;
}

function buildStudentCsvExample(schools, delimiter = ", ") {
  const schoolId = schools[0]?.schoolCode || "INSIRA_O_ID_DA_ESCOLA";
  const values = [
    "Joao Silva",
    "12345678900",
    "2014-03-12",
    "Masculino",
    "(81)99999-9999",
    "joao@email.com",
    "Maria Silva",
    schoolId,
    "MAT-2026-001",
    "Ensino Fundamental I",
    "1o Ano",
    "A",
    "Manha",
  ];

  return values.join(delimiter);
}

function parseCsv(text) {
  const sanitized = String(text || "").replace(/^\uFEFF/, "").trim();
  if (!sanitized) return [];
  const lines = sanitized.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];

  const delimiter = detectCsvDelimiter(lines[0]);
  const headers = splitCsvLine(lines[0], delimiter);

  return lines.slice(1).map((line) => {
    const values = splitCsvLine(line, delimiter);
    return headers.reduce((acc, header, index) => {
      acc[header] = values[index] || "";
      return acc;
    }, {});
  });
}

function detectCsvDelimiter(headerLine) {
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  return semicolonCount > commaCount ? ";" : ",";
}

function splitCsvLine(line, delimiter) {
  const values = [];
  let current = "";
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === "\"") {
      if (insideQuotes && nextChar === "\"") {
        current += "\"";
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
      continue;
    }

    if (char === delimiter && !insideQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values;
}

function normalizeCsvKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function onlyDigits(value) {
  return String(value || "").replace(/\D+/g, "");
}

function studentDuplicateKeys(student = {}) {
  const keys = [];
  const cpf = onlyDigits(student.cpf);
  const schoolId = String(student.schoolId || student.escola_id || "").trim();
  const registration = normalizeCsvKey(student.registration || student.matricula);
  const name = normalizeCsvKey(student.name || student.nome);
  const birthDate = String(student.birthDate || student.data_nascimento || "").trim();
  const grade = normalizeCsvKey(student.grade || student.serie);
  const classroom = normalizeCsvKey(student.classroom || student.turma);
  const shift = normalizeCsvKey(student.shift || student.turno);

  if (cpf) keys.push("cpf:" + cpf);
  if (schoolId && registration) keys.push("school-registration:" + schoolId + ":" + registration);
  if (schoolId && name && birthDate) keys.push("school-name-birth:" + schoolId + ":" + name + ":" + birthDate);
  if (schoolId && name && grade && classroom && shift) keys.push("school-name-class:" + schoolId + ":" + name + ":" + grade + ":" + classroom + ":" + shift);

  return keys;
}

function getCsvValue(row, aliases) {
  const normalizedAliases = aliases.map(normalizeCsvKey);
  for (const [key, value] of Object.entries(row)) {
    if (normalizedAliases.includes(normalizeCsvKey(key))) {
      return String(value || "").trim();
    }
  }
  return "";
}

function normalizeSchoolCsvRow(row) {
  const name = getCsvValue(row, schoolCsvAliases.name);
  if (!name) throw new Error("o campo nome da escola e obrigatorio");

  return {
    name,
    zone: canonicalZone(getCsvValue(row, schoolCsvAliases.zone)),
    cep: getCsvValue(row, schoolCsvAliases.cep),
    street: getCsvValue(row, schoolCsvAliases.street),
    number: getCsvValue(row, schoolCsvAliases.number),
    district: getCsvValue(row, schoolCsvAliases.district),
    city: getCsvValue(row, schoolCsvAliases.city),
    state: getCsvValue(row, schoolCsvAliases.state).toUpperCase(),
  };
}

function canonicalZone(value) {
  const normalized = normalizeCsvKey(value);
  if (!normalized) return "";
  if (["urbana", "urbano"].includes(normalized)) return "Urbana";
  if (["rural"].includes(normalized)) return "Rural";
  return String(value || "").trim();
}

function normalizeStudentCsvRow(row, schools) {
  const name = getCsvValue(row, studentCsvAliases.name);
  if (!name) throw new Error("o campo nome e obrigatorio");

  const classroomText = getCsvValue(row, studentCsvAliases.classroom);
  const schoolText = getCsvValue(row, studentCsvAliases.school);
  const schoolIdText = getCsvValue(row, studentCsvAliases.schoolId);
  const schoolId = resolveSchoolId({ schoolIdText, schoolText }, schools);
  if (!schoolId) throw new Error("a escola e obrigatoria e precisa existir no cadastro");

  const educationTypeRaw = getCsvValue(row, studentCsvAliases.educationType);
  const gradeRaw = getCsvValue(row, studentCsvAliases.grade);
  const educationType = canonicalEducationType(educationTypeRaw, gradeRaw, classroomText);
  if (!educationType) throw new Error("tipo de ensino invalido ou nao informado");

  const grade = canonicalGrade(educationType, gradeRaw);
  if (!grade) throw new Error("serie invalida ou nao informada para o tipo de ensino");

  const shift = canonicalShift(getCsvValue(row, studentCsvAliases.shift));
  if (!shift) throw new Error("turno invalido ou nao informado");

  return {
    name,
    cpf: getCsvValue(row, studentCsvAliases.cpf),
    birthDate: normalizeDateValue(getCsvValue(row, studentCsvAliases.birthDate)),
    sex: canonicalSex(getCsvValue(row, studentCsvAliases.sex)),
    phone: getCsvValue(row, studentCsvAliases.phone),
    email: getCsvValue(row, studentCsvAliases.email),
    responsible: getCsvValue(row, studentCsvAliases.responsible),
    schoolId,
    registration: getCsvValue(row, studentCsvAliases.registration),
    shift,
    educationType,
    grade,
    classroom: normalizeClassroomValue(classroomText, findById(schools, schoolId)),
  };
}

function normalizeClassroomValue(value, school) {
  const text = String(value || "").trim();
  if (!text) return "";

  const normalizedText = normalizeCsvKey(text);
  const normalizedSchool = normalizeCsvKey(school?.name);
  if (normalizedSchool && normalizedText === normalizedSchool) return "";

  const letterMatch = text.match(/^([A-Z])\s*[-\u2013\u2014]/i);
  if (letterMatch) return letterMatch[1].toUpperCase();

  return text;
}

function resolveSchoolId({ schoolIdText, schoolText }, schools) {
  if (schoolIdText) {
    const normalizedSchoolId = String(schoolIdText || "").trim();
    const byId = schools.find((school) => String(school.schoolCode || "").trim() === normalizedSchoolId || String(school.id || "").trim() === normalizedSchoolId);
    if (byId) return byId.id;
  }

  if (schoolText) {
    const normalizedSchool = normalizeCsvKey(schoolText);
    const byName = schools.find((school) => {
      const schoolName = normalizeCsvKey(school.name);
      return schoolName === normalizedSchool;
    });
    if (byName) return byName.id;
  }

  return "";
}

function canonicalEducationType(value, gradeValue = "", classroomValue = "") {
  const normalized = normalizeCsvKey(value);
  const gradeHint = normalizeCsvKey(gradeValue);
  const classroomHint = normalizeCsvKey(classroomValue);
  const combinedHints = [normalized, gradeHint, classroomHint].filter(Boolean).join(" ");

  if (["educacao infantil", "infantil"].includes(normalized)) return "Educacao Infantil";
  if (["ensino fundamental i", "fundamental i", "fundamental 1"].includes(normalized)) return "Ensino Fundamental I";
  if (["ensino fundamental ii", "fundamental ii", "fundamental 2"].includes(normalized)) return "Ensino Fundamental II";
  if (["ensino medio", "medio"].includes(normalized)) return "Ensino Medio";
  if (isEjaText(combinedHints) || canonicalEjaGrade(normalizeGradeKey(gradeValue))) return "EJA";
  return "";
}

function canonicalGrade(educationType, value) {
  const options = gradesByEducationType[educationType] || [];
  const normalized = normalizeGradeKey(value);

  if (educationType === "EJA") {
    const ejaGrade = canonicalEjaGrade(normalized);
    if (ejaGrade) return ejaGrade;
  }

  return options.find((option) => normalizeGradeKey(option) === normalized) || "";
}

function canonicalEjaGrade(normalizedValue) {
  if (!normalizedValue) return "";

  const options = gradesByEducationType.EJA || [];
  const direct = options.find((option) => normalizeGradeKey(option) === normalizedValue);
  if (direct) return direct;

  const cleaned = normalizedValue.replace(/^eja\s+/, "").replace(/^mod\s+/, "modulo ").replace(/^modulo\s+0+/, "modulo ");
  const moduleNumberMatch = cleaned.match(/^(?:modulo|fase|etapa)\s*(\d+)$/);
  const standaloneNumberMatch = cleaned.match(/^(\d+)$/);
  const romanMatch = cleaned.match(/^(?:modulo|fase|etapa)?\s*([ivx]+)$/);
  const moduleNumber = moduleNumberMatch?.[1] || standaloneNumberMatch?.[1] || romanToNumber(romanMatch?.[1]);

  if (!moduleNumber) return "";
  return options[Number(moduleNumber) - 1] || "";
}

function isEjaText(value) {
  const normalized = normalizeCsvKey(value);
  if (!normalized) return false;
  return /(^|\s)eja(\s|$)/.test(normalized)
    || normalized.includes("educacao de jovens e adultos")
    || normalized.includes("jovens e adultos");
}

function romanToNumber(value) {
  const normalized = String(value || "").toLowerCase();
  const values = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };
  return values[normalized] || 0;
}

function normalizeGradeKey(value) {
  return normalizeCsvKey(value)
    .replace(/^(\d+)\s+ano$/, "$1o ano")
    .replace(/^nivel\s+(\d+)$/, "nivel $1")
    .replace(/^modulo\s+([ivxlcdm]+)$/i, (_match, roman) => `modulo ${roman.toUpperCase()}`.toLowerCase());
}

function canonicalShift(value) {
  const normalized = normalizeCsvKey(value);
  if (!normalized) return "";
  if (normalized.startsWith("manh") || ["matutino", "manha"].includes(normalized)) return "Manha";
  if (normalized.startsWith("tard") || ["vespertino"].includes(normalized)) return "Tarde";
  if (normalized.startsWith("noit") || ["noturno"].includes(normalized)) return "Noite";
  if (normalized.startsWith("integral") || ["tempo integral", "integrado"].includes(normalized)) return "Integral";
  return "";
}
function canonicalSex(value) {
  const normalized = normalizeCsvKey(value);
  if (["masculino", "m"].includes(normalized)) return "Masculino";
  if (["feminino", "f"].includes(normalized)) return "Feminino";
  if (["outro", "outros"].includes(normalized)) return "Outro";
  return "";
}

function normalizeDateValue(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;

  const match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return text;

  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}

function readForm(form) {
  const values = {};
  const formData = new FormData(form);
  for (const [key, value] of formData.entries()) {
    if (!key) continue;
    if (value instanceof File) continue;
    if (Object.prototype.hasOwnProperty.call(values, key)) {
      values[key] = Array.isArray(values[key]) ? [...values[key], value] : [values[key], value];
    } else {
      values[key] = value;
    }
  }
  return values;
}

async function readSettingsForm(form, currentSettings = {}) {
  const values = readForm(form);
  const formData = new FormData(form);
  const imageFields = ["logo", "favicon", "loginBackground"];

  for (const field of imageFields) {
    const file = formData.get(field);
    if (!(file instanceof File) || !file.size) continue;
    if (!String(file.type || "").startsWith("image/")) continue;
    values[field] = await fileToDataUrl(file);
  }

  for (const field of imageFields) {
    if (!Object.prototype.hasOwnProperty.call(values, field) && currentSettings[field]) {
      values[field] = currentSettings[field];
    }
  }

  return values;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function findById(rows, id) {
  return rows.find((row) => String(row.id) === String(id));
}

function uniqueValues(values) {
  return [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
}

function normalizeActiveUsersForMap(users) {
  return users
    .filter((item) => Number.isFinite(Number(item?.location?.latitude)) && Number.isFinite(Number(item?.location?.longitude)))
    .map((item) => ({
      ...item,
      location: {
        ...item.location,
        latitude: Number(item.location.latitude),
        longitude: Number(item.location.longitude),
      },
    }));
}

function formatSchoolLabel(school) {
  if (!school) return "";
  return school.schoolCode ? `${school.schoolCode} - ${school.name}` : school.name;
}

function truthy(value) {
  return value === true || value === "true" || value === "Sim" || value === "Ativo";
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return day && month && year ? `${day}/${month}/${year}` : value;
}

function parseAppDate(value) {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfCurrentDay() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function isCampaignClosed(campaign, today = startOfCurrentDay()) {
  if (!campaign) return true;
  const status = normalizeCsvKey(campaign.status);
  if (status === "fechada" || status === "finalizada") return true;
  const endDate = parseAppDate(campaign.endDate);
  return !!(endDate && endDate < today);
}

function getCampaignLifecycleStatus(campaign, today = startOfCurrentDay()) {
  if (!campaign) return "Invalida";
  const startDate = parseAppDate(campaign.startDate);
  const endDate = parseAppDate(campaign.endDate);
  if (!startDate || !endDate) return "Invalida";
  if (isCampaignClosed(campaign, today)) return "Finalizada";
  if (startDate > today) return "Pendente";
  if (startDate <= today && endDate >= today) return "Ativa";
  return "Pendente";
}

function getCampaignStatusLabel(campaign) {
  const lifecycle = getCampaignLifecycleStatus(campaign);
  if (lifecycle === "Ativa") return "Ativa";
  if (lifecycle === "Pendente") return "Pendente";
  if (lifecycle === "Finalizada") return "Finalizada";
  return campaign?.status || "Invalida";
}

function getActiveCampaign(campaigns = [], today = startOfCurrentDay()) {
  return campaigns.find((campaign) => getCampaignLifecycleStatus(campaign, today) === "Ativa") || null;
}

function getBlockingCampaign(campaigns = [], nextCampaign) {
  return campaigns.find((campaign) => {
    if (nextCampaign?.id && String(campaign.id) === String(nextCampaign.id)) return false;
    return !isCampaignClosed(campaign);
  }) || null;
}

function getLatestCampaign(campaigns = []) {
  return [...campaigns]
    .sort((left, right) => (parseAppDate(right.endDate)?.getTime() || 0) - (parseAppDate(left.endDate)?.getTime() || 0))[0] || null;
}

function findCampaignForEvaluation(campaigns = [], evaluation) {
  if (!evaluation) return null;

  const byId = evaluation.campaignId ? findById(campaigns, evaluation.campaignId) : null;
  if (byId) return byId;

  const byName = campaigns.find((campaign) => String(campaign.name || "").trim() === String(evaluation.campaignName || "").trim()) || null;
  if (byName) return byName;

  const evaluatedAt = evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt || "";
  const evaluationDate = evaluatedAt ? new Date(evaluatedAt) : null;
  if (evaluationDate && !Number.isNaN(evaluationDate.getTime())) {
    const matchedByPeriod = campaigns.find((campaign) => {
      const startDate = parseAppDate(campaign.startDate);
      const endDate = parseAppDate(campaign.endDate);
      if (!startDate || !endDate) return false;
      const compareDate = new Date(evaluationDate);
      compareDate.setHours(0, 0, 0, 0);
      return compareDate >= startDate && compareDate <= endDate;
    }) || null;

    if (matchedByPeriod) return matchedByPeriod;
  }

  return campaigns.length === 1 ? campaigns[0] : null;
}

function isEvaluationInCampaign(evaluation, campaign) {
  if (!evaluation || !campaign) return false;
  if (evaluation.campaignId && String(evaluation.campaignId) === String(campaign.id)) return true;
  if (evaluation.campaignName && String(evaluation.campaignName).trim() === String(campaign.name || "").trim()) return true;

  const campaignStartDate = parseAppDate(campaign.startDate);
  const campaignEndDate = parseAppDate(campaign.endDate);
  const evaluatedAt = evaluation.evaluatedAt || evaluation.updatedAt || evaluation.createdAt || "";
  const evaluationDate = evaluatedAt ? new Date(evaluatedAt) : null;

  if (!campaignStartDate || !campaignEndDate || !evaluationDate || Number.isNaN(evaluationDate.getTime())) return false;
  evaluationDate.setHours(0, 0, 0, 0);
  return evaluationDate >= campaignStartDate && evaluationDate <= campaignEndDate;
}

function getEvaluationsForCampaign(evaluations = [], campaign) {
  if (!campaign) return [];
  return evaluations.filter((evaluation) => isEvaluationInCampaign(evaluation, campaign));
}

function normalizeEvaluationStatus(status) {
  return normalizeCsvKey(status || "Finalizada");
}

function isEvaluationInProgress(evaluation) {
  return normalizeEvaluationStatus(evaluation?.status) === "em avaliacao";
}

function isEvaluationFinalized(evaluation) {
  return !!evaluation && normalizeEvaluationStatus(evaluation.status) === "finalizada";
}

function getEvaluationPriority(evaluation) {
  if (isEvaluationInProgress(evaluation)) return 3;
  if (isEvaluationFinalized(evaluation)) return 2;
  return 1;
}

function getEvaluationTime(evaluation) {
  const value = evaluation?.updatedAt || evaluation?.evaluatedAt || evaluation?.createdAt || "";
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function indexEvaluationsByStudent(evaluations = []) {
  return evaluations.reduce((acc, evaluation) => {
    const studentId = evaluation?.studentId;
    if (!studentId) return acc;
    const current = acc[studentId];
    const currentPriority = getEvaluationPriority(current);
    const nextPriority = getEvaluationPriority(evaluation);
    if (!current || nextPriority > currentPriority || (nextPriority === currentPriority && getEvaluationTime(evaluation) >= getEvaluationTime(current))) {
      acc[studentId] = evaluation;
    }
    return acc;
  }, {});
}

function validateCampaignRecord(payload) {
  const name = String(payload?.name || "").trim();
  const startDate = parseAppDate(payload?.startDate);
  const endDate = parseAppDate(payload?.endDate);
  if (!name) return "Informe o nome da campanha.";
  if (!startDate) return "Informe a data de inicio da campanha.";
  if (!endDate) return "Informe a data de fim da campanha.";
  if (endDate < startDate) return "A data de fim da campanha nao pode ser anterior a data de inicio.";
  return "";
}

function formatNewsDate(value) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatHeaderDate(value) {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(value);
  } catch {
    return "";
  }
}

function formatDateTime(value) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatMonthYear(value) {
  if (!value) return "Sem data";
  try {
    return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatAge(value, referenceDate) {
  return calculateAgeOnDate(value, referenceDate)?.label || "-";
}

function hasContent(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === "number") return Number.isFinite(value);
  const normalized = String(value).trim();
  if (!normalized) return false;
  return !["-", "Nao informado.", "Nao informado", "Sem observacoes adicionais.", "Nenhum medicamento informado."].includes(normalized);
}

function cloneEvaluationSections(source = evaluationSectionDefaults) {
  return JSON.parse(JSON.stringify(source));
}

function mergeEvaluationSections(source = {}) {
  const defaults = cloneEvaluationSections(evaluationSectionDefaults);
  return Object.fromEntries(Object.keys(defaults).map((sectionKey) => ([
    sectionKey,
    { ...defaults[sectionKey], ...(source?.[sectionKey] || {}) },
  ])));
}

function getNutritionistContext(data, currentUser) {
  const nutritionistLink = (data.nutritionists || []).find((item) => String(item.userId) === String(currentUser?.id)) || null;
  const linkedSchoolIds = nutritionistLink?.schoolIds || [];
  const linkedSchools = (data.schools || []).filter((school) => linkedSchoolIds.includes(school.id));
  const linkedStudents = (data.students || []).filter((student) => linkedSchoolIds.includes(student.schoolId));
  const myEvaluations = (data.evaluations || []).filter((evaluation) => String(evaluation.nutritionistUserId) === String(currentUser?.id));
  const evaluationByStudentId = Object.fromEntries(myEvaluations.map((evaluation) => [evaluation.studentId, evaluation]));

  return {
    nutritionistLink,
    linkedSchoolIds,
    linkedSchools,
    linkedStudents,
    myEvaluations,
    evaluationByStudentId,
  };
}

function createEvaluationStartPayload({ student, school, currentUser, nutritionistLink, userRecord, activeCampaign, existingEvaluation = null }) {
  const nowIso = new Date().toISOString();
  return {
    ...createEvaluationDraft(existingEvaluation, student, currentUser, nutritionistLink, school, userRecord),
    status: "Em avaliação",
    studentId: student?.id || "",
    schoolId: student?.schoolId || "",
    studentName: student?.name || "",
    studentGrade: student?.grade || "",
    studentClassroom: student?.classroom || "",
    studentShift: student?.shift || "",
    schoolName: school?.name || "",
    campaignId: activeCampaign?.id || "",
    campaignName: activeCampaign?.name || "",
    campaignStartDate: activeCampaign?.startDate || "",
    campaignEndDate: activeCampaign?.endDate || "",
    nutritionistUserId: currentUser?.id || "",
    nutritionistId: nutritionistLink?.id || currentUser?.id || "",
    nutritionistName: currentUser?.name || "",
    crn: nutritionistLink?.crn || userRecord?.crn || "",
    attendanceStartedAt: existingEvaluation?.attendanceStartedAt || nowIso,
    createdAt: existingEvaluation?.createdAt || nowIso,
    updatedAt: nowIso,
    evaluatedAt: existingEvaluation?.evaluatedAt || "",
  };
}

function createEvaluationDraft(existingEvaluation, student, currentUser, nutritionistLink, school, userRecord) {
  const sections = mergeEvaluationSections(existingEvaluation?.sections);
  return {
    id: existingEvaluation?.id,
    studentId: student?.id || "",
    studentName: existingEvaluation?.studentName || student?.name || "",
    schoolId: existingEvaluation?.schoolId || student?.schoolId || "",
    schoolName: existingEvaluation?.schoolName || school?.name || "",
    nutritionistUserId: existingEvaluation?.nutritionistUserId || currentUser?.id || "",
    nutritionistId: existingEvaluation?.nutritionistId || nutritionistLink?.id || "",
    nutritionistName: existingEvaluation?.nutritionistName || currentUser?.name || "",
    crn: existingEvaluation?.crn || nutritionistLink?.crn || userRecord?.crn || "",
    status: existingEvaluation?.status || "Finalizada",
    anthropometry: {
      weight: existingEvaluation?.anthropometry?.weight || "",
      height: existingEvaluation?.anthropometry?.height || "",
      waist: existingEvaluation?.anthropometry?.waist || "",
      bmi: existingEvaluation?.anthropometry?.bmi || "",
    },
    sections,
    createdAt: existingEvaluation?.createdAt || new Date().toISOString(),
    updatedAt: existingEvaluation?.updatedAt || new Date().toISOString(),
    evaluatedAt: existingEvaluation?.evaluatedAt || "",
  };
}

function getMenuForUser(currentUser) {
  if (currentUser?.profile === "Nutricionista") return nutritionistMenu;
  return adminMenu;
}

function buildEatingHabitsReport(section = {}) {
  const items = [];
  if (section.friedFoods) items.push("Come muitas frituras");
  if (section.skipMeals) items.push("Pula refeicoes");
  if (section.sweets) items.push("Consome muitos doces");
  if (section.lowWater) items.push("Bebe pouca agua");
  if (section.dailyFruit) items.push("Consome frutas diariamente");
  return items;
}

function buildAllergiesReport(section = {}) {
  const items = [];
  if (section.lactose) items.push("Lactose");
  if (section.gluten) items.push("Gluten");
  if (section.eggs) items.push("Ovos");
  if (section.peanuts) items.push("Amendoim");
  if (section.dyes) items.push("Corantes artificiais");
  return items;
}

function optionFor(field, data) {
  if (field === "Escola") return ["Todas as escolas", ...data.schools.map((school) => school.name)];
  if (field === "Sexo") return ["Todos", "Masculino", "Feminino"];
  if (field === "Zona") return ["Todas as zonas", ...uniqueValues((data.schools || []).map((school) => school.zone))];
  if (field === "Campanha") return ["Todas as campanhas", ...data.campaigns.map((campaign) => campaign.name)];
  if (field === "Tipo de Relatorio") return ["Simples", "Analitico"];
  if (field === "Turno") return ["Todos os turnos", "Manha", "Tarde", "Noite", "Integral"];
  if (field === "Estado") return ["Todos os estados", ...uniqueValues((data.schools || []).map((school) => school.state))];
  if (field === "Cidade") return ["Todas as cidades", ...uniqueValues((data.schools || []).map((school) => school.city))];
  if (field === "Municipio") return ["Todos os municipios", ...uniqueValues((data.schools || []).map((school) => school.district))];
  return [`Todas as opcoes de ${field}`];
}

function resolveRouteLabel(route) {
  if (route.startsWith("/escolas")) return "Gestao de Escolas";
  if (route.startsWith("/avaliacoes")) return "Avaliacoes Nutricionais";
  if (route.startsWith("/alunos")) return "Gestao de Alunos";
  if (route.startsWith("/usuarios")) return "Gestao de Usuarios";
  if (route.startsWith("/anos")) return "Anos Letivos";
  if (route.startsWith("/campanhas")) return "Campanhas";
  if (route.startsWith("/nutricionistas")) return "Vinculos e Equipe";
  if (route.startsWith("/relatorios/nutricionista")) return "Avaliacoes Nutricionais";
  if (route.startsWith("/relatorios/individual")) return "Relatorio Nutricional Individual";
  if (route.startsWith("/relatorios")) return "Central de Relatorios";
  if (route.startsWith("/configuracoes")) return "Configuracoes";
  if (route.startsWith("/profile")) return "Meu Perfil";
  return "Central de Operacoes";
}

createRoot(document.getElementById("root")).render(<App />);

