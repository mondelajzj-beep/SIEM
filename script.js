const API_URL = "api.php";

let allLogs = [];
let alertDismissed = false;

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

// إرسال إجراء إلى الخادم (api.php)
async function sendAction(action) {
    try {
        if (action === "simulate_bruteforce" || action === "clear") {
            alertDismissed = false;
        }

        const res = await fetch(`${API_URL}?action=${encodeURIComponent(action)}`, {
            method: "POST"
        });

        if (!res.ok) {
            throw new Error(`HTTP error: ${res.status}`);
        }

        const data = await res.json();
        allLogs = data.logs || [];
        updateStats();
        renderLogs();
        checkCriticalBanner();
    } catch (error) {
        console.error(error);
        logsTableBody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#f87171;padding:20px;">تعذّر الاتصال بملف api.php — تأكد من فتح الموقع عبر http://localhost وتشغيل Apache في XAMPP.</td></tr>`;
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

    // نفس ترتيب أعمدة جدول index.html: الوقت | المستوى | عنوان IP | المصدر | تفاصيل الحدث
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
