// بيانات مبدئية للسجلات عند فتح الصفحة
let logsData = [
    {
        time: "10:15:02",
        level: "INFO",
        ip: "192.168.1.10",
        source: "Web Server",
        message: "تسجيل دخول ناجح للمستخدم admin"
    },
    {
        time: "10:17:44",
        level: "INFO",
        ip: "192.168.1.24",
        source: "Database",
        message: "تنفيذ نسخة احتياطية يومية لقاعدة البيانات"
    },
    {
        time: "10:21:19",
        level: "WARNING",
        ip: "192.168.1.35",
        source: "Auth Service",
        message: "محاولة تسجيل دخول فاشلة (كلمة مرور خاطئة)"
    }
];

// عينات عشوائية لأحداث طبيعية عند الضغط على زر "إضافة حدث طبيعي"
const sampleNormalEvents = [
    { ip: "192.168.1.12", source: "Web Server", message: "طلب صفحة /dashboard بنجاح (200 OK)" },
    { ip: "192.168.1.18", source: "File Server", message: "تحميل ملف التقرير الشهري من قبل موظف" },
    { ip: "192.168.1.40", source: "Auth Service", message: "تسجيل خروج مستخدم بشكل طبيعي" },
    { ip: "10.0.0.5", source: "Firewall", message: "السماح باتصال HTTPS صادر موثوق" }
];

// ربط عناصر الصفحة (DOM Elements)
const logsTableBody = document.getElementById("logsTableBody");
const totalCount = document.getElementById("totalCount");
const warnCount = document.getElementById("warnCount");
const critCount = document.getElementById("critCount");

const alertBanner = document.getElementById("alertBanner");
const alertText = document.getElementById("alertText");
const closeAlertBtn = document.getElementById("closeAlertBtn");

const searchInput = document.getElementById("searchInput");
const levelFilter = document.getElementById("levelFilter");

const btnNormal = document.getElementById("btnNormal");
const btnAttack = document.getElementById("btnAttack");
const btnClear = document.getElementById("btnClear");

// دالة لإرجاع الوقت الحالي بصيغة HH:MM:SS
function getCurrentTime() {
    const now = new Date();
    return now.toTimeString().split(" ")[0];
}

// دالة عرض السجلات وتحديث الإحصائيات
function renderLogs() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const selectedLevel = levelFilter.value;

    // فلترة السجلات حسب البحث والمستوى
    const filteredLogs = logsData.filter(log => {
        const matchesLevel = selectedLevel === "ALL" || log.level === selectedLevel;
        const matchesSearch =
            log.ip.toLowerCase().includes(searchTerm) ||
            log.message.toLowerCase().includes(searchTerm) ||
            log.source.toLowerCase().includes(searchTerm);

        return matchesLevel && matchesSearch;
    });

    // تفريغ الجدول وإعادة بنائه
    logsTableBody.innerHTML = "";

    if (filteredLogs.length === 0) {
        logsTableBody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; color: #94a3b8;">
                    لا توجد سجلات مطابقة للعرض حالياً.
                </td>
            </tr>
        `;
    } else {
        filteredLogs.forEach(log => {
            const row = document.createElement("tr");

            let badgeClass = "badge-info";
            if (log.level === "WARNING") badgeClass = "badge-warning";
            if (log.level === "CRITICAL") badgeClass = "badge-critical";

            row.innerHTML = `
                <td dir="ltr">${log.time}</td>
                <td><span class="badge ${badgeClass}">${log.level}</span></td>
                <td dir="ltr">${log.ip}</td>
                <td>${log.source}</td>
                <td>${log.message}</td>
            `;
            logsTableBody.appendChild(row);
        });
    }

    // تحديث عدادات الإحصائيات
    totalCount.textContent = logsData.length;
    warnCount.textContent = logsData.filter(l => l.level === "WARNING").length;
    critCount.textContent = logsData.filter(l => l.level === "CRITICAL").length;
}

// إضافة حدث طبيعي
btnNormal.addEventListener("click", () => {
    const randomEvent = sampleNormalEvents[Math.floor(Math.random() * sampleNormalEvents.length)];

    logsData.unshift({
        time: getCurrentTime(),
        level: "INFO",
        ip: randomEvent.ip,
        source: randomEvent.source,
        message: randomEvent.message
    });

    renderLogs();
});

// محاكاة هجوم Brute Force وآلية الربط (Correlation)
btnAttack.addEventListener("click", () => {
    const attackerIP = "185.220.101.45";
    const timeNow = getCurrentTime();

    // إضافة 3 محاولات دخول فاشلة متتالية من نفس الـ IP
    for (let i = 1; i <= 3; i++) {
        logsData.unshift({
            time: timeNow,
            level: "WARNING",
            ip: attackerIP,
            source: "Auth Service",
            message: `فشل تسجيل دخول للحساب root (محاولة رقم ${i})`
        });
    }

    // التحقق من قاعدة الارتباط: إذا تكررت التحذيرات 3 مرات فأكثر من نفس الـ IP
    const failedAttempts = logsData.filter(
        log => log.ip === attackerIP && log.level === "WARNING"
    ).length;

    if (failedAttempts >= 3) {
        logsData.unshift({
            time: timeNow,
            level: "CRITICAL",
            ip: attackerIP,
            source: "SIEM Engine",
            message: `تم رصد هجوم Brute Force محتمل (${failedAttempts} محاولات فاشلة) - يوصى بحظر الـ IP`
        });

        alertText.textContent = `تم اكتشاف ${failedAttempts} محاولات دخول فاشلة متكررة من العنوان ${attackerIP} وتم تصنيفها كهجوم Brute Force.`;
        alertBanner.classList.remove("hidden");
    }

    renderLogs();
});

// مسح جميع السجلات
btnClear.addEventListener("click", () => {
    logsData = [];
    alertBanner.classList.add("hidden");
    renderLogs();
});

// إغلاق شريط التنبيه
closeAlertBtn.addEventListener("click", () => {
    alertBanner.classList.add("hidden");
});

// تفعيل البحث والفلترة المباشرة
searchInput.addEventListener("input", renderLogs);
levelFilter.addEventListener("change", renderLogs);

// منطق الاختبار السريع
const quizForm = document.getElementById("quizForm");
const quizResult = document.getElementById("quizResult");

quizForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const answers = {
        q1: "b",
        q2: "a",
        q3: "b"
    };

    let score = 0;

    for (let key in answers) {
        const selected = document.querySelector(`input[name="${key}"]:checked`);
        if (selected && selected.value === answers[key]) {
            score++;
        }
    }

    if (score === 3) {
        quizResult.style.color = "#4ade80";
        quizResult.textContent = `ممتاز! نتيجتك ${score} من 3 — فهمك لمفهوم SIEM ممتاز.`;
    } else if (score === 2) {
        quizResult.style.color = "#facc15";
        quizResult.textContent = `جيد جداً! نتيجتك ${score} من 3 — راجع الإجابة الخاطئة سريعاً.`;
    } else {
        quizResult.style.color = "#f87171";
        quizResult.textContent = `نتيجتك ${score} من 3 — أنصحك بقراءة قسم المفاهيم الأساسية مرة أخرى.`;
    }
});

// تشغيل العرض المبدئي عند تحميل الصفحة
renderLogs();
