let API_BASE = String(
    window.ZENITH_API_BASE ||
    window.ZENITH_BOT_API ||
    localStorage.getItem("zenith_api_base_url") ||
    "https://confused-trowel-owl.ngrok-free.dev" // <-- 1. Cambia aquí la URL base / túnel
).replace(/\/+$/, "");

const API_KEY = window.ZENITH_API_KEY || "db_live_5b0b4c75d5273fc144ff0316d170479d82b5994e"; // <-- 2. Cambia aquí tu API Key (ej. zn_...)
const USERS_ENDPOINT = window.ZENITH_USERS_ENDPOINT || "/zenith/app.php"; // <-- 3. Cambia aquí la ruta de app.php

let apiSyncPromise = null;

function isRunningLocallyInBrowser() {
    const host = String(window.location?.hostname || "").toLowerCase();
    const protocol = String(window.location?.protocol || "").toLowerCase();
    return protocol === "http:" && (host === "localhost" || host === "127.0.0.1");
}

async function syncApiBaseUrl(force = false) {
    if (apiSyncPromise && !force) return apiSyncPromise;

    apiSyncPromise = (async () => {
        if (isRunningLocallyInBrowser()) {
            try {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 900);
                const res = await fetch("http://127.0.0.1:4040/api/tunnels", {
                    signal: controller.signal
                });
                clearTimeout(timer);

                if (res.ok) {
                    const data = await res.json();
                    const tunnels = Array.isArray(data.tunnels) ? data.tunnels : [];
                    const httpsTunnel =
                        tunnels.find((t) => String(t.public_url || "").startsWith("https://")) ||
                        tunnels[0];
                    const localNgrokUrl = String(httpsTunnel?.public_url || "").replace(/\/+$/, "");
                    if (localNgrokUrl) {
                        API_BASE = localNgrokUrl;
                        localStorage.setItem("zenith_api_base_url", localNgrokUrl);
                        return API_BASE;
                    }
                }
            } catch (_) {}
        }

        const configPaths = ["./api-config.json", "../api-config.json"];
        for (const path of configPaths) {
            try {
                const resGh = await fetch(`${path}?t=${Date.now()}`, {
                    cache: "no-store"
                });
                if (resGh.ok) {
                    const cfg = await resGh.json();
                    const ghUrl = String(cfg.apiUrl || "").replace(/\/+$/, "");
                    if (ghUrl) {
                        API_BASE = ghUrl;
                        localStorage.setItem("zenith_api_base_url", ghUrl);
                        return API_BASE;
                    }
                }
            } catch (_) {}
        }

        return API_BASE;
    })();

    try {
        return await apiSyncPromise;
    } finally {
        apiSyncPromise = null;
    }
}

const STORAGE_KEYS = {
    session: "zenith_local_session_v1",
    usersMap: "zenith_local_users_v1",
    phone: "zenith_user_phone",
    city: "zenith_user_city",
    region: "zenith_user_region",
    province: "zenith_user_province",
    canton: "zenith_user_canton",
    cookieConsent: "zenith_cookie_consent",
    pendingOrder: "zenith_pending_order_id",
    readNotifs: "zenith_read_notifications",
    pendingPaypal: "pending_paypal_session",
    zwoCard: "zwo_user_card",
    pointsConfig: "zenith_points_config",
    diamondPkgs: "zenith_diamond_points_packages",
    pointProds: "zenith_point_redeem_products",
    catalogOverrides: "zenith_catalog_overrides_v1",
    siteStatus: "zenith_site_status_v1",
    topRankings: "zenith_top_rankings_v1"
};

let currentUser = null;
let currentUserPhone = "";
let lastVerifiedNickname = "";
const awardedOrderIds = new Set();
const sentWhatsAppOrders = new Set();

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

async function apiRequest(endpoint, { method = "GET", body = null, useAuth = true } = {}) {
    await syncApiBaseUrl();
    const cleanBase = String(API_BASE || "").replace(/\/+$/, "");
    const cleanPath = String(endpoint || "").startsWith("/") ? endpoint : `/${endpoint}`;
    const headers = {
        "ngrok-skip-browser-warning": "true"
    };
    if (body !== null && body !== undefined) {
        headers["Content-Type"] = "application/json";
    }
    if (useAuth && API_KEY) {
        headers["x-api-key"] = API_KEY;
    }

    const res = await fetch(`${cleanBase}${cleanPath}`, {
        method,
        headers,
        body: body !== null && body !== undefined ? JSON.stringify(body) : undefined
    });

    const rawText = await res.text();
    let data = {};
    if (rawText) {
        try {
            data = JSON.parse(rawText);
        } catch {
            throw new Error("Respuesta JSON inválida del servidor.");
        }
    }

    if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
    }
    return data;
}

function getAllLocalUsers() {
    return readJsonStorage(STORAGE_KEYS.usersMap, {});
}

function saveAllLocalUsers(usersMap) {
    writeJsonStorage(STORAGE_KEYS.usersMap, usersMap);
}

function getUserRecord(userId) {
    if (!userId) return null;
    const usersMap = getAllLocalUsers();
    return usersMap[userId] || null;
}

function saveUserRecord(userId, patch = {}) {
    if (!userId) return null;
    const usersMap = getAllLocalUsers();
    const existing = usersMap[userId] || {
        uid: userId,
        email: "",
        displayName: "Usuario",
        photoURL: "https://api.dicebear.com/9.x/bottts-neutral/svg?seed=ZenithXmas",
        saldo: 0.0,
        points: 0,
        phone: "",
        phoneVerified: false,
        playerId: "",
        city: localStorage.getItem(STORAGE_KEYS.city) || "Velasco Ibarra",
        region: localStorage.getItem(STORAGE_KEYS.region) || "Costa",
        province: localStorage.getItem(STORAGE_KEYS.province) || "Guayas",
        canton: localStorage.getItem(STORAGE_KEYS.canton) || "Pedro Carbo",
        profileCompleted: false,
        orders: [],
        wallet_transactions: [],
        points_history: [],
        chat_messages: [],
        notifications: []
    };

    const updated = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString()
    };
    usersMap[userId] = updated;
    saveAllLocalUsers(usersMap);
    syncAccountSubscreenUI();
    return updated;
}

async function syncUserToBackend(userObj) {
    if (!userObj || !userObj.email) return;
    const cleanUsername = String(userObj.email).split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "");
    try {
        await apiRequest(USERS_ENDPOINT, {
            method: "POST",
            body: {
                action: "get_profile",
                uid: userObj.uid || cleanUsername,
                doc_id: userObj.uid || cleanUsername,
                name: userObj.displayName || userObj.email,
                username: cleanUsername,
                email: userObj.email,
                phone: userObj.phone || "",
                phone_verified: Boolean(userObj.phoneVerified) ? 1 : 0,
                player_id: userObj.playerId || "",
                balance: Number(userObj.saldo || 0),
                points: Number(userObj.points || 0)
            }
        });
    } catch (err) {
        console.warn("No se pudo sincronizar usuario con el servidor:", err?.message || err);
    }
}

