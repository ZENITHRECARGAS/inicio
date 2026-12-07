// ============================================================================
// ACCOUNT BRIDGE COMPLETO (APP.PHP + LOCALSTORAGE, SIN FIREBASE)
// ============================================================================
(function () {
    const API_BASE = String(
        window.ZENITH_API_BASE ||
        window.ZENITH_PHP_API ||
        window.ZENITH_BOT_API ||
        localStorage.getItem("zenith_api_base_url") ||
        "https://confused-trowel-owl.ngrok-free.dev"
    ).replace(/\/+$/, "");

    const API_KEY = String(
        window.ZENITH_API_KEY ||
        localStorage.getItem("zenith_api_key") ||
        "db_live_5b0b4c75d5273fc144ff0316d170479d82b5994e"
    ).trim();

    const APP_ENDPOINT = `${API_BASE}/app.php`;
    const WHATSAPP_OTP_SEND_URL = `${API_BASE}/api/send-phone-otp`;
    const WHATSAPP_OTP_VERIFY_URL = `${API_BASE}/api/verify-phone-otp`;

    const ACCOUNT_PHONE_STORAGE_KEY = "zenith_user_phone";
    const ACCOUNT_SESSION_KEY = "zenith_local_session_v1";
    const ACCOUNT_USERS_MAP_KEY = "zenith_local_users_v1";
    const OTP_EXPIRY_MS = 5 * 60 * 1000;

    let currentAccountUser = null;
    let pollTimer = null;
    let phonePromptShownForUid = null;
    let pendingOtpState = {
        phone: "",
        expiresAt: 0,
        devCode: "",
        resendCooldownUntil: 0
    };

    function esc(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function normalizeAccountPhone(rawPhone = "") {
        let digits = String(rawPhone || "").replace(/\D/g, "");
        if (!digits) return "";
        if (digits.startsWith("0") && digits.length === 10) {
            digits = "593" + digits.slice(1);
        } else if (digits.length === 9 && digits.startsWith("9")) {
            digits = "593" + digits;
        }
        return digits;
    }

    function readJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (_) {
            return fallback;
        }
    }

    function writeJson(key, value) {
        try {
            if (value === null || value === undefined) {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, JSON.stringify(value));
            }
        } catch (_) {}
    }

    function readSessionUser() {
        const direct = readJson(ACCOUNT_SESSION_KEY, null);
        if (direct && direct.uid) return direct;
        const legacy = readJson("zenith_php_session_user", null);
        return legacy && legacy.uid ? legacy : null;
    }

    function writeSessionUser(userObj) {
        writeJson(ACCOUNT_SESSION_KEY, userObj);
        writeJson("zenith_php_session_user", userObj);
    }

    function getLocalUserMap() {
        return readJson(ACCOUNT_USERS_MAP_KEY, {});
    }

    function getLocalUserRecord(uid) {
        if (!uid) return null;
        const map = getLocalUserMap();
        return map[uid] || null;
    }

    function saveLocalUserRecord(uid, patch = {}) {
        if (!uid) return null;
        const map = getLocalUserMap();
        const current = map[uid] || {
            uid,
            email: "",
            displayName: "Usuario",
            saldo: 0,
            points: 0,
            phone: "",
            phoneVerified: false,
            playerId: "",
            sector: "Velasco Ibarra",
            orders: [],
            wallet_transactions: [],
            chat_messages: []
        };
        const updated = {
            ...current,
            ...patch,
            uid,
            updatedAt: new Date().toISOString()
        };
        map[uid] = updated;
        writeJson(ACCOUNT_USERS_MAP_KEY, map);
        return updated;
    }

    async function appPhpFetch(action, { method = "GET", body = null, query = {} } = {}) {
        const params = new URLSearchParams({ action, ...query });
        const url = `${APP_ENDPOINT}?${params.toString()}`;
        const headers = {
            "ngrok-skip-browser-warning": "true"
        };
        if (API_KEY) {
            headers["x-api-key"] = API_KEY;
        }
        if (body !== null && body !== undefined) {
            headers["Content-Type"] = "application/json";
        }

        const resp = await fetch(url, {
            method,
            headers,
            body: body !== null && body !== undefined ? JSON.stringify(body) : undefined
        });

        const rawText = await resp.text();
        let data = {};
        if (rawText) {
            try {
                data = JSON.parse(rawText);
            } catch (_) {
                throw new Error("Respuesta no válida desde app.php");
            }
        }

        if (!resp.ok || data.ok === false) {
            throw new Error(data.error || `Error HTTP ${resp.status}`);
        }
        return data;
    }

    async function syncProfileToAppPhp(userRecord) {
        if (!userRecord || !userRecord.uid) return;
        const cleanUsername = String(userRecord.email || userRecord.uid)
            .split("@")[0]
            .replace(/[^a-zA-Z0-9._-]/g, "");

        try {
            await appPhpFetch("profile", {
                method: "POST",
                body: {
                    doc_id: userRecord.uid,
                    uid: userRecord.uid,
                    name: userRecord.displayName || userRecord.email || cleanUsername,
                    displayName: userRecord.displayName || userRecord.email || cleanUsername,
                    username: cleanUsername,
                    email: userRecord.email || "",
                    phone: userRecord.phone || "",
                    phoneVerified: Boolean(userRecord.phoneVerified),
                    playerId: userRecord.playerId || "",
                    sector: userRecord.sector || "Velasco Ibarra",
                    saldo: Number(userRecord.saldo || 0),
                    points: Number(userRecord.points || 0),
                    orders: userRecord.orders || [],
                    wallet_transactions: userRecord.wallet_transactions || [],
                    chat_messages: userRecord.chat_messages || []
                }
            });
        } catch (err) {
            console.warn("Sincronización con app.php pendiente:", err?.message || err);
        }
    }

    function setAccountPhoneUI(phone, verified = false) {
        const clean = normalizeAccountPhone(phone);

        ["prof-phone", "subscreen-phone"].forEach((id) => {
            const el = document.getElementById(id);
            if (el) {
                el.textContent = clean ? (verified ? `${clean} (Verificado)` : clean) : "No registrado";
            }
        });

        ["edit-prof-phone", "prof-phone-input", "subscreen-phone-input", "account-phone-input"].forEach((id) => {
            const input = document.getElementById(id);
            if (input && document.activeElement !== input) {
                input.value = clean;
            }
        });
    }

    function setOtpFeedback(text, tone = "info") {
        const el = document.getElementById("account-otp-feedback");
        if (!el) return;

        const colors = {
            info: "text-cyan-300",
            success: "text-emerald-400",
            warning: "text-amber-300",
            error: "text-rose-400"
        };

        el.className = `text-[11px] font-mono ${colors[tone] || colors.info}`;
        el.textContent = text;
    }

    function ensurePhonePromptModal() {
        let modal = document.getElementById("account-phone-prompt-modal");
        if (modal) return modal;

        modal = document.createElement("div");
        modal.id = "account-phone-prompt-modal";
        modal.className = "fixed inset-0 z-50 hidden items-center justify-center bg-black/80 backdrop-blur-sm p-4";
        modal.style.display = "none";

        modal.innerHTML = `
            <div class="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4 shadow-2xl text-white">
                <div class="flex items-center justify-between border-b border-slate-800 pb-3">
                    <h3 class="font-bold text-sm sm:text-base flex items-center gap-2">
                        <i class="fa-brands fa-whatsapp text-emerald-400 text-lg"></i>
                        <span>Verificar teléfono por WhatsApp</span>
                    </h3>
                    <button type="button" onclick="window.closeAccountPhoneModal()" class="text-slate-400 hover:text-white text-sm px-2 py-1">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <p class="text-xs text-slate-300 leading-relaxed">
                    Ingresa tu número de teléfono, te enviaremos un código de seguridad por WhatsApp y escríbelo aquí para guardarlo.
                </p>

                <div class="space-y-1.5">
                    <label for="account-phone-input" class="block text-[11px] font-semibold uppercase text-slate-400">
                        Número de teléfono
                    </label>
                    <div class="flex gap-2">
                        <input
                            type="tel"
                            id="account-phone-input"
                            placeholder="Ej. 0991234567 o 593991234567"
                            class="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-400"
                        />
                        <button
                            type="button"
                            id="account-send-otp-btn"
                            onclick="window.sendWhatsAppSecurityCode()"
                            class="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap transition-all"
                        >
                            Enviar código
                        </button>
                    </div>
                </div>

                <div id="account-otp-step" class="hidden space-y-2 pt-2 border-t border-slate-800">
                    <label for="account-otp-code-input" class="block text-[11px] font-semibold uppercase text-slate-400">
                        Código de seguridad (6 dígitos)
                    </label>
                    <div class="flex gap-2">
                        <input
                            type="text"
                            id="account-otp-code-input"
                            maxlength="6"
                            inputmode="numeric"
                            placeholder="123456"
                            onkeydown="if(event.key==='Enter'){event.preventDefault();window.verifyAndSaveWhatsAppPhone();}"
                            class="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm font-mono tracking-widest text-white focus:outline-none focus:border-cyan-400"
                        />
                        <button
                            type="button"
                            id="account-verify-otp-btn"
                            onclick="window.verifyAndSaveWhatsAppPhone()"
                            class="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold whitespace-nowrap transition-all"
                        >
                            Verificar y guardar
                        </button>
                    </div>
                </div>

                <p id="account-otp-feedback" class="text-[11px] font-mono text-slate-400 hidden"></p>

                <div class="flex items-center justify-end gap-2 pt-2">
                    <button
                        type="button"
                        onclick="window.closeAccountPhoneModal()"
                        class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-all"
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        return modal;
    }

    window.openAccountPhoneModal = function openAccountPhoneModal(prefill = "", showOtpStep = false) {
        const modal = ensurePhonePromptModal();
        const phoneInput = document.getElementById("account-phone-input");
        const otpInput = document.getElementById("account-otp-code-input");
        const otpStep = document.getElementById("account-otp-step");
        const feedback = document.getElementById("account-otp-feedback");

        const saved = normalizeAccountPhone(prefill || pendingOtpState.phone || localStorage.getItem(ACCOUNT_PHONE_STORAGE_KEY) || "");
        if (phoneInput) phoneInput.value = saved;
        if (otpInput) otpInput.value = "";
        if (otpStep) otpStep.classList.toggle("hidden", !showOtpStep);
        if (feedback) {
            feedback.classList.add("hidden");
            feedback.textContent = "";
        }

        modal.classList.remove("hidden");
        modal.classList.add("flex");
        modal.style.display = "flex";
        setTimeout(() => (showOtpStep ? otpInput : phoneInput)?.focus(), 50);
    };

    window.closeAccountPhoneModal = function closeAccountPhoneModal() {
        const modal = document.getElementById("account-phone-prompt-modal");
        if (!modal) return;
        modal.classList.add("hidden");
        modal.classList.remove("flex");
        modal.style.display = "none";
    };

    window.sendWhatsAppSecurityCode = async function sendWhatsAppSecurityCode(overridePhone = "") {
        const rawInput = overridePhone || document.getElementById("account-phone-input")?.value || "";
        const normalized = normalizeAccountPhone(rawInput);

        if (!normalized || normalized.length < 10) {
            setOtpFeedback("Ingresa un número de teléfono válido de al menos 10 dígitos.", "warning");
            if (typeof showNotification === "function") {
                showNotification("Teléfono inválido", "Ingresa un número válido para enviar el código.", "warning");
            }
            return false;
        }

        const now = Date.now();
        if (pendingOtpState.phone === normalized && now < pendingOtpState.resendCooldownUntil) {
            const secsLeft = Math.ceil((pendingOtpState.resendCooldownUntil - now) / 1000);
            setOtpFeedback(`Espera ${secsLeft}s antes de reenviar el código.`, "warning");
            return false;
        }

        const sendBtn = document.getElementById("account-send-otp-btn");
        const otpStep = document.getElementById("account-otp-step");
        const feedback = document.getElementById("account-otp-feedback");

        if (sendBtn) sendBtn.disabled = true;
        if (feedback) feedback.classList.remove("hidden");
        setOtpFeedback(`Enviando código por WhatsApp al ${normalized}...`, "info");

        try {
            let data = null;
            try {
                const resp = await fetch(WHATSAPP_OTP_SEND_URL, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "ngrok-skip-browser-warning": "true"
                    },
                    body: JSON.stringify({
                        phone: normalized,
                        uid: currentAccountUser?.uid || null,
                        email: currentAccountUser?.email || null
                    })
                });
                if (resp.ok) {
                    data = await resp.json().catch(() => null);
                }
            } catch (_) {}

            if (!data || data.ok === false) {
                data = await appPhpFetch("send_otp", {
                    method: "POST",
                    body: {
                        phone: normalized,
                        uid: currentAccountUser?.uid || null,
                        email: currentAccountUser?.email || null
                    }
                });
            }

            pendingOtpState = {
                phone: normalized,
                expiresAt: Date.now() + OTP_EXPIRY_MS,
                devCode: data.code ? String(data.code).trim() : "",
                resendCooldownUntil: Date.now() + 30000
            };

            if (otpStep) otpStep.classList.remove("hidden");
            const otpInput = document.getElementById("account-otp-code-input");
            if (otpInput) {
                otpInput.value = "";
                otpInput.focus();
            }

            setOtpFeedback(`Código enviado al ${normalized}. Expira en 5 minutos.`, "success");
            if (typeof showNotification === "function") {
                showNotification("Código enviado", `Revisa tu WhatsApp (${normalized}) e ingresa el código.`, "success");
            }
            return true;
        } catch (err) {
            console.error("Error enviando OTP:", err);
            setOtpFeedback(err.message || "Error al enviar el código.", "error");
            if (typeof showNotification === "function") {
                showNotification("Error de envío", err.message || "No se pudo enviar el código.", "error");
            }
            return false;
        } finally {
            if (sendBtn) sendBtn.disabled = false;
        }
    };

    async function verifySecurityCode(phone, code) {
        const cleanCode = String(code || "").trim();
        if (!/^\d{4,8}$/.test(cleanCode)) {
            return { ok: false, error: "Ingresa un código numérico válido." };
        }

        if (!pendingOtpState.phone || pendingOtpState.phone !== phone) {
            return { ok: false, error: "Primero solicita un código para este número." };
        }

        if (Date.now() > pendingOtpState.expiresAt) {
            return { ok: false, error: "El código ha expirado. Solicita uno nuevo." };
        }

        try {
            const resp = await fetch(WHATSAPP_OTP_VERIFY_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "ngrok-skip-browser-warning": "true"
                },
                body: JSON.stringify({
                    phone,
                    code: cleanCode,
                    uid: currentAccountUser?.uid || null
                })
            });
            if (resp.ok) {
                const data = await resp.json().catch(() => ({ ok: true }));
                return data.ok !== false ? { ok: true } : { ok: false, error: data.error || "Código incorrecto." };
            }
        } catch (_) {}

        try {
            const phpRes = await appPhpFetch("verify_otp", {
                method: "POST",
                body: {
                    phone,
                    code: cleanCode,
                    uid: currentAccountUser?.uid || null
                }
            });
            return phpRes.ok ? { ok: true } : { ok: false, error: phpRes.error || "Código incorrecto." };
        } catch (err) {
            if (pendingOtpState.devCode) {
                return pendingOtpState.devCode === cleanCode
                    ? { ok: true }
                    : { ok: false, error: "Código incorrecto." };
            }
            return { ok: false, error: err.message || "Código incorrecto." };
        }
    }

    window.verifyAndSaveWhatsAppPhone = async function verifyAndSaveWhatsAppPhone() {
        const phoneInputVal = document.getElementById("account-phone-input")?.value || "";
        const normalized = normalizeAccountPhone(phoneInputVal || pendingOtpState.phone);
        const codeVal = document.getElementById("account-otp-code-input")?.value || "";
        const verifyBtn = document.getElementById("account-verify-otp-btn");
        const feedback = document.getElementById("account-otp-feedback");

        if (feedback) feedback.classList.remove("hidden");
        if (verifyBtn) verifyBtn.disabled = true;
        setOtpFeedback("Verificando código...", "info");

        try {
            const check = await verifySecurityCode(normalized, codeVal);
            if (!check.ok) {
                setOtpFeedback(check.error || "Código incorrecto.", "error");
                return "";
            }

            const saved = await window.saveAccountPhone(normalized, { skipOtpCheck: true });
            if (saved) {
                pendingOtpState = { phone: "", expiresAt: 0, devCode: "", resendCooldownUntil: 0 };
                setOtpFeedback("Teléfono verificado y guardado correctamente.", "success");
                setTimeout(() => window.closeAccountPhoneModal(), 450);
            }
            return saved;
        } finally {
            if (verifyBtn) verifyBtn.disabled = false;
        }
    };

    window.saveAccountPhone = async function saveAccountPhone(rawPhone, options = {}) {
        const normalized = normalizeAccountPhone(rawPhone);
        if (!normalized || normalized.length < 10) {
            if (typeof showNotification === "function") {
                showNotification("Teléfono inválido", "Ingresa un número válido de al menos 10 dígitos.", "warning");
            }
            return "";
        }

        const currentSaved = normalizeAccountPhone(localStorage.getItem(ACCOUNT_PHONE_STORAGE_KEY) || "");
        if (!options.skipOtpCheck && normalized !== currentSaved) {
            window.openAccountPhoneModal(normalized, false);
            await window.sendWhatsAppSecurityCode(normalized);
            return "";
        }

        localStorage.setItem(ACCOUNT_PHONE_STORAGE_KEY, normalized);
        setAccountPhoneUI(normalized, true);

        if (currentAccountUser && currentAccountUser.uid) {
            const updatedRec = saveLocalUserRecord(currentAccountUser.uid, {
                ...currentAccountUser,
                phone: normalized,
                phoneVerified: true
            });
            writeSessionUser({ ...currentAccountUser, phone: normalized, phoneVerified: true });
            await syncProfileToAppPhp(updatedRec);
        }

        if (typeof showNotification === "function") {
            showNotification("Teléfono guardado", `Número ${normalized} verificado y vinculado a tu cuenta.`, "success");
        }

        return normalized;
    };

    function getPaymentBadge(rawStatus) {
        const s = String(rawStatus || "").trim().toUpperCase();

        if ([
            "COMPLETADO", "COMPLETADA",
            "VERIFICADO", "VERIFICADA",
            "APROBADO", "APROBADA",
            "ACEPTADO", "ACEPTADA",
            "PAGADO", "PAGADA",
            "ENTREGADO", "ENTREGADA"
        ].includes(s)) {
            return {
                text: "COMPLETADO",
                cls: "bg-emerald-500/20 text-emerald-400 border-emerald-500/50"
            };
        }

        if ([
            "RECHAZADO", "RECHAZADA",
            "CANCELADO", "CANCELADA",
            "ANULADO", "ANULADA",
            "FALLIDO", "FALLIDA"
        ].includes(s)) {
            return {
                text: "RECHAZADO",
                cls: "bg-rose-500/20 text-rose-400 border-rose-500/50"
            };
        }

        return {
            text: "PENDIENTE",
            cls: "bg-amber-500/20 text-amber-300 border-amber-500/50"
        };
    }

    function getDiamondsLabel(order) {
        if (order.diamonds != null && Number(order.diamonds) > 0) {
            return `${Number(order.diamonds)} Diamantes`;
        }
        const combined = `${order.productName || ""} ${order.packageName || ""} ${order.product || ""} ${order.item || ""} ${order.concept || ""}`;
        const match = combined.match(/(\d[\d,\.]*)\s*(diamantes?|💎)/i);
        if (match) return `${match[1]} Diamantes`;
        return order.productName || order.product || order.item || order.concept || "Compra / Recarga";
    }

    function renderPayments(orders) {
        const target = document.getElementById("subscreen-pagos-list");
        if (!target) return;

        if (!orders.length) {
            target.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">No tienes pagos o compras de diamantes registrados.</p>`;
            return;
        }

        target.innerHTML = orders.map((o) => {
            const badge = getPaymentBadge(o.status || o.estado);
            const diamondsTxt = getDiamondsLabel(o);
            const amount = Number(o.amount ?? o.total ?? o.price ?? 0).toFixed(2);
            const dateTxt = esc(String(o.timestamp || o.createdAt || o.date || "").slice(0, 19).replace("T", " "));

            return `
                <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
                    <div class="space-y-1">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="font-bold text-xs sm:text-sm text-white flex items-center gap-1.5">
                                <i class="fa-solid fa-gem text-cyan-400"></i>
                                ${esc(diamondsTxt)}
                            </span>
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}">
                                ${esc(badge.text)}
                            </span>
                        </div>
                        <p class="text-[11px] text-slate-400 font-mono">
                            ${o.playerId ? `ID: ${esc(o.playerId)} · ` : ""}${dateTxt}
                        </p>
                    </div>
                    <span class="font-mono font-bold text-xs sm:text-sm text-emerald-400">$${amount}</span>
                </div>
            `;
        }).join("");
    }

    function renderMovements(txs) {
        const target = document.getElementById("subscreen-movimiento-list");
        if (!target) return;

        if (!txs.length) {
            target.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">No hay movimientos registrados en tu cuenta.</p>`;
            return;
        }

        target.innerHTML = txs.map((tx) => {
            const amt = Number(tx.amount || 0);
            const typeUpper = String(tx.type || "").toUpperCase();
            const isOut = amt < 0 || ["RETIRO", "COMPRA", "CANJE"].includes(typeUpper);
            const sign = isOut ? "-" : "+";
            const colorCls = isOut ? "text-rose-400" : "text-emerald-400";
            const dateTxt = esc(String(tx.timestamp || tx.createdAt || "").slice(0, 19).replace("T", " "));
            const badge = getPaymentBadge(tx.status || tx.estado || "COMPLETADO");

            return `
                <div class="p-3.5 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center justify-between gap-3 text-xs">
                    <div class="space-y-1">
                        <div class="flex items-center gap-2 flex-wrap">
                            <p class="font-bold text-white">${esc(tx.type || "Movimiento")} · <span class="text-slate-300 font-normal">${esc(tx.bank || tx.concept || tx.detail || "")}</span></p>
                            <span class="px-2 py-0.5 rounded-full text-[9px] font-bold border ${badge.cls}">${esc(badge.text)}</span>
                        </div>
                        ${dateTxt ? `<p class="text-[11px] text-slate-400 font-mono">${dateTxt}</p>` : ""}
                    </div>
                    <span class="font-mono font-bold ${colorCls}">${sign}$${Math.abs(amt).toFixed(2)}</span>
                </div>
            `;
        }).join("");
    }

    function renderChat(msgs) {
        const target = document.getElementById("subscreen-chat-messages");
        if (!target) return;

        if (!msgs.length) {
            target.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">Escribe un mensaje para iniciar el chat de soporte.</p>`;
            return;
        }

        target.innerHTML = msgs.map((m) => {
            const isSupport = m.sender === "support" || m.sender === "admin" || m.sender === "bot";
            return `
                <div class="flex ${isSupport ? "justify-start" : "justify-end"}">
                    <div class="max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs ${isSupport
                        ? "bg-slate-800 text-slate-100 border border-slate-700"
                        : "bg-emerald-500 text-slate-950 font-medium"}">
                        <p>${esc(m.text || "")}</p>
                        <span class="block text-[9px] opacity-70 font-mono mt-1">${esc(String(m.timestamp || "").slice(11, 16))}</span>
                    </div>
                </div>
            `;
        }).join("");
        target.scrollTop = target.scrollHeight;
    }

    function setAccountWalletUI(saldoStr, ptsNum) {
        ["prof-saldo", "subscreen-wallet-balance", "userWalletBalance"].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.textContent = `$${saldoStr}`;
        });

        ["subscreen-points", "subscreen-wallet-points"].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.textContent = `${ptsNum} PTS`;
        });
    }

    async function syncAccountBridge() {
        const sessionUser = readSessionUser();
        currentAccountUser = sessionUser;

        if (!sessionUser || !sessionUser.uid) {
            const titleEl = document.getElementById("subscreen-title");
            const emailSubEl = document.getElementById("subscreen-email");
            const profEmailEl = document.getElementById("prof-email");

            if (titleEl) titleEl.textContent = "Mi cuenta";
            if (emailSubEl) emailSubEl.textContent = "Inicia sesión para ver tu cuenta";
            if (profEmailEl) profEmailEl.textContent = "—";
            setAccountPhoneUI(localStorage.getItem(ACCOUNT_PHONE_STORAGE_KEY) || "", false);
            setAccountWalletUI("0.00", 0);
            renderPayments([]);
            renderMovements([]);
            renderChat([]);
            return;
        }

        const localRec = getLocalUserRecord(sessionUser.uid) || {};
        let profile = { ...localRec, ...sessionUser };

        try {
            const pRes = await appPhpFetch("profile", { query: { uid: sessionUser.uid } });
            if (pRes && (pRes.user || pRes.document)) {
                const remoteUser = pRes.user || pRes.document;
                profile = { ...profile, ...remoteUser };
                currentAccountUser = profile;
                writeSessionUser(profile);
                saveLocalUserRecord(sessionUser.uid, profile);
            }
        } catch (_) {}

        const email = profile.email || "";
        const emailSubEl = document.getElementById("subscreen-email");
        const profEmailEl = document.getElementById("prof-email");
        if (emailSubEl) emailSubEl.textContent = email || `UID: ${profile.uid}`;
        if (profEmailEl) profEmailEl.textContent = email || "No disponible";

        const phone = normalizeAccountPhone(profile.phone || localStorage.getItem(ACCOUNT_PHONE_STORAGE_KEY) || "");
        setAccountPhoneUI(phone, Boolean(profile.phoneVerified));

        if (phone) {
            localStorage.setItem(ACCOUNT_PHONE_STORAGE_KEY, phone);
        } else if (phonePromptShownForUid !== profile.uid) {
            phonePromptShownForUid = profile.uid;
            setTimeout(() => window.openAccountPhoneModal("", false), 600);
        }

        let saldoNum = Number(profile.saldo ?? profile.balance ?? 0);
        let ptsNum = Number(profile.points || 0);
        let movements = Array.isArray(profile.wallet_transactions) ? profile.wallet_transactions : [];
        let orders = Array.isArray(profile.orders) ? profile.orders : [];
        let chatMsgs = Array.isArray(profile.chat_messages) ? profile.chat_messages : [];

        try {
            const wRes = await appPhpFetch("wallet", { query: { uid: profile.uid } });
            if (wRes && (wRes.saldo !== undefined || Array.isArray(wRes.transactions))) {
                saldoNum = Number(wRes.saldo ?? saldoNum);
                ptsNum = Number(wRes.points ?? ptsNum);
                if (Array.isArray(wRes.transactions)) movements = wRes.transactions;
            }
        } catch (_) {}

        try {
            const oRes = await appPhpFetch("orders", { query: { uid: profile.uid } });
            if (oRes && Array.isArray(oRes.orders)) {
                orders = oRes.orders;
            }
        } catch (_) {}

        try {
            const cRes = await appPhpFetch("chat", { query: { uid: profile.uid } });
            if (cRes && Array.isArray(cRes.messages)) {
                chatMsgs = cRes.messages;
            }
        } catch (_) {}

        const titleEl = document.getElementById("subscreen-title");
        const profPlayerIdEl = document.getElementById("prof-playerid");
        const profSectorEl = document.getElementById("prof-sector");

        if (titleEl) titleEl.textContent = profile.displayName || email || "Mi cuenta";
        setAccountWalletUI(saldoNum.toFixed(2), ptsNum);
        if (profile.playerId && profPlayerIdEl) profPlayerIdEl.textContent = profile.playerId;
        if ((profile.location?.sector || profile.sector) && profSectorEl) {
            profSectorEl.textContent = profile.location?.sector || profile.sector;
        }

        renderPayments(orders);
        renderMovements(movements);
        renderChat(chatMsgs);
    }

    window.logoutFromSubscreen = async function logoutFromSubscreen() {
        if (typeof window.closeAccountSubscreen === "function") {
            window.closeAccountSubscreen();
        }
        if (typeof window.logoutUser === "function") {
            await window.logoutUser();
        } else {
            writeSessionUser(null);
            currentAccountUser = null;
            await syncAccountBridge();
        }
    };

    window.saveProfileEdit = async function saveProfileEdit() {
        const newName = document.getElementById("edit-prof-name")?.value.trim();
        const newPlayerId = document.getElementById("edit-prof-playerid")?.value.trim();
        const rawPhone =
            document.getElementById("edit-prof-phone")?.value.trim() ||
            document.getElementById("prof-phone-input")?.value.trim() ||
            document.getElementById("subscreen-phone-input")?.value.trim() ||
            "";
        const normalizedPhone = normalizeAccountPhone(rawPhone);
        const savedPhone = normalizeAccountPhone(localStorage.getItem(ACCOUNT_PHONE_STORAGE_KEY) || "");

        if (rawPhone && (!normalizedPhone || normalizedPhone.length < 10)) {
            if (typeof showNotification === "function") {
                showNotification("Teléfono inválido", "Ingresa un número válido de al menos 10 dígitos.", "warning");
            }
            return;
        }

        if (normalizedPhone && normalizedPhone !== savedPhone) {
            window.openAccountPhoneModal(normalizedPhone, false);
            await window.sendWhatsAppSecurityCode(normalizedPhone);
            return;
        }

        const patch = {};
        if (newName) patch.displayName = newName;
        if (newPlayerId) patch.playerId = newPlayerId;

        if (currentAccountUser && currentAccountUser.uid) {
            const updatedRec = saveLocalUserRecord(currentAccountUser.uid, {
                ...currentAccountUser,
                ...patch
            });
            writeSessionUser({ ...currentAccountUser, ...patch });
            currentAccountUser = { ...currentAccountUser, ...patch };
            await syncProfileToAppPhp(updatedRec);
        }

        if (newName) {
            const titleEl = document.getElementById("subscreen-title");
            if (titleEl) titleEl.textContent = newName;
        }
        if (newPlayerId) {
            const profPlayerIdEl = document.getElementById("prof-playerid");
            if (profPlayerIdEl) profPlayerIdEl.textContent = newPlayerId;
        }

        document.getElementById("profile-edit-box")?.classList.add("hidden");
        if (typeof showNotification === "function") {
            showNotification("Perfil actualizado", "Tus datos se guardaron correctamente.", "success");
        }
    };

    window.sendSubscreenChatMessage = async function sendSubscreenChatMessage(event) {
        if (event && typeof event.preventDefault === "function") event.preventDefault();
        const input = document.getElementById("subscreen-chat-input");
        const text = input?.value.trim();
        if (!text || !currentAccountUser?.uid) return;

        input.value = "";
        const localRec = getLocalUserRecord(currentAccountUser.uid) || {};
        const msgs = Array.isArray(localRec.chat_messages) ? [...localRec.chat_messages] : [];
        const newMsg = {
            id: `MSG-${Date.now()}`,
            sender: "user",
            userEmail: currentAccountUser.email || "",
            text,
            image: null,
            timestamp: new Date().toISOString()
        };
        msgs.push(newMsg);
        saveLocalUserRecord(currentAccountUser.uid, { chat_messages: msgs });
        renderChat(msgs);

        try {
            await appPhpFetch("chat", {
                method: "POST",
                body: {
                    uid: currentAccountUser.uid,
                    userEmail: currentAccountUser.email || "",
                    sender: "user",
                    text,
                    image: null
                }
            });
        } catch (_) {}
    };

    document.addEventListener("DOMContentLoaded", () => {
        syncAccountBridge();
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = setInterval(syncAccountBridge, 12000);
    });
})();