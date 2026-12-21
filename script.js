const API_URL = "api.php";
const LOCAL_STORAGE_KEY = "siem_edu_local_logs";

let allLogs = [];
let alertDismissed = false;
let useLocalMode = false;
let localInitialized = false;

// عناصر الواجهة المطابقة لملف index.html
const totalCountEl = document.getElementById("totalCount");
const warnCountEl = document.getElementById("warnCount");
const critCountEl = document.getElementById("critCount");
const logsTableBody = document.getElementById("logsTableBody");
const searchInput = document.getElementById("searchInput");
const levelFilter = document.getElementById("levelFilter");
const alertBanner = document.getElementById("alertBanner");
const alertText = document.getElementById("alertText");
const closeAlertBtn = document.getElementById("closeAlertBtn");

// حماية النصوص من حقن الأكواد (XSS)
function escapeHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// تنسيق الوقت بنفس صيغة PHP (YYYY-MM-DD HH:MM:SS)
function getNowTimestamp() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

// قراءة وحفظ السجلات في المتصفح عند العمل على GitHub Pages
function loadLocalLogs() {
    if (localInitialized) return;
    localInitialized = true;
    try {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        const parsed = saved ? JSON.parse(saved) : [];
        allLogs = Array.isArray(parsed) ? parsed : [];
    } catch {
        allLogs = [];
    }
}

function saveLocalLogs() {
    allLogs = allLogs.slice(0, 200);
    try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(allLogs));
    } catch {
        // تجاهل الخطأ في حال كان التخزين المحلي مقيداً في المتصفح
    }
}

function addLocalLog(level, source, ip, message) {
    allLogs.unshift({
        timestamp: getNowTimestamp(),
        level,
        source,
        ip,
        message
    });
}

// محرك الارتباط المحلي (مطابق لـ api.php)
function runLocalCorrelation(targetIp) {
    const nowMs = Date.now();
    let warningCount = 0;

    for (const log of allLogs) {
        if (log.ip === targetIp && log.level === "WARNING") {
            const logMs = new Date(log.timestamp.replace(" ", "T")).getTime();
            if (!Number.isNaN(logMs) && (nowMs - logMs) <= 60000) {
                warningCount++;
            }
        }
    }

    if (warningCount >= 3) {
        addLocalLog(
            "CRITICAL",
            "Correlation-Engine",
            targetIp,
            `اكتشاف هجوم Brute Force (MITRE T1110): تم رصد ${warningCount} محاولات دخول فاشلة متتالية — يوصى بحظر العنوان فوراً.`
        );
    }
}

// تنفيذ الإجراء محلياً في المتصفح (بديل تلقائي عند عدم توفر PHP)
function handleLocalAction(action) {
    loadLocalLogs();
    const demoIp = "192.168.1.15";

    switch (action) {
        case "visit":
            addLocalLog("INFO", "Web-Server", demoIp, "زيارة جديدة للوحة مراقبة نظام SIEM.");
            saveLocalLogs();
            break;

        case "log_info":
            addLocalLog("INFO", "Auth-Server", demoIp, "تسجيل دخول ناجح للمستخدم 'student_demo'.");
            saveLocalLogs();
            break;

        case "simulate_bruteforce": {
            const attackerIp = "185.220.101.45";
            for (let i = 1; i <= 3; i++) {
                addLocalLog(
                    "WARNING",
                    "Auth-Server",
                    attackerIp,
                    `محاولة تسجيل دخول فاشلة رقم (${i}) على حساب 'admin'.`
                );
            }
            runLocalCorrelation(attackerIp);
            saveLocalLogs();
            break;
        }

        case "clear":
            allLogs = [];
            saveLocalLogs();
            break;

        default:
            break;
    }

    updateStats();
    renderLogs();
    checkCriticalBanner();
}