function renderAccountHistorySubscreens() {
    const pagosList = document.getElementById("subscreen-pagos-list");
    const movList = document.getElementById("subscreen-movimiento-list");

    const activeUid = currentUser ? currentUser.uid : null;
    const rec = activeUid ? (getUserRecord(activeUid) || {}) : {};
    const orders = Array.isArray(rec.orders) ? rec.orders : [];
    const txs = Array.isArray(rec.wallet_transactions) ? rec.wallet_transactions : [];
    const ptsHist = Array.isArray(rec.points_history) ? rec.points_history : [];

    if (pagosList) {
        if (!activeUid) {
            pagosList.innerHTML = `<p class="text-xs text-gray-400 text-center py-6">Inicia sesión para ver tus compras y pagos de diamantes.</p>`;
        } else if (orders.length === 0) {
            pagosList.innerHTML = `<p class="text-xs text-gray-400 text-center py-6">Aún no tienes compras o pagos registrados.</p>`;
        } else {
            pagosList.innerHTML = orders.map((ord) => {
                const dateStr = ord.timestamp ? new Date(ord.timestamp).toLocaleString() : "Reciente";
                const statusBadge = String(ord.status || "COMPLETADO").toUpperCase();
                return `
                    <div class="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-700/80 flex items-center justify-between gap-3">
                        <div>
                            <p class="text-xs font-bold text-white">${ord.product || "Recarga"}</p>
                            <p class="text-[11px] text-gray-400">${ord.game || "Juego"} · ${ord.playerDetails || ord.playerId || "—"}</p>
                            <p class="text-[10px] text-gray-500 mt-0.5">${dateStr}</p>
                        </div>
                        <div class="text-right">
                            <p class="text-xs font-orbitron font-bold text-emerald-400">$${Number(ord.price || 0).toFixed(2)}</p>
                            <span class="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${statusBadge}</span>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    if (movList) {
        const combined = [
            ...txs.map((t) => ({
                title: t.bank || t.type || "Movimiento de saldo",
                detail: t.type || "MOVIMIENTO",
                amountText: `${t.type === "DEPOSITO" ? "+" : "-"}$${Number(t.amount || 0).toFixed(2)}`,
                amountClass: t.type === "DEPOSITO" ? "text-emerald-400" : "text-rose-400",
                ts: t.timestamp || ""
            })),
            ...ptsHist.map((p) => ({
                title: p.detail || p.type || "Movimiento de Points",
                detail: "POINTS",
                amountText: `${Number(p.points || 0) >= 0 ? "+" : ""}${Number(p.points || 0)} PTS`,
                amountClass: Number(p.points || 0) >= 0 ? "text-amber-300" : "text-cyan-300",
                ts: p.timestamp || ""
            }))
        ].sort((a, b) => new Date(b.ts || 0) - new Date(a.ts || 0));

        if (!activeUid) {
            movList.innerHTML = `<p class="text-xs text-gray-400 text-center py-6">Inicia sesión para ver tu historial de saldo, depósitos y canjes.</p>`;
        } else if (combined.length === 0) {
            movList.innerHTML = `<p class="text-xs text-gray-400 text-center py-6">Aún no tienes movimientos registrados.</p>`;
        } else {
            movList.innerHTML = combined.map((m) => {
                const dateStr = m.ts ? new Date(m.ts).toLocaleString() : "Reciente";
                return `
                    <div class="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-700/80 flex items-center justify-between gap-3">
                        <div>
                            <p class="text-xs font-bold text-white">${m.title}</p>
                            <p class="text-[10px] text-gray-400">${m.detail} · ${dateStr}</p>
                        </div>
                        <span class="text-xs font-orbitron font-bold ${m.amountClass}">${m.amountText}</span>
                    </div>
                `;
            }).join("");
        }
    }

    if (activeUid && (currentUser.uid || currentUser.email)) {
        const uidParam = encodeURIComponent(currentUser.uid || currentUser.email);
        apiRequest(`${USERS_ENDPOINT}?action=get_history&uid=${uidParam}`, { method: "GET" })
            .then((res) => {
                if (!res || !res.ok) return;
                const serverOrders = Array.isArray(res.orders) ? res.orders.map((o) => ({
                    id: `SRV-${o.id}`,
                    game: o.game,
                    product: o.pack_name,
                    price: Number(o.amount || 0),
                    playerId: o.player_id,
                    playerDetails: o.player_id ? `ID ${o.player_id}` : "",
                    paymentMethod: o.payment_method,
                    status: o.status,
                    timestamp: o.created_at
                })) : [];

                const serverMovs = Array.isArray(res.movements) ? res.movements.map((mv) => ({
                    id: `MOV-${mv.id}`,
                    type: mv.type,
                    amount: Math.abs(Number(mv.amount || 0)),
                    bank: mv.description,
                    status: mv.status,
                    timestamp: mv.created_at
                })) : [];

                if (serverOrders.length > 0 && pagosList) {
                    pagosList.innerHTML = serverOrders.map((ord) => `
                        <div class="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-700/80 flex items-center justify-between gap-3">
                            <div>
                                <p class="text-xs font-bold text-white">${ord.product}</p>
                                <p class="text-[11px] text-gray-400">${ord.game} · ${ord.playerDetails || "—"}</p>
                                <p class="text-[10px] text-gray-500 mt-0.5">${ord.timestamp || ""}</p>
                            </div>
                            <div class="text-right">
                                <p class="text-xs font-orbitron font-bold text-emerald-400">$${Number(ord.price || 0).toFixed(2)}</p>
                                <span class="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${ord.status || "COMPLETADO"}</span>
                            </div>
                        </div>
                    `).join("");
                }

                if (serverMovs.length > 0 && movList) {
                    movList.innerHTML = serverMovs.map((m) => `
                        <div class="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-700/80 flex items-center justify-between gap-3">
                            <div>
                                <p class="text-xs font-bold text-white">${m.bank}</p>
                                <p class="text-[10px] text-gray-400">${m.type} · ${m.timestamp || ""}</p>
                            </div>
                            <span class="text-xs font-orbitron font-bold ${m.type === "DEPOSITO" ? "text-emerald-400" : "text-amber-300"}">$${Number(m.amount || 0).toFixed(2)}</span>
                        </div>
                    `).join("");
                }
            })
            .catch(() => {});
    }
}

function syncAccountSubscreenUI() {
    const emailEl = document.getElementById("subscreen-email");
    const titleEl = document.getElementById("subscreen-title");
    const ptsEl = document.getElementById("subscreen-points");
    const avatarEl = document.getElementById("subscreen-avatar");
    const walletBalEl = document.getElementById("subscreen-wallet-balance");
    const walletPtsEl = document.getElementById("subscreen-wallet-points");

    const profEmail = document.getElementById("prof-email");
    const profPhone = document.getElementById("prof-phone");
    const profSaldo = document.getElementById("prof-saldo");
    const profSector = document.getElementById("prof-sector");
    const profPlayerId = document.getElementById("prof-playerid");

    if (!currentUser) {
        if (titleEl) titleEl.textContent = "Mi cuenta";
        if (emailEl) emailEl.textContent = "Inicia sesión para ver tu cuenta";
        if (ptsEl) ptsEl.textContent = "0 PTS";
        if (walletBalEl) walletBalEl.textContent = "$0.00";
        if (walletPtsEl) walletPtsEl.textContent = "0 PTS";
        if (profEmail) profEmail.textContent = "—";
        if (profSaldo) profSaldo.textContent = "$0.00";
        if (profPlayerId) profPlayerId.textContent = "—";
        if (typeof window.setPhoneVerificationUI === "function") {
            window.setPhoneVerificationUI("—", false);
        }
        renderAccountHistorySubscreens();
        return;
    }

    const rec = getUserRecord(currentUser.uid) || {};
    const saldo = Number(rec.saldo ?? 0);
    const pts = Math.max(0, Math.floor(Number(rec.points ?? 0)));
    const phone = rec.phone || currentUserPhone || "";
    const sector = rec.city || localStorage.getItem(STORAGE_KEYS.city) || "Velasco Ibarra";
    const playerId = rec.playerId || "";

    if (titleEl) titleEl.textContent = rec.displayName || currentUser.displayName || "Mi cuenta";
    if (emailEl) emailEl.textContent = currentUser.email || "—";
    if (ptsEl) ptsEl.textContent = `${pts} PTS`;
    if (avatarEl && currentUser.photoURL) avatarEl.src = currentUser.photoURL;
    if (walletBalEl) walletBalEl.textContent = `$${saldo.toFixed(2)}`;
    if (walletPtsEl) walletPtsEl.textContent = `${pts} PTS`;

    if (profEmail) profEmail.textContent = currentUser.email || "—";
    if (profSaldo) profSaldo.textContent = `$${saldo.toFixed(2)}`;
    if (profSector) profSector.textContent = sector;
    if (profPlayerId) profPlayerId.textContent = playerId || "—";
    if (profPhone) profPhone.textContent = phone || "—";

    if (typeof window.setPhoneVerificationUI === "function") {
        window.setPhoneVerificationUI(phone, Boolean(rec.phoneVerified));
    }
    renderAccountHistorySubscreens();
}

window.saveProfileEdit = async function() {
    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes iniciar sesión para editar tu perfil.", "warning");
        return;
    }
    const nameVal = (document.getElementById("edit-prof-name")?.value || "").trim();
    const phoneVal = normalizePhoneDigits(document.getElementById("edit-prof-phone")?.value || "");
    const playerIdVal = (document.getElementById("edit-prof-playerid")?.value || "").trim();

    const updated = saveUserRecord(currentUser.uid, {
        displayName: nameVal || currentUser.displayName || currentUser.email,
        phone: phoneVal,
        playerId: playerIdVal
    });
    currentUser.displayName = updated.displayName;
    currentUserPhone = phoneVal;
    if (phoneVal) {
        localStorage.setItem(STORAGE_KEYS.phone, phoneVal);
    }
    writeJsonStorage(STORAGE_KEYS.session, currentUser);

    await syncUserToBackend({ ...currentUser, ...updated });
    loadUserWallet(currentUser.uid);
    const editBox = document.getElementById("profile-edit-box");
    if (editBox) editBox.classList.add("hidden");
    showNotification("Perfil Guardado", "Tus datos de cuenta se actualizaron.", "success");
};

window.logoutFromSubscreen = async function() {
    if (typeof window.closeAccountSubscreen === "function") {
        window.closeAccountSubscreen();
    }
    await window.logoutUser();
};

window.sendSubscreenChatMessage = async function(event) {
    if (event) event.preventDefault();
    const input = document.getElementById("subscreen-chat-input");
    const box = document.getElementById("subscreen-chat-messages");
    const text = (input?.value || "").trim();
    if (!text) return;

    const uid = currentUser ? currentUser.uid : "guest";
    const rec = getUserRecord(uid) || { chat_messages: [] };
    const msgs = Array.isArray(rec.chat_messages) ? rec.chat_messages : [];
    msgs.push({
        id: `MSG-${Date.now()}`,
        sender: "user",
        text,
        timestamp: new Date().toISOString()
    });
    msgs.push({
        id: `BOT-${Date.now() + 1}`,
        sender: "bot",
        text: "Recibimos tu mensaje. Nuestro equipo revisará tu consulta y te responderá a la brevedad.",
        timestamp: new Date(Date.now() + 500).toISOString()
    });
    saveUserRecord(uid, { chat_messages: msgs });

    if (box) {
        box.innerHTML += `
            <div class="bg-cyan-950/50 border border-cyan-500/40 rounded-2xl p-3 max-w-[85%] ml-auto text-right">
                <span class="block text-[10px] font-bold text-cyan-300 mb-0.5">TÚ</span>
                ${text}
            </div>
            <div class="bg-slate-800/90 border border-slate-700 rounded-2xl p-3 max-w-[85%]">
                <span class="block text-[10px] font-bold text-emerald-400 mb-0.5">SOPORTE ZENITH</span>
                Recibimos tu mensaje. Nuestro equipo revisará tu consulta y te responderá a la brevedad.
            </div>
        `;
        box.scrollTop = box.scrollHeight;
    }
    if (input) input.value = "";
};

function normalizePhoneDigits(rawPhone = "") {
    let digits = String(rawPhone || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0") && digits.length === 10) {
        digits = "593" + digits.slice(1);
    } else if (digits.length === 9 && digits.startsWith("9")) {
        digits = "593" + digits;
    }
    return digits;
}

window.saveUserPhone = async function(rawPhone, targetUid = null) {
    const uid = targetUid || (currentUser ? currentUser.uid : null);
    const normalized = normalizePhoneDigits(rawPhone);
    if (!normalized || normalized.length < 10) return "";
    localStorage.setItem(STORAGE_KEYS.phone, normalized);
    if (uid) {
        saveUserRecord(uid, { phone: normalized });
    }
    if (!targetUid || targetUid === currentUser?.uid) {
        currentUserPhone = normalized;
    }
    return normalized;
};

async function resolveRecipientPhone(userId, orderData = {}, overridePhone = "") {
    const directCandidate = overridePhone || orderData.phone || orderData.subPhone || orderData.customerPhone || "";
    const directDigits = normalizePhoneDigits(directCandidate);
    if (directDigits && directDigits.length >= 10) {
        return directDigits;
    }

    if (userId) {
        const rec = getUserRecord(userId);
        const profilePhone = normalizePhoneDigits(rec?.phone || "");
        if (profilePhone && profilePhone.length >= 10) {
            return profilePhone;
        }
    }

    return normalizePhoneDigits(currentUserPhone || localStorage.getItem(STORAGE_KEYS.phone) || "");
}

window.sendPurchaseInvoiceWhatsAppImage = async function(invoiceData = {}, userId = null, overridePhone = "") {
    const orderId = String(invoiceData.orderId || invoiceData.id || "").trim();
    if (orderId) {
        if (sentWhatsAppOrders.has(orderId) || invoiceData.whatsappInvoiceSent) {
            return true;
        }
        const sentKey = `zenith_wa_img_sent_${orderId}`;
        if (localStorage.getItem(sentKey)) {
            sentWhatsAppOrders.add(orderId);
            return true;
        }
    }

    const effectiveUserId = userId || invoiceData.userId || (currentUser ? currentUser.uid : null);
    const phone = await resolveRecipientPhone(effectiveUserId, invoiceData, overridePhone);

    if (!phone || phone.length < 10) {
        console.warn("Compra sin teléfono registrado para enviar comprobante por WhatsApp.");
        return false;
    }

    const numericDigits = orderId.replace(/\D/g, "");
    const sixDigits = (numericDigits.slice(-6) || String(Math.floor(100000 + Math.random() * 900000))).padStart(6, "0");
    const receiptCode = invoiceData.receiptNumber || `FAC-${sixDigits}`;
    const totalNum = Number(invoiceData.total ?? invoiceData.price ?? 0);
    const ptsVal = invoiceData.pointsEarned !== undefined
        ? `${invoiceData.pointsEarned} PTS`
        : `+${calculatePurchasePoints(totalNum)} PTS`;

    try {
        await apiRequest("/api/send-invoice-whatsapp", {
            method: "POST",
            useAuth: false,
            body: {
                orderId,
                receiptNumber: receiptCode,
                phone,
                customerName: invoiceData.customerName || invoiceData.payerFullName || invoiceData.userEmail || "Cliente",
                game: invoiceData.game || "Tienda",
                product: invoiceData.product || "Recarga / Servicio",
                playerDetails: invoiceData.playerDetails || invoiceData.playerId || invoiceData.subEmail || "No especificado",
                paymentMethod: invoiceData.paymentMethod || "Saldo Billetera",
                total: `$${totalNum.toFixed(2)}`,
                pointsEarned: ptsVal,
                verified: true
            }
        });

        if (orderId) {
            sentWhatsAppOrders.add(orderId);
            localStorage.setItem(`zenith_wa_img_sent_${orderId}`, new Date().toISOString());
            if (effectiveUserId) {
                const rec = getUserRecord(effectiveUserId);
                if (rec && Array.isArray(rec.orders)) {
                    const updatedOrders = rec.orders.map((o) =>
                        o.id === orderId ? { ...o, whatsappInvoiceSent: true, phone } : o
                    );
                    saveUserRecord(effectiveUserId, { orders: updatedOrders });
                }
            }
        }
        return true;
    } catch (err) {
        console.warn("Bot de WhatsApp no disponible o no envió comprobante:", err?.message || err);
        return false;
    }
};

const EMAILJS_CONFIG = {
    publicKey: "EsJo9P8bpcPTcAjNY",
    serviceId: "service_vbws96j",
    templateId: "template_vzrhlfi",
    senderName: "ZENITH RECARGAS",
    defaultCity: "Pedro Carbo, Ecuador"
};

let emailJsSdkPromise = null;

function ensureEmailJsLoaded() {
    if (window.emailjs) {
        try {
            window.emailjs.init({ publicKey: EMAILJS_CONFIG.publicKey });
        } catch (_) {}
        return Promise.resolve(window.emailjs);
    }

    if (emailJsSdkPromise) return emailJsSdkPromise;

    emailJsSdkPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js";
        script.async = true;
        script.onload = () => {
            try {
                window.emailjs.init({ publicKey: EMAILJS_CONFIG.publicKey });
                resolve(window.emailjs);
            } catch (err) {
                reject(err);
            }
        };
        script.onerror = () => reject(new Error("No se pudo cargar EmailJS SDK"));
        document.head.appendChild(script);
    });

    return emailJsSdkPromise;
}

window.sendPurchaseInvoiceEmail = async function(invoiceData = {}) {
    if (!EMAILJS_CONFIG.publicKey) return false;

    const recipientEmail = String(
        invoiceData.email ||
        invoiceData.subEmail ||
        invoiceData.userEmail ||
        currentUser?.email ||
        ""
    ).trim();

    if (!recipientEmail) return false;

    const orderId = String(invoiceData.orderId || invoiceData.id || `${Date.now()}`);
    const sentKey = `zenith_invoice_sent_${orderId}`;
    if (localStorage.getItem(sentKey)) return true;

    const numericDigits = orderId.replace(/\D/g, "");
    const sixDigits = (numericDigits.slice(-6) || String(Math.floor(100000 + Math.random() * 900000))).padStart(6, "0");
    const receiptCode = invoiceData.receiptNumber || `FAC-${sixDigits}`;

    const subtotalNum = Number(invoiceData.subtotal ?? invoiceData.price ?? invoiceData.amount ?? 0);
    const discountNum = Number(invoiceData.discount ?? 0);
    const feeNum = Number(invoiceData.fee ?? 0);
    const totalNum = Number(invoiceData.total ?? Math.max(0, subtotalNum - discountNum + feeNum));

    const dateObj = invoiceData.timestamp ? new Date(invoiceData.timestamp) : new Date();
    const issuedDate = dateObj.toISOString().split("T")[0];
    const cityFromStorage = localStorage.getItem(STORAGE_KEYS.city);
    const locationLabel = invoiceData.locationCity || (cityFromStorage ? `${cityFromStorage}, Ecuador` : EMAILJS_CONFIG.defaultCity);

    const invoiceSubject = `Comprobante de compra ${receiptCode} - ${EMAILJS_CONFIG.senderName}`;
    const invoiceSummaryText = [
        `${EMAILJS_CONFIG.senderName} - Comprobante Digital`,
        `Factura: ${receiptCode} | Orden: ${orderId}`,
        `Fecha: ${issuedDate} | Ciudad: ${locationLabel}`,
        `Cliente: ${invoiceData.customerName || invoiceData.payerFullName || recipientEmail}`,
        `Juego/Servicio: ${invoiceData.game || "Tienda Digital"} - ${invoiceData.product || "Recarga / Servicio"}`,
        `Destino/ID: ${invoiceData.playerDetails || invoiceData.playerId || "No especificado"}`,
        `Metodo de pago: ${invoiceData.paymentMethod || "Saldo Billetera"}`,
        `Subtotal: $${subtotalNum.toFixed(2)} | Descuento: $${discountNum.toFixed(2)} | Comision: $${feeNum.toFixed(2)}`,
        `Total pagado: $${totalNum.toFixed(2)} | Points: ${invoiceData.pointsEarned ? `+${invoiceData.pointsEarned} PTS` : "0 PTS"}`
    ].join("\n");

    const templateParams = {
        to_email: recipientEmail,
        email: recipientEmail,
        customer_email: recipientEmail,
        reply_to: "soporte@zenithrecargas.com",
        from_name: EMAILJS_CONFIG.senderName,
        subject: invoiceSubject,
        invoice_subject: invoiceSubject,
        invoice_summary: invoiceSummaryText,
        customer_name: invoiceData.customerName || invoiceData.payerFullName || recipientEmail,
        receipt_number: receiptCode,
        location_city: locationLabel,
        issued_date: issuedDate,
        order_id: orderId,
        store_name: EMAILJS_CONFIG.senderName,
        game: invoiceData.game || "Tienda Digital",
        product: invoiceData.product || "Recarga / Servicio",
        player_details: invoiceData.playerDetails || invoiceData.playerId || "No especificado",
        payment_method: invoiceData.paymentMethod || "Saldo Billetera",
        subtotal_amount: `$${subtotalNum.toFixed(2)}`,
        discount_amount: `$${discountNum.toFixed(2)}`,
        fee_amount: `$${feeNum.toFixed(2)}`,
        total_amount: `$${totalNum.toFixed(2)}`,
        points_earned: invoiceData.pointsEarned ? `+${invoiceData.pointsEarned} PTS` : "0 PTS"
    };

    try {
        const emailjsClient = await ensureEmailJsLoaded();
        await emailjsClient.send(
            EMAILJS_CONFIG.serviceId,
            EMAILJS_CONFIG.templateId,
            templateParams
        );
        localStorage.setItem(sentKey, new Date().toISOString());
        return true;
    } catch (err) {
        console.error("Error enviando factura digital por correo:", err);
        return false;
    }
};

function initSnowfallEffect() {
    if (window.__zenithSnowfallInitialized) return;
    window.__zenithSnowfallInitialized = true;

    try {
        let canvas = document.getElementById("snowfall-canvas");
        if (!canvas) {
            canvas = document.createElement("canvas");
            canvas.id = "snowfall-canvas";
            canvas.setAttribute("aria-hidden", "true");
            Object.assign(canvas.style, {
                position: "fixed",
                inset: "0",
                width: "100vw",
                height: "100vh",
                pointerEvents: "none",
                zIndex: "2",
                opacity: "0.8"
            });
            document.body.prepend(canvas);
        }

        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        let width = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 360);
        let height = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 640);
        canvas.width = width;
        canvas.height = height;

        const flakeCount = width < 768 ? 40 : 85;
        let angle = 0;

        const makeFlake = (startAtTop = false) => ({
            x: Math.random() * width,
            y: startAtTop ? -10 : Math.random() * height,
            r: Math.random() * 2.5 + 1,
            d: Math.random() * flakeCount,
            speedY: Math.random() * 1 + 0.5,
            speedX: Math.random() * 0.5 - 0.25,
            alpha: Math.random() * 0.5 + 0.3
        });

        const snowflakes = Array.from({ length: flakeCount }, () => makeFlake(false));

        function resizeCanvas() {
            width = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 360);
            height = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 640);
            canvas.width = width;
            canvas.height = height;
        }

        window.addEventListener("resize", resizeCanvas, { passive: true });

        function drawSnowflakes() {
            try {
                if (canvas.width !== width || canvas.height !== height) {
                    canvas.width = width;
                    canvas.height = height;
                }
                ctx.clearRect(0, 0, width, height);
                angle += 0.008;

                for (let i = 0; i < snowflakes.length; i++) {
                    const f = snowflakes[i];
                    ctx.beginPath();
                    ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
                    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                    ctx.fill();

                    f.y += f.speedY + Math.cos(angle + f.d) * 0.25;
                    f.x += Math.sin(angle) * 0.7 + f.speedX;

                    if (f.x > width + 8) f.x = -8;
                    if (f.x < -8) f.x = width + 8;

                    if (f.y > height + 8) {
                        snowflakes[i] = makeFlake(true);
                    }
                }
            } catch (drawErr) {
                console.warn("Error dibujando canvas de nieve:", drawErr);
            }
            requestAnimationFrame(drawSnowflakes);
        }

        requestAnimationFrame(drawSnowflakes);
    } catch (err) {
        console.warn("No se pudo inicializar el canvas:", err);
    }
}

const POINTS_CONFIG = {
    pointsPerDollar: 10,
    bonusPerOrder: 0,
    minPointsAward: 5,
    pointValueUsd: 0.01
};

const DEFAULT_DIAMOND_PACKAGES = {
    "110": { id: "110", name: "110 Diamantes", pointsCost: 100, limitType: "Ilimitado", maxPeople: null, redeemedCount: 0 },
    "341": { id: "341", name: "341 Diamantes", pointsCost: 280, limitType: "Ilimitado", maxPeople: null, redeemedCount: 0 },
    "572": { id: "572", name: "572 Diamantes", pointsCost: 450, limitType: "Ilimitado", maxPeople: null, redeemedCount: 0 }
};

let activeDiamondPackages = { ...DEFAULT_DIAMOND_PACKAGES };
let activePointProducts = [];

function applyPointsConfigData(data) {
    if (!data) return;
    if (data.pointsPerDollar !== undefined) {
        POINTS_CONFIG.pointsPerDollar = Math.max(0, Number(data.pointsPerDollar) || 0);
    }
    if (data.bonusPerOrder !== undefined) {
        POINTS_CONFIG.bonusPerOrder = Math.max(0, Number(data.bonusPerOrder) || 0);
    }
}

function renderDiamondRedeemSelectors() {
    const ids = ["110", "341", "572"];
    const selects = [
        document.getElementById("diamond-redeem-package"),
        document.getElementById("inline-diamond-package")
    ].filter(Boolean);

    selects.forEach((sel) => {
        const prevVal = sel.value;
        sel.innerHTML = ids.map((pkgId) => {
            const pkg = activeDiamondPackages[pkgId] || DEFAULT_DIAMOND_PACKAGES[pkgId];
            const isLimited = pkg.limitType === "Limitado";
            const redeemed = Number(pkg.redeemedCount || 0);
            const maxP = Number(pkg.maxPeople || 0);
            const isSoldOut = isLimited && maxP > 0 && redeemed >= maxP;
            const quotaLabel = isLimited ? ` [${redeemed}/${maxP} cupos]` : " [Ilimitado]";
            const soldOutLabel = isSoldOut ? " - AGOTADO" : "";

            return `<option value="${pkg.id}|${pkg.pointsCost}" ${isSoldOut ? "disabled" : ""}>${pkg.name} — ${pkg.pointsCost} PTS${quotaLabel}${soldOutLabel}</option>`;
        }).join("");

        if (prevVal && Array.from(sel.options).some((o) => o.value === prevVal && !o.disabled)) {
            sel.value = prevVal;
        } else {
            const firstEnabled = Array.from(sel.options).find((o) => !o.disabled);
            if (firstEnabled) sel.value = firstEnabled.value;
        }
    });
}

function renderPointRedeemProductsUI() {
    const container = document.getElementById("point-redeem-products-container");
    if (!container) return;

    if (!activePointProducts || activePointProducts.length === 0) {
        container.innerHTML = `<div class="col-span-full p-4 rounded-2xl bg-cyber-dark/60 border border-cyber-border text-center text-xs text-gray-500">No hay productos canjeables con Points disponibles por ahora.</div>`;
        return;
    }

    container.innerHTML = activePointProducts.map((prod) => {
        const isLimited = prod.limitType === "Limitado";
        const redeemed = Number(prod.redeemedCount || 0);
        const maxP = Number(prod.maxPeople || 0);
        const isSoldOut = isLimited && maxP > 0 && redeemed >= maxP;
        const quotaBadge = isLimited
            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">${redeemed}/${maxP} personas</span>`
            : `<span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Ilimitado</span>`;

        return `
            <div class="p-4 rounded-2xl bg-cyber-dark border border-cyber-border flex flex-col justify-between space-y-3">
                <div class="space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <h4 class="font-bold text-white text-sm">${prod.name}</h4>
                        ${quotaBadge}
                    </div>
                    <p class="font-orbitron font-bold text-amber-400 text-base">${Number(prod.pointsCost || 0)} PTS</p>
                </div>
                ${isSoldOut
                    ? `<button disabled class="w-full py-2.5 rounded-xl bg-gray-800 text-gray-500 font-bold text-xs uppercase cursor-not-allowed">Cupo Agotado</button>`
                    : `<button type="button" onclick="redeemPointProduct('${prod.id}')" class="w-full py-2.5 rounded-xl bg-amber-400 text-black font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-all">Canjear con Points</button>`
                }
            </div>
        `;
    }).join("");
}

function initDynamicPointsListeners() {
    const localPtsCfg = readJsonStorage(STORAGE_KEYS.pointsConfig, null);
    if (localPtsCfg) applyPointsConfigData(localPtsCfg);

    const localPkgs = readJsonStorage(STORAGE_KEYS.diamondPkgs, null);
    if (localPkgs) {
        activeDiamondPackages = {
            "110": { ...DEFAULT_DIAMOND_PACKAGES["110"], ...(localPkgs["110"] || {}) },
            "341": { ...DEFAULT_DIAMOND_PACKAGES["341"], ...(localPkgs["341"] || {}) },
            "572": { ...DEFAULT_DIAMOND_PACKAGES["572"], ...(localPkgs["572"] || {}) }
        };
    }
    renderDiamondRedeemSelectors();

    const localProds = readJsonStorage(STORAGE_KEYS.pointProds, null);
    if (Array.isArray(localProds)) {
        activePointProducts = localProds;
        renderPointRedeemProductsUI();
    }
}

function calculatePurchasePoints(price) {
    const cleanPrice = Math.max(0, Number(price) || 0);
    if (cleanPrice <= 0) return 0;
    const fromPrice = Math.round(cleanPrice * POINTS_CONFIG.pointsPerDollar);
    const total = fromPrice + POINTS_CONFIG.bonusPerOrder;
    if (POINTS_CONFIG.bonusPerOrder > 0) return Math.max(0, total);
    return Math.max(POINTS_CONFIG.minPointsAward, total);
}

function updatePointsUI(points) {
    const totalPoints = Math.max(0, Math.floor(Number(points) || 0));
    const headerPts = document.getElementById("header-user-points");
    const walletPts = document.getElementById("walletUserPoints");
    const walletVal = document.getElementById("walletPointsValue");
    const modalPts = document.getElementById("modalAvailablePoints");

    if (headerPts) headerPts.innerText = `${totalPoints} pts`;
    if (walletPts) walletPts.innerText = `${totalPoints} PTS`;
    if (modalPts) modalPts.innerText = `${totalPoints} PTS`;
    if (walletVal) {
        const usdEquiv = (totalPoints * POINTS_CONFIG.pointValueUsd).toFixed(2);
        walletVal.innerText = `Equivalente ref: $${usdEquiv} · Canjeable por Diamantes y Productos`;
    }
    syncAccountSubscreenUI();
}

async function awardPurchasePoints(userId, amountUsd, detailText = "Compra exitosa", referenceKey = null) {
    if (!userId) return 0;
    const rec = getUserRecord(userId) || {};
    const orders = Array.isArray(rec.orders) ? rec.orders : [];

    if (referenceKey) {
        if (awardedOrderIds.has(referenceKey)) return 0;
        const foundOrder = orders.find((o) => o.id === referenceKey);
        if (foundOrder && foundOrder.pointsAwarded) {
            awardedOrderIds.add(referenceKey);
            return 0;
        }
        awardedOrderIds.add(referenceKey);
    }

    const earnedPoints = calculatePurchasePoints(amountUsd);
    if (earnedPoints <= 0) return 0;

    const currentPoints = Number(rec.points || 0);
    const newPoints = currentPoints + earnedPoints;
    const pointsHistory = Array.isArray(rec.points_history) ? rec.points_history : [];
    pointsHistory.unshift({
        id: `PTS-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: "COMPRA_EXITOSA",
        points: earnedPoints,
        purchaseAmount: Number(amountUsd || 0),
        detail: detailText,
        timestamp: new Date().toISOString()
    });

    const updatedOrders = referenceKey
        ? orders.map((o) => (o.id === referenceKey ? { ...o, pointsAwarded: true } : o))
        : orders;

    saveUserRecord(userId, {
        points: newPoints,
        points_history: pointsHistory,
        orders: updatedOrders
    });

    updatePointsUI(newPoints);
    loadPointsHistory(userId);
    return earnedPoints;
}

window.openDiamondPointsModal = async function() {
    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes iniciar sesión para canjear tus Points.", "warning");
        openAuthModal();
        return;
    }

    renderDiamondRedeemSelectors();
    const rec = getUserRecord(currentUser.uid) || {};
    updatePointsUI(Number(rec.points || 0));

    const msgEl = document.getElementById("diamond-redeem-verify-msg");
    if (msgEl) {
        msgEl.classList.add("hidden");
        msgEl.innerText = "";
    }

    const modal = document.getElementById("diamond-points-modal");
    if (modal) modal.classList.remove("hidden");
};

window.closeDiamondPointsModal = function() {
    const modal = document.getElementById("diamond-points-modal");
    if (modal) modal.classList.add("hidden");
};

async function lookupPlayerByIdInDb(playerId) {
    const cleanId = String(playerId || "").trim();
    if (!cleanId) return null;
    try {
        const res = await apiRequest(`/api/user-profile?email=${encodeURIComponent(cleanId)}`, {
            useAuth: false
        });
        if (res && res.ok && res.user) {
            return {
                name: res.user.display_name || res.user.email || `Jugador ${cleanId}`,
                level: res.user.level || 1,
                avatar: res.user.avatar || ""
            };
        }
    } catch {
        // Fallback local si no existe en backend
    }
    return null;
}

window.verifyDiamondRedeemId = async function() {
    const idInput = document.getElementById("diamond-redeem-player-id");
    const msgEl = document.getElementById("diamond-redeem-verify-msg");
    const playerId = idInput ? idInput.value.trim() : "";

    if (!msgEl) return;
    msgEl.classList.remove("hidden");

    if (!playerId) {
        msgEl.className = "mt-1.5 text-[11px] font-mono text-amber-300";
        msgEl.innerText = "Ingresa un ID de jugador para verificar.";
        return;
    }

    msgEl.className = "mt-1.5 text-[11px] font-mono text-emerald-400 font-bold";
    const foundPlayer = await lookupPlayerByIdInDb(playerId);
    if (foundPlayer) {
        msgEl.innerText = `✓ Verificado: ${foundPlayer.name} · Nv. ${foundPlayer.level}`;
    } else {
        msgEl.innerText = `✓ ID ${playerId} listo para acreditar canje.`;
    }
};

async function executeDiamondPointsRedeem(packageValue, playerId, fromInline = false) {
    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes iniciar sesión para canjear tus Points.", "warning");
        openAuthModal();
        return;
    }

    const cleanPlayerId = (playerId || "").trim();
    if (!cleanPlayerId) {
        showNotification("ID Requerido", "Ingresa el ID de jugador donde recibirás los diamantes.", "warning");
        return;
    }

    const [pkgIdStr, fallbackCostStr] = String(packageValue || "").split("|");
    const pkgConfig = activeDiamondPackages[pkgIdStr] || DEFAULT_DIAMOND_PACKAGES[pkgIdStr];
    const diamondsAmount = Number(pkgIdStr || 0);
    const pointsCost = Number(pkgConfig?.pointsCost ?? fallbackCostStr ?? 0);
    const productName = pkgConfig?.name || `${diamondsAmount} Diamantes`;

    if (diamondsAmount <= 0 || pointsCost <= 0) {
        showNotification("Paquete Inválido", "Selecciona un paquete de diamantes válido.", "error");
        return;
    }

    if (pkgConfig?.limitType === "Limitado") {
        const maxPeople = Number(pkgConfig.maxPeople || 0);
        const redeemedCount = Number(pkgConfig.redeemedCount || 0);
        if (maxPeople > 0 && redeemedCount >= maxPeople) {
            showNotification("Cupo Agotado", `Este canje limitado (${maxPeople} personas) ya alcanzó su límite.`, "warning");
            return;
        }
    }

    const rec = getUserRecord(currentUser.uid) || {};
    const currentPoints = Number(rec.points || 0);

    if (currentPoints < pointsCost) {
        showNotification(
            "Points Insuficientes",
            `Necesitas ${pointsCost} Points para canjear ${productName} y tienes ${currentPoints} Points.`,
            "warning"
        );
        return;
    }

    const remainingPoints = currentPoints - pointsCost;

    if (pkgConfig) {
        const nextRedeemed = Number(pkgConfig.redeemedCount || 0) + 1;
        const updatedPkg = { ...pkgConfig, redeemedCount: nextRedeemed };
        activeDiamondPackages[pkgIdStr] = updatedPkg;
        writeJsonStorage(STORAGE_KEYS.diamondPkgs, activeDiamondPackages);
        renderDiamondRedeemSelectors();
    }

    const orderId = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const orders = Array.isArray(rec.orders) ? rec.orders : [];
    orders.unshift({
        id: orderId,
        game: "FREE FIRE",
        product: `${productName} (Canje Points)`,
        price: 0,
        playerId: cleanPlayerId,
        playerDetails: `ID ${cleanPlayerId}`,
        paymentMethod: `Canje de ${pointsCost} Points`,
        pointsAwarded: true,
        whatsappInvoiceSent: false,
        userEmail: currentUser.email,
        phone: currentUserPhone || "",
        status: "Completada",
        timestamp: new Date().toISOString()
    });

    const pointsHistory = Array.isArray(rec.points_history) ? rec.points_history : [];
    pointsHistory.unshift({
        id: `PTS-${Date.now()}`,
        type: "CANJE_DIAMANTES",
        points: -pointsCost,
        purchaseAmount: 0,
        detail: `Canje de ${pointsCost} Points por ${productName} (ID: ${cleanPlayerId})`,
        timestamp: new Date().toISOString()
    });

    const walletTx = Array.isArray(rec.wallet_transactions) ? rec.wallet_transactions : [];
    walletTx.unshift({
        id: `TX-${Date.now()}`,
        type: "CANJE",
        amount: 0,
        bank: `${productName} · ID ${cleanPlayerId} (-${pointsCost} PTS)`,
        status: "COMPLETADO",
        timestamp: new Date().toISOString()
    });

    saveUserRecord(currentUser.uid, {
        points: remainingPoints,
        orders,
        points_history: pointsHistory,
        wallet_transactions: walletTx
    });

    updatePointsUI(remainingPoints);
    loadPointsHistory(currentUser.uid);
    loadUserWallet(currentUser.uid);

    if (!fromInline) {
        closeDiamondPointsModal();
    }
    const idField = document.getElementById(fromInline ? "inline-diamond-player-id" : "diamond-redeem-player-id");
    if (idField) idField.value = "";

    showNotification(
        "¡Canje Realizado!",
        `Canjeaste ${pointsCost} Points por ${productName} para el ID ${cleanPlayerId}.`,
        "success"
    );
}

window.redeemPointProduct = async function(productId) {
    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes iniciar sesión para canjear productos con Points.", "warning");
        openAuthModal();
        return;
    }

    const prod = activePointProducts.find((p) => p.id === productId);
    if (!prod) return;

    const pointsCost = Number(prod.pointsCost || 0);
    const rec = getUserRecord(currentUser.uid) || {};
    const currentPoints = Number(rec.points || 0);

    if (currentPoints < pointsCost) {
        showNotification("Points Insuficientes", `Necesitas ${pointsCost} Points y tienes ${currentPoints} Points.`, "warning");
        return;
    }

    const remainingPoints = currentPoints - pointsCost;
    prod.redeemedCount = Number(prod.redeemedCount || 0) + 1;
    writeJsonStorage(STORAGE_KEYS.pointProds, activePointProducts);
    renderPointRedeemProductsUI();

    const pointsHistory = Array.isArray(rec.points_history) ? rec.points_history : [];
    pointsHistory.unshift({
        id: `PTS-${Date.now()}`,
        type: "CANJE_PRODUCTO",
        points: -pointsCost,
        purchaseAmount: 0,
        detail: `Canje de ${pointsCost} Points por "${prod.name}"`,
        timestamp: new Date().toISOString()
    });

    saveUserRecord(currentUser.uid, {
        points: remainingPoints,
        points_history: pointsHistory
    });

    updatePointsUI(remainingPoints);
    loadPointsHistory(currentUser.uid);
    showNotification("¡Canje Exitoso!", `Canjeaste "${prod.name}" por ${pointsCost} Points.`, "success");
};

window.confirmDiamondPointsRedeem = async function() {
    const pkgSelect = document.getElementById("diamond-redeem-package");
    const idInput = document.getElementById("diamond-redeem-player-id");
    await executeDiamondPointsRedeem(pkgSelect ? pkgSelect.value : "", idInput ? idInput.value : "", false);
};

window.confirmInlineDiamondPointsRedeem = async function() {
    const pkgSelect = document.getElementById("inline-diamond-package");
    const idInput = document.getElementById("inline-diamond-player-id");
    await executeDiamondPointsRedeem(pkgSelect ? pkgSelect.value : "", idInput ? idInput.value : "", true);
};

window.redeemPointsForSaldo = async function() {
    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes iniciar sesión para canjear tus Points.", "warning");
        return;
    }

    const rec = getUserRecord(currentUser.uid) || {};
    const currentPoints = Number(rec.points || 0);
    const currentSaldo = Number(rec.saldo || 0);

    if (currentPoints < 100) {
        showNotification("Points Insuficientes", "Necesitas al menos 100 Points para canjear $1.00 de saldo.", "warning");
        return;
    }

    const redeemableBlocks = Math.floor(currentPoints / 100);
    const pointsToSpend = redeemableBlocks * 100;
    const saldoToAdd = Number((redeemableBlocks * 1.0).toFixed(2));
    const remainingPoints = currentPoints - pointsToSpend;
    const newSaldo = Number((currentSaldo + saldoToAdd).toFixed(2));

    const pointsHistory = Array.isArray(rec.points_history) ? rec.points_history : [];
    pointsHistory.unshift({
        id: `PTS-${Date.now()}`,
        type: "CANJE_SALDO",
        points: -pointsToSpend,
        purchaseAmount: saldoToAdd,
        detail: `Canje de ${pointsToSpend} Points por +$${saldoToAdd.toFixed(2)} USD`,
        timestamp: new Date().toISOString()
    });

    const walletTx = Array.isArray(rec.wallet_transactions) ? rec.wallet_transactions : [];
    walletTx.unshift({
        id: `TX-${Date.now()}`,
        type: "DEPOSITO",
        amount: saldoToAdd,
        bank: `Canje de ${pointsToSpend} Points`,
        status: "COMPLETADO",
        timestamp: new Date().toISOString()
    });

    saveUserRecord(currentUser.uid, {
        points: remainingPoints,
        saldo: newSaldo,
        points_history: pointsHistory,
        wallet_transactions: walletTx
    });

    updatePointsUI(remainingPoints);
    loadPointsHistory(currentUser.uid);
    loadUserWallet(currentUser.uid);
    showNotification("¡Canje Exitoso!", `Convertiste ${pointsToSpend} Points en +$${saldoToAdd.toFixed(2)} de saldo.`, "success");
};

function loadPointsHistory(userId) {
    const tableBody = document.getElementById("pointsHistoryTable");
    if (!tableBody) return;

    if (!userId) {
        tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-500">Inicia sesión para ver tus Points ganados por compras exitosas.</td></tr>`;
        return;
    }

    const rec = getUserRecord(userId) || {};
    const rows = Array.isArray(rec.points_history) ? rec.points_history : [];

    if (rows.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-gray-500">Aún no has ganado Points. Completa una compra exitosa para recibirlos.</td></tr>`;
        return;
    }

    tableBody.innerHTML = rows.map((item) => {
        const dateStr = item.timestamp ? new Date(item.timestamp).toLocaleDateString() : "Reciente";
        const isPositive = Number(item.points || 0) >= 0;
        const badgeClass = isPositive
            ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
            : "bg-amber-500/20 text-amber-300 border-amber-500/30";
        const ptsText = isPositive ? `+${item.points} PTS` : `${item.points} PTS`;

        return `
            <tr class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors">
                <td class="p-3 text-gray-300">${dateStr}</td>
                <td class="p-3"><span class="px-2.5 py-1 rounded-full text-[10px] font-bold border ${badgeClass}">${item.type || "COMPRA_EXITOSA"}</span></td>
                <td class="p-3 text-gray-300">${item.detail || "Compra exitosa"}</td>
                <td class="p-3 text-emerald-400 font-mono">$${Number(item.purchaseAmount || 0).toFixed(2)}</td>
                <td class="p-3 text-right font-orbitron font-bold ${isPositive ? "text-cyber-xmasGold" : "text-amber-300"}">${ptsText}</td>
            </tr>
        `;
    }).join("");
}

function playCyberNotificationSound() {
    try {
        const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3");
        audio.volume = 0.7;
        audio.play().catch(() => {});
    } catch (_) {}
}

function activateSession(userObj) {
    currentUser = userObj;
    writeJsonStorage(STORAGE_KEYS.session, userObj);
    updateAuthUI(userObj);

    const savedPhone = normalizePhoneDigits(localStorage.getItem(STORAGE_KEYS.phone) || "");
    const rec = getUserRecord(userObj.uid) || {};
    const resolvedPhone = normalizePhoneDigits(rec.phone || savedPhone || "");
    currentUserPhone = resolvedPhone;
    if (resolvedPhone) {
        localStorage.setItem(STORAGE_KEYS.phone, resolvedPhone);
    }

    const savedRecord = saveUserRecord(userObj.uid, {
        uid: userObj.uid,
        email: userObj.email,
        displayName: userObj.displayName || userObj.email,
        photoURL: userObj.photoURL || "https://api.dicebear.com/9.x/bottts-neutral/svg?seed=ZenithXmas",
        phone: resolvedPhone,
        lastLogin: new Date().toISOString()
    });

    loadUserWallet(userObj.uid);
    loadPointsHistory(userObj.uid);
    loadUserOrders();
    loadLiveChatMessages();
    loadSavedZWOCard();
    syncUserToBackend({ ...userObj, ...savedRecord });
    syncAccountSubscreenUI();
}

const GOOGLE_CLIENT_ID = "29164676326-ivcenbi0prg0ldujknvvstg67f0hiusr.apps.googleusercontent.com";
let googleGisPromise = null;
let googleOneTapInitialized = false;

function decodeJwtPayload(token) {
    try {
        const parts = String(token || "").split(".");
        if (parts.length < 2) return null;
        const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
        const jsonStr = decodeURIComponent(
            atob(padded)
                .split("")
                .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                .join("")
        );
        return JSON.parse(jsonStr);
    } catch (_) {
        return null;
    }
}

function handleGoogleCredentialResponse(response) {
    const credential = response?.credential;
    const payload = decodeJwtPayload(credential);
    if (!payload || !payload.email) {
        showNotification("Error de Google", "No se pudo leer la cuenta de Google seleccionada.", "error");
        return;
    }

    const email = String(payload.email).trim().toLowerCase();
    const uid = `usr_${String(payload.sub || btoa(email)).replace(/[^a-zA-Z0-9]/g, "").slice(0, 22)}`;
    const displayName = String(payload.name || email.split("@")[0].replace(/[._-]+/g, " ")).trim();
    const photoURL = payload.picture || `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(email)}`;

    const userObj = {
        uid,
        email,
        displayName,
        photoURL,
        googleSub: payload.sub || ""
    };

    activateSession(userObj);
    closeAuthModal();
    showNotification("¡Bienvenido!", `Sesión iniciada con Google como ${displayName}.`, "success");
}

function ensureGoogleIdentityServices() {
    if (window.google?.accounts?.id) {
        if (!googleOneTapInitialized && GOOGLE_CLIENT_ID) {
            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: handleGoogleCredentialResponse,
                auto_select: false,
                cancel_on_tap_outside: true
            });
            googleOneTapInitialized = true;
        }
        return Promise.resolve(window.google.accounts.id);
    }

    if (googleGisPromise) return googleGisPromise;

    googleGisPromise = new Promise((resolve, reject) => {
        const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
        if (existing) {
            existing.addEventListener("load", () => {
                if (window.google?.accounts?.id && !googleOneTapInitialized && GOOGLE_CLIENT_ID) {
                    window.google.accounts.id.initialize({
                        client_id: GOOGLE_CLIENT_ID,
                        callback: handleGoogleCredentialResponse,
                        auto_select: false,
                        cancel_on_tap_outside: true
                    });
                    googleOneTapInitialized = true;
                }
                resolve(window.google?.accounts?.id || null);
            });
            existing.addEventListener("error", () => reject(new Error("Error cargando Google Identity Services")));
            return;
        }

        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.onload = () => {
            try {
                if (window.google?.accounts?.id && GOOGLE_CLIENT_ID) {
                    window.google.accounts.id.initialize({
                        client_id: GOOGLE_CLIENT_ID,
                        callback: handleGoogleCredentialResponse,
                        auto_select: false,
                        cancel_on_tap_outside: true
                    });
                    googleOneTapInitialized = true;
                    resolve(window.google.accounts.id);
                } else {
                    reject(new Error("Google Identity Services no disponible"));
                }
            } catch (err) {
                reject(err);
            }
        };
        script.onerror = () => reject(new Error("No se pudo cargar accounts.google.com/gsi/client"));
        document.head.appendChild(script);
    });

    return googleGisPromise;
}

window.loginWithGoogle = async () => {
    try {
        const gis = await ensureGoogleIdentityServices();
        if (!gis) {
            showNotification("Google no disponible", "Verifica tu conexión y los orígenes autorizados en Google Cloud.", "warning");
            return;
        }

        let hostContainer = document.getElementById("gis-google-btn-host");
        if (!hostContainer) {
            hostContainer = document.createElement("div");
            hostContainer.id = "gis-google-btn-host";
            Object.assign(hostContainer.style, {
                position: "fixed",
                top: "-9999px",
                left: "-9999px",
                opacity: "0",
                pointerEvents: "none"
            });
            document.body.appendChild(hostContainer);
        }
        hostContainer.innerHTML = "";
        gis.renderButton(hostContainer, {
            type: "standard",
            theme: "filled_black",
            size: "large",
            text: "continue_with",
            width: 300
        });

        setTimeout(() => {
            const clickable = hostContainer.querySelector('div[role="button"], iframe');
            if (clickable && typeof clickable.click === "function") {
                clickable.click();
            } else {
                gis.prompt((notification) => {
                    if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                        showNotification(
                            "Ventana de Google",
                            "Asegúrate de permitir ventanas emergentes y tener https://zenithrecargas.github.io en Google Cloud.",
                            "warning"
                        );
                    }
                });
            }
        }, 120);
    } catch (err) {
        console.error("Error al iniciar sesión con Google:", err);
        showNotification("Error con Google", "No se pudo abrir el inicio de sesión de Google.", "error");
    }
};

