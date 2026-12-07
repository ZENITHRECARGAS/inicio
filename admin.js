// ==========================================
// CONFIGURACIÓN PARA LOCALHOST (XAMPP) + BACKEND app.php + GOOGLE ADMIN LOGIN
// ==========================================
const DEFAULT_API_BASE = "http://localhost";
const USERS_ENDPOINT = "/zenith/app.php";

const GOOGLE_ADMIN_CLIENT_ID = window.GOOGLE_ADMIN_CLIENT_ID || "29164676326-ivcenbi0prg0ldujknvvstg67f0hiusr.apps.googleusercontent.com";
const REQUIRED_ADMIN_GOOGLE_EMAIL = "delrosarioandy63@gmail.com";

function getActiveApiBase() {
    const fromQuery = new URLSearchParams(window.location.search).get("api");
    if (fromQuery && /^https?:\/\//i.test(fromQuery.trim())) {
        const clean = fromQuery.trim().replace(/\/+$/, "");
        localStorage.setItem("zenith_api_base_url", clean);
        return clean;
    }

    const fromWindow = String(window.ZENITH_API_BASE || window.ZENITH_BOT_API || "").trim();
    if (fromWindow && /^https?:\/\//i.test(fromWindow)) {
        return fromWindow.replace(/\/+$/, "");
    }

    const fromStorage = String(localStorage.getItem("zenith_api_base_url") || "").trim();
    if (fromStorage && /^https?:\/\//i.test(fromStorage)) {
        return fromStorage.replace(/\/+$/, "");
    }

    if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
        return window.location.origin.replace(/\/+$/, "");
    }

    return String(DEFAULT_API_BASE || "").replace(/\/+$/, "");
}

function getActiveApiKey() {
    return String(
        window.ZENITH_API_KEY ||
        localStorage.getItem("zenith_api_key") ||
        ""
    ).trim();
}

window.setAdminApiKey = function(newApiKey) {
    const cleanKey = String(newApiKey || "").trim();
    if (!cleanKey) {
        localStorage.removeItem("zenith_api_key");
        showNotification("API Key removida", "Se limpió la API Key guardada.", "info");
        return;
    }
    localStorage.setItem("zenith_api_key", cleanKey);
    showNotification("API Key guardada", `Conectado con: ${cleanKey.substring(0, 10)}...`, "success");
};

window.setAdminApiServer = function(newBaseUrl, newApiKey = "") {
    const cleanUrl = String(newBaseUrl || "").trim().replace(/\/+$/, "");
    if (!/^https?:\/\//i.test(cleanUrl)) {
        showNotification("URL inválida", "Usa una URL completa con http:// o https://", "warning");
        return;
    }
    localStorage.setItem("zenith_api_base_url", cleanUrl);
    if (newApiKey) {
        localStorage.setItem("zenith_api_key", String(newApiKey).trim());
    }
    showNotification("Servidor actualizado", `Conectado a: ${cleanUrl}`, "success");
    if (isAdminSessionValid()) {
        unlockAdminPanel();
    }
};

const STORAGE_KEYS = {
    adminLogged: "zenith_admin_logged",
    adminEmail: "zenith_admin_email",
    adminProfile: "zenith_admin_google_profile",
    usersMap: "zenith_local_users_v1",
    pointsConfig: "zenith_points_config",
    diamondPkgs: "zenith_diamond_points_packages",
    pointProds: "zenith_point_redeem_products",
    catalogOverrides: "zenith_catalog_overrides_v1",
    siteStatus: "zenith_site_status_v1",
    topRankings: "zenith_top_rankings_v1",
    adminChecks: "zenith_admin_checks_v1",
    adminDiscounts: "zenith_admin_discounts_v1",
    adminModerators: "zenith_admin_moderators_v1",
    adminNotifications: "zenith_admin_notifications_v1",
    playersDb: "zenith_players_db_v1"
};

const ALLOWED_ADMIN_EMAILS = [
    REQUIRED_ADMIN_GOOGLE_EMAIL
];

function isAdminSessionValid() {
    const logged = localStorage.getItem(STORAGE_KEYS.adminLogged) === "true";
    const savedEmail = String(localStorage.getItem(STORAGE_KEYS.adminEmail) || "").trim().toLowerCase();
    return logged && savedEmail === REQUIRED_ADMIN_GOOGLE_EMAIL;
}

// ==========================================
// CATÁLOGO BASE DE PRECIOS POR DEFECTO
// ==========================================
const baseCatalogPrices = {
    freefire: [
        { id: "ff-110", name: "110 Diamantes", price: 0.90, category: "Diamantes", status: "disponible" },
        { id: "ff-341", name: "341 Diamantes", price: 2.50, category: "Diamantes", status: "disponible" },
        { id: "ff-572", name: "572 Diamantes", price: 4.50, category: "Diamantes", status: "disponible" },
        { id: "ff-1166", name: "1166 Diamantes", price: 7.90, category: "Diamantes", status: "disponible" },
        { id: "ff-2398", name: "2398 Diamantes", price: 15.60, category: "Diamantes", status: "disponible" },
        { id: "ff-6160", name: "6160 Diamantes", price: 37.95, category: "Diamantes", status: "disponible" },
        { id: "ff-booyah", name: "Pase Booyah", price: 1.30, category: "Booyah", status: "disponible" },
        { id: "ff-evo-token", name: "Token EVO", price: 0.10, category: "Tokens EVO", status: "disponible" },
        { id: "ff-evo-box", name: "Caja EVO", price: 0.20, category: "Cajas EVO", status: "disponible" },
        { id: "ff-weekly-basic", name: "Tarjeta semanal básica", price: 0.50, category: "Ofertas", status: "disponible" },
        { id: "ff-weekly", name: "Tarjeta semanal", price: 1.95, category: "Ofertas", status: "disponible" },
        { id: "ff-monthly", name: "Tarjeta mensual", price: 8.70, category: "Ofertas", status: "disponible" }
    ],
    roblox: [
        { id: "rbx-400", name: "400 Robux", price: 4.99, status: "disponible" },
        { id: "rbx-800", name: "800 Robux", price: 9.99, status: "disponible" },
        { id: "rbx-1700", name: "1700 Robux", price: 19.99, status: "disponible" }
    ],
    mobilelegends: [
        { id: "ml-110", name: "110 Diamonds", price: 1.99, status: "disponible" },
        { id: "ml-257", name: "257 Diamonds", price: 4.49, status: "disponible" },
        { id: "ml-565", name: "565 Diamonds", price: 9.49, status: "disponible" }
    ],
    codm: [
        { id: "cod-80", name: "80 CP", price: 0.99, status: "disponible" },
        { id: "cod-420", name: "420 CP", price: 4.99, status: "disponible" },
        { id: "cod-880", name: "880 CP", price: 9.99, status: "disponible" }
    ],
    pubg: [
        { id: "pubg-60", name: "60 UC", price: 0.99, status: "disponible" },
        { id: "pubg-325", name: "325 UC", price: 4.99, status: "disponible" },
        { id: "pubg-660", name: "660 UC", price: 9.99, status: "disponible" }
    ],
    subscriptions: [
        { id: "sub-netflix", name: "Netflix Premium (1 Pantalla)", price: 3.50, duration: "Mes", stockType: "Ilimitado", status: "disponible" },
        { id: "sub-spotify", name: "Spotify Premium (1 Mes)", price: 2.50, duration: "Mes", stockType: "Ilimitado", status: "disponible" }
    ]
};

const defaultDiamondPackages = {
    "110": { id: "110", name: "110 Diamantes", pointsCost: 100, limitType: "Ilimitado", maxPeople: null, redeemedCount: 0 },
    "341": { id: "341", name: "341 Diamantes", pointsCost: 280, limitType: "Ilimitado", maxPeople: null, redeemedCount: 0 },
    "572": { id: "572", name: "572 Diamantes", pointsCost: 450, limitType: "Ilimitado", maxPeople: null, redeemedCount: 0 }
};

const DISCOUNT_GAME_LABELS = {
    freefire: "Free Fire",
    roblox: "Roblox",
    mobilelegends: "Mobile Legends",
    codm: "Call of Duty Mobile",
    pubg: "PUBG Mobile",
    subscriptions: "Suscripciones (Streaming)"
};

const FREEFIRE_CATEGORIES = ["Diamantes", "Cajas EVO", "Booyah", "Tokens EVO", "Ofertas"];

let activeFreeFireSection = "Diamantes";
let currentCatalogItemsMap = {};
let discountCatalogCache = {};
let activeSelectedUserId = null;
let adminPollingTimer = null;
let knownOrderIds = new Set();

// ==========================================
// CLIENTE API (app.php / phpMyAdmin) Y STORAGE
// ==========================================
function readJsonStorage(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
}

function writeJsonStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
        console.warn("No se pudo guardar en localStorage:", err);
    }
}

function resolvePhpUrl(endpoint = USERS_ENDPOINT) {
    const raw = String(endpoint || USERS_ENDPOINT || "/zenith/app.php").trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    const base = getActiveApiBase();
    const path = raw.startsWith("/") ? raw : `/${raw}`;
    return base ? `${base}${path}` : path;
}

async function apiPhpAction(payload = {}, query = "") {
    const url = `${resolvePhpUrl(USERS_ENDPOINT)}${query ? (query.startsWith("?") ? query : `?${query}`) : ""}`;
    const apiKey = getActiveApiKey();
    const headers = {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true"
    };
    if (apiKey) {
        headers["x-api-key"] = apiKey;
    }

    const bodyPayload = apiKey && payload.api_key === undefined
        ? { ...payload, api_key: apiKey }
        : payload;

    const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(bodyPayload)
    });

    const rawText = await res.text();
    let data = {};
    if (rawText) {
        try {
            data = JSON.parse(rawText);
        } catch {
            throw new Error("Respuesta JSON inválida desde app.php");
        }
    }

    if (!res.ok || data.ok === false) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
    }
    return data;
}

async function fetchMergedUsersMap() {
    const localUsers = readJsonStorage(STORAGE_KEYS.usersMap, {});
    const merged = { ...localUsers };

    try {
        const res = await apiPhpAction({ action: "list_documents", collection: "usuarios" });
        const docs = Array.isArray(res?.documents) ? res.documents : [];

        for (const docItem of docs) {
            const uid = docItem.id || docItem.doc_id;
            if (!uid) continue;

            let fields = docItem.fields || docItem.data || {};
            if (!Object.keys(fields).length) {
                const detail = await apiPhpAction({ action: "get_document", collection: "usuarios", doc_id: uid });
                fields = detail?.fields || {};
            }

            merged[uid] = {
                ...(merged[uid] || {}),
                ...fields,
                uid,
                displayName: fields.displayName || fields.name || fields.username || merged[uid]?.displayName || "Usuario Zenith",
                email: fields.email || merged[uid]?.email || `${fields.username || uid}@zenith.local`,
                saldo: Number(fields.saldo ?? merged[uid]?.saldo ?? 0),
                points: Number(fields.points ?? merged[uid]?.points ?? 0),
                orders: Array.isArray(fields.orders) ? fields.orders : (merged[uid]?.orders || []),
                wallet_transactions: Array.isArray(fields.wallet_transactions) ? fields.wallet_transactions : (merged[uid]?.wallet_transactions || []),
                chat_messages: Array.isArray(fields.chat_messages) ? fields.chat_messages : (merged[uid]?.chat_messages || []),
                notifications: Array.isArray(fields.notifications) ? fields.notifications : (merged[uid]?.notifications || [])
            };
        }
        writeJsonStorage(STORAGE_KEYS.usersMap, merged);
    } catch (err) {
        console.warn("Usando caché local de usuarios:", err?.message || err);
    }

    return merged;
}

async function saveUserToBackendAndLocal(uid, patch = {}) {
    if (!uid) return null;
    const usersMap = readJsonStorage(STORAGE_KEYS.usersMap, {});
    const existing = usersMap[uid] || { uid };
    const updated = {
        ...existing,
        ...patch,
        uid,
        updatedAt: new Date().toISOString()
    };
    usersMap[uid] = updated;
    writeJsonStorage(STORAGE_KEYS.usersMap, usersMap);

    try {
        const cleanUsername = String(updated.email || uid).split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "");
        await apiPhpAction({
            action: "save_document",
            collection: "usuarios",
            doc_id: uid,
            fields: {
                uid,
                name: updated.displayName || updated.name || cleanUsername,
                displayName: updated.displayName || updated.name || cleanUsername,
                username: updated.username || cleanUsername,
                email: updated.email || "",
                phone: updated.phone || "",
                photoURL: updated.photoURL || "",
                profileCompleted: Boolean(updated.profileCompleted || updated.email),
                saldo: Number(updated.saldo || 0),
                points: Number(updated.points || 0),
                orders: updated.orders || [],
                wallet_transactions: updated.wallet_transactions || [],
                chat_messages: updated.chat_messages || [],
                notifications: updated.notifications || [],
                updatedAt: updated.updatedAt
            }
        });
    } catch (err) {
        console.warn("No se pudo sincronizar usuario en app.php:", err?.message || err);
    }

    return updated;
}

async function saveConfigDoc(docId, payload) {
    const fullPayload = {
        ...payload,
        updatedAt: new Date().toISOString()
    };
    try {
        await apiPhpAction({
            action: "save_document",
            collection: "config",
            doc_id: docId,
            fields: fullPayload
        });
    } catch (err) {
        console.warn(`No se pudo sincronizar config/${docId} en app.php:`, err?.message || err);
    }
}

async function getConfigDoc(docId) {
    try {
        const res = await apiPhpAction({
            action: "get_document",
            collection: "config",
            doc_id: docId
        });
        if (res && res.ok && res.fields && Object.keys(res.fields).length > 0) {
            return res.fields;
        }
        return null;
    } catch {
        return null;
    }
}

// ==========================================
// AUTENTICACIÓN DE ADMINISTRADOR CON GOOGLE (delrosarioandy63@gmail.com) + API
// ==========================================
function decodeJwtPayload(token) {
    try {
        const base64Url = String(token || "").split(".")[1];
        if (!base64Url) return null;
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split("")
                .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                .join("")
        );
        return JSON.parse(jsonPayload);
    } catch {
        return null;
    }
}

async function completeGoogleAdminSignIn(googleUser) {
    const email = String(googleUser?.email || "").trim().toLowerCase();
    const name = String(googleUser?.name || "Administrador Zenith").trim();
    const picture = String(googleUser?.picture || "").trim();

    if (email !== REQUIRED_ADMIN_GOOGLE_EMAIL) {
        localStorage.removeItem(STORAGE_KEYS.adminLogged);
        localStorage.removeItem(STORAGE_KEYS.adminEmail);
        showNotification(
            "Cuenta de Google no autorizada",
            `Solo se permite iniciar sesión con ${REQUIRED_ADMIN_GOOGLE_EMAIL}.`,
            "error"
        );
        return;
    }

    let apiKey = getActiveApiKey();
    if (!apiKey) {
        const enteredKey = prompt("Cuenta de Google verificada. Ingresa tu API Key generada (zn_...):");
        if (enteredKey === null) return;
        apiKey = String(enteredKey || "").trim();
    }

    if (!apiKey) {
        showNotification("API Key requerida", "Ingresa la API Key generada para conectar con app.php.", "warning");
        return;
    }

    try {
        const res = await fetch(resolvePhpUrl(USERS_ENDPOINT), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-api-key": apiKey
            },
            body: JSON.stringify({
                action: "admin_connect_api",
                api_key: apiKey,
                admin_email: email
            })
        });
        const data = await res.json();
        if (!res.ok || data.ok === false) {
            showNotification("Error de API", data.error || "No se pudo conectar con la API Key.", "error");
            return;
        }

        localStorage.setItem("zenith_api_key", apiKey);
        localStorage.setItem(STORAGE_KEYS.adminLogged, "true");
        localStorage.setItem(STORAGE_KEYS.adminEmail, email);
        writeJsonStorage(STORAGE_KEYS.adminProfile, { email, name, picture });

        unlockAdminPanel();
        showNotification("Bienvenido Admin", `Sesión de Google iniciada como ${email}`, "success");
    } catch (err) {
        showNotification("Error de conexión", err?.message || "Verifica XAMPP / app.php.", "error");
    }
}

window.handleGoogleCredentialResponse = function(response) {
    const payload = decodeJwtPayload(response?.credential);
    if (!payload || !payload.email) {
        showNotification("Error Google", "No se pudo leer la cuenta de Google.", "error");
        return;
    }
    completeGoogleAdminSignIn({
        email: payload.email,
        name: payload.name,
        picture: payload.picture
    });
};

function initGoogleAdminAuth() {
    const btnContainer = document.getElementById("google-admin-btn");
    if (!window.google?.accounts?.id || !GOOGLE_ADMIN_CLIENT_ID) return;

    window.google.accounts.id.initialize({
        client_id: GOOGLE_ADMIN_CLIENT_ID,
        callback: window.handleGoogleCredentialResponse,
        auto_select: false
    });

    if (btnContainer && btnContainer.childElementCount === 0) {
        window.google.accounts.id.renderButton(btnContainer, {
            theme: "outline",
            size: "large",
            text: "signin_with",
            shape: "pill"
        });
    }
}

window.loginWithGoogleAdmin = async function() {
    initGoogleAdminAuth();

    if (window.google?.accounts?.oauth2 && GOOGLE_ADMIN_CLIENT_ID) {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_ADMIN_CLIENT_ID,
            scope: "openid email profile",
            callback: async (tokenResponse) => {
                if (!tokenResponse?.access_token) {
                    showNotification("Cancelado", "No se completó el inicio de sesión con Google.", "warning");
                    return;
                }
                try {
                    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                        headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                    });
                    const profile = await userInfoRes.json();
                    await completeGoogleAdminSignIn(profile);
                } catch {
                    showNotification("Error Google", "No se pudo obtener el correo de Google.", "error");
                }
            }
        });
        tokenClient.requestAccessToken({ prompt: "select_account" });
        return;
    }

    if (window.google?.accounts?.id) {
        window.google.accounts.id.prompt();
        return;
    }

    showNotification(
        "Google SDK cargando",
        `Espera un momento o recarga la página para iniciar sesión con ${REQUIRED_ADMIN_GOOGLE_EMAIL}.`,
        "warning"
    );
};

function unlockAdminPanel() {
    const loginScreen = document.getElementById("admin-login-screen") || document.getElementById("admin-login-overlay");
    const mainContent = document.getElementById("admin-dashboard") || document.getElementById("admin-main-content");

    if (loginScreen) loginScreen.classList.add("hidden");
    if (mainContent) mainContent.classList.remove("hidden");

    const activeKey = getActiveApiKey();
    if (activeKey) {
        apiPhpAction({
            action: "admin_connect_api",
            api_key: activeKey,
            admin_email: localStorage.getItem(STORAGE_KEYS.adminEmail) || REQUIRED_ADMIN_GOOGLE_EMAIL
        }).catch((err) => console.warn("Aviso al conectar API admin:", err?.message || err));
    }

    if (typeof loadAdminModerators === "function") loadAdminModerators();
    if (typeof loadAdminOrders === "function") loadAdminOrders();
    if (typeof loadAdminUsersList === "function") loadAdminUsersList();
    if (typeof loadCatalogPricesForAdmin === "function") loadCatalogPricesForAdmin();
    if (typeof loadAdminWalletRequests === "function") loadAdminWalletRequests();
    if (typeof loadClientsDropdown === "function") loadClientsDropdown();
    if (typeof loadAdminChecksTable === "function") loadAdminChecksTable();
    if (typeof loadAdminUsersBalance === "function") loadAdminUsersBalance();
    if (typeof loadAdminTopBuyers === "function") loadAdminTopBuyers();
    if (typeof loadAdminActiveLoadingUsers === "function") loadAdminActiveLoadingUsers();
    if (typeof loadAdminDiscounts === "function") loadAdminDiscounts();
    if (typeof populateDiscountGameAndProducts === "function") populateDiscountGameAndProducts();
    if (typeof loadPointsAdminConfig === "function") loadPointsAdminConfig();
    initAdminOrderListener();
}

window.logoutAdmin = function() {
    localStorage.removeItem(STORAGE_KEYS.adminLogged);
    localStorage.removeItem(STORAGE_KEYS.adminEmail);
    localStorage.removeItem(STORAGE_KEYS.adminProfile);
    if (window.google?.accounts?.id) {
        window.google.accounts.id.disableAutoSelect();
    }
    if (adminPollingTimer) clearInterval(adminPollingTimer);
    location.reload();
};

// ==========================================
// GESTIÓN DE POINTS, CANJE DE DIAMANTES Y PRODUCTOS CON POINTS
// ==========================================
window.loadPointsAdminConfig = async function() {
    const perDollarInput = document.getElementById("admin-points-per-dollar");
    const perOrderInput = document.getElementById("admin-points-per-order");

    let localConfig = readJsonStorage(STORAGE_KEYS.pointsConfig, null);
    const remoteConfig = await getConfigDoc("points_system");
    if (remoteConfig && remoteConfig.pointsPerDollar !== undefined) {
        localConfig = remoteConfig;
        writeJsonStorage(STORAGE_KEYS.pointsConfig, remoteConfig);
    }

    if (localConfig) {
        if (perDollarInput) perDollarInput.value = localConfig.pointsPerDollar ?? 10;
        if (perOrderInput) perOrderInput.value = localConfig.bonusPerOrder ?? 0;
    }

    await loadDiamondPointsConfigForAdmin();
    await loadAdminPointProducts();
};

window.savePointsRewardConfig = async function(event) {
    if (event) event.preventDefault();

    const pointsPerDollar = Math.max(0, parseInt(document.getElementById("admin-points-per-dollar")?.value || 0, 10) || 0);
    const bonusPerOrder = Math.max(0, parseInt(document.getElementById("admin-points-per-order")?.value || 0, 10) || 0);

    const payload = {
        pointsPerDollar,
        bonusPerOrder,
        updatedAt: new Date().toISOString()
    };

    writeJsonStorage(STORAGE_KEYS.pointsConfig, payload);
    await saveConfigDoc("points_system", payload);
    showNotification("¡Guardado!", `Compras dan ${pointsPerDollar} pts por $1.00 y bono de ${bonusPerOrder} pts.`, "success");
};

window.loadDiamondPointsConfigForAdmin = async function() {
    let savedLocal = readJsonStorage(STORAGE_KEYS.diamondPkgs, null) || { ...defaultDiamondPackages };

    const remoteSnap = await getConfigDoc("diamond_points_packages");
    if (remoteSnap && remoteSnap.packages) {
        savedLocal = {
            "110": { ...defaultDiamondPackages["110"], ...(remoteSnap.packages["110"] || {}) },
            "341": { ...defaultDiamondPackages["341"], ...(remoteSnap.packages["341"] || {}) },
            "572": { ...defaultDiamondPackages["572"], ...(remoteSnap.packages["572"] || {}) }
        };
        writeJsonStorage(STORAGE_KEYS.diamondPkgs, savedLocal);
    }

    ["110", "341", "572"].forEach((pkgId) => {
        const pkg = savedLocal[pkgId] || defaultDiamondPackages[pkgId];
        const costEl = document.getElementById(`diamond-cost-${pkgId}`);
        const limitSelect = document.getElementById(`diamond-limit-type-${pkgId}`);
        const maxInput = document.getElementById(`diamond-max-${pkgId}`);
        const redeemedEl = document.getElementById(`diamond-redeemed-${pkgId}`);

        if (costEl) costEl.value = pkg.pointsCost ?? 100;
        if (limitSelect) limitSelect.value = pkg.limitType || "Ilimitado";
        if (maxInput) {
            if ((pkg.limitType || "Ilimitado") === "Limitado") {
                maxInput.disabled = false;
                maxInput.value = pkg.maxPeople ?? 10;
            } else {
                maxInput.disabled = true;
                maxInput.value = "";
            }
        }
        if (redeemedEl) redeemedEl.innerText = pkg.redeemedCount ?? 0;
    });
};

window.saveDiamondPackageConfig = async function(pkgId, pkgName) {
    const pointsCost = parseInt(document.getElementById(`diamond-cost-${pkgId}`)?.value || 0, 10);
    const limitType = document.getElementById(`diamond-limit-type-${pkgId}`)?.value || "Ilimitado";
    const maxPeopleRaw = parseInt(document.getElementById(`diamond-max-${pkgId}`)?.value || 0, 10);

    if (!pointsCost || pointsCost <= 0) {
        showNotification("Atención", "Ingresa una cantidad válida de Points.", "warning");
        return;
    }

    if (limitType === "Limitado" && (!maxPeopleRaw || maxPeopleRaw <= 0)) {
        showNotification("Atención", "Indica el máximo de personas para el canje limitado.", "warning");
        return;
    }

    const currentLocal = readJsonStorage(STORAGE_KEYS.diamondPkgs, null) || { ...defaultDiamondPackages };
    const prevRedeemed = currentLocal[pkgId]?.redeemedCount || 0;

    const updatedPkg = {
        id: pkgId,
        name: pkgName,
        pointsCost,
        limitType,
        maxPeople: limitType === "Limitado" ? maxPeopleRaw : null,
        redeemedCount: prevRedeemed,
        updatedAt: new Date().toISOString()
    };

    currentLocal[pkgId] = updatedPkg;
    writeJsonStorage(STORAGE_KEYS.diamondPkgs, currentLocal);
    await saveConfigDoc("diamond_points_packages", { packages: currentLocal });

    showNotification("¡Actualizado!", `${pkgName}: ${pointsCost} Points (${limitType}).`, "success");
};

function renderPointProductsTable(products) {
    const tableBody = document.getElementById("adminPointProductsTableBody");
    if (!tableBody) return;

    if (!products || products.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-500">No hay productos canjeables con Points registrados.</td></tr>`;
        return;
    }

    tableBody.innerHTML = products.map((prod) => {
        const isLimited = prod.limitType === "Limitado";
        const typeBadge = isLimited
            ? `<span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold">Limitado</span>`
            : `<span class="px-2.5 py-1 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 text-[10px] font-bold">Ilimitado</span>`;

        const quotaText = isLimited
            ? `${prod.redeemedCount || 0} / ${prod.maxPeople || 1} personas`
            : `${prod.redeemedCount || 0} canjes (Sin límite)`;

        return `
            <tr class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors">
                <td class="p-3 font-bold text-white">${prod.name}</td>
                <td class="p-3 font-orbitron font-bold text-amber-400">${prod.pointsCost} PTS</td>
                <td class="p-3">${typeBadge}</td>
                <td class="p-3 font-mono text-xs text-cyber-neonCyan">${quotaText}</td>
                <td class="p-3 text-center">
                    <button type="button" onclick="deletePointRedeemProduct('${prod.id}')" class="px-2.5 py-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-black transition-all text-[11px] font-bold border border-red-500/30">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

window.loadAdminPointProducts = async function() {
    let localProducts = readJsonStorage(STORAGE_KEYS.pointProds, []);
    const remote = await getConfigDoc("point_redeem_products");
    if (remote && Array.isArray(remote.items)) {
        localProducts = remote.items;
        writeJsonStorage(STORAGE_KEYS.pointProds, localProducts);
    }
    renderPointProductsTable(localProducts);
};

window.handleCreatePointRedeemProduct = async function(event) {
    if (event) event.preventDefault();

    const nameInput = document.getElementById("pointProductName");
    const costInput = document.getElementById("pointProductCost");
    const limitSelect = document.getElementById("pointProductLimitType");
    const maxPeopleInput = document.getElementById("pointProductMaxPeople");

    const name = nameInput?.value.trim() || "";
    const pointsCost = parseInt(costInput?.value || 0, 10);
    const limitType = limitSelect?.value || "Ilimitado";
    const maxPeople = limitType === "Limitado" ? parseInt(maxPeopleInput?.value || 0, 10) : null;

    if (!name || !pointsCost || pointsCost <= 0) {
        showNotification("Atención", "Completa el nombre y los Points requeridos.", "warning");
        return;
    }

    if (limitType === "Limitado" && (!maxPeople || maxPeople <= 0)) {
        showNotification("Atención", "Indica cuántas personas pueden canjear este producto.", "warning");
        return;
    }

    const docId = `prod_${Date.now()}`;
    const productData = {
        id: docId,
        name,
        pointsCost,
        limitType,
        maxPeople,
        redeemedCount: 0,
        active: true,
        createdAt: new Date().toISOString()
    };

    const currentLocal = readJsonStorage(STORAGE_KEYS.pointProds, []);
    currentLocal.unshift(productData);
    writeJsonStorage(STORAGE_KEYS.pointProds, currentLocal);
    renderPointProductsTable(currentLocal);
    await saveConfigDoc("point_redeem_products", { items: currentLocal });

    showNotification("¡Producto Creado!", `"${name}" agregado por ${pointsCost} Points.`, "success");
    document.getElementById("adminAddPointProductForm")?.reset();
    if (maxPeopleInput) {
        maxPeopleInput.disabled = true;
        maxPeopleInput.value = "";
    }
};

window.deletePointRedeemProduct = async function(prodId) {
    if (!confirm("¿Eliminar este producto canjeable con Points?")) return;

    const currentLocal = readJsonStorage(STORAGE_KEYS.pointProds, []).filter((p) => p.id !== prodId);
    writeJsonStorage(STORAGE_KEYS.pointProds, currentLocal);
    renderPointProductsTable(currentLocal);
    await saveConfigDoc("point_redeem_products", { items: currentLocal });

    showNotification("Eliminado", "Producto removido del canje con Points.", "success");
};

// ==========================================
// 1. GESTIÓN DE CHEQUES Y CÓDIGOS DE DESCUENTO
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    initGoogleAdminAuth();
    setTimeout(initGoogleAdminAuth, 800);

    const checkForm = document.getElementById("adminAddCheckForm");
    const depositInput = document.getElementById("adminCheckCode");
    const hourInput = document.getElementById("adminCheckHour");

    depositInput?.addEventListener("input", (e) => {
        e.target.value = e.target.value.replace(/\D/g, "");
    });

    hourInput?.addEventListener("input", (e) => {
        let raw = e.target.value.replace(/\D/g, "");
        if (raw.length > 4) raw = raw.substring(0, 4);
        if (raw.length >= 3) {
            e.target.value = `${raw.substring(0, 2)}:${raw.substring(2)}`;
        } else {
            e.target.value = raw;
        }
    });

    checkForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const code = depositInput ? depositInput.value.trim() : "";
        const hour = hourInput ? hourInput.value.trim() : "";
        const amount = parseFloat(document.getElementById("adminCheckAmount")?.value) || 0;

        if (code.length < 14 || code.length > 15) {
            showNotification("Atención", "El número de depósito debe tener entre 14 y 15 dígitos.", "warning");
            return;
        }

        const hourRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
        if (!hourRegex.test(hour)) {
            showNotification("Atención", "Ingresa una hora válida en formato 00:00.", "warning");
            return;
        }

        if (amount <= 0) {
            showNotification("Atención", "Ingresa un monto mayor al mínimo permitido.", "warning");
            return;
        }

        const checksMap = readJsonStorage(STORAGE_KEYS.adminChecks, {});
        checksMap[code] = {
            id: code,
            code,
            hour,
            amount,
            createdAt: new Date().toISOString()
        };
        writeJsonStorage(STORAGE_KEYS.adminChecks, checksMap);
        await saveConfigDoc("admin_checks", { checks: checksMap });

        checkForm.reset();
        loadAdminChecksTable();
        showNotification("¡Éxito!", `Cheque ${code} registrado por $${amount.toFixed(2)}.`, "success");
    });

    if (isAdminSessionValid()) {
        unlockAdminPanel();
    }
});

// ==========================================
// CARGA DINÁMICA DE JUEGOS Y PRODUCTOS PARA DESCUENTOS
// ==========================================
async function loadAllCatalogItemsForDiscounts() {
    const keys = Object.keys(baseCatalogPrices);
    const localOverrides = readJsonStorage(STORAGE_KEYS.catalogOverrides, {});
    const result = {};

    for (const key of keys) {
        let items = Array.isArray(localOverrides[key])
            ? [...localOverrides[key]]
            : [...(baseCatalogPrices[key] || [])];

        const remoteDoc = await getConfigDoc(`prices_${key}`);
        if (remoteDoc && Array.isArray(remoteDoc.items)) {
            items = remoteDoc.items;
        }
        result[key] = items;
    }

    discountCatalogCache = result;
    return result;
}

window.onDiscountGameChange = async function(selectedGame) {
    const productSelect = document.getElementById("adminDiscountProduct");
    if (!productSelect) return;

    if (!selectedGame || selectedGame === "ALL") {
        productSelect.innerHTML = `<option value="ALL_PRODUCTS">Todos los productos de todos los juegos</option>`;
        return;
    }

    if (!discountCatalogCache[selectedGame]) {
        await loadAllCatalogItemsForDiscounts();
    }

    const items = discountCatalogCache[selectedGame] || [];
    const gameLabel = DISCOUNT_GAME_LABELS[selectedGame] || selectedGame;

    let optionsHtml = `<option value="ALL_GAME">Todos los productos de ${gameLabel}</option>`;
    items.forEach((item) => {
        const priceNum = Number(item.price || 0).toFixed(2);
        const itemLabel = item.name || item.id;
        optionsHtml += `<option value="${item.id}" data-name="${itemLabel}" data-price="${priceNum}">${itemLabel} ($${priceNum})</option>`;
    });

    productSelect.innerHTML = optionsHtml;
};

window.populateDiscountGameAndProducts = async function() {
    const gameSelect = document.getElementById("adminDiscountGame");
    if (!gameSelect) return;

    await loadAllCatalogItemsForDiscounts();

    const existingValues = new Set(Array.from(gameSelect.options).map((o) => o.value));
    Object.keys(baseCatalogPrices).forEach((key) => {
        if (!existingValues.has(key)) {
            const opt = document.createElement("option");
            opt.value = key;
            opt.textContent = DISCOUNT_GAME_LABELS[key] || key.toUpperCase();
            gameSelect.appendChild(opt);
        }
    });

    await window.onDiscountGameChange(gameSelect.value || "ALL");
};

// ==========================================
// GESTIÓN DE CÓDIGOS DE DESCUENTO
// ==========================================
window.handleCreateDiscountCode = async function(event) {
    if (event) event.preventDefault();

    const codeInput = document.getElementById("adminDiscountCode");
    const percentInput = document.getElementById("adminDiscountPercent");
    const gameSelect = document.getElementById("adminDiscountGame");
    const productSelect = document.getElementById("adminDiscountProduct");
    const limitTypeSelect = document.getElementById("adminDiscountLimitType");
    const maxUsesInput = document.getElementById("adminDiscountMaxUses");
    const expiryInput = document.getElementById("adminDiscountExpiry");

    const code = codeInput ? codeInput.value.trim().toUpperCase() : "";
    const discountPercent = parseInt(percentInput ? percentInput.value : 0, 10) || 0;
    const gameKey = gameSelect ? gameSelect.value : "ALL";
    const productId = productSelect ? productSelect.value : "ALL_PRODUCTS";
    const selectedProductOption = productSelect?.selectedOptions?.[0];
    const productName = selectedProductOption?.dataset?.name || selectedProductOption?.textContent || "Todos";
    const gameLabel = gameKey === "ALL" ? "Todos los Juegos" : (DISCOUNT_GAME_LABELS[gameKey] || gameKey);
    const target = (gameKey === "ALL" || productId === "ALL_PRODUCTS")
        ? "Todos los Juegos y Productos"
        : (productId === "ALL_GAME" ? `${gameLabel} (Todos los packs)` : `${gameLabel} - ${productName}`);

    const limitType = limitTypeSelect ? limitTypeSelect.value : "Ilimitado";
    const maxUses = limitType === "Limitado" ? (parseInt(maxUsesInput ? maxUsesInput.value : 1, 10) || 1) : null;
    const expiryDate = expiryInput ? expiryInput.value : "";

    if (!code || !discountPercent || !target || !expiryDate) {
        showNotification("Atención", "Por favor completa todos los campos del cupón.", "warning");
        return;
    }

    const couponsMap = readJsonStorage(STORAGE_KEYS.adminDiscounts, {});
    couponsMap[code] = {
        id: code,
        code,
        discountPercent,
        target,
        gameKey,
        productId,
        productName,
        limitType,
        maxUses,
        usesCount: 0,
        expiryDate,
        active: true,
        approved: true,
        status: "Aprobado",
        createdBy: "Admin (@admin)",
        createdAt: new Date().toISOString()
    };

    writeJsonStorage(STORAGE_KEYS.adminDiscounts, couponsMap);
    await saveConfigDoc("admin_discounts", { coupons: couponsMap });

    showNotification("¡Éxito!", `Cupón ${code} creado para ${target}.`, "success");
    const form = document.getElementById("adminAddDiscountForm");
    if (form) form.reset();
    loadAdminDiscounts();
    await window.populateDiscountGameAndProducts();
};

window.loadAdminDiscounts = async function() {
    const tableBody = document.getElementById("adminDiscountsTableBody");
    if (!tableBody) return;

    let couponsMap = readJsonStorage(STORAGE_KEYS.adminDiscounts, {});
    const remote = await getConfigDoc("admin_discounts");
    if (remote && remote.coupons) {
        couponsMap = remote.coupons;
        writeJsonStorage(STORAGE_KEYS.adminDiscounts, couponsMap);
    }

    const coupons = Object.values(couponsMap);
    if (coupons.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-gray-500">No hay códigos de descuento registrados.</td></tr>`;
        return;
    }

    tableBody.innerHTML = coupons.map((c) => {
        const isPercent = c.discountPercent !== undefined && c.discountPercent !== null;
        const discountDisplay = isPercent ? `${c.discountPercent}%` : `$${Number(c.value || c.discountAmount || c.discount || 0).toFixed(2)}`;
        const targetText = c.target || c.appliesTo || "General";
        const limitText = c.limitType === "Limitado" ? `Limit (${c.usesCount || 0}/${c.maxUses})` : "Ilimitado";
        const isPending = c.status === "Pendiente" || c.active === false || c.approved === false;

        const statusBadge = isPending
            ? `<span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold">⏳ Pendiente</span>`
            : `<span class="px-2.5 py-1 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 text-[10px] font-bold">✅ Activo</span>`;

        return `
            <tr class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors">
                <td class="p-3 font-mono font-bold text-cyber-neonCyan">${c.code || c.id}</td>
                <td class="p-3 font-orbitron font-bold text-cyber-neonGreen">${discountDisplay}</td>
                <td class="p-3 text-white text-xs">${targetText}</td>
                <td class="p-3 text-gray-300 text-[11px]">${limitText}</td>
                <td class="p-3 text-gray-300 text-[11px] font-mono">${c.createdBy || "Admin"}</td>
                <td class="p-3">${statusBadge}</td>
                <td class="p-3 text-center space-x-1 whitespace-nowrap">
                    ${isPending ? `
                        <button onclick="approveAdminDiscount('${c.id || c.code}')" class="px-2.5 py-1.5 rounded-lg bg-green-500/20 text-green-400 hover:bg-green-500 hover:text-black transition-all text-[10px] font-bold border border-green-500/30">
                            <i class="fa-solid fa-check mr-1"></i> Aprobar
                        </button>
                    ` : ""}
                    <button onclick="deleteAdminDiscount('${c.id || c.code}')" class="px-2.5 py-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-black transition-all text-[10px] font-bold border border-red-500/30">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join("");
};

window.approveAdminDiscount = async function(docId) {
    const couponsMap = readJsonStorage(STORAGE_KEYS.adminDiscounts, {});
    if (!couponsMap[docId]) return;
    couponsMap[docId].active = true;
    couponsMap[docId].approved = true;
    couponsMap[docId].status = "Aprobado";
    writeJsonStorage(STORAGE_KEYS.adminDiscounts, couponsMap);
    await saveConfigDoc("admin_discounts", { coupons: couponsMap });
    loadAdminDiscounts();
    showNotification("¡Aprobado!", "El cupón ha sido activado correctamente.", "success");
};

window.deleteAdminDiscount = async function(docId) {
    if (!confirm("¿Estás seguro de eliminar este cupón?")) return;
    const couponsMap = readJsonStorage(STORAGE_KEYS.adminDiscounts, {});
    delete couponsMap[docId];
    writeJsonStorage(STORAGE_KEYS.adminDiscounts, couponsMap);
    await saveConfigDoc("admin_discounts", { coupons: couponsMap });
    loadAdminDiscounts();
    showNotification("Eliminado", "Cupón borrado correctamente.", "success");
};

async function loadAdminChecksTable() {
    const tableBody = document.getElementById("adminChecksTableBody");
    if (!tableBody) return;

    let checksMap = readJsonStorage(STORAGE_KEYS.adminChecks, {});
    const remote = await getConfigDoc("admin_checks");
    if (remote && remote.checks) {
        checksMap = remote.checks;
        writeJsonStorage(STORAGE_KEYS.adminChecks, checksMap);
    }

    const checks = Object.values(checksMap);
    if (checks.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="4" class="p-6 text-center text-gray-500">No hay cheques activos.</td></tr>`;
        return;
    }

    tableBody.innerHTML = checks.map((data) => `
        <tr class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors">
            <td class="p-3 font-mono text-cyber-neonCyan font-bold">${data.code}</td>
            <td class="p-3 font-mono text-white">${data.hour}</td>
            <td class="p-3 text-cyber-neonGreen font-bold font-orbitron">$${Number(data.amount || 0).toFixed(2)}</td>
            <td class="p-3 text-center">
                <button onclick="deleteAdminCheck('${data.code}')" class="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-black transition-all text-[10px] font-bold border border-red-500/30">
                    <i class="fa-solid fa-trash mr-1"></i> Eliminar
                </button>
            </td>
        </tr>
    `).join("");
}

window.deleteAdminCheck = async function(docId) {
    const checksMap = readJsonStorage(STORAGE_KEYS.adminChecks, {});
    delete checksMap[docId];
    writeJsonStorage(STORAGE_KEYS.adminChecks, checksMap);
    await saveConfigDoc("admin_checks", { checks: checksMap });
    loadAdminChecksTable();
    showNotification("Eliminado", "Cheque borrado correctamente.", "info");
};

// ==========================================
// 2. GESTIÓN DE ÓRDENES (CON MOTIVOS)
// ==========================================
window.loadAdminOrders = async function() {
    const container = document.getElementById("admin-orders-container");
    if (!container) return;

    container.innerHTML = `<div class="p-8 text-center text-gray-400 text-xs"><i class="fa-solid fa-spinner fa-spin text-cyber-neonCyan"></i> Cargando órdenes de todos los usuarios...</div>`;

    try {
        const usersMap = await fetchMergedUsersMap();
        const orders = [];

        Object.entries(usersMap).forEach(([userId, userData]) => {
            const userOrders = Array.isArray(userData.orders) ? userData.orders : [];
            userOrders.forEach((ord) => {
                orders.push({
                    ...ord,
                    userId,
                    userEmail: ord.userEmail || userData.email || "Cliente Zenith"
                });
            });
        });

        orders.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
        updateAdminStats(orders);

        if (orders.length === 0) {
            container.innerHTML = `<div class="bg-cyber-dark p-8 rounded-2xl border border-cyber-border text-center text-xs text-gray-400">No hay órdenes registradas en ningún usuario.</div>`;
            return;
        }

        container.innerHTML = orders.map((ord) => {
            const dateStr = ord.timestamp ? new Date(ord.timestamp).toLocaleString() : "Fecha no disponible";
            const imgPreview = ord.paymentReference && String(ord.paymentReference).startsWith("http")
                ? `<a href="${ord.paymentReference}" target="_blank" class="text-xs text-cyber-neonCyan underline flex items-center space-x-1 mt-1"><i class="fa-solid fa-image"></i><span>Ver Comprobante</span></a>`
                : `<span class="text-xs text-gray-500">Ref: ${ord.paymentReference || ord.id || "N/A"}</span>`;

            const currentStatus = (ord.status || "").toLowerCase();
            const isProcessed = currentStatus === "verificada" || currentStatus === "completada" || currentStatus === "rechazada";

            let statusBadge = "";
            if (currentStatus === "completada" || currentStatus === "verificada") {
                statusBadge = `<span class="inline-block px-2.5 py-1 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 font-bold text-[10px] uppercase">VERIFICADA</span>`;
            } else if (currentStatus === "rechazada") {
                statusBadge = `<span class="inline-block px-2.5 py-1 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 font-bold text-[10px] uppercase">RECHAZADA</span>`;
            } else {
                statusBadge = `<span class="inline-block px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 font-bold text-[10px] uppercase animate-pulse">EN VERIFICACIÓN</span>`;
            }

            const actionButtonsHtml = isProcessed
                ? `<span class="text-[10px] text-gray-500 italic bg-cyber-card px-3 py-1.5 rounded-xl border border-cyber-border">Procesada</span>`
                : `
                    <div class="flex space-x-2">
                        <button onclick="updateOrderStatus('${ord.userId}', '${ord.id}', 'Verificada')" class="px-3 py-2 rounded-xl bg-green-600/25 border border-green-500/40 text-green-400 text-xs font-bold hover:bg-green-600 hover:text-white transition-all"><i class="fa-solid fa-check"></i></button>
                        <button onclick="updateOrderStatus('${ord.userId}', '${ord.id}', 'Rechazada')" class="px-3 py-2 rounded-xl bg-red-600/25 border border-red-500/40 text-red-400 text-xs font-bold hover:bg-red-600 hover:text-white transition-all"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                `;

            return `
                <div class="bg-cyber-dark p-5 rounded-2xl border border-cyber-border flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div class="space-y-1">
                        <div class="flex items-center space-x-2">
                            <span class="px-2 py-0.5 rounded bg-cyan-500/10 text-cyber-neonCyan text-[10px] font-bold uppercase">${ord.game || "Juego"}</span>
                            <span class="text-xs text-gray-400">${dateStr}</span>
                            <span class="text-[10px] text-gray-500 font-mono">UID: ${String(ord.userId).substring(0, 8)}...</span>
                        </div>
                        <h4 class="font-bold text-white text-base">${ord.product}</h4>
                        <div class="bg-cyber-card p-2.5 rounded-xl border border-cyber-border/80 my-1 space-y-0.5">
                            <p class="text-xs text-gray-300">ID del Jugador: <span class="text-cyber-neonCyan font-mono font-bold text-sm select-all">${ord.playerId || ord.playerDetails || "No especificado"}</span></p>
                            ${ord.playerNickname || ord.playerName ? `<p class="text-xs text-gray-300">Nombre / Nickname: <span class="text-white font-bold">${ord.playerNickname || ord.playerName}</span></p>` : ""}
                        </div>
                        <p class="text-xs text-gray-400">Método de Pago: <span class="uppercase font-semibold text-white">${ord.paymentMethod || "N/A"}</span></p>
                        ${ord.reason ? `<p class="text-xs text-pink-400 mt-1">Motivo: ${ord.reason}</p>` : ""}
                        ${imgPreview}
                    </div>
                    <div class="flex items-center space-x-4 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 pt-3 md:pt-0 border-cyber-border">
                        <div class="text-right space-y-1">
                            <span class="font-orbitron font-bold text-white text-base block">$${Number(ord.price || 0).toFixed(2)}</span>
                            ${statusBadge}
                        </div>
                        <div>${actionButtonsHtml}</div>
                    </div>
                </div>
            `;
        }).join("");
    } catch (e) {
        console.error("Error cargando órdenes:", e);
        container.innerHTML = `<div class="p-8 text-center text-red-400 text-xs">Error al cargar órdenes de los usuarios.</div>`;
    }
};

window.updateOrderStatus = async function(userId, orderId, newStatus) {
    let reasonText = newStatus === "Verificada"
        ? "¡Tu recarga ha sido verificada y acreditada exitosamente en tu cuenta del juego!"
        : "Comprobante no válido o ID incorrecto.";

    const customReason = prompt(
        newStatus === "Rechazada" ? "Ingresa el motivo del rechazo:" : "Ingresa el mensaje de motivo para el usuario:",
        reasonText
    );
    if (customReason === null && newStatus === "Rechazada") return;
    if (customReason !== null) reasonText = customReason || reasonText;

    const usersMap = await fetchMergedUsersMap();
    const user = usersMap[userId];
    if (!user) {
        showNotification("Error", "Usuario no encontrado.", "error");
        return;
    }

    const updatedOrders = (user.orders || []).map((o) =>
        o.id === orderId ? { ...o, status: newStatus, reason: reasonText } : o
    );
    const updatedNotifs = Array.isArray(user.notifications) ? [...user.notifications] : [];
    updatedNotifs.unshift({
        id: `NOTIF-${Date.now()}`,
        target: userId,
        category: newStatus === "Verificada" ? "success" : "failed",
        title: newStatus === "Verificada" ? "¡Recarga Exitosa y Verificada!" : "Recarga Rechazada",
        body: reasonText,
        timestamp: new Date().toISOString()
    });

    await saveUserToBackendAndLocal(userId, {
        orders: updatedOrders,
        notifications: updatedNotifs
    });

    apiPhpAction({
        action: "admin_update_order_status",
        order_id: orderId,
        status: newStatus.toUpperCase(),
        note: reasonText
    }).catch(() => {});

    showNotification(
        newStatus === "Verificada" ? "Aprobada" : "Rechazada",
        `Orden ${newStatus.toLowerCase()} con éxito.`,
        newStatus === "Verificada" ? "success" : "warning"
    );
    loadAdminOrders();
    if (typeof loadAdminActiveLoadingUsers === "function") loadAdminActiveLoadingUsers();
};

// ==========================================
// 3. GESTIÓN DE BILLETERA
// ==========================================
window.loadAdminWalletRequests = async function() {
    const container = document.getElementById("admin-wallet-requests-container");
    if (!container) return;

    container.innerHTML = `<div class="p-8 text-center text-gray-400 text-xs"><i class="fa-solid fa-spinner fa-spin text-cyber-neonCyan"></i> Cargando solicitudes...</div>`;

    try {
        const usersMap = await fetchMergedUsersMap();
        const allRequests = [];

        Object.entries(usersMap).forEach(([userId, userData]) => {
            const txs = Array.isArray(userData.wallet_transactions) ? userData.wallet_transactions : [];
            txs.forEach((tx) => {
                allRequests.push({
                    ...tx,
                    userId
                });
            });
        });

        allRequests.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

        if (allRequests.length === 0) {
            container.innerHTML = `<div class="p-6 text-center text-gray-500 text-xs">No hay solicitudes de saldo.</div>`;
            return;
        }

        container.innerHTML = allRequests.map((tx) => {
            const isDeposit = tx.type === "DEPOSITO";
            const badgeClass = isDeposit ? "text-green-400 bg-green-950/30 border-green-500/30" : "text-amber-400 bg-amber-950/30 border-amber-500/30";
            const statusColor = tx.status === "COMPLETADO" ? "text-green-400" : "text-amber-400";
            const dateStr = tx.timestamp ? new Date(tx.timestamp).toLocaleString() : "Reciente";

            return `
                <div class="bg-cyber-dark p-5 rounded-2xl border border-cyber-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div class="space-y-1">
                        <div class="flex items-center space-x-2">
                            <span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${badgeClass}">${tx.type}</span>
                            <span class="text-[10px] text-gray-400 font-mono">UID: ${String(tx.userId).substring(0, 8)}...</span>
                            <span class="text-[10px] text-gray-500">${dateStr}</span>
                        </div>
                        <h4 class="font-bold text-white text-sm">${tx.bank || "Banco"} - <span class="text-cyber-neonCyan">$${Number(tx.amount || 0).toFixed(2)}</span></h4>
                        <p class="text-xs text-gray-300">Estado: <strong class="${statusColor}">${tx.status || "PENDIENTE"}</strong></p>
                    </div>
                    <div>
                        ${tx.status !== "COMPLETADO" ? `
                            <button onclick="approveWalletTransaction('${tx.userId}', '${tx.id}', ${Number(tx.amount || 0)}, '${tx.type}')" class="px-4 py-2 rounded-xl bg-cyber-neonCyan text-black font-bold text-xs hover:opacity-95 shadow-neon-cyan">
                                <i class="fa-solid fa-check mr-1"></i> Aprobar
                            </button>
                        ` : `<span class="px-3 py-1 rounded-full text-xs font-bold bg-green-500/20 text-green-400 border border-green-500/30">Completado</span>`}
                    </div>
                </div>
            `;
        }).join("");
    } catch (e) {
        console.error(e);
    }
};

window.approveWalletTransaction = async function(userId, txId, amount, type) {
    const usersMap = await fetchMergedUsersMap();
    const user = usersMap[userId];
    if (!user) return;

    const currentSaldo = Number(user.saldo || 0);
    const newSaldo = Number((type === "DEPOSITO" ? currentSaldo + amount : currentSaldo - amount).toFixed(2));
    const updatedTxs = (user.wallet_transactions || []).map((t) =>
        t.id === txId ? { ...t, status: "COMPLETADO" } : t
    );
    const updatedNotifs = Array.isArray(user.notifications) ? [...user.notifications] : [];
    updatedNotifs.unshift({
        id: `NOTIF-${Date.now()}`,
        target: userId,
        category: "success",
        title: "¡Depósito Aprobado!",
        body: `Tu solicitud por $${Number(amount).toFixed(2)} ha sido aprobada. Saldo: $${newSaldo.toFixed(2)}.`,
        timestamp: new Date().toISOString()
    });

    await saveUserToBackendAndLocal(userId, {
        saldo: newSaldo,
        wallet_transactions: updatedTxs,
        notifications: updatedNotifs
    });

    showNotification("¡Aprobado!", `Saldo actualizado ($${newSaldo.toFixed(2)}).`, "success");
    loadAdminWalletRequests();
    loadAdminUsersBalance();
};

window.addManualBalanceToUser = async function() {
    const userId = document.getElementById("admin-manual-uid")?.value;
    const amountInput = document.getElementById("admin-manual-amount");
    const reasonInput = document.getElementById("admin-manual-reason");

    const amount = parseFloat(amountInput ? amountInput.value : 0);
    const reason = reasonInput ? reasonInput.value.trim() : "Abono manual del Admin";

    if (!userId || !amount || amount <= 0) {
        showNotification("Atención", "Selecciona un usuario y monto válido.", "warning");
        return;
    }

    const usersMap = await fetchMergedUsersMap();
    const user = usersMap[userId];
    if (!user) {
        showNotification("Error", "Usuario no encontrado.", "error");
        return;
    }

    const newSaldo = Number((Number(user.saldo || 0) + amount).toFixed(2));
    const updatedTxs = Array.isArray(user.wallet_transactions) ? [...user.wallet_transactions] : [];
    updatedTxs.unshift({
        id: `TX-${Date.now()}`,
        type: "DEPOSITO",
        amount,
        bank: `Manual: ${reason}`,
        status: "COMPLETADO",
        timestamp: new Date().toISOString()
    });

    const updatedNotifs = Array.isArray(user.notifications) ? [...user.notifications] : [];
    updatedNotifs.unshift({
        id: `NOTIF-${Date.now()}`,
        target: userId,
        category: "success",
        title: "¡Saldo Abonado por Admin!",
        body: `Se acreditaron $${amount.toFixed(2)}. Motivo: ${reason}`,
        timestamp: new Date().toISOString()
    });

    await saveUserToBackendAndLocal(userId, {
        saldo: newSaldo,
        wallet_transactions: updatedTxs,
        notifications: updatedNotifs
    });

    if (amountInput) amountInput.value = "";
    if (reasonInput) reasonInput.value = "";
    showNotification("¡Acreditado!", `Se sumaron $${amount.toFixed(2)}.`, "success");
    loadAdminWalletRequests();
    loadAdminUsersBalance();
};

// ==========================================
// 4. GESTIÓN DE CHATS
// ==========================================
window.loadAdminUsersList = async function() {
    const listContainer = document.getElementById("admin-users-list");
    if (!listContainer) return;

    const usersMap = await fetchMergedUsersMap();
    const entries = Object.entries(usersMap).filter(([, u]) => Array.isArray(u.chat_messages) && u.chat_messages.length > 0);

    if (entries.length === 0) {
        listContainer.innerHTML = `<span class="text-xs text-gray-500">No hay chats activos.</span>`;
        return;
    }

    listContainer.innerHTML = entries.map(([uid, u]) => `
        <div onclick="selectUserForChat('${uid}')" class="p-3 rounded-xl bg-cyber-dark border border-cyber-border hover:border-cyber-neonCyan cursor-pointer transition-all flex items-center justify-between">
            <div>
                <p class="font-bold text-white text-xs">${u.displayName || u.email || "Cliente"}</p>
                <p class="text-[10px] text-gray-400 truncate max-w-[180px]">${u.email || uid}</p>
            </div>
            <i class="fa-solid fa-chevron-right text-xs text-gray-500"></i>
        </div>
    `).join("");
};

window.selectUserForChat = async function(userId) {
    activeSelectedUserId = userId;
    const usersMap = await fetchMergedUsersMap();
    const user = usersMap[userId] || {};

    const titleEl = document.getElementById("active-chat-user-title");
    const idEl = document.getElementById("active-chat-user-id");
    if (titleEl) titleEl.innerText = `Chat con ${user.displayName || "Cliente"}`;
    if (idEl) idEl.innerText = `UID: ${userId}`;

    const container = document.getElementById("admin-chat-messages");
    if (!container) return;

    const messages = Array.isArray(user.chat_messages) ? [...user.chat_messages] : [];
    messages.sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0));

    if (messages.length === 0) {
        container.innerHTML = `<div class="text-center text-xs text-gray-500 my-auto">No hay mensajes.</div>`;
        return;
    }

    container.innerHTML = messages.map((msg) => {
        const isUser = msg.sender === "user";
        const senderLabel = isUser ? "Cliente" : (msg.sender === "bot" ? "BOT" : "Soporte");
        const bgClass = isUser
            ? "self-start bg-cyber-card border-cyber-border text-gray-300"
            : "self-end bg-pink-950/40 border-pink-500/40 text-white";
        const imgHtml = msg.image
            ? `<a href="${msg.image}" target="_blank"><img src="${msg.image}" class="mt-2 rounded-xl max-h-40 object-cover border border-cyber-border"></a>`
            : "";

        return `
            <div class="${bgClass} border p-3 rounded-2xl max-w-[80%] text-xs space-y-1">
                <span class="font-bold text-cyber-neonCyan block">${senderLabel}</span>
                <p>${msg.text}</p>${imgHtml}
            </div>
        `;
    }).join("");
    container.scrollTop = container.scrollHeight;
};

window.sendAdminReply = async function() {
    if (!activeSelectedUserId) return;
    const input = document.getElementById("admin-chat-input");
    const text = input ? input.value.trim() : "";
    if (!text) return;

    const usersMap = await fetchMergedUsersMap();
    const user = usersMap[activeSelectedUserId] || { uid: activeSelectedUserId };
    const msgs = Array.isArray(user.chat_messages) ? [...user.chat_messages] : [];
    msgs.push({
        id: `MSG-${Date.now()}`,
        sender: "support",
        text,
        image: null,
        timestamp: new Date().toISOString()
    });

    await saveUserToBackendAndLocal(activeSelectedUserId, { chat_messages: msgs });
    if (input) input.value = "";
    await selectUserForChat(activeSelectedUserId);
};

window.handleAdminChatKey = function(e) {
    if (e.key === "Enter") sendAdminReply();
};

// ==========================================
// 5. REGISTRO DE JUGADORES EN DB LOCAL/API
// ==========================================
window.registerPlayerInDB = async function() {
    const idInput = document.getElementById("admin-reg-id");
    const nameInput = document.getElementById("admin-reg-name");
    const levelInput = document.getElementById("admin-reg-level");
    const avatarInput = document.getElementById("admin-reg-avatar");
    const createdAtInput = document.getElementById("admin-reg-created-at");

    const playerId = idInput ? idInput.value.trim() : "";
    const playerName = nameInput ? nameInput.value.trim() : "";
    const playerLevel = parseInt(levelInput ? levelInput.value : 1, 10) || 1;
    const playerAvatar = avatarInput ? avatarInput.value.trim() : "";
    const yearValue = createdAtInput ? createdAtInput.value.trim() : new Date().getFullYear().toString();

    if (!playerId || !playerName) {
        showNotification("Atención", "Ingresa al menos el ID y el Nombre del jugador.", "warning");
        return;
    }

    const currentYear = new Date().getFullYear();
    const registeredYear = parseInt(yearValue, 10) || currentYear;
    const diffYears = Math.max(0, currentYear - registeredYear);
    const finalAgeText = `${diffYears} ${diffYears === 1 ? "Año" : "Años"}`;

    const playerData = {
        playerId,
        name: playerName,
        level: playerLevel,
        avatar: playerAvatar || "https://via.placeholder.com/80",
        created_at: yearValue,
        accountAgeDisplay: finalAgeText,
        updatedAt: new Date().toISOString()
    };

    const playersMap = readJsonStorage(STORAGE_KEYS.playersDb, {});
    playersMap[playerId] = playerData;
    writeJsonStorage(STORAGE_KEYS.playersDb, playersMap);
    await saveConfigDoc("players_db", { players: playersMap });

    showNotification("¡Registrado!", `Jugador ${playerName} guardado. Antigüedad: ${finalAgeText}.`, "success");

    if (idInput) idInput.value = "";
    if (nameInput) nameInput.value = "";
    if (levelInput) levelInput.value = "";
    if (avatarInput) avatarInput.value = "";
    if (createdAtInput) createdAtInput.value = "";
};