// إرسال الإجراء: يجرب api.php أولاً، وإذا لم يتوفر يتحول تلقائياً للوضع المحلي
async function sendAction(action) {
    if (action === "simulate_bruteforce" || action === "clear") {
        alertDismissed = false;
    }

    if (useLocalMode) {
        handleLocalAction(action);
        return;
    }

    try {
        const res = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, {
            method: "POST"
        });

        if (!res.ok) {
            throw new Error(`HTTP error: ${res.status}`);
        }

        const data = await res.json();
        if (!data || !Array.isArray(data.logs)) {
            throw new Error("Invalid JSON response from PHP");
        }

        allLogs = data.logs;
        updateStats();
        renderLogs();
        checkCriticalBanner();
    } catch {
        // عند الفتح على GitHub Pages أو بدون خادم PHP يتم التحول تلقائياً للمحاكاة المحلية
        useLocalMode = true;
        handleLocalAction(action);
    }
}

// تحديث العدادات الثلاثة في الواجهة
function updateStats() {
    totalCountEl.textContent = allLogs.length;
    warnCountEl.textContent = allLogs.filter(l => l.level === "WARNING").length;
    critCountEl.textContent = allLogs.filter(l => l.level === "CRITICAL").length;
}

// إظهار أو إخفاء شريط التنبيه الأمني الحرج
function checkCriticalBanner() {
    const latestCritical = allLogs.find(l => l.level === "CRITICAL");
    if (latestCritical && !alertDismissed) {
        alertText.textContent = `${latestCritical.message} (IP: ${latestCritical.ip})`;
        alertBanner.classList.remove("hidden");
    } else {
        alertBanner.classList.add("hidden");
    }
}

// عرض السجلات في الجدول مع البحث والفلترة
function renderLogs() {
    const query = searchInput.value.trim().toLowerCase();
    const level = levelFilter.value;

    const filtered = allLogs.filter(log => {
        const matchesLevel = level === "ALL" || log.level === level;
        const matchesQuery =
            !query ||
            log.ip.toLowerCase().includes(query) ||
            log.source.toLowerCase().includes(query) ||
            log.message.toLowerCase().includes(query) ||
            log.timestamp.toLowerCase().includes(query);
        return matchesLevel && matchesQuery;
    });

    if (filtered.length === 0) {
        logsTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#94a3b8;padding:20px;">لا توجد سجلات مطابقة.</td></tr>`;
        return;
    }

    logsTableBody.innerHTML = filtered.map(log => {
        const badgeClass = `badge-${escapeHTML(log.level.toLowerCase())}`;
        return `
            <tr>
                <td><span style="direction:ltr;display:inline-block;">${escapeHTML(log.timestamp)}</span></td>
                <td><span class="badge ${badgeClass}">${escapeHTML(log.level)}</span></td>
                <td><span style="direction:ltr;display:inline-block;">${escapeHTML(log.ip)}</span></td>
                <td>${escapeHTML(log.source)}</td>
                <td>${escapeHTML(log.message)}</td>
            </tr>
        `;
    }).join("");
}

// ربط أزرار المحاكي
document.getElementById("btnNormal").addEventListener("click", () => sendAction("log_info"));
document.getElementById("btnAttack").addEventListener("click", () => sendAction("simulate_bruteforce"));
document.getElementById("btnClear").addEventListener("click", () => sendAction("clear"));

closeAlertBtn.addEventListener("click", () => {
    alertDismissed = true;
    alertBanner.classList.add("hidden");
});

searchInput.addEventListener("input", renderLogs);
levelFilter.addEventListener("change", renderLogs);

// تفعيل قسم الاختبار السريع (Quiz)
const quizForm = document.getElementById("quizForm");
const quizResult = document.getElementById("quizResult");

if (quizForm) {
    quizForm.addEventListener("submit", (e) => {
        e.preventDefault();

        const answers = { q1: "b", q2: "a", q3: "b" };
        let score = 0;

        for (const [question, correct] of Object.entries(answers)) {
            const selected = quizForm.querySelector(`input[name="${question}"]:checked`);
            if (selected && selected.value === correct) {
                score++;
            }
        }

        if (score === 3) {
            quizResult.style.color = "#4ade80";
            quizResult.textContent = `ممتاز! نتيجتك ${score} من 3 — فهمك لمفهوم SIEM كامل.`;
        } else {
            quizResult.style.color = "#facc15";
            quizResult.textContent = `نتيجتك ${score} من 3 — راجع قسم المفاهيم وآلية العمل وحاول مجدداً.`;
        }
    });
}

// تسجيل الزيارة وجلب السجلات تلقائياً عند فتح الصفحة
sendAction("visit");