window.logoutUser = async () => {
    currentUser = null;
    currentUserPhone = "";
    localStorage.removeItem(STORAGE_KEYS.session);
    updateAuthUI(null);
    updatePointsUI(0);
    loadUserWallet(null);
    loadPointsHistory(null);
    loadSavedZWOCard();
    syncAccountSubscreenUI();
    showNotification("Sesión Cerrada", "Has salido de tu cuenta.", "info");
};

function loadUserWallet(userId) {
    const balanceEl = document.getElementById("userWalletBalance");
    const tableBody = document.getElementById("walletHistoryTable");

    if (!userId) {
        if (balanceEl) balanceEl.innerText = "$0.00";
        updatePointsUI(0);
        if (tableBody) {
            tableBody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-gray-500">Inicia sesión para ver tu billetera.</td></tr>`;
        }
        renderAccountHistorySubscreens();
        return;
    }

    const rec = getUserRecord(userId) || {};
    const saldo = Number(rec.saldo || 0);
    const points = Number(rec.points || 0);
    if (rec.phone) {
        currentUserPhone = normalizePhoneDigits(rec.phone);
        localStorage.setItem(STORAGE_KEYS.phone, currentUserPhone);
    }

    if (balanceEl) balanceEl.innerText = `$${saldo.toFixed(2)}`;
    updatePointsUI(points);

    if (!tableBody) return;
    const transactions = Array.isArray(rec.wallet_transactions) ? rec.wallet_transactions : [];

    if (transactions.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-gray-500">No tienes transacciones registradas aún.</td></tr>`;
        renderAccountHistorySubscreens();
        return;
    }

    tableBody.innerHTML = transactions.map((tx) => {
        const dateStr = tx.timestamp ? new Date(tx.timestamp).toLocaleDateString() : "Reciente";
        const isDeposit = tx.type === "DEPOSITO";
        const isRedeem = tx.type === "CANJE";
        const badgeClass = isDeposit
            ? "bg-green-500/20 text-green-400 border-green-500/30"
            : (isRedeem ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/30" : "bg-amber-500/20 text-amber-400 border-amber-500/30");
        const amountClass = isDeposit ? "text-green-400 font-bold" : (isRedeem ? "text-cyan-300 font-bold" : "text-red-400 font-bold");
        const sign = isDeposit ? "+" : (isRedeem ? "" : "-");

        return `
            <tr class="border-b border-cyber-border hover:bg-cyber-dark/40 transition-colors">
                <td class="p-3 text-gray-300">${dateStr}</td>
                <td class="p-3"><span class="px-2.5 py-1 rounded-full text-[10px] font-bold border ${badgeClass}">${tx.type}</span></td>
                <td class="p-3 text-gray-300">${tx.bank || "Transferencia"}</td>
                <td class="p-3 ${amountClass}">${sign}$${Number(tx.amount || 0).toFixed(2)}</td>
                <td class="p-3"><span class="text-cyan-400 font-semibold">${tx.status || "COMPLETADO"}</span></td>
                <td class="p-3 text-center">
                    <button onclick="showReceiptModal('${tx.id}', '${dateStr}', '${tx.type}', '${tx.bank || "Banco Guayaquil"}', ${tx.amount || 0})" class="px-3 py-1.5 rounded-lg bg-cyber-dark border border-cyber-border text-cyan-400 hover:bg-cyan-500 hover:text-black transition-all">
                        Ver Factura
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    renderAccountHistorySubscreens();
}

window.submitDepositRequest = async function() {
    const amountInput = document.getElementById("deposit-amount-input");
    const bankSelect = document.getElementById("deposit-bank-select");
    const amount = parseFloat(amountInput ? amountInput.value : 0);
    const bank = bankSelect ? bankSelect.value : "Banco Guayaquil";

    if (!amount || amount <= 0) {
        showNotification("Atención", "Ingresa un monto válido para cargar.", "warning");
        return;
    }

    if (!currentUser) {
        showNotification("Atención", "Debes iniciar sesión para solicitar saldo.", "warning");
        return;
    }

    const rec = getUserRecord(currentUser.uid) || {};
    const walletTx = Array.isArray(rec.wallet_transactions) ? rec.wallet_transactions : [];
    const newSaldo = Number((Number(rec.saldo || 0) + amount).toFixed(2));

    walletTx.unshift({
        id: `TX-${Date.now()}`,
        type: "DEPOSITO",
        amount,
        bank,
        status: "COMPLETADO",
        timestamp: new Date().toISOString()
    });

    saveUserRecord(currentUser.uid, {
        saldo: newSaldo,
        wallet_transactions: walletTx
    });

    loadUserWallet(currentUser.uid);
    closeDepositModal();
    if (amountInput) amountInput.value = "";
    showNotification("Saldo Acreditado", `Se agregaron $${amount.toFixed(2)} a tu billetera.`, "success");
};

window.showReceiptModal = function(id, date, type, bank, amount) {
    document.getElementById("recNum").innerText = `REC-${String(id || "").substring(0, 8).toUpperCase()}`;
    document.getElementById("recDate").innerText = date;
    document.getElementById("recUser").innerText = currentUser ? (currentUser.displayName || currentUser.email) : "Usuario Invitado";
    document.getElementById("recDesc").innerText = type === "DEPOSITO" ? "Abono de Saldo a Billetera" : (type === "CANJE" ? "Canje con Points" : "Consumo de Saldo");
    document.getElementById("recMethod").innerText = bank;
    document.getElementById("recTotal").innerText = `$${parseFloat(amount).toFixed(2)}`;
    document.getElementById("receipt-modal").classList.remove("hidden");
};

let selectedSubName = "";
let selectedSubBasePrice = 0;
let selectedSubDurationType = "Mes";

window.openSubModal = function(name, basePrice, durationConfig) {
    selectedSubName = name;
    selectedSubBasePrice = basePrice;
    selectedSubDurationType = durationConfig || "Mes";

    const titleEl = document.getElementById("sub-modal-title");
    if (titleEl) titleEl.innerText = `Comprar ${name}`;

    const durationInput = document.getElementById("sub-duration");
    if (durationInput) {
        durationInput.value = selectedSubDurationType;
        durationInput.readOnly = false;
        durationInput.style.opacity = "1";
    }

    const phoneInput = document.getElementById("sub-phone");
    if (phoneInput && !phoneInput.value.trim() && currentUserPhone) {
        phoneInput.value = currentUserPhone;
    }

    calculateSubTotal();

    const modal = document.getElementById("sub-checkout-modal");
    if (modal) modal.classList.remove("hidden");
};

window.closeSubModal = function() {
    const modal = document.getElementById("sub-checkout-modal");
    if (modal) modal.classList.add("hidden");
};

window.calculateSubTotal = function() {
    const durationInput = document.getElementById("sub-duration").value.trim();
    let multiplier = 1;
    const parsedVal = parseFloat(durationInput);

    if (!isNaN(parsedVal)) {
        if (durationInput.toLowerCase().includes(" día") || durationInput.toLowerCase().includes("dias")) {
            multiplier = parsedVal / 30;
        } else if (durationInput.toLowerCase().includes(" año")) {
            multiplier = parsedVal * 12;
        } else {
            multiplier = parsedVal;
        }
    }

    const total = selectedSubBasePrice * multiplier;
    document.getElementById("sub-total-price").innerText = `$${Math.max(selectedSubBasePrice, total).toFixed(2)}`;
};

window.processSubscriptionPurchase = async function() {
    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes ingresar con tu cuenta para comprar.", "warning");
        openAuthModal();
        return;
    }

    const email = document.getElementById("sub-email").value.trim();
    const phone = document.getElementById("sub-phone").value.trim();
    const duration = document.getElementById("sub-duration").value.trim();
    const totalPrice = parseFloat(document.getElementById("sub-total-price").innerText.replace("$", ""));

    if (!email || !phone || !duration) {
        showNotification("Atención", "Por favor completa todos los campos requeridos.", "warning");
        return;
    }

    const normalizedPhone = normalizePhoneDigits(phone);
    if (normalizedPhone) {
        await window.saveUserPhone(normalizedPhone, currentUser.uid);
    }

    const rec = getUserRecord(currentUser.uid) || {};
    const currentSaldo = Number(rec.saldo || 0);

    if (currentSaldo < totalPrice) {
        showNotification("Saldo Insuficiente", "No tienes suficiente saldo en tu billetera. Recarga saldo e intenta de nuevo.", "error");
        return;
    }

    const newSaldo = Number((currentSaldo - totalPrice).toFixed(2));
    const orderId = `SUB-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const walletTx = Array.isArray(rec.wallet_transactions) ? rec.wallet_transactions : [];
    walletTx.unshift({
        id: `TX-${Date.now()}`,
        type: "COMPRA",
        amount: totalPrice,
        bank: `Suscripción ${selectedSubName} (${duration})`,
        status: "COMPLETADO",
        timestamp: new Date().toISOString()
    });

    const orders = Array.isArray(rec.orders) ? rec.orders : [];
    orders.unshift({
        id: orderId,
        game: "Suscripción",
        product: `${selectedSubName} (${duration})`,
        price: totalPrice,
        paymentMethod: "Saldo Billetera",
        subEmail: email,
        subPhone: normalizedPhone || phone,
        phone: normalizedPhone || phone,
        subDuration: duration,
        status: "Completada",
        pointsAwarded: true,
        whatsappInvoiceSent: false,
        userEmail: currentUser.email,
        timestamp: new Date().toISOString()
    });

    const chatMsgs = Array.isArray(rec.chat_messages) ? rec.chat_messages : [];
    chatMsgs.push({
        id: `MSG-${Date.now()}`,
        sender: "user",
        userEmail: currentUser.email,
        text: `Compra de suscripción ${selectedSubName} (${duration}) por $${totalPrice.toFixed(2)} · Correo: ${email} · Tel: ${normalizedPhone || phone} · Orden #${orderId}`,
        image: null,
        timestamp: new Date().toISOString()
    });

    saveUserRecord(currentUser.uid, {
        saldo: newSaldo,
        wallet_transactions: walletTx,
        orders,
        chat_messages: chatMsgs
    });

    const earnedPts = await awardPurchasePoints(
        currentUser.uid,
        totalPrice,
        `Suscripción ${selectedSubName} (${duration})`,
        orderId
    );

    await window.sendPurchaseInvoiceEmail({
        orderId,
        email,
        customerName: currentUser.displayName || email,
        game: "Suscripción",
        product: `${selectedSubName} (${duration})`,
        playerDetails: `Correo: ${email} · Tel: ${normalizedPhone || phone}`,
        paymentMethod: "Saldo Billetera",
        price: totalPrice,
        pointsEarned: earnedPts,
        timestamp: new Date().toISOString()
    });

    await window.sendPurchaseInvoiceWhatsAppImage({
        orderId,
        email,
        customerName: currentUser.displayName || email,
        game: "Suscripción",
        product: `${selectedSubName} (${duration})`,
        playerDetails: `Correo: ${email}`,
        paymentMethod: "Saldo Billetera",
        total: totalPrice,
        pointsEarned: earnedPts
    }, currentUser.uid, normalizedPhone || phone);

    loadUserWallet(currentUser.uid);
    loadUserOrders();
    loadLiveChatMessages();
    closeSubModal();
    showNotification("¡Compra Exitosa!", `Factura enviada a ${email} y ganaste +${earnedPts} Points.`, "success");
    switchTab("support");
};

window.toggleNotificationCenter = function(event) {
    if (event) event.stopPropagation();
    const dropdown = document.getElementById("notification-dropdown");
    if (dropdown) dropdown.classList.toggle("hidden");
};

document.addEventListener("click", (event) => {
    const dropdown = document.getElementById("notification-dropdown");
    const bellButton = event.target.closest('button[onclick*="toggleNotificationCenter"]');

    if (dropdown && !dropdown.classList.contains("hidden")) {
        if (!dropdown.contains(event.target) && !bellButton) {
            dropdown.classList.add("hidden");
        }
    }
});

window.markAllNotificationsRead = function() {
    const badge = document.getElementById("unread-notif-count");
    if (badge) badge.classList.add("hidden");
    writeJsonStorage(STORAGE_KEYS.readNotifs, window.activeUserNotifIds || []);
    showNotification("Bandeja", "Notificaciones marcadas como leídas.", "info");
};

function renderNotificationsForUser(user) {
    const listContainer = document.getElementById("notifications-list");
    const badge = document.getElementById("unread-notif-count");
    if (!listContainer) return;

    if (!user) {
        listContainer.innerHTML = `<p class="text-xs text-gray-500 text-center py-4">Inicia sesión para ver tus avisos y mensajes navideños.</p>`;
        if (badge) badge.classList.add("hidden");
        return;
    }

    const rec = getUserRecord(user.uid) || {};
    const notifs = Array.isArray(rec.notifications) ? rec.notifications : [];
    window.activeUserNotifIds = notifs.map((n) => n.id);
    const readIds = readJsonStorage(STORAGE_KEYS.readNotifs, []);
    const unreadCount = notifs.filter((n) => !readIds.includes(n.id)).length;

    if (notifs.length === 0) {
        listContainer.innerHTML = `<p class="text-xs text-gray-500 text-center py-4">No tienes notificaciones nuevas.</p>`;
        if (badge) badge.classList.add("hidden");
        return;
    }

    if (badge) {
        if (unreadCount > 0) {
            badge.innerText = unreadCount;
            badge.classList.remove("hidden");
        } else {
            badge.classList.add("hidden");
        }
    }

    listContainer.innerHTML = notifs.map((n) => {
        const timeStr = n.timestamp ? new Date(n.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
        return `
            <div class="p-3 rounded-xl border bg-cyber-dark border-cyber-border space-y-1">
                <div class="flex items-center justify-between">
                    <span class="font-bold text-white text-xs flex items-center space-x-1.5">
                        <i class="fa-solid fa-bell text-emerald-400"></i>
                        <span>${n.title}</span>
                    </span>
                    <span class="text-[9px] text-gray-500">${timeStr}</span>
                </div>
                <p class="text-xs text-gray-300 pl-5">${n.body}</p>
            </div>
        `;
    }).join("");
}

function updateAuthUI(user) {
    const container = document.getElementById("auth-container");
    if (!container) return;

    if (user) {
        const displayName = user.displayName || user.email || "Usuario";
        container.innerHTML = `
            <div class="flex items-center space-x-3 bg-cyber-dark border border-cyber-border px-3 py-1.5 rounded-xl">
                <img src="${user.photoURL || "https://via.placeholder.com/32"}" class="w-7 h-7 rounded-full border border-emerald-400">
                <span class="text-xs text-white font-medium hidden sm:inline">${displayName}</span>
                <button onclick="logoutUser()" class="text-gray-400 hover:text-red-400 text-xs font-semibold ml-2" title="Salir">
                    <i class="fa-solid fa-power-off"></i>
                </button>
            </div>
        `;
    } else {
        container.innerHTML = `
            <button onclick="openAuthModal()" class="px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-gradient-to-r from-red-600 to-emerald-600 text-white font-bold text-[11px] sm:text-sm shadow-xmas-glow hover:opacity-90 transition-all flex items-center space-x-1.5">
                <i class="fa-solid fa-user-shield text-xs sm:text-sm"></i>
                <span>Ingresar</span>
            </button>
        `;
    }
    renderNotificationsForUser(user);
}

window.verifyPlayerId = async function() {
    const mainInput = document.getElementById("player-id-input");
    const playerId = mainInput ? mainInput.value.trim() : "";

    if (!playerId) {
        showNotification("Atención", "Ingresa un ID de jugador válido.", "warning");
        return;
    }

    const resultBox = document.getElementById("player-verification-result");
    if (resultBox) resultBox.classList.remove("hidden");

    const foundPlayer = await lookupPlayerByIdInDb(playerId);
    const playerName = foundPlayer ? foundPlayer.name : `Jugador ${playerId}`;
    const playerLevel = foundPlayer ? foundPlayer.level : 1;
    lastVerifiedNickname = playerName;

    if (resultBox) {
        resultBox.innerHTML = `
            <div class="flex items-center space-x-3 bg-cyber-dark/90 p-3 rounded-2xl border border-emerald-500/40">
                <div>
                    <span class="text-[9px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-mono font-bold uppercase">Nivel ${playerLevel}</span>
                    <h4 id="verified-nickname" class="font-bold text-white text-sm mt-1">${playerName}</h4>
                    <p class="text-[10px] text-gray-400 font-mono">ID: ${playerId}</p>
                </div>
            </div>
        `;
    }
    showNotification("¡Jugador Encontrado!", `Verificado: ${playerName}`, "success");
};

window.sendChatMessage = async function() {
    const input = document.getElementById("chat-message-input");
    const text = input ? input.value.trim() : "";
    if (!text) return;

    const uid = currentUser ? currentUser.uid : "guest";
    const rec = getUserRecord(uid) || { chat_messages: [] };
    const msgs = Array.isArray(rec.chat_messages) ? rec.chat_messages : [];
    msgs.push({
        id: `MSG-${Date.now()}`,
        sender: "user",
        userEmail: currentUser ? currentUser.email : "guest",
        text,
        image: null,
        timestamp: new Date().toISOString()
    });
    saveUserRecord(uid, { chat_messages: msgs });
    if (input) input.value = "";
    loadLiveChatMessages();
};

window.handleChatKeyPress = function(e) {
    if (e.key === "Enter") {
        sendChatMessage();
    }
};

function loadLiveChatMessages() {
    const container = document.getElementById("live-chat-messages");
    if (!container) return;

    const uid = currentUser ? currentUser.uid : "guest";
    const rec = getUserRecord(uid) || {};
    const messages = Array.isArray(rec.chat_messages) ? rec.chat_messages : [];

    let html = `
        <div class="self-start bg-cyber-card border border-cyber-border p-3 rounded-2xl max-w-[80%] text-xs text-gray-300">
            <span class="font-bold text-emerald-400 block mb-1">BOT</span>
            HOLA ESTIMADO USUARIO, ESTE CHAT ES PARA COMPRA O SOPORTE. GRACIAS POR PREFERIRNOS.
        </div>
    `;

    messages.forEach((msg) => {
        const isUser = msg.sender === "user";
        const senderLabel = isUser ? "Tú" : "SOPORTE";
        const bgClass = isUser
            ? "self-end bg-cyan-950/40 border-cyan-500/40 text-white"
            : "self-start bg-cyber-card border-cyber-border text-gray-300";

        html += `
            <div class="${bgClass} border p-3 rounded-2xl max-w-[80%] text-xs space-y-1">
                <span class="font-bold block">${senderLabel}</span>
                <p>${msg.text}</p>
            </div>
        `;
    });

    container.innerHTML = html;
    container.scrollTop = container.scrollHeight;
}

const catalogData = {
    freefire: {
        name: "FREE FIRE",
        icon: "fa-fire-flame-curved",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTSoEKHFC_rk_ONFvl963ZpmRGxlB2-8bHykpO4AlMGoA&s",
        color: "text-orange-400",
        notice: "Solo necesito tu ID de jugador. Llega en minutos + Points por compra exitosa.",
        items: [
            { id: "ff-110", name: "110 Diamantes", price: 0.9, category: "Diamantes", status: "disponible" },
            { id: "ff-341", name: "341 Diamantes", price: 2.5, category: "Diamantes", status: "disponible" },
            { id: "ff-572", name: "572 Diamantes", price: 4.5, category: "Diamantes", status: "disponible" },
            { id: "ff-1166", name: "1166 Diamantes", price: 7.9, category: "Diamantes", status: "disponible" },
            { id: "ff-2398", name: "2398 Diamantes", price: 15.6, category: "Diamantes", status: "disponible" },
            { id: "ff-6160", name: "6160 Diamantes", price: 37.95, category: "Diamantes", status: "disponible" },
            { id: "ff-booyah", name: "Pase Booyah", price: 1.3, category: "Booyah", status: "disponible" },
            { id: "ff-evo-token", name: "Token EVO", price: 0.1, category: "Tokens EVO", status: "disponible" },
            { id: "ff-evo-box", name: "Caja EVO", price: 0.2, category: "Cajas EVO", status: "disponible" },
            { id: "ff-weekly-basic", name: "Tarjeta semanal básica", price: 0.5, category: "Ofertas", status: "disponible" },
            { id: "ff-weekly", name: "Tarjeta semanal", price: 1.95, category: "Ofertas", status: "disponible" },
            { id: "ff-monthly", name: "Tarjeta mensual", price: 8.7, category: "Ofertas", status: "disponible" }
        ]
    },
    roblox: {
        name: "ROBLOX",
        icon: "fa-cube",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSqiRZSrarQ7sk2G9gw5Ubbxmk1PW-h82PW2QaWclc0tQ&s=10",
        color: "text-red-400",
        notice: "Entrega mediante correo electrónico + Points por compra exitosa.",
        items: [
            { id: "rbx-400", name: "400 Robux", price: 4.99, status: "disponible" },
            { id: "rbx-800", name: "800 Robux", price: 9.99, status: "disponible" },
            { id: "rbx-1700", name: "1700 Robux", price: 19.99, status: "disponible" }
        ]
    },
    mobilelegends: {
        name: "MOBILE LEGENDS",
        icon: "fa-shield-sword",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTpNqFe1j5ZdoYSjUyjGuM67nYs37g2qRfNVVhNoLfOtQ&s=10",
        color: "text-blue-400",
        notice: "Acreditación con ID de jugador y Región + Points por compra exitosa.",
        items: [
            { id: "ml-110", name: "110 Diamonds", price: 1.99, status: "disponible" },
            { id: "ml-257", name: "257 Diamonds", price: 4.49, status: "disponible" },
            { id: "ml-565", name: "565 Diamonds", price: 9.49, status: "disponible" }
        ]
    },
    codm: {
        name: "CALL OF DUTY MOBILE",
        icon: "fa-crosshairs",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS2qdCDmXl-CurGscsVWA2_XoXM6DcaAGTOZynC__cdSQ&s",
        color: "text-emerald-400",
        notice: "UID de Activision + Points por compra exitosa.",
        items: [
            { id: "cod-80", name: "80 CP", price: 0.99, status: "disponible" },
            { id: "cod-420", name: "420 CP", price: 4.99, status: "disponible" },
            { id: "cod-880", name: "880 CP", price: 9.99, status: "disponible" }
        ]
    },
    pubg: {
        name: "PUBG MOBILE",
        icon: "fa-plane",
        image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTSoEKHFC_rk_ONFvl963ZpmRGxlB2-8bHykpO4AlMGoA&s",
        color: "text-amber-400",
        notice: "Recarga rápida con ID numérico + Points por compra exitosa.",
        items: [
            { id: "pubg-60", name: "60 UC", price: 0.99, status: "disponible" },
            { id: "pubg-325", name: "325 UC", price: 4.99, status: "disponible" },
            { id: "pubg-660", name: "660 UC", price: 9.99, status: "disponible" }
        ]
    },
    subscriptions: {
        name: "SUSCRIPCIONES",
        icon: "fa-tv",
        color: "text-purple-400",
        notice: "Cuentas oficiales de streaming y entretenimiento + Points por compra exitosa.",
        items: [
            { id: "sub-netflix", name: "Netflix Premium (1 Pantalla)", price: 3.5, duration: "Mes", status: "disponible" },
            { id: "sub-spotify", name: "Spotify Premium (1 Mes)", price: 2.5, duration: "Mes", status: "disponible" }
        ]
    }
};

let activeGameKey = "freefire";
let selectedProduct = null;
let selectedPayment = "whatsapp";
let freeFireActiveCategory = "diamantes";

const FREE_FIRE_SUBCATEGORIES = {
    diamantes: {
        label: "Diamantes",
        filterFn: (item) => String(item?.category || "").toLowerCase() === "diamantes"
    },
    cajas_evo: {
        label: "Cajas EVO",
        filterFn: (item) => String(item?.category || "").toLowerCase() === "cajas evo"
    },
    booyah: {
        label: "Booyah",
        filterFn: (item) => String(item?.category || "").toLowerCase() === "booyah"
    },
    tokens_evo: {
        label: "Tokens EVO",
        filterFn: (item) => String(item?.category || "").toLowerCase() === "tokens evo"
    },
    ofertas: {
        label: "Ofertas",
        filterFn: (item) => String(item?.category || "").toLowerCase() === "ofertas"
    }
};

function getFreeFireCategoryItems(categoryKey) {
    const cat = FREE_FIRE_SUBCATEGORIES[categoryKey] || FREE_FIRE_SUBCATEGORIES.diamantes;
    const allItems = Array.isArray(catalogData?.freefire?.items) ? catalogData.freefire.items : [];
    return allItems.filter(cat.filterFn);
}

function removeAllFreeFireCategoryBars() {
    document.querySelectorAll('#ff-subcategory-bar, [data-ff-subcategory-bar="true"]').forEach((el) => el.remove());
}

function ensureFreeFireCategoryBar() {
    removeAllFreeFireCategoryBars();
    const packsGrid = document.getElementById("workspace-packs-grid");
    if (!packsGrid || !packsGrid.parentElement) return null;

    const bar = document.createElement("div");
    bar.id = "ff-subcategory-bar";
    bar.setAttribute("data-ff-subcategory-bar", "true");
    bar.className = "mb-4 p-1.5 rounded-full bg-[#111217] border border-white/10 grid grid-cols-2 sm:grid-cols-5 gap-1.5 items-center";

    bar.innerHTML = Object.entries(FREE_FIRE_SUBCATEGORIES).map(([key, cfg]) => {
        const active = freeFireActiveCategory === key;
        const btnClass = active
            ? "bg-white text-[#09080d] font-bold shadow-sm"
            : "bg-transparent text-gray-300 hover:text-white font-semibold";

        return `
            <button
                type="button"
                data-ff-cat="${key}"
                onclick="selectFreeFireCategory('${key}')"
                class="ff-cat-btn py-2.5 px-4 rounded-full text-xs sm:text-sm text-center transition-all cursor-pointer ${btnClass}"
            >
                ${cfg.label}
            </button>
        `;
    }).join("");

    packsGrid.parentElement.insertBefore(bar, packsGrid);
    return bar;
}

window.selectFreeFireCategory = function(categoryKey) {
    if (!FREE_FIRE_SUBCATEGORIES[categoryKey]) categoryKey = "diamantes";
    freeFireActiveCategory = categoryKey;
    workspaceSelectedPack = null;
    ensureFreeFireCategoryBar();
    renderWorkspacePacks("freefire");
    updateWorkspaceSummary();
};

function renderGameMedia(game, sizeClass = "w-12 h-12") {
    const fallbackHtml = `<div class="${sizeClass} rounded-2xl bg-cyber-dark border border-cyber-border flex items-center justify-center text-xl ${game.color} flex-shrink-0"><i class="fa-solid ${game.icon}"></i></div>`;
    if (!game.image) return fallbackHtml;

    return `
        <img src="${game.image}" alt="${game.name}" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';" class="${sizeClass} rounded-2xl object-cover border border-cyber-border flex-shrink-0">
        <div style="display:none;" class="${sizeClass} rounded-2xl bg-cyber-dark border border-cyber-border items-center justify-center text-xl ${game.color} flex-shrink-0"><i class="fa-solid ${game.icon}"></i></div>
    `;
}

function loadCatalogFromLocal() {
    const overrides = readJsonStorage(STORAGE_KEYS.catalogOverrides, null);
    if (overrides && typeof overrides === "object") {
        Object.keys(overrides).forEach((k) => {
            if (catalogData[k] && Array.isArray(overrides[k])) {
                catalogData[k].items = overrides[k];
            }
        });
    }
    renderCatalog(activeGameKey);
    renderSubscriptionsTab();
}

function renderSubscriptionsTab() {
    const subContainer = document.getElementById("subscriptions-container") || document.querySelector("#tab-subscriptions .grid");
    if (!subContainer) return;

    const subItems = catalogData.subscriptions.items || [];
    subContainer.innerHTML = subItems.map((item) => {
        const isAgotado = item.status === "agotado";
        const durationLabel = item.duration ? `/${item.duration}` : "/Mes";
        const clickAttr = isAgotado ? "" : `onclick="openSubModal('${item.name}', ${item.price}, '${item.duration || "Mes"}')"`;

        return `
            <div class="bg-cyber-card border border-cyber-border rounded-2xl p-5 hover:border-red-500 transition-all flex flex-col justify-between space-y-4">
                <div class="flex items-center justify-between">
                    <h4 class="font-bold text-white text-base">${item.name}</h4>
                </div>
                <div class="flex items-center justify-between pt-3 border-t border-cyber-border">
                    <span class="font-orbitron font-bold text-xl text-emerald-400">$${item.price.toFixed(2)} <span class="text-xs text-gray-400 font-normal">${durationLabel}</span></span>
                    ${isAgotado
                        ? `<button disabled class="px-4 py-2 rounded-xl bg-gray-800 text-gray-500 font-bold text-xs cursor-not-allowed">Agotado</button>`
                        : `<button ${clickAttr} class="px-4 py-2 rounded-xl bg-red-600 text-white font-bold text-xs hover:opacity-90 transition-all">COMPRAR</button>`
                    }
                </div>
            </div>
        `;
    }).join("");
}

window.switchTab = function(tabId) {
    ["catalog", "wallet", "history", "support", "subscriptions"].forEach((t) => {
        const section = document.getElementById(`tab-${t}`);
        if (section) section.classList.add("hidden");
        const btn = document.getElementById(`nav-btn-${t}`);
        if (btn) btn.className = "group relative flex items-center justify-center p-2 text-gray-400 hover:text-white transition-all";
    });

    const activeSection = document.getElementById(`tab-${tabId}`);
    if (activeSection) activeSection.classList.remove("hidden");

    const activeBtn = document.getElementById(`nav-btn-${tabId}`);
    if (activeBtn) activeBtn.className = "group relative flex items-center justify-center p-2 text-red-500 transition-all";

    if (tabId === "history") loadUserOrders();
    if (tabId === "support") loadLiveChatMessages();
    if (tabId === "subscriptions") renderSubscriptionsTab();
};

function renderCatalog() {
    const gamesGrid = document.getElementById("games-grid-container");
    if (!gamesGrid) return;

    const gameKeys = Object.keys(catalogData).filter((k) => k !== "subscriptions");
    gamesGrid.innerHTML = gameKeys.map((key) => {
        const g = catalogData[key];
        const firstItem = Array.isArray(g.items) && g.items.length > 0 ? g.items[0] : null;
        const startingPrice = firstItem ? Number(firstItem.price || 0) : 0;

        return `
            <button type="button" onclick="selectGameWorkspace('${key}')" class="group p-5 rounded-3xl bg-cyber-card border border-cyber-border hover:border-red-500 transition-all text-left flex flex-col justify-between space-y-4 shadow-lg">
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-2">
                        ${renderGameMedia(g, "w-12 h-12")}
                    </div>
                    <span class="text-[10px] font-mono text-gray-400 uppercase">${(g.items || []).length} PACKS</span>
                </div>
                <div>
                    <h3 class="font-orbitron font-bold text-white text-sm group-hover:text-red-400 transition-colors">${g.name}</h3>
                    <p class="text-[11px] text-gray-400 mt-1">Desde <strong class="text-emerald-400 font-mono">$${startingPrice.toFixed(2)}</strong></p>
                </div>
            </button>
        `;
    }).join("");
}

window.closeCheckoutModal = function() {
    document.getElementById("checkout-modal").classList.add("hidden");
};

window.selectPaymentMethod = function(method) {
    selectedPayment = method;
};

function getBankTransferCommission(productNameStr = "") {
    const productName = String(productNameStr || "").toLowerCase();
    let commission = 0.05;
    let descComision = "Comisión de transferencia aplicada.";

    if (productName.includes("110") || productName.includes("341") || productName.includes("520") || productName.includes("572")) {
        commission = 0.05;
        descComision = "Se cobra comisión de $0.05 para esta recarga.";
    } else if (productName.includes("1060") || productName.includes("1166")) {
        commission = 0.1;
        descComision = "Se cobra comisión de $0.10 para recarga de 1060 / 1166.";
    } else if (productName.includes("2398")) {
        commission = 0.2;
        descComision = "Se cobra comisión de $0.20 para recarga de 2398.";
    } else if (productName.includes("6160")) {
        commission = 0.4;
        descComision = "Se cobra comisión de $0.40 para recarga de 6160.";
    } else if (productName.includes("semanal") || productName.includes("mensual") || productName.includes("tarjeta")) {
        commission = 0.15;
        descComision = "Se cobra comisión de $0.15 para Tarjetas Semanales o Mensuales.";
    }

    return { commission, descComision };
}

window.saveOrderToFirestore = async function(orderData) {
    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes iniciar sesión para registrar una orden.", "warning");
        return null;
    }

    const orderId = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const rec = getUserRecord(currentUser.uid) || {};
    const orders = Array.isArray(rec.orders) ? rec.orders : [];
    orders.unshift({
        id: orderId,
        ...orderData,
        timestamp: orderData.timestamp || new Date().toISOString()
    });
    saveUserRecord(currentUser.uid, { orders });

    apiRequest(USERS_ENDPOINT, {
        method: "POST",
        body: {
            action: "create_order",
            uid: currentUser.uid,
            email: currentUser.email,
            game: orderData.game || "Juego",
            pack_name: orderData.product || "Pack",
            player_id: orderData.playerId || orderData.playerDetails || "",
            amount: Number(orderData.price || 0),
            payment_method: orderData.paymentMethod || "saldo"
        }
    }).catch(() => {});

    if (typeof window.setActivePendingOrder === "function") {
        window.setActivePendingOrder(orderId);
    }
    return orderId;
};

async function loadUserOrders() {
    const container = document.getElementById("orders-list-container");
    if (!container) return;

    if (!currentUser) {
        container.innerHTML = `<div class="bg-cyber-card p-8 rounded-3xl border border-cyber-border text-center"><p class="text-xs text-gray-400">Inicia sesión para ver tus órdenes.</p></div>`;
        renderAccountHistorySubscreens();
        return;
    }

    const rec = getUserRecord(currentUser.uid) || {};
    const orders = Array.isArray(rec.orders) ? rec.orders : [];

    if (orders.length === 0) {
        container.innerHTML = `<div class="bg-cyber-card p-8 rounded-3xl border border-cyber-border text-center"><p class="text-xs text-gray-400">No tienes órdenes recientes.</p></div>`;
        renderAccountHistorySubscreens();
        return;
    }

    container.innerHTML = orders.map((ord) => {
        const ptsForOrder = calculatePurchasePoints(ord.price);
        return `
            <div class="bg-cyber-card rounded-2xl border border-cyber-border p-4 sm:p-5 space-y-2 shadow-xl">
                <div class="flex justify-between items-center">
                    <div>
                        <h4 class="font-bold text-white text-sm">${ord.product}</h4>
                        <p class="text-[11px] text-gray-400">${ord.game} · ${ord.playerDetails || ord.playerId || ""}</p>
                    </div>
                    <div class="text-right">
                        <span class="font-orbitron font-bold text-emerald-400 text-sm block">$${Number(ord.price || 0).toFixed(2)}</span>
                        <span class="text-[10px] font-mono text-cyber-xmasGold font-bold">${ptsForOrder > 0 ? `+${ptsForOrder} Points` : "Canje Points"}</span>
                    </div>
                </div>
                <p class="text-[11px] text-cyan-300 font-mono">Estado: ${ord.status || "Completada"} · Método: ${ord.paymentMethod || "Saldo Billetera"}</p>
            </div>
        `;
    }).join("");

    renderAccountHistorySubscreens();
}

window.openAuthModal = function() { document.getElementById("auth-modal")?.classList.remove("hidden"); };
window.closeAuthModal = function() { document.getElementById("auth-modal")?.classList.add("hidden"); };
window.toggleMobileMenu = function() { document.getElementById("mobile-menu")?.classList.toggle("hidden"); };
window.openDepositModal = function() { document.getElementById("deposit-modal")?.classList.remove("hidden"); };
window.closeDepositModal = function() { document.getElementById("deposit-modal")?.classList.add("hidden"); };
window.closeReceiptModal = function() { document.getElementById("receipt-modal")?.classList.add("hidden"); };

function showNotification(title, msg) {
    const box = document.getElementById("notification-box");
    if (!box) return;
    document.getElementById("notif-title").innerText = title;
    document.getElementById("notif-msg").innerText = msg;
    box.classList.remove("translate-y-32", "opacity-0");
    setTimeout(() => box.classList.add("translate-y-32", "opacity-0"), 3500);
}

window.listenTopBuyers = function(cityName) {
    const container = document.getElementById("top-recargadores-container");
    const labelEl = document.getElementById("active-ranking-label");
    if (labelEl) labelEl.innerText = cityName;
    if (!container) return;

    const rankingsMap = readJsonStorage(STORAGE_KEYS.topRankings, {});
    const cleanKey = String(cityName || "").trim();
    const buyers = Array.isArray(rankingsMap[cleanKey]) ? rankingsMap[cleanKey] : [];

    if (!buyers.length) {
        container.innerHTML = `<div class="col-span-full p-4 text-center text-gray-400 text-xs">No hay podio VIP registrado para <strong>${cleanKey}</strong> todavía.</div>`;
        return;
    }

    const medals = ["🥇", "🥈", "🥉"];
    const badges = ["VIP DIAMANTE", "VIP ORO", "VIP PLATA"];

    container.innerHTML = buyers.map((buyer, index) => `
        <div class="bg-cyber-dark p-3.5 rounded-2xl border border-cyber-border flex items-center justify-between space-x-3 shadow-md">
            <div class="flex items-center space-x-3 truncate">
                <span class="text-2xl">${medals[index] || "🎮"}</span>
                <div class="truncate">
                    <h4 class="font-bold text-white text-xs sm:text-sm truncate">${buyer.name}</h4>
                    <span class="text-[9px] font-orbitron uppercase font-bold text-amber-300">${badges[index] || "VIP"}</span>
                </div>
            </div>
            <div class="text-right flex-shrink-0">
                <span class="text-[9px] text-gray-400 block uppercase font-semibold">Total</span>
                <span class="font-orbitron font-black text-emerald-400 text-xs sm:text-sm">$${parseFloat(buyer.total || 0).toFixed(2)}</span>
            </div>
        </div>
    `).join("");
};

window.initUserCity = function() {
    let savedCity = localStorage.getItem(STORAGE_KEYS.city);
    if (!savedCity) {
        savedCity = "Velasco Ibarra";
        localStorage.setItem(STORAGE_KEYS.city, savedCity);
    }
    const locationDisplay = document.getElementById("current-location-display");
    const activeRankingLabel = document.getElementById("active-ranking-label");
    if (locationDisplay) locationDisplay.innerText = savedCity;
    if (activeRankingLabel) activeRankingLabel.innerText = savedCity;
    window.listenTopBuyers(savedCity);
};

const ecuadorFullLocationData = {
    Costa: {
        Guayas: {
            "Pedro Carbo": ["Velasco Ibarra", "Sabanilla", "Valle de la Virgen", "Pedro Carbo (Centro)"],
            Guayaquil: ["Tarqui", "Ximena", "Febres Cordero", "Pascuales"],
            Daule: ["Daule (Centro)", "La Aurora", "Limonal"],
            Milagro: ["Milagro (Centro)", "Chobo", "Mariscal Sucre"]
        },
        "Manabí": {
            Portoviejo: ["Portoviejo (Centro)", "Crucita", "Alhajuela"],
            Manta: ["Manta (Centro)", "Tarqui", "Eloy Alfaro"]
        },
        "Los Ríos": {
            Babahoyo: ["Babahoyo (Centro)", "Barreiro"],
            Quevedo: ["Quevedo (Centro)", "San Camilo"]
        }
    },
    Sierra: {
        Pichincha: {
            Quito: ["Iñaquito", "Carcelén", "Quitumbe", "Cumbayá"],
            "Rumiñahui": ["Sangolquí", "Cotogchoa"]
        },
        Azuay: {
            Cuenca: ["Cuenca (Centro)", "El Sagrario", "Yanuncay"]
        }
    },
    Oriente: {
        Pastaza: {
            Puyo: ["Puyo (Centro)", "Tarqui", "Shell"]
        },
        Napo: {
            Tena: ["Tena (Centro)", "Puerto Napo"]
        }
    },
    "Galápagos": {
        "Galápagos": {
            "Santa Cruz": ["Puerto Ayora", "Bellavista"],
            "San Cristóbal": ["Puerto Baquerizo Moreno"]
        }
    }
};

window.updateOnboardProvincesList = function(regionName) {
    const provinceSelect = document.getElementById("onboard-province-select");
    if (!provinceSelect) return;
    const provinces = ecuadorFullLocationData[regionName] ? Object.keys(ecuadorFullLocationData[regionName]) : [];
    provinceSelect.innerHTML = provinces.map((prov) => `<option value="${prov}">${prov}</option>`).join("");
    if (provinces.length > 0) window.updateOnboardCantonsList(regionName, provinces[0]);
};

window.updateOnboardCantonsList = function(regionName, provinceName) {
    const cantonSelect = document.getElementById("onboard-canton-select");
    if (!cantonSelect) return;
    const cantons = ecuadorFullLocationData[regionName]?.[provinceName] ? Object.keys(ecuadorFullLocationData[regionName][provinceName]) : [];
    cantonSelect.innerHTML = cantons.map((canton) => `<option value="${canton}">${canton}</option>`).join("");
    if (cantons.length > 0) window.updateOnboardSectorsList(regionName, provinceName, cantons[0]);
};

window.updateOnboardSectorsList = function(regionName, provinceName, cantonName) {
    const sectorSelect = document.getElementById("onboard-sector-select");
    if (!sectorSelect) return;
    const sectors = ecuadorFullLocationData[regionName]?.[provinceName]?.[cantonName] || [];
    sectorSelect.innerHTML = sectors.map((sec) => `<option value="${sec}">${sec}</option>`).join("");
};

window.saveInitialUserProfile = async function() {
    const regionVal = document.getElementById("onboard-region-select")?.value || "Costa";
    const provinceVal = document.getElementById("onboard-province-select")?.value || "Guayas";
    const cantonVal = document.getElementById("onboard-canton-select")?.value || "Pedro Carbo";
    const sectorVal = document.getElementById("onboard-sector-select")?.value || "Velasco Ibarra";

    localStorage.setItem(STORAGE_KEYS.region, regionVal);
    localStorage.setItem(STORAGE_KEYS.province, provinceVal);
    localStorage.setItem(STORAGE_KEYS.canton, cantonVal);
    localStorage.setItem(STORAGE_KEYS.city, sectorVal);

    if (currentUser) {
        saveUserRecord(currentUser.uid, {
            region: regionVal,
            province: provinceVal,
            canton: cantonVal,
            city: sectorVal,
            profileCompleted: true
        });
    }

    const displayLabel = document.getElementById("current-location-display");
    if (displayLabel) displayLabel.textContent = sectorVal;
    window.listenTopBuyers(sectorVal);
    document.getElementById("onboarding-modal")?.classList.add("hidden");
    showNotification("¡Perfil Configurado!", `Ubicación: ${sectorVal}, ${cantonVal}.`, "success");
};

window.openLocationModal = function() {
    const modal = document.getElementById("location-modal");
    if (!modal) return;
    modal.classList.remove("hidden");
    const savedRegion = localStorage.getItem(STORAGE_KEYS.region) || "Costa";
    const regionSelect = document.getElementById("header-region-select");
    if (regionSelect) regionSelect.value = savedRegion;
    window.updateHeaderProvincesList(savedRegion);
};

window.closeLocationModal = function() {
    document.getElementById("location-modal")?.classList.add("hidden");
};

window.updateHeaderProvincesList = function(regionName) {
    const provinceSelect = document.getElementById("header-province-select");
    if (!provinceSelect) return;
    const provinces = ecuadorFullLocationData[regionName] ? Object.keys(ecuadorFullLocationData[regionName]) : [];
    provinceSelect.innerHTML = provinces.map((prov) => `<option value="${prov}">${prov}</option>`).join("");
    if (provinces.length > 0) window.updateHeaderCantonsList(regionName, provinces[0]);
};

window.updateHeaderCantonsList = function(regionName, provinceName) {
    const cantonSelect = document.getElementById("header-canton-select");
    if (!cantonSelect) return;
    const cantons = ecuadorFullLocationData[regionName]?.[provinceName] ? Object.keys(ecuadorFullLocationData[regionName][provinceName]) : [];
    cantonSelect.innerHTML = cantons.map((canton) => `<option value="${canton}">${canton}</option>`).join("");
    if (cantons.length > 0) window.updateHeaderSectorsList(regionName, provinceName, cantons[0]);
};

window.updateHeaderSectorsList = function(regionName, provinceName, cantonName) {
    const sectorSelect = document.getElementById("header-sector-select");
    if (!sectorSelect) return;
    const sectors = ecuadorFullLocationData[regionName]?.[provinceName]?.[cantonName] || [];
    sectorSelect.innerHTML = sectors.map((sec) => `<option value="${sec}">${sec}</option>`).join("");
};

window.applyHeaderLocationChange = function() {
    const sectorVal = document.getElementById("header-sector-select")?.value || "Velasco Ibarra";
    const cantonVal = document.getElementById("header-canton-select")?.value || "Pedro Carbo";
    const provinceVal = document.getElementById("header-province-select")?.value || "Guayas";
    const regionVal = document.getElementById("header-region-select")?.value || "Costa";

    localStorage.setItem(STORAGE_KEYS.city, sectorVal);
    localStorage.setItem(STORAGE_KEYS.canton, cantonVal);
    localStorage.setItem(STORAGE_KEYS.province, provinceVal);
    localStorage.setItem(STORAGE_KEYS.region, regionVal);

    if (currentUser) {
        saveUserRecord(currentUser.uid, {
            region: regionVal,
            province: provinceVal,
            canton: cantonVal,
            city: sectorVal
        });
    }

    const displayLabel = document.getElementById("current-location-display");
    if (displayLabel) displayLabel.textContent = sectorVal;

    window.listenTopBuyers(sectorVal);
    closeLocationModal();
    showNotification("Ubicación Actualizada", `Mostrando el podio VIP de ${sectorVal}.`, "success");
};

window.handleCookieChoice = function(choice) {
    localStorage.setItem(STORAGE_KEYS.cookieConsent, choice);
    document.getElementById("cookie-banner")?.classList.add("hidden");
};

window.checkWebsiteStatus = function() {
    const statusData = readJsonStorage(STORAGE_KEYS.siteStatus, null);
    const maintenanceScreen = document.getElementById("maintenance-screen");
    if (!maintenanceScreen) return;
    if (statusData && (statusData.status === "off" || statusData.closed === true)) {
        maintenanceScreen.classList.remove("hidden");
        if (statusData.message) {
            const msgEl = document.getElementById("maintenance-msg");
            if (msgEl) msgEl.textContent = statusData.message;
        }
    } else {
        maintenanceScreen.classList.add("hidden");
    }
};

async function updateLoaderProgress(percent, message) {
    const statusText = document.getElementById("loader-status-text");
    const progressBar = document.getElementById("loader-progress-bar");
    const percentageText = document.getElementById("loader-percentage");

    if (statusText) statusText.innerText = message;
    if (progressBar) progressBar.style.width = `${percent}%`;
    if (percentageText) percentageText.innerText = `${percent}%`;
}

async function hideInitialLoader() {
    const loader = document.getElementById("initial-loader");
    if (loader) {
        loader.classList.add("opacity-0");
        setTimeout(() => {
            loader.style.display = "none";
        }, 400);
    }
}

window.setActivePendingOrder = function(orderId) {
    if (!orderId) return;
    localStorage.setItem(STORAGE_KEYS.pendingOrder, orderId);
    window.showOrderStatusOverlay("loading");
    setTimeout(() => {
        window.showOrderStatusOverlay("completed", "¡Tu pedido ha sido registrado y acreditado correctamente!");
        localStorage.removeItem(STORAGE_KEYS.pendingOrder);
    }, 900);
};

window.showOrderStatusOverlay = function(state, reasonText = "") {
    const overlay = document.getElementById("order-status-overlay");
    const loadingView = document.getElementById("order-status-loading");
    const completedView = document.getElementById("order-status-completed");
    const reasonContainer = document.getElementById("order-completed-reason");

    if (!overlay || !loadingView || !completedView) return;

    overlay.style.display = "flex";
    overlay.classList.remove("hidden");

    if (state === "loading") {
        loadingView.style.display = "block";
        loadingView.classList.remove("hidden");
        completedView.style.display = "none";
        completedView.classList.add("hidden");
    } else if (state === "completed") {
        loadingView.style.display = "none";
        loadingView.classList.add("hidden");
        completedView.style.display = "block";
        completedView.classList.remove("hidden");
        if (reasonContainer && reasonText) {
            reasonContainer.textContent = reasonText;
        }
    }
};

window.closeOrderStatusOverlay = function() {
    const overlay = document.getElementById("order-status-overlay");
    if (overlay) {
        overlay.style.display = "none";
        overlay.classList.add("hidden");
    }
    localStorage.removeItem(STORAGE_KEYS.pendingOrder);
};

function getRandom4Digits() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

window.generateAndSaveZWOCard = async function() {
    if (!currentUser) {
        showNotification("Atención", "Necesitas iniciar sesión para crear tu tarjeta.", "warning");
        openAuthModal();
        return;
    }

    const fullCardNumber = `${getRandom4Digits()} ${getRandom4Digits()} ${getRandom4Digits()} ${getRandom4Digits()}`;
    const currentYear = new Date().getFullYear();
    const randomYear = Math.floor(Math.random() * (2030 - currentYear + 1)) + currentYear;
    const randomMonth = String(Math.floor(Math.random() * 12) + 1).padStart(2, "0");
    const expiryDate = `${randomMonth}/${String(randomYear).slice(-2)}`;
    const cvc = String(Math.floor(100 + Math.random() * 900));

    const cardData = {
        number: fullCardNumber,
        expiry: expiryDate,
        cvc,
        isOff: false,
        updatedAt: new Date().toISOString()
    };

    writeJsonStorage(STORAGE_KEYS.zwoCard, cardData);
    saveUserRecord(currentUser.uid, { zwo_card: cardData });
    renderZWOCardUI(cardData);
    showNotification("¡Tarjeta Creada!", "Tu tarjeta virtual ZWO está lista.", "success");
};

function loadSavedZWOCard() {
    if (!currentUser) {
        renderZWOCardUI(null);
        return;
    }
    const rec = getUserRecord(currentUser.uid) || {};
    const savedCard = rec.zwo_card || readJsonStorage(STORAGE_KEYS.zwoCard, null);
    renderZWOCardUI(savedCard);
}

function renderZWOCardUI(cardData) {
    const genContainer = document.getElementById("zwo-btn-generate-container");
    const controlsContainer = document.getElementById("zwo-btn-controls-container");
    const badge = document.getElementById("zwo-card-status-badge");
    const numEl = document.getElementById("zwo-card-number");
    const expEl = document.getElementById("zwo-card-expiry");
    const cvcEl = document.getElementById("zwo-card-cvc");

    if (!currentUser) {
        if (genContainer) genContainer.classList.remove("hidden");
        if (controlsContainer) controlsContainer.classList.add("hidden");
        if (numEl) numEl.innerText = "xxxx xxxx xxxx xxxx";
        if (expEl) expEl.innerText = "XX/XX";
        if (cvcEl) cvcEl.innerText = "xxx";
        if (badge) badge.innerText = "INICIA SESIÓN";
        return;
    }

    if (cardData && cardData.number) {
        if (genContainer) genContainer.classList.add("hidden");
        if (controlsContainer) controlsContainer.classList.remove("hidden");
        if (numEl) numEl.innerText = cardData.number;
        if (expEl) expEl.innerText = cardData.expiry;
        if (cvcEl) cvcEl.innerText = cardData.cvc;
        if (badge) badge.innerText = cardData.isOff ? "APAGADA" : "ACTIVA";
    } else {
        if (genContainer) genContainer.classList.remove("hidden");
        if (controlsContainer) controlsContainer.classList.add("hidden");
        if (numEl) numEl.innerText = "•••• •••• •••• ••••";
        if (expEl) expEl.innerText = "MM/AA";
        if (cvcEl) cvcEl.innerText = "••••";
        if (badge) badge.innerText = "SIN TARJETA";
    }
}

let workspaceGameKey = "freefire";
let workspaceSelectedPack = null;
let workspaceDiscountPercent = 0;
let workspacePaymentMethod = "whatsapp";
let workspaceVerifiedNick = "";

window.selectGameWorkspace = function(gameKey) {
    const game = catalogData[gameKey];
    if (!game) return;

    workspaceGameKey = gameKey;
    workspaceSelectedPack = null;
    workspaceDiscountPercent = 0;
    workspaceVerifiedNick = "";
    if (gameKey === "freefire") {
        freeFireActiveCategory = "diamantes";
    }

    document.getElementById("games-selection-wrapper")?.classList.add("hidden");
    document.getElementById("game-store-workspace")?.classList.remove("hidden");

    const titleEl = document.getElementById("workspace-game-title");
    const summaryGameEl = document.getElementById("summary-game-label");
    const noticeEl = document.getElementById("workspace-game-notice");
    if (titleEl) titleEl.innerText = game.name;
    if (summaryGameEl) summaryGameEl.innerText = game.name;
    if (noticeEl) noticeEl.innerText = game.notice || "";

    const idInput = document.getElementById("workspace-player-id");
    const mlRegion = document.getElementById("workspace-ml-region");
    if (idInput) {
        idInput.value = "";
        idInput.type = gameKey === "roblox" ? "email" : "text";
        idInput.placeholder = gameKey === "roblox"
            ? "Ingresa tu correo electrónico de Roblox"
            : "Ingresa tu ID de jugador o UID";
    }
    if (mlRegion) {
        mlRegion.value = "";
        mlRegion.classList.toggle("hidden", gameKey !== "mobilelegends");
    }

    document.getElementById("workspace-player-card")?.classList.add("hidden");
    const discountInput = document.getElementById("workspace-discount-input");
    const discountMsg = document.getElementById("workspace-discount-msg");
    if (discountInput) discountInput.value = "";
    if (discountMsg) {
        discountMsg.classList.add("hidden");
        discountMsg.innerText = "";
    }

    renderWorkspacePacks(gameKey);
    updateWorkspaceSummary();
    window.setWorkspacePayment(workspacePaymentMethod);
    if (typeof window.syncFreeFireSlidingPill === "function") {
        setTimeout(() => window.syncFreeFireSlidingPill(false), 30);
    }
};

window.backToGamesGrid = function() {
    document.getElementById("game-store-workspace")?.classList.add("hidden");
    document.getElementById("games-selection-wrapper")?.classList.remove("hidden");
};

function renderWorkspacePacks(gameKey) {
    const packsContainer = document.getElementById("workspace-packs-grid");
    const game = catalogData[gameKey];
    if (!packsContainer || !game) return;

    let sourceItems = game.items || [];
    if (gameKey === "freefire") {
        sourceItems = getFreeFireCategoryItems(freeFireActiveCategory);
    }

    if (!sourceItems.length) {
        packsContainer.innerHTML = `<div class="col-span-full p-6 rounded-2xl bg-cyber-dark/70 border border-cyber-border text-center text-xs text-gray-400">No hay productos registrados en esta categoría.</div>`;
        return;
    }

    packsContainer.innerHTML = sourceItems.map((item) => {
        const isAgotado = item.status === "agotado";
        const ptsGain = calculatePurchasePoints(item.price);
        const isSelected = workspaceSelectedPack && workspaceSelectedPack.id === item.id;

        if (isAgotado) {
            return `
                <div class="p-4 rounded-2xl bg-cyber-dark/50 border border-red-500/30 opacity-60 cursor-not-allowed space-y-2">
                    <div class="flex justify-between items-center">
                        <span class="font-bold text-white text-xs">${item.name}</span>
                        <span class="px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 text-[9px] font-bold uppercase">Agotado</span>
                    </div>
                    <p class="font-orbitron font-bold text-gray-400 text-sm">$${Number(item.price || 0).toFixed(2)}</p>
                </div>
            `;
        }

        const borderClass = isSelected
            ? "border-2 border-emerald-400 bg-emerald-950/20 shadow-lg"
            : "border border-cyber-border bg-cyber-dark hover:border-red-500";

        return `
            <button type="button" onclick="selectWorkspacePack('${item.id}')" class="p-4 rounded-2xl ${borderClass} text-left transition-all flex flex-col justify-between space-y-2">
                <div>
                    <p class="font-bold text-white text-xs sm:text-sm">${item.name}</p>
                    <p class="text-[10px] text-cyber-xmasGold font-mono mt-0.5">+${ptsGain} Points</p>
                </div>
                <p class="font-orbitron font-black text-emerald-400 text-base">$${Number(item.price || 0).toFixed(2)}</p>
            </button>
        `;
    }).join("");
}

window.selectWorkspacePack = function(itemId) {
    const game = catalogData[workspaceGameKey];
    if (!game) return;
    const item = (game.items || []).find((i) => i.id === itemId);
    if (!item || item.status === "agotado") return;

    workspaceSelectedPack = { ...item, gameName: game.name, gameKey: workspaceGameKey };
    renderWorkspacePacks(workspaceGameKey);
    updateWorkspaceSummary();
    if (workspacePaymentMethod === "transfer") {
        renderWorkspaceExtraPaymentFields();
    }
};

function getWorkspaceFinalPrice() {
    if (!workspaceSelectedPack) return 0;
    const base = Number(workspaceSelectedPack.price || 0);
    const discounted = Math.max(0, base - (base * (workspaceDiscountPercent / 100)));
    return Number(discounted.toFixed(2));
}

function updateWorkspaceSummary() {
    const packNameEl = document.getElementById("summary-pack-name");
    const idSummaryEl = document.getElementById("summary-player-id");
    const ptsGainEl = document.getElementById("summary-points-gain");
    const totalEl = document.getElementById("summary-total-price");
    const buyBtn = document.getElementById("workspace-buy-btn");

    const rawId = document.getElementById("workspace-player-id")?.value.trim() || "";
    const region = document.getElementById("workspace-ml-region")?.value.trim() || "";
    const displayId = (workspaceGameKey === "mobilelegends" && region && rawId) ? `${rawId} (${region})` : (rawId || "—");

    if (idSummaryEl) idSummaryEl.innerText = displayId;

    if (!workspaceSelectedPack) {
        if (packNameEl) packNameEl.innerText = "Ninguno seleccionado";
        if (ptsGainEl) ptsGainEl.innerText = "+0 Points";
        if (totalEl) totalEl.innerText = "$0.00";
        if (buyBtn) buyBtn.innerText = "ELIGE UN PACK PARA COMPRAR";
        return;
    }

    const finalPrice = getWorkspaceFinalPrice();
    const pts = calculatePurchasePoints(finalPrice);

    if (packNameEl) {
        packNameEl.innerText = workspaceDiscountPercent > 0
            ? `${workspaceSelectedPack.name} (-${workspaceDiscountPercent}%)`
            : workspaceSelectedPack.name;
    }
    if (ptsGainEl) ptsGainEl.innerText = `+${pts} Points`;
    if (totalEl) totalEl.innerText = `$${finalPrice.toFixed(2)}`;
    if (buyBtn) buyBtn.innerText = `COMPRAR · $${finalPrice.toFixed(2)}`;
}

document.addEventListener("input", (e) => {
    if (e.target && (e.target.id === "workspace-player-id" || e.target.id === "workspace-ml-region")) {
        updateWorkspaceSummary();
    }
});

window.verifyWorkspacePlayerId = async function() {
    const idInput = document.getElementById("workspace-player-id");
    const playerId = idInput ? idInput.value.trim() : "";
    const cardEl = document.getElementById("workspace-player-card");
    const nickEl = document.getElementById("workspace-player-nick");
    const metaEl = document.getElementById("workspace-player-meta");

    if (!playerId) {
        showNotification("Atención", "Ingresa un ID o dato de jugador para verificar.", "warning");
        return;
    }

    const found = await lookupPlayerByIdInDb(playerId);
    const nick = found ? found.name : `Jugador ${playerId}`;
    workspaceVerifiedNick = nick;
    lastVerifiedNickname = nick;

    if (cardEl) cardEl.classList.remove("hidden");
    if (nickEl) nickEl.innerText = nick;
    if (metaEl) metaEl.innerText = `ID: ${playerId} · Listo para recarga`;
    showNotification("¡ID Verificado!", `Jugador listo: ${nick}`, "success");
    updateWorkspaceSummary();
};

window.applyWorkspaceDiscount = async function() {
    const inputEl = document.getElementById("workspace-discount-input");
    const msgEl = document.getElementById("workspace-discount-msg");
    const code = inputEl ? inputEl.value.trim().toUpperCase() : "";
    if (!msgEl) return;

    msgEl.classList.remove("hidden");
    if (code === "XMAS2026") {
        workspaceDiscountPercent = 10;
        if (workspaceSelectedPack) {
            workspaceSelectedPack.finalDiscountedPrice = getWorkspaceFinalPrice();
        }
        updateWorkspaceSummary();
        msgEl.className = "mt-2 text-xs font-mono font-semibold text-emerald-400";
        msgEl.innerHTML = "✓ Código <strong>XMAS2026</strong> aplicado (10% OFF).";
        showNotification("Descuento Aplicado", "10% de descuento navideño aplicado.", "success");
    } else {
        workspaceDiscountPercent = 0;
        if (workspaceSelectedPack) delete workspaceSelectedPack.finalDiscountedPrice;
        updateWorkspaceSummary();
        msgEl.className = "mt-2 text-xs font-mono font-semibold text-red-400";
        msgEl.innerText = "Código de descuento no válido (prueba XMAS2026).";
    }
};

window.setWorkspacePayment = function(method) {
    workspacePaymentMethod = method;
    ["saldo", "transfer", "whatsapp", "paypal"].forEach((m) => {
        const btn = document.getElementById(`ws-pay-${m}`);
        if (!btn) return;
        btn.className = m === method
            ? "p-2.5 rounded-xl bg-cyber-dark border-2 border-red-500 text-white font-bold text-left shadow-md"
            : "p-2.5 rounded-xl bg-cyber-dark border border-cyber-border text-gray-300 font-bold text-left hover:border-gray-500";
    });
    renderWorkspaceExtraPaymentFields();
};

function renderWorkspaceExtraPaymentFields() {
    const box = document.getElementById("workspace-extra-payment-fields");
    if (!box) return;

    const discountedPrice = getWorkspaceFinalPrice();
    const { commission, descComision } = getBankTransferCommission(workspaceSelectedPack?.name || "");
    const transferTotal = (discountedPrice + commission).toFixed(2);

    if (workspacePaymentMethod === "transfer") {
        box.classList.remove("hidden");
        box.innerHTML = `
            <p class="font-bold text-emerald-400 uppercase font-orbitron text-[10px]">Banco Guayaquil · Ahorros #0061185776</p>
            <p class="text-gray-300">Titular: <strong>Jeremy Del Rosario</strong> · Total con comisión: <strong class="text-white">$${transferTotal}</strong></p>
            <p class="text-[10px] text-amber-300">${descComision}</p>
            <input type="text" id="ws-transfer-name" placeholder="Nombre y apellido del titular" class="w-full bg-cyber-card border border-cyber-border rounded-xl px-3 py-2 text-white text-xs">
            <input type="text" id="ws-transfer-cedula" placeholder="Cédula (10 dígitos)" maxlength="10" class="w-full bg-cyber-card border border-cyber-border rounded-xl px-3 py-2 text-white text-xs font-mono">
            <input type="file" id="ws-transfer-file" accept="image/*" class="w-full text-[11px] text-gray-300">
        `;
    } else if (workspacePaymentMethod === "paypal") {
        box.classList.remove("hidden");
        box.innerHTML = `<p class="text-gray-300">Al continuar se registrará tu orden ($${discountedPrice.toFixed(2)}) y se enviará tu factura por correo.</p>`;
    } else if (workspacePaymentMethod === "saldo") {
        box.classList.remove("hidden");
        box.innerHTML = `<p class="text-emerald-400">Se descontará directamente de tu saldo en la billetera ($${discountedPrice.toFixed(2)}) y recibirás tus Points al instante.</p>`;
    } else {
        box.classList.remove("hidden");
        box.innerHTML = `<p class="text-gray-300">Tu orden quedará registrada y se enviará al chat de soporte.</p>`;
    }
}

window.submitWorkspacePurchase = async function() {
    if (!workspaceSelectedPack) {
        showNotification("Selecciona un Pack", "Elige un paquete antes de comprar.", "warning");
        return;
    }

    if (!currentUser) {
        showNotification("Inicia Sesión", "Debes iniciar sesión para comprar.", "warning");
        openAuthModal();
        return;
    }

    const rawId = document.getElementById("workspace-player-id")?.value.trim() || "";
    const region = document.getElementById("workspace-ml-region")?.value.trim() || "";

    if (!rawId) {
        showNotification("ID Requerido", "Ingresa tu ID de jugador o dato solicitado.", "warning");
        return;
    }

    if (workspaceGameKey === "mobilelegends" && region.length !== 4) {
        showNotification("Región Inválida", "Ingresa la región de 4 dígitos de Mobile Legends.", "warning");
        return;
    }

    const playerDetails = workspaceGameKey === "mobilelegends" ? `ID ${rawId} (${region})` : rawId;
    const basePrice = Number(workspaceSelectedPack.price || 0);
    const finalPrice = getWorkspaceFinalPrice();
    const discountAmount = Math.max(0, Number((basePrice - finalPrice).toFixed(2)));
    const invoiceEmail = workspaceGameKey === "roblox" && rawId.includes("@") ? rawId : currentUser.email;

    let extraNote = "";
    let feeAmount = 0;
    let totalToCharge = finalPrice;

    if (workspacePaymentMethod === "transfer") {
        const payerName = document.getElementById("ws-transfer-name")?.value.trim() || "";
        const payerCedula = document.getElementById("ws-transfer-cedula")?.value.trim() || "";
        if (!payerName || payerCedula.length < 10) {
            showNotification("Datos Incompletos", "Ingresa tu nombre completo y cédula de 10 dígitos.", "warning");
            return;
        }
        const { commission } = getBankTransferCommission(workspaceSelectedPack.name);
        feeAmount = commission;
        totalToCharge = Number((finalPrice + commission).toFixed(2));
        extraNote = ` · Titular: ${payerName} (${payerCedula})`;
    }

    const rec = getUserRecord(currentUser.uid) || {};
    if (workspacePaymentMethod === "saldo") {
        const currentSaldo = Number(rec.saldo || 0);
        if (currentSaldo < finalPrice) {
            showNotification("Saldo Insuficiente", `Tienes $${currentSaldo.toFixed(2)} y necesitas $${finalPrice.toFixed(2)}.`, "error");
            return;
        }
        const newSaldo = Number((currentSaldo - finalPrice).toFixed(2));
        const walletTx = Array.isArray(rec.wallet_transactions) ? rec.wallet_transactions : [];
        walletTx.unshift({
            id: `TX-${Date.now()}`,
            type: "COMPRA",
            amount: finalPrice,
            bank: `Compra ${workspaceSelectedPack.name} (${workspaceSelectedPack.gameName})`,
            status: "COMPLETADO",
            timestamp: new Date().toISOString()
        });
        saveUserRecord(currentUser.uid, { saldo: newSaldo, wallet_transactions: walletTx });
    }

    const orderId = await window.saveOrderToFirestore({
        game: workspaceSelectedPack.gameName,
        product: workspaceSelectedPack.name,
        price: totalToCharge,
        playerId: rawId,
        playerDetails,
        playerNickname: workspaceVerifiedNick || "",
        paymentMethod: workspacePaymentMethod,
        pointsAwarded: true,
        whatsappInvoiceSent: false,
        phone: currentUserPhone || "",
        userEmail: currentUser.email,
        status: "Completada"
    });

    const earnedPts = await awardPurchasePoints(
        currentUser.uid,
        totalToCharge,
        `${workspaceSelectedPack.gameName} - ${workspaceSelectedPack.name}`,
        orderId
    );

    await window.sendPurchaseInvoiceEmail({
        orderId: orderId || `WS-${Date.now()}`,
        email: invoiceEmail,
        customerName: currentUser.displayName || invoiceEmail,
        game: workspaceSelectedPack.gameName,
        product: workspaceSelectedPack.name,
        playerDetails: `${playerDetails}${extraNote}`,
        paymentMethod: workspacePaymentMethod === "transfer" ? "Transferencia Bancaria" : (workspacePaymentMethod === "paypal" ? "PayPal" : (workspacePaymentMethod === "saldo" ? "Saldo Billetera" : "Chat de Soporte")),
        subtotal: basePrice,
        discount: discountAmount,
        fee: feeAmount,
        total: totalToCharge,
        pointsEarned: earnedPts
    });

    await window.sendPurchaseInvoiceWhatsAppImage({
        orderId,
        email: invoiceEmail,
        customerName: currentUser.displayName || invoiceEmail,
        game: workspaceSelectedPack.gameName,
        product: workspaceSelectedPack.name,
        playerDetails: `${playerDetails}${extraNote}`,
        paymentMethod: workspacePaymentMethod,
        total: totalToCharge,
        pointsEarned: earnedPts
    }, currentUser.uid);

    const latestRec = getUserRecord(currentUser.uid) || {};
    const msgs = Array.isArray(latestRec.chat_messages) ? latestRec.chat_messages : [];
    msgs.push({
        id: `MSG-${Date.now()}`,
        sender: "user",
        userEmail: currentUser.email,
        text: `Nueva orden #${orderId}: ${workspaceSelectedPack.gameName} - ${workspaceSelectedPack.name} ($${totalToCharge.toFixed(2)}) · ${playerDetails}${extraNote}`,
        image: null,
        timestamp: new Date().toISOString()
    });
    saveUserRecord(currentUser.uid, { chat_messages: msgs });

    loadUserWallet(currentUser.uid);
    loadUserOrders();
    loadLiveChatMessages();
    showNotification("¡Compra Registrada!", `Factura enviada a ${invoiceEmail} y ganaste +${earnedPts} Points.`, "success");
    switchTab("history");
};

document.addEventListener("DOMContentLoaded", async () => {
    try {
        await syncApiBaseUrl(true);
        initSnowfallEffect();
        window.updateOnboardProvincesList("Costa");
        loadCatalogFromLocal();
        window.initUserCity();
        initDynamicPointsListeners();

        const savedSession = readJsonStorage(STORAGE_KEYS.session, null);
        if (savedSession && savedSession.email) {
            activateSession(savedSession);
        } else {
            updateAuthUI(null);
            loadUserWallet(null);
            loadPointsHistory(null);
            syncAccountSubscreenUI();
        }

        const cookieConsent = localStorage.getItem(STORAGE_KEYS.cookieConsent);
        if (!cookieConsent) {
            document.getElementById("cookie-banner")?.classList.remove("hidden");
        }

        await updateLoaderProgress(40, "Verificando sesión y datos locales...");
        if (typeof window.checkWebsiteStatus === "function") {
            window.checkWebsiteStatus();
        }
        await updateLoaderProgress(100, "¡Sistemas listos!");
        setTimeout(hideInitialLoader, 300);
    } catch (err) {
        console.error("Error durante el arranque:", err);
        await updateLoaderProgress(100, "Listo");
        setTimeout(hideInitialLoader, 300);
    }
});