// ==========================================
// 6. GESTIÓN DE PRECIOS, SECCIONES Y SINCRONIZACIÓN
// ==========================================
function guessFreeFireCategory(item) {
    if (item && item.category && FREEFIRE_CATEGORIES.includes(item.category)) {
        return item.category;
    }
    const raw = `${item?.category || ""} ${item?.name || ""} ${item?.id || ""}`.toLowerCase();
    if (raw.includes("caja")) return "Cajas EVO";
    if (raw.includes("booyah")) return "Booyah";
    if (raw.includes("token")) return "Tokens EVO";
    if (raw.includes("oferta") || raw.includes("semanal") || raw.includes("mensual") || raw.includes("pase")) return "Ofertas";
    return "Diamantes";
}

function collectIndexProductsForGame(gameKey) {
    const found = [];
    const overrides = readJsonStorage(STORAGE_KEYS.catalogOverrides, {});
    if (Array.isArray(overrides[gameKey])) {
        overrides[gameKey].forEach((p) => found.push({ ...p }));
    }

    const candidates = [
        window.catalogProducts?.[gameKey],
        window.productsCatalog?.[gameKey],
        window.storeProducts?.[gameKey],
        window.gameProducts?.[gameKey],
        window.allProducts?.[gameKey]
    ];

    candidates.forEach((arr) => {
        if (Array.isArray(arr)) {
            arr.forEach((p) => found.push({ ...p }));
        }
    });

    const uniqueMap = new Map();
    found.forEach((item, idx) => {
        if (!item) return;
        const id = String(item.id || `${gameKey}-idx-${idx}`).trim();
        const name = String(item.name || item.title || id).trim();
        const price = Number(item.price ?? 0);
        const category = gameKey === "freefire" ? guessFreeFireCategory(item) : (item.category || null);
        uniqueMap.set(id, {
            id,
            name,
            price: isNaN(price) ? 0 : price,
            category,
            status: item.status === "agotado" ? "agotado" : "disponible",
            paypalUrl: item.paypalUrl || ""
        });
    });

    return Array.from(uniqueMap.values());
}

async function persistCatalogForGame(gameKey, items) {
    const overrides = readJsonStorage(STORAGE_KEYS.catalogOverrides, {});
    overrides[gameKey] = items;
    writeJsonStorage(STORAGE_KEYS.catalogOverrides, overrides);
    currentCatalogItemsMap[gameKey] = items;
    discountCatalogCache[gameKey] = items;
    await saveConfigDoc(`prices_${gameKey}`, { items });
}

window.selectFreeFireAdminSection = function(sectionName) {
    if (!FREEFIRE_CATEGORIES.includes(sectionName)) return;
    activeFreeFireSection = sectionName;
    const gameKey = document.getElementById("admin-game-select")?.value || "freefire";
    renderCatalogAdminView(gameKey, currentCatalogItemsMap[gameKey] || []);
};

window.syncCatalogWithIndex = async function(gameKey) {
    if (!gameKey) return;

    const currentItems = Array.isArray(currentCatalogItemsMap[gameKey])
        ? [...currentCatalogItemsMap[gameKey]]
        : [...(baseCatalogPrices[gameKey] || [])];

    const indexItems = collectIndexProductsForGame(gameKey);
    const byId = new Map();

    currentItems.forEach((item) => {
        if (!item || !item.id) return;
        byId.set(String(item.id), {
            ...item,
            category: gameKey === "freefire" ? guessFreeFireCategory(item) : (item.category || null)
        });
    });

    indexItems.forEach((idxItem) => {
        if (!byId.has(String(idxItem.id))) {
            byId.set(String(idxItem.id), idxItem);
        }
    });

    const mergedItems = Array.from(byId.values());
    await persistCatalogForGame(gameKey, mergedItems);
    renderCatalogAdminView(gameKey, mergedItems);

    showNotification(
        "Sincronizado",
        `Catálogo de ${DISCOUNT_GAME_LABELS[gameKey] || gameKey} sincronizado (${mergedItems.length} productos).`,
        "success"
    );
};

function renderCatalogAdminView(gameKey, items) {
    const container = document.getElementById("admin-prices-list");
    if (!container) return;

    const isFreeFire = gameKey === "freefire";
    const filteredEntries = items
        .map((item, realIndex) => ({ item, realIndex }))
        .filter(({ item }) => {
            if (!isFreeFire) return true;
            return guessFreeFireCategory(item) === activeFreeFireSection;
        });

    const tabsHtml = isFreeFire ? `
        <div class="mb-5 overflow-x-auto pb-1">
            <div class="inline-flex items-center bg-[#0d1117] border border-cyber-border rounded-full p-1.5 gap-1">
                ${FREEFIRE_CATEGORIES.map((tab) => {
                    const isActive = activeFreeFireSection === tab;
                    const countInTab = items.filter((it) => guessFreeFireCategory(it) === tab).length;
                    const btnClasses = isActive
                        ? "bg-white text-black font-bold shadow-sm"
                        : "text-gray-300 hover:text-white font-semibold";
                    return `
                        <button type="button" onclick="selectFreeFireAdminSection('${tab}')" class="px-5 py-2 rounded-full text-xs transition-all whitespace-nowrap ${btnClasses}">
                            ${tab} <span class="ml-1 opacity-70 font-mono text-[10px]">(${countInTab})</span>
                        </button>
                    `;
                }).join("")}
            </div>
        </div>
    ` : "";

    let html = `
        <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
            <div>
                <h4 class="font-bold text-white text-sm uppercase">
                    Catálogo de ${DISCOUNT_GAME_LABELS[gameKey] || gameKey}${isFreeFire ? ` · <span class="text-cyber-neonCyan">${activeFreeFireSection}</span>` : ""}
                </h4>
                <p class="text-[11px] text-gray-400">Edita nombre, categoría o precio, o borra productos del catálogo.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="syncCatalogWithIndex('${gameKey}')" class="px-3 py-2 rounded-xl bg-cyber-card border border-cyber-neonCyan/50 text-cyber-neonCyan hover:bg-cyber-neonCyan hover:text-black font-bold text-xs flex items-center space-x-1.5 transition-all">
                    <i class="fa-solid fa-rotate"></i><span>Sincronizar Index</span>
                </button>
                <button type="button" onclick="addNewProductToCatalog('${gameKey}')" class="px-3 py-2 rounded-xl bg-cyber-neonCyan text-black font-bold text-xs flex items-center space-x-1.5 shadow-neon-cyan">
                    <i class="fa-solid fa-plus"></i><span>Agregar Producto</span>
                </button>
            </div>
        </div>
        ${tabsHtml}
    `;

    if (filteredEntries.length === 0) {
        html += `<div class="p-6 bg-cyber-dark rounded-2xl border border-cyber-border text-center text-gray-400 text-xs">No hay productos en esta sección.</div>`;
        container.innerHTML = html;
        return;
    }

    filteredEntries.forEach(({ item, realIndex }) => {
        const isAgotado = item.status === "agotado";
        const statusBadgeClass = isAgotado
            ? "bg-red-500/20 text-red-400 border-red-500/30"
            : "bg-green-500/20 text-green-400 border-green-500/30";
        const offerBadge = item.offerDuration
            ? `<span class="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30">⏰ ${item.offerDuration}</span>`
            : "";

        const currentCat = isFreeFire ? guessFreeFireCategory(item) : (item.category || "");
        const categoryOptions = FREEFIRE_CATEGORIES.map((cat) => {
            const selected = currentCat.toLowerCase() === cat.toLowerCase() ? "selected" : "";
            return `<option value="${cat}" ${selected}>${cat}</option>`;
        }).join("");

        const categorySelectorHtml = isFreeFire
            ? `<select id="category-input-${gameKey}-${realIndex}" class="bg-cyber-card border border-cyber-border rounded-xl px-2.5 py-1.5 text-amber-300 text-[11px] font-bold focus:outline-none focus:border-cyber-neonCyan">
                    ${categoryOptions}
               </select>`
            : "";

        html += `
            <div class="bg-cyber-dark p-4 rounded-2xl border border-cyber-border flex flex-col gap-3">
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div class="flex-grow space-y-2">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="text-[10px] text-cyber-neonCyan font-mono">${item.id}</span>
                            <span class="px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusBadgeClass}">${item.status ? item.status.toUpperCase() : "DISPONIBLE"}</span>
                            ${categorySelectorHtml}
                            ${offerBadge}
                        </div>
                        <input type="text" id="name-input-${gameKey}-${realIndex}" value="${(item.name || "").replace(/"/g, "&quot;")}" placeholder="Nombre del producto" class="w-full max-w-md bg-cyber-card border border-cyber-border rounded-xl px-3 py-2 text-white text-sm font-bold focus:outline-none focus:border-cyber-neonCyan">
                    </div>
                    <div class="flex items-center space-x-2 shrink-0">
                        <span class="text-xs text-gray-400 font-bold">$</span>
                        <input type="number" step="0.01" id="price-input-${gameKey}-${realIndex}" value="${item.price}" class="w-24 bg-cyber-card border border-cyber-border rounded-xl px-3 py-2 text-white text-xs font-bold font-orbitron focus:outline-none focus:border-cyber-neonCyan">
                        <button type="button" onclick="updateSinglePrice('${gameKey}', ${realIndex}, '${item.id}')" class="px-3.5 py-2 rounded-xl bg-cyber-neonCyan text-black font-bold text-xs hover:opacity-90 transition-all">Guardar</button>
                        <button type="button" onclick="toggleProductStatus('${gameKey}', ${realIndex})" class="px-3 py-2 rounded-xl bg-cyber-card border border-cyber-border text-amber-400 text-xs hover:border-amber-400 transition-all" title="Cambiar disponibilidad"><i class="fa-solid fa-ban"></i></button>
                        <button type="button" onclick="deleteCatalogItem('${gameKey}', ${realIndex})" class="px-3 py-2 rounded-xl bg-cyber-card border border-cyber-border text-red-400 text-xs hover:border-red-400 transition-all" title="Eliminar producto"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
                <div class="flex items-center space-x-2 pt-2 border-t border-cyber-border/50">
                    <span class="text-[10px] text-cyber-neonCyan font-bold uppercase"><i class="fa-brands fa-paypal mr-1"></i> Link PayPal:</span>
                    <input type="text" id="paypal-input-${gameKey}-${realIndex}" value="${(item.paypalUrl || "").replace(/"/g, "&quot;")}" placeholder="https://paypal.me/tuusuario/monto" class="flex-grow bg-cyber-card border border-cyber-border rounded-xl px-3 py-1.5 text-white text-xs font-mono">
                    <button type="button" onclick="updateSinglePaypalUrl('${gameKey}', ${realIndex})" class="px-3 py-1.5 rounded-xl bg-cyber-card border border-cyber-neonCyan/50 text-cyber-neonCyan text-xs font-bold hover:bg-cyber-neonCyan hover:text-black transition-all">Guardar Link</button>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

window.loadCatalogPricesForAdmin = async function() {
    const select = document.getElementById("admin-game-select");
    const container = document.getElementById("admin-prices-list");
    if (!select || !container) return;

    const gameKey = select.value;
    container.innerHTML = `<div class="p-4 text-center text-gray-400 text-xs"><i class="fa-solid fa-spinner fa-spin text-cyber-neonCyan"></i> Sincronizando...</div>`;

    const overrides = readJsonStorage(STORAGE_KEYS.catalogOverrides, {});
    let items = Array.isArray(overrides[gameKey])
        ? [...overrides[gameKey]]
        : [...(baseCatalogPrices[gameKey] || [])];

    const remoteDoc = await getConfigDoc(`prices_${gameKey}`);
    if (remoteDoc && Array.isArray(remoteDoc.items)) {
        items = remoteDoc.items;
        overrides[gameKey] = items;
        writeJsonStorage(STORAGE_KEYS.catalogOverrides, overrides);
    }

    currentCatalogItemsMap[gameKey] = items;
    discountCatalogCache[gameKey] = items;
    renderCatalogAdminView(gameKey, items);
};

window.updateSinglePrice = async function(gameKey, index) {
    const nameInput = document.getElementById(`name-input-${gameKey}-${index}`);
    const priceInput = document.getElementById(`price-input-${gameKey}-${index}`);
    const categoryInput = document.getElementById(`category-input-${gameKey}-${index}`);

    if (!priceInput) return;

    const newName = nameInput ? nameInput.value.trim() : "";
    const newPrice = parseFloat(priceInput.value);

    if (!newName) {
        showNotification("Atención", "El nombre del producto no puede estar vacío.", "warning");
        return;
    }

    if (isNaN(newPrice) || newPrice < 0) {
        showNotification("Atención", "Precio no válido.", "warning");
        return;
    }

    const items = [...(currentCatalogItemsMap[gameKey] || baseCatalogPrices[gameKey] || [])];
    if (!items[index]) return;

    items[index].name = newName;
    items[index].price = newPrice;
    if (categoryInput && categoryInput.value) {
        items[index].category = categoryInput.value;
        activeFreeFireSection = categoryInput.value;
    }

    await persistCatalogForGame(gameKey, items);
    renderCatalogAdminView(gameKey, items);
    showNotification("¡Actualizado!", `"${newName}" guardado ($${newPrice.toFixed(2)}).`, "success");
};

window.updateSinglePaypalUrl = async function(gameKey, index) {
    const input = document.getElementById(`paypal-input-${gameKey}-${index}`);
    if (!input) return;
    const newPaypalUrl = input.value.trim();

    const items = [...(currentCatalogItemsMap[gameKey] || baseCatalogPrices[gameKey] || [])];
    if (!items[index]) return;

    items[index].paypalUrl = newPaypalUrl;
    await persistCatalogForGame(gameKey, items);
    showNotification("¡Enlace Actualizado!", "El link de PayPal se guardó correctamente.", "success");
};

window.addNewProductToCatalog = function(gameKey) {
    const modal = document.getElementById("addProductModal");
    if (!modal) return;
    modal.dataset.gameKey = gameKey;
    document.getElementById("modal-product-name").value = "";
    document.getElementById("modal-product-price").value = "";
    document.getElementById("modal-product-limit").value = "Ilimitado";
    const offerInput = document.getElementById("modal-product-offer-duration");
    if (offerInput) offerInput.value = "";

    let extraContainer = document.getElementById("modal-extra-fields");
    if (!extraContainer) {
        extraContainer = document.createElement("div");
        extraContainer.id = "modal-extra-fields";
        extraContainer.className = "space-y-4 pt-2";
        const limitSelect = document.getElementById("modal-product-limit");
        limitSelect?.parentNode?.insertBefore(extraContainer, limitSelect.nextSibling);
    }

    let extraHtml = "";
    if (gameKey === "freefire") {
        extraHtml += `
            <div class="space-y-1">
                <label class="block text-xs font-semibold text-gray-300 uppercase">Pestaña / Categoría:</label>
                <select id="modal-product-category" class="w-full bg-cyber-dark border border-cyber-border rounded-xl px-4 py-3 text-white text-xs focus:outline-none focus:border-cyber-neonCyan font-semibold">
                    ${FREEFIRE_CATEGORIES.map((c) => `<option value="${c}" ${c === activeFreeFireSection ? "selected" : ""}>${c}</option>`).join("")}
                </select>
            </div>
        `;
    }

    if (gameKey === "subscriptions") {
        extraHtml += `
            <div class="space-y-1">
                <label class="block text-xs font-semibold text-gray-300 uppercase">Duración de Cobro:</label>
                <select id="modal-product-duration-type" onchange="toggleCustomDurationInput()" class="w-full bg-cyber-dark border border-cyber-border rounded-xl px-4 py-3 text-white text-xs focus:outline-none focus:border-cyber-neonCyan font-semibold">
                    <option value="Mes">Mes (/Mes)</option>
                    <option value="Año">Año (/Año)</option>
                </select>
            </div>
        `;
    }

    extraHtml += `
        <div id="modal-stock-input-wrapper" class="hidden space-y-1">
            <label class="block text-xs font-semibold text-gray-300 uppercase">Cantidad de Stock Disponible:</label>
            <input type="number" id="modal-product-stock-qty" placeholder="Ej. 10" min="1" class="w-full bg-cyber-dark border border-cyber-border rounded-xl px-4 py-3 text-white text-xs focus:outline-none focus:border-cyber-neonCyan">
        </div>
    `;
    extraContainer.innerHTML = extraHtml;

    const limitSelect = document.getElementById("modal-product-limit");
    limitSelect.onchange = function() {
        const stockWrapper = document.getElementById("modal-stock-input-wrapper");
        if (stockWrapper) {
            stockWrapper.classList.toggle("hidden", this.value !== "Limitado");
        }
    };

    modal.classList.remove("hidden");
};

window.toggleCustomDurationInput = function() {
    const durationType = document.getElementById("modal-product-duration-type")?.value;
    const customDaysWrapper = document.getElementById("modal-custom-days-wrapper");
    if (customDaysWrapper) {
        customDaysWrapper.classList.toggle("hidden", durationType !== "Personalizado");
    }
};

window.closeAddProductModal = function() {
    document.getElementById("addProductModal")?.classList.add("hidden");
};

window.submitNewProductModal = async function() {
    const modal = document.getElementById("addProductModal");
    if (!modal) return;
    const gameKey = modal.dataset.gameKey;
    const name = document.getElementById("modal-product-name").value.trim();
    const price = parseFloat(document.getElementById("modal-product-price").value);
    const limitType = document.getElementById("modal-product-limit").value;
    const offerDuration = document.getElementById("modal-product-offer-duration")?.value.trim() || null;
    const category = gameKey === "freefire"
        ? (document.getElementById("modal-product-category")?.value || activeFreeFireSection || "Diamantes")
        : null;

    let duration = "Mes";
    if (gameKey === "subscriptions") {
        duration = document.getElementById("modal-product-duration-type")?.value || "Mes";
    }

    const stockQty = parseInt(document.getElementById("modal-product-stock-qty")?.value, 10) || 0;

    if (!name || isNaN(price) || price < 0) {
        showNotification("Atención", "Completa los campos correctamente.", "warning");
        return;
    }

    if (limitType === "Limitado" && stockQty <= 0) {
        showNotification("Atención", "Ingresa una cantidad de stock válida.", "warning");
        return;
    }

    const items = [...(currentCatalogItemsMap[gameKey] || baseCatalogPrices[gameKey] || [])];
    const newProd = {
        id: `${gameKey}-${Date.now()}`,
        name,
        price,
        category,
        duration: gameKey === "subscriptions" ? duration : null,
        stockType: limitType,
        stock: limitType === "Limitado" ? stockQty : null,
        offerDuration: offerDuration || null,
        status: "disponible"
    };

    items.push(newProd);
    if (gameKey === "freefire" && category) {
        activeFreeFireSection = category;
    }
    await persistCatalogForGame(gameKey, items);
    renderCatalogAdminView(gameKey, items);
    closeAddProductModal();
    showNotification("¡Éxito!", "Producto agregado correctamente.", "success");
};

window.deleteCatalogItem = async function(gameKey, index) {
    if (!confirm("¿Eliminar este producto?")) return;
    const items = [...(currentCatalogItemsMap[gameKey] || baseCatalogPrices[gameKey] || [])];
    if (!items[index]) return;

    items.splice(index, 1);
    await persistCatalogForGame(gameKey, items);
    renderCatalogAdminView(gameKey, items);
    showNotification("Eliminado", "Producto removido.", "success");
};

window.toggleProductStatus = async function(gameKey, index) {
    const items = [...(currentCatalogItemsMap[gameKey] || baseCatalogPrices[gameKey] || [])];
    if (!items[index]) return;

    items[index].status = items[index].status === "disponible" ? "agotado" : "disponible";
    await persistCatalogForGame(gameKey, items);
    renderCatalogAdminView(gameKey, items);
    showNotification("Estado Actualizado", `Producto ${items[index].status.toUpperCase()}`, "info");
};

// ==========================================
// 7. ESTADÍSTICAS Y NOTIFICACIONES
// ==========================================
function updateAdminStats(orders) {
    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) =>
        (o.status || "").toLowerCase().includes("pendiente") || (o.status || "").toLowerCase().includes("verificaci")
    ).length;
    const totalRevenue = orders
        .filter((o) => ["verificada", "completada"].includes((o.status || "").toLowerCase()))
        .reduce((sum, o) => sum + Number(o.price || 0), 0);

    if (document.getElementById("stat-total-orders")) document.getElementById("stat-total-orders").innerText = totalOrders;
    if (document.getElementById("stat-pending-orders")) document.getElementById("stat-pending-orders").innerText = pendingOrders;
    if (document.getElementById("stat-total-revenue")) document.getElementById("stat-total-revenue").innerText = `$${totalRevenue.toFixed(2)}`;
}

function showNotification(title, msg) {
    const box = document.getElementById("notification-box");
    if (!box) return;
    document.getElementById("notif-title").innerText = title;
    document.getElementById("notif-msg").innerText = msg;
    box.classList.remove("translate-y-32", "opacity-0");
    setTimeout(() => box.classList.add("translate-y-32", "opacity-0"), 3500);
}

window.toggleNotifTargetInput = function() {
    const type = document.getElementById("admin-notif-type").value;
    const wrapper = document.getElementById("notif-user-target-wrapper");
    if (wrapper) {
        if (type === "user") {
            wrapper.classList.remove("hidden");
            loadClientsDropdown();
        } else {
            wrapper.classList.add("hidden");
        }
    }
};

window.sendSystemNotification = async function() {
    const type = document.getElementById("admin-notif-type").value;
    const targetUid = document.getElementById("admin-notif-target-uid")?.value.trim() || "";
    const category = document.getElementById("admin-notif-category").value;
    const title = document.getElementById("admin-notif-title").value.trim();
    const body = document.getElementById("admin-notif-body").value.trim();

    if (!title || !body || (type === "user" && !targetUid)) {
        showNotification("Atención", "Completa los campos obligatorios.", "warning");
        return;
    }

    const notifItem = {
        id: `NOTIF-${Date.now()}`,
        target: type === "global" ? "global" : targetUid,
        category,
        title,
        body,
        timestamp: new Date().toISOString()
    };

    const usersMap = await fetchMergedUsersMap();
    const targetIds = type === "global" ? Object.keys(usersMap) : [targetUid];

    for (const uid of targetIds) {
        const u = usersMap[uid];
        if (!u) continue;
        const list = Array.isArray(u.notifications) ? [...u.notifications] : [];
        list.unshift(notifItem);
        await saveUserToBackendAndLocal(uid, { notifications: list });
    }

    const globalNotifs = readJsonStorage(STORAGE_KEYS.adminNotifications, []);
    globalNotifs.unshift(notifItem);
    writeJsonStorage(STORAGE_KEYS.adminNotifications, globalNotifs);
    await saveConfigDoc("notifications", { items: globalNotifs });

    showNotification("¡Enviado!", "Notificación publicada.", "success");
    document.getElementById("admin-notif-title").value = "";
    document.getElementById("admin-notif-body").value = "";
};

window.loadClientsDropdown = async function() {
    const selectNotif = document.getElementById("admin-notif-target-uid");
    const selectManual = document.getElementById("admin-manual-uid");
    if (!selectNotif && !selectManual) return;

    const usersMap = await fetchMergedUsersMap();
    let optionsHtml = `<option value="">-- Selecciona un cliente --</option>`;

    Object.entries(usersMap).forEach(([uid, data]) => {
        const label = data.email || data.displayName || `Usuario (${uid.substring(0, 8)})`;
        optionsHtml += `<option value="${uid}">${label}</option>`;
    });

    if (selectNotif) selectNotif.innerHTML = optionsHtml;
    if (selectManual) selectManual.innerHTML = optionsHtml;
};

// ==========================================
// 8. GESTIÓN DE USUARIOS Y SALDOS
// ==========================================
window.loadAdminUsersBalance = async function() {
    const tableBody = document.getElementById("adminUsersBalanceTable");
    if (!tableBody) return;

    tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-400"><i class="fa-solid fa-spinner fa-spin text-xl text-cyber-neonCyan mr-2"></i>Calculando saldos...</td></tr>`;

    try {
        const usersMap = await fetchMergedUsersMap();
        const usersList = Object.entries(usersMap).map(([uid, userData]) => {
            const orders = Array.isArray(userData.orders) ? userData.orders : [];
            const totalSpent = orders.reduce((acc, ord) => acc + Number(ord.price || 0), 0);
            return { uid, ...userData, totalSpent };
        });

        if (usersList.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-500">No hay usuarios registrados.</td></tr>`;
            return;
        }

        usersList.sort((a, b) => Number(b.saldo || 0) - Number(a.saldo || 0));

        tableBody.innerHTML = usersList.map((user) => {
            const saldo = parseFloat(user.saldo || 0);
            const totalSpent = parseFloat(user.totalSpent || 0);
            const isVerified = user.profileCompleted || user.email;
            const verifyBadge = isVerified
                ? `<span class="px-2.5 py-1 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 text-[10px] font-bold">Verificado</span>`
                : `<span class="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] font-bold">Pendiente</span>`;

            return `
                <tr class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors">
                    <td class="p-3 text-white font-semibold flex items-center space-x-2">
                        <img src="${user.photoURL || "https://via.placeholder.com/32"}" class="w-6 h-6 rounded-full border border-cyber-neonCyan object-cover">
                        <span>${user.displayName || "Usuario Zenith"}</span>
                    </td>
                    <td class="p-3 text-cyber-neonCyan font-mono text-xs">${user.email || "Sin correo"}</td>
                    <td class="p-3 text-center">${verifyBadge}</td>
                    <td class="p-3 text-right font-orbitron font-bold text-sm ${saldo > 0 ? "text-cyber-neonGreen" : "text-gray-400"}">$${saldo.toFixed(2)}</td>
                    <td class="p-3 text-right font-orbitron font-bold text-sm text-pink-400">$${totalSpent.toFixed(2)}</td>
                </tr>
            `;
        }).join("");
    } catch (error) {
        tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-red-400">Error al cargar usuarios.</td></tr>`;
    }
};

window.verifyUserByEmail = async function() {
    const emailInput = document.getElementById("search-user-email");
    const emailToSearch = emailInput ? emailInput.value.trim().toLowerCase() : "";
    if (!emailToSearch) return;

    const usersMap = await fetchMergedUsersMap();
    let foundUser = null;

    Object.entries(usersMap).forEach(([uid, data]) => {
        if (data.email && data.email.toLowerCase() === emailToSearch) {
            foundUser = { uid, ...data };
        }
    });

    if (!foundUser) {
        showNotification("No Encontrado", "El correo no está registrado.", "error");
        return;
    }

    const totalSpent = (foundUser.orders || []).reduce((acc, ord) => acc + Number(ord.price || 0), 0);

    document.getElementById("check-user-name").innerText = foundUser.displayName || "Usuario Zenith";
    document.getElementById("check-user-email").innerText = foundUser.email;
    document.getElementById("check-user-photo").src = foundUser.photoURL || "https://via.placeholder.com/40";
    document.getElementById("check-user-balance").innerText = `$${parseFloat(foundUser.saldo || 0).toFixed(2)}`;
    document.getElementById("check-user-spent").innerText = `$${totalSpent.toFixed(2)}`;
    document.getElementById("user-check-result")?.classList.remove("hidden");

    showNotification("Usuario Verificado", `Datos cargados para ${foundUser.email}`, "success");
};

// ==========================================
// 9. ESCUCHADOR EN TIEMPO REAL (POLLING API)
// ==========================================
function requestAdminNotificationPermission() {
    if ("Notification" in window && Notification.permission !== "granted") {
        Notification.requestPermission();
    }
}

function initAdminOrderListener() {
    requestAdminNotificationPermission();
    if (adminPollingTimer) clearInterval(adminPollingTimer);

    const checkUpdates = async () => {
        const usersMap = await fetchMergedUsersMap();
        const now = Date.now();
        let hasNew = false;

        Object.values(usersMap).forEach((u) => {
            (u.orders || []).forEach((ord) => {
                if (!ord.id || knownOrderIds.has(ord.id)) return;
                knownOrderIds.add(ord.id);

                const orderTime = new Date(ord.timestamp || 0).getTime();
                if (now - orderTime <= 60000) {
                    hasNew = true;
                    const userEmail = ord.subEmail || ord.userEmail || u.email || "Cliente Zenith";
                    const productName = ord.product || ord.game || "Recarga";
                    const price = Number(ord.price || 0).toFixed(2);

                    if ("Notification" in window && Notification.permission === "granted") {
                        new Notification("🚨 AVISO DE RECARGA / COMPRA", {
                            body: `ID: ${String(ord.id).substring(0, 8)}\nCORREO: ${userEmail}\nPRODUCTO: ${productName}\nMONTO: $${price}`,
                            icon: "https://cdn-icons-png.flaticon.com/512/3176/3176363.png"
                        });
                    }
                    showNotification("Nueva Compra Detectada", `Producto: ${productName} ($${price})`, "success");
                }
            });
        });

        if (hasNew) {
            loadAdminOrders();
            loadAdminUsersBalance();
            loadAdminActiveLoadingUsers();
        }
    };

    checkUpdates();
    adminPollingTimer = setInterval(checkUpdates, 15000);
}

// ==========================================
// DICCIONARIO GEOGRÁFICO INTEGRAL DEL ECUADOR
// ==========================================
const ecuadorGeography = {
    Costa: {
        Guayas: {
            "Pedro Carbo": ["Sabanilla", "Valle de la Virgen", "Pedro Carbo Centro", "Velasco Ibarra"],
            Guayaquil: ["Tarqui", "Pascuales", "Ximena", "Febres Cordero", "Chongón", "Posorja", "Tenguel"],
            Daule: ["Daule Centro", "La Aurora", "Limonal", "Los Lojas", "El Salitre"],
            Salitre: ["Salitre Centro", "Gral. Vernaza", "La Victoria", "Junquillal"],
            Samborondón: ["Samborondón Centro", "La Puntilla", "Tarifa"],
            Balzar: ["Balzar Centro"],
            Colimes: ["Colimes Centro", "San Jacinto"],
            "Santa Lucía": ["Santa Lucía Centro"],
            "Lomas de Sargentillo": ["Lomas Centro"],
            Nobol: ["Narcisa de Jesús"],
            Palestina: ["Palestina Centro"],
            "Isidro Ayora": ["Isidro Ayora Centro"],
            Milagro: ["Milagro Centro", "Chobo", "Mariscal Sucre"],
            Durán: ["Eloy Alfaro", "El Recreo"],
            "El Empalme": ["Velasco Ibarra", "Guayas", "El Rosario"]
        },
        "Manabí": {
            Portoviejo: ["Portoviejo Centro", "Crucita", "18 de Octubre", "Andrés de Vera", "Pichincha"],
            Manta: ["Manta Centro", "Tarqui", "Los Esteros", "San Mateo", "El Aromo"],
            Chone: ["Chone Centro", "Santa Rita", "Eloy Alfaro"],
            "Monte Cristi": ["Montecristi Centro", "La Pila"],
            Jipijapa: ["Jipijapa Centro", "Puerto Cayo"],
            Pedernales: ["Pedernales Centro", "Cojimíes"]
        },
        "Los Ríos": {
            Babahoyo: ["Babahoyo Centro", "Barreiro", "Caracol", "La Unión", "Puebloviejo"],
            Quevedo: ["Quevedo Centro", "San Camilo", "Viva Alfaro", "Venus del Río"],
            "Buena Fe": ["San Jacinto de Buena Fe", "Patricia Pilar"],
            Vinces: ["Vinces Centro", "Antonio Sotomayor"],
            Ventanas: ["Ventanas Centro", "Zapotal"]
        },
        "Santa Elena": {
            "Santa Elena": ["Santa Elena Centro", "Ballenita", "Manglaralto", "Montañita", "Colonche"],
            Salinas: ["Salinas Centro", "Anconcito", "San José de Ancón"],
            "La Libertad": ["La Libertad Centro"]
        },
        "El Oro": {
            Machala: ["Machala Centro", "Puerto Bolívar", "El Cambio"],
            Huaquillas: ["Huaquillas Centro"],
            Pasaje: ["Pasaje Centro", "Buenavista"]
        },
        Esmeraldas: {
            Esmeraldas: ["Esmeraldas Centro", "Vuelta Larga", "Tonsupa"],
            Atacames: ["Atacames Centro", "Súa", "Tonsupa", "Same"]
        },
        "Santo Domingo de los Tsáchilas": {
            "Santo Domingo": ["Santo Domingo Centro", "Alluriquín", "Luz de América"],
            "La Concordia": ["La Concordia Centro", "Plan Piloto"]
        }
    },
    Sierra: {
        Pichincha: {
            Quito: ["Iñaquito", "Carcelén", "Quitumbe", "Calderón", "Cotocollao", "Cumbayá", "Tumbaco"],
            "Rumiñahui": ["Sangolquí", "San Rafael"]
        },
        Azuay: {
            Cuenca: ["Cuenca Centro", "El Sagrario", "Yanuncay", "Ricaurte", "Turi", "Sayausí"]
        },
        Tungurahua: {
            Ambato: ["Ambato Centro", "Atocha", "Ficoa", "Huachi Grande"],
            "Baños": ["Baños de Agua Santa"]
        }
    },
    Oriente: {
        Napo: { Tena: ["Tena Centro", "Ahuano"] },
        Pastaza: { Puyo: ["Puyo Centro", "Shell"] }
    },
    Insular: {
        "Galápagos": {
            "Santa Cruz": ["Puerto Ayora"],
            "San Cristóbal": ["Puerto Baquerizo Moreno"],
            Isabela: ["Puerto Villamil"]
        }
    }
};

window.onRegionChange = function(regionName) {
    const provinceSelect = document.getElementById("adminTopProvince");
    if (!provinceSelect) return;

    const provinces = ecuadorGeography[regionName] ? Object.keys(ecuadorGeography[regionName]) : [];
    provinceSelect.innerHTML = provinces.map((p) => `<option value="${p}">${p}</option>`).join("");
    if (provinces.length > 0) window.onProvinceChange(provinces[0]);
};

window.onProvinceChange = function(provinceName) {
    const regionName = document.getElementById("adminTopRegion")?.value || "Costa";
    const cantonSelect = document.getElementById("adminTopCanton");
    if (!cantonSelect) return;

    const cantons = ecuadorGeography[regionName]?.[provinceName]
        ? Object.keys(ecuadorGeography[regionName][provinceName])
        : [];

    cantonSelect.innerHTML = cantons.map((c) => `<option value="${c}">${c}</option>`).join("");
    if (cantons.length > 0) window.onCantonChange(cantons[0]);
};

window.onCantonChange = function(cantonName) {
    const regionName = document.getElementById("adminTopRegion")?.value || "Costa";
    const provinceName = document.getElementById("adminTopProvince")?.value || "Guayas";
    const sectorSelect = document.getElementById("adminTopSector");
    if (!sectorSelect) return;

    const sectors = ecuadorGeography[regionName]?.[provinceName]?.[cantonName] || [cantonName];
    sectorSelect.innerHTML = sectors.map((s) => `<option value="${s}">${s}</option>`).join("");
};

document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("adminTopRegion")) {
        window.onRegionChange("Costa");
    }
});

// ==========================================
// 10. GESTIÓN DEL TOP VIP CON BADGE DE VERIFICACIÓN
// ==========================================
window.loadAdminTopBuyers = async function() {
    const tableBody = document.getElementById("adminTopBuyersTableBody");
    if (!tableBody) return;

    const selectedFilter = document.getElementById("adminTopCityFilter")?.value.trim() || "Velasco Ibarra";
    let rankingsMap = readJsonStorage(STORAGE_KEYS.topRankings, {});

    const remote = await getConfigDoc("top_rankings");
    if (remote && remote.rankings) {
        rankingsMap = remote.rankings;
        writeJsonStorage(STORAGE_KEYS.topRankings, rankingsMap);
    }

    const buyers = Array.isArray(rankingsMap[selectedFilter]) ? rankingsMap[selectedFilter] : [];

    if (buyers.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-500">No hay registros para <strong>${selectedFilter}</strong>.</td></tr>`;
        return;
    }

    const medals = ["🥇", "🥈", "🥉"];
    tableBody.innerHTML = buyers.map((buyer, index) => {
        const verifiedBadge = buyer.verified ? `<i class="fa-solid fa-circle-check text-cyan-400 ml-1" title="Verificado"></i>` : "";
        return `
            <tr class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors text-xs">
                <td class="p-3 font-bold text-amber-400 text-sm">${medals[index] || `#${index + 1}`}</td>
                <td class="p-3 font-bold text-white flex items-center">${buyer.name} ${verifiedBadge}</td>
                <td class="p-3 text-[10px] text-gray-300 font-mono">${buyer.sector}</td>
                <td class="p-3 font-orbitron font-bold text-cyber-neonGreen">$${parseFloat(buyer.total || 0).toFixed(2)}</td>
                <td class="p-3 text-center">
                    <button onclick="removeBuyerFromTop('${buyer.name}', '${selectedFilter}')" class="px-3 py-1.5 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 hover:bg-red-600 hover:text-white transition-all text-xs font-bold">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join("");
};

window.addOrUpdateTopBuyer = async function() {
    const name = document.getElementById("adminTopName")?.value.trim().toUpperCase() || "";
    const region = document.getElementById("adminTopRegion")?.value || "Costa";
    const province = document.getElementById("adminTopProvince")?.value || "Guayas";
    const canton = document.getElementById("adminTopCanton")?.value || "Pedro Carbo";
    const sector = document.getElementById("adminTopSector")?.value || "Velasco Ibarra";
    const amount = parseFloat(document.getElementById("adminTopAmount")?.value || 0);
    const verified = document.getElementById("adminTopVerified")?.checked || false;

    if (!name || isNaN(amount) || amount <= 0) {
        alert("Ingresa un nombre de usuario y un valor válido.");
        return;
    }

    const rankingsMap = readJsonStorage(STORAGE_KEYS.topRankings, {});
    const currentBuyers = Array.isArray(rankingsMap[sector]) ? [...rankingsMap[sector]] : [];

    const existingIndex = currentBuyers.findIndex((b) => b.name.toUpperCase() === name);
    if (existingIndex !== -1) {
        currentBuyers[existingIndex] = { name, region, province, canton, sector, total: amount, verified };
    } else {
        currentBuyers.push({ name, region, province, canton, sector, total: amount, verified });
    }

    currentBuyers.sort((a, b) => b.total - a.total);
    rankingsMap[sector] = currentBuyers;

    writeJsonStorage(STORAGE_KEYS.topRankings, rankingsMap);
    await saveConfigDoc("top_rankings", { rankings: rankingsMap });

    document.getElementById("adminTopName").value = "";
    document.getElementById("adminTopAmount").value = "";
    document.getElementById("adminTopVerified").checked = false;

    const filterInput = document.getElementById("adminTopCityFilter");
    if (filterInput) filterInput.value = sector;
    loadAdminTopBuyers();
    showNotification("¡Guardado!", `VIP registrado con verificación en ${sector}.`, "success");
};

window.removeBuyerFromTop = async function(userName, locationKey) {
    if (!confirm(`¿Remover a ${userName} de ${locationKey}?`)) return;

    const rankingsMap = readJsonStorage(STORAGE_KEYS.topRankings, {});
    if (!Array.isArray(rankingsMap[locationKey])) return;

    rankingsMap[locationKey] = rankingsMap[locationKey].filter(
        (b) => b.name.toUpperCase() !== userName.toUpperCase()
    );
    writeJsonStorage(STORAGE_KEYS.topRankings, rankingsMap);
    await saveConfigDoc("top_rankings", { rankings: rankingsMap });
    loadAdminTopBuyers();
    showNotification("Removido", "Usuario borrado del ranking.", "info");
};

// ==========================================
// CONTROL DE APAGADO Y ENCENDIDO REMOTO (ADMIN)
// ==========================================
window.toggleWebsitePower = async function(turnOn) {
    if (!isAdminSessionValid()) {
        showNotification("Acceso Denegado", `Debes iniciar sesión con Google (${REQUIRED_ADMIN_GOOGLE_EMAIL}).`, "error");
        return;
    }

    const customMessage = document.getElementById("admin-maintenance-msg")?.value
        || "HOLA ESTIMADO USUARIO ESTA PAGINA WEB ESTA EN MATENIMIENTO O CERRADO POR HORA LA PAGINA SE ABRE SI EL ADMINISTRADOR LO DESEA";

    const statusPayload = {
        status: turnOn ? "on" : "off",
        closed: !turnOn,
        message: customMessage,
        updatedAt: new Date().toISOString(),
        updatedBy: localStorage.getItem(STORAGE_KEYS.adminEmail) || REQUIRED_ADMIN_GOOGLE_EMAIL
    };

    writeJsonStorage(STORAGE_KEYS.siteStatus, statusPayload);
    await saveConfigDoc("website_status", statusPayload);
    await apiPhpAction({
        action: "admin_set_system_power",
        online: Boolean(turnOn),
        maintenance_msg: customMessage
    }).catch(() => {});

    if (turnOn) {
        showNotification("¡Sistema Encendido!", "La página web está operando con normalidad.", "success");
    } else {
        showNotification("¡Sistema Apagado!", "La página web ha sido puesta en mantenimiento.", "error");
    }
};

// ==========================================
// GESTIÓN DE USUARIOS CON PANTALLA DE CARGA ACTIVA
// ==========================================
window.loadAdminActiveLoadingUsers = async function() {
    const tableBody = document.getElementById("admin-active-loading-table-body");
    if (!tableBody) return;

    tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-400"><i class="fa-solid fa-spinner fa-spin text-cyan-400 mr-2"></i>Buscando órdenes pendientes...</td></tr>`;

    try {
        const usersMap = await fetchMergedUsersMap();
        const activeOrders = [];

        Object.entries(usersMap).forEach(([userId, userData]) => {
            (userData.orders || []).forEach((ord) => {
                const status = (ord.status || "").toLowerCase();
                if (status.includes("pendiente") || status.includes("verificaci") || status.includes("recargando")) {
                    activeOrders.push({
                        ...ord,
                        userId,
                        userEmail: ord.userEmail || userData.email || "Cliente Zenith"
                    });
                }
            });
        });

        if (activeOrders.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-500">No hay usuarios con pantalla de carga activa en este momento.</td></tr>`;
            return;
        }

        tableBody.innerHTML = activeOrders.map((ord) => `
            <tr id="row-order-${ord.id}" class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors">
                <td class="p-3 text-white font-mono text-[10px]">
                    <span class="font-bold text-cyber-neonCyan block">${ord.userEmail}</span>
                    <span class="text-gray-500">UID: ${String(ord.userId).substring(0, 8)}...</span>
                </td>
                <td class="p-3">
                    <span class="font-bold text-white block">${ord.product}</span>
                    <span class="text-[10px] text-gray-400">${ord.game} ($${Number(ord.price || 0).toFixed(2)})</span>
                </td>
                <td class="p-3 font-mono text-amber-400 font-bold">${ord.playerId || "N/A"}</td>
                <td class="p-3">
                    <input type="text" id="reason-${ord.id}" placeholder="Escribe el motivo..." value="¡Tu recarga ha sido verificada con éxito!" class="w-full bg-cyber-dark border border-cyber-border rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-cyber-neonCyan">
                </td>
                <td class="p-3 text-center space-x-2 whitespace-nowrap">
                    <button onclick="resolveActiveLoadingOrder('${ord.userId}', '${ord.id}', 'Verificada')" class="px-3 py-2 rounded-xl bg-green-600/20 border border-green-500/40 text-green-400 hover:bg-green-600 hover:text-black font-bold text-xs transition-all">
                        <i class="fa-solid fa-check mr-1"></i> Aceptar
                    </button>
                    <button onclick="resolveActiveLoadingOrder('${ord.userId}', '${ord.id}', 'Rechazada')" class="px-3 py-2 rounded-xl bg-red-600/20 border border-red-500/40 text-red-400 hover:bg-red-600 hover:text-black font-bold text-xs transition-all">
                        <i class="fa-solid fa-xmark mr-1"></i> Rechazar
                    </button>
                </td>
            </tr>
        `).join("");
    } catch (e) {
        console.error(e);
        tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-red-400">Error al cargar la lista de órdenes activas.</td></tr>`;
    }
};

window.resolveActiveLoadingOrder = async function(userId, orderId, decision) {
    const reasonInput = document.getElementById(`reason-${orderId}`);
    const customReason = reasonInput
        ? reasonInput.value.trim()
        : (decision === "Verificada" ? "¡Tu recarga ha sido acreditada con éxito!" : "Comprobante no válido o ID incorrecto.");

    const usersMap = await fetchMergedUsersMap();
    const user = usersMap[userId];
    if (!user) return;

    const updatedOrders = (user.orders || []).map((o) =>
        o.id === orderId ? { ...o, status: decision, reason: customReason } : o
    );
    const updatedNotifs = Array.isArray(user.notifications) ? [...user.notifications] : [];
    updatedNotifs.unshift({
        id: `NOTIF-${Date.now()}`,
        target: userId,
        category: decision === "Verificada" ? "success" : "failed",
        title: decision === "Verificada" ? "🎉 ¡Recarga Verificada!" : "❌ Recarga No Verificada",
        body: customReason,
        timestamp: new Date().toISOString()
    });

    await saveUserToBackendAndLocal(userId, {
        orders: updatedOrders,
        notifications: updatedNotifs
    });

    showNotification("¡Orden Actualizada!", `El pedido fue marcado como ${decision}.`, decision === "Verificada" ? "success" : "warning");
    loadAdminActiveLoadingUsers();
    loadAdminOrders();
};

// ==========================================
// GESTIÓN DE MODERADORES Y SALDOS EN ADMIN
// ==========================================
window.handleCreateModerator = async function(event) {
    if (event) event.preventDefault();

    const usernameInput = document.getElementById("adminModUsername");
    const passwordInput = document.getElementById("adminModPassword");
    const nameInput = document.getElementById("adminModName");
    const initDepositInput = document.getElementById("adminModInitDeposit");

    const username = usernameInput ? usernameInput.value.trim().toLowerCase() : "";
    const password = passwordInput ? passwordInput.value.trim() : "";
    const name = nameInput ? nameInput.value.trim() : "";
    const depositBalance = parseFloat(initDepositInput ? initDepositInput.value : 0) || 0;

    if (!username || !password || !name) {
        showNotification("Atención", "Por favor completa todos los campos del moderador.", "warning");
        return;
    }

    const modsMap = readJsonStorage(STORAGE_KEYS.adminModerators, {});
    modsMap[username] = {
        id: username,
        password,
        name,
        active: true,
        depositBalance,
        purchaseBalance: 0,
        totalWithdrawals: 0,
        createdAt: new Date().toISOString()
    };

    writeJsonStorage(STORAGE_KEYS.adminModerators, modsMap);
    await saveConfigDoc("moderators", { moderators: modsMap });

    showNotification("¡Éxito!", `Moderador @${username} creado con un Saldo de Depósito de $${depositBalance.toFixed(2)}.`, "success");
    document.getElementById("adminAddModeratorForm")?.reset();
    loadAdminModerators();
};

window.loadAdminModerators = async function() {
    const tableBody = document.getElementById("adminModeratorsTableBody");
    if (!tableBody) return;

    let modsMap = readJsonStorage(STORAGE_KEYS.adminModerators, {});
    const remote = await getConfigDoc("moderators");
    if (remote && remote.moderators) {
        modsMap = remote.moderators;
        writeJsonStorage(STORAGE_KEYS.adminModerators, modsMap);
    }

    const mods = Object.values(modsMap);
    if (mods.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="7" class="p-6 text-center text-gray-500">No hay moderadores registrados.</td></tr>`;
        return;
    }

    tableBody.innerHTML = mods.map((m) => {
        const dBal = Number(m.depositBalance || 0);
        const pBal = Number(m.purchaseBalance || 0);
        const wBal = Number(m.totalWithdrawals || 0);

        const statusBadge = m.active !== false
            ? `<span class="px-2 py-1 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 font-bold text-[10px]">Activo</span>`
            : `<span class="px-2 py-1 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 font-bold text-[10px]">Inactivo</span>`;

        return `
            <tr class="border-b border-cyber-border hover:bg-cyber-dark/45 transition-colors">
                <td class="p-3">
                    <span class="font-mono font-bold text-cyber-neonCyan block">@${m.id}</span>
                    <span class="text-white font-semibold text-[11px]">${m.name || "N/A"}</span>
                </td>
                <td class="p-3 font-mono text-gray-300">${m.password}</td>
                <td class="p-3 font-orbitron font-bold text-amber-400">$${dBal.toFixed(2)}</td>
                <td class="p-3 font-orbitron font-bold text-cyber-neonGreen">$${pBal.toFixed(2)}</td>
                <td class="p-3 font-orbitron font-bold text-pink-400">$${wBal.toFixed(2)}</td>
                <td class="p-3">${statusBadge}</td>
                <td class="p-3 text-center space-x-1 whitespace-nowrap">
                    <button onclick="editAdminModeratorBalances('${m.id}', ${dBal}, ${pBal}, ${wBal})" class="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyber-neonCyan hover:bg-cyber-neonCyan hover:text-black transition-all text-[11px] font-bold border border-cyan-500/40" title="Editar Saldos">
                        <i class="fa-solid fa-wallet mr-1"></i> Saldos
                    </button>
                    <button onclick="toggleAdminModeratorStatus('${m.id}', ${m.active !== false})" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500 hover:text-black transition-all text-[11px] font-bold border border-amber-500/30">
                        ${m.active !== false ? "Pausar" : "Activar"}
                    </button>
                    <button onclick="deleteAdminModerator('${m.id}')" class="px-2.5 py-1.5 rounded-lg bg-red-600/20 text-red-400 hover:bg-red-600 hover:text-white transition-all text-[11px] font-bold border border-red-500/40">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join("");
};

window.editAdminModeratorBalances = async function(username, currentDeposit, currentPurchase, currentWithdrawals) {
    const newDepositStr = prompt(`Editar SALDO DE DEPÓSITO para @${username} ($ USD):`, currentDeposit.toFixed(2));
    if (newDepositStr === null) return;

    const newPurchaseStr = prompt(`Editar SALDO DE COMPRA DE USUARIO para @${username} ($ USD):`, currentPurchase.toFixed(2));
    if (newPurchaseStr === null) return;

    const newWithdrawalStr = prompt(`Editar RETIRO TOTAL para @${username} ($ USD):`, currentWithdrawals.toFixed(2));
    if (newWithdrawalStr === null) return;

    const depositBalance = parseFloat(newDepositStr);
    const purchaseBalance = parseFloat(newPurchaseStr);
    const totalWithdrawals = parseFloat(newWithdrawalStr);

    if (isNaN(depositBalance) || isNaN(purchaseBalance) || isNaN(totalWithdrawals)) {
        showNotification("Error", "Ingresa valores numéricos válidos.", "error");
        return;
    }

    const modsMap = readJsonStorage(STORAGE_KEYS.adminModerators, {});
    if (!modsMap[username]) return;

    modsMap[username].depositBalance = depositBalance;
    modsMap[username].purchaseBalance = purchaseBalance;
    modsMap[username].totalWithdrawals = totalWithdrawals;

    writeJsonStorage(STORAGE_KEYS.adminModerators, modsMap);
    await saveConfigDoc("moderators", { moderators: modsMap });
    loadAdminModerators();
    showNotification("Saldos Actualizados", `Se actualizaron los montos de @${username}.`, "success");
};

window.toggleAdminModeratorStatus = async function(username, currentStatus) {
    const modsMap = readJsonStorage(STORAGE_KEYS.adminModerators, {});
    if (!modsMap[username]) return;

    modsMap[username].active = !currentStatus;
    writeJsonStorage(STORAGE_KEYS.adminModerators, modsMap);
    await saveConfigDoc("moderators", { moderators: modsMap });
    loadAdminModerators();
    showNotification("Estado Actualizado", `Moderador @${username} cambiado.`, "info");
};

window.deleteAdminModerator = async function(username) {
    if (!confirm(`¿Estás seguro de eliminar al moderador @${username}?`)) return;
    const modsMap = readJsonStorage(STORAGE_KEYS.adminModerators, {});
    delete modsMap[username];
    writeJsonStorage(STORAGE_KEYS.adminModerators, modsMap);
    await saveConfigDoc("moderators", { moderators: modsMap });
    loadAdminModerators();
    showNotification("Eliminado", `Moderador @${username} borrado.`, "success");
};