<?php
header("Content-Type: application/json; charset=utf-8");

$logFile = __DIR__ . "/logs.json";

// إنشاء ملف logs.json تلقائياً إذا لم يكن موجوداً
if (!file_exists($logFile)) {
    file_put_contents($logFile, json_encode([], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
}

// قراءة السجلات الحالية
function readLogs($file) {
    $content = file_get_contents($file);
    $data = json_decode($content, true);
    return is_array($data) ? $data : [];
}

// حفظ السجلات بأمان في ملف JSON
function saveLogs($file, $logs) {
    // الاحتفاظ بآخر 200 سجل فقط للحفاظ على الأداء
    $logs = array_slice($logs, 0, 200);
    file_put_contents(
        $file,
        json_encode($logs, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
        LOCK_EX
    );
}

// التقاط عنوان الـ IP الحقيقي للزائر
function getClientIP() {
    if (!empty($_SERVER["HTTP_X_FORWARDED_FOR"])) {
        $ips = explode(",", $_SERVER["HTTP_X_FORWARDED_FOR"]);
        return trim($ips[0]);
    }
    return $_SERVER["REMOTE_ADDR"] ?? "127.0.0.1";
}

// إضافة سجل جديد في بداية المصفوفة
function addLog(&$logs, $level, $source, $ip, $message) {
    array_unshift($logs, [
        "timestamp" => date("Y-m-d H:i:s"),
        "level"     => $level,
        "source"    => $source,
        "ip"        => $ip,
        "message"   => $message
    ]);
}

// محرك الارتباط على الخادم (Server-Side Correlation Engine)
// إذا وصل عدد التحذيرات من نفس الـ IP إلى 3 فأكثر خلال آخر دقيقة -> إطلاق تنبيه CRITICAL
function runCorrelation(&$logs, $targetIp) {
    $now = time();
    $warningCount = 0;

    foreach ($logs as $log) {
        if ($log["ip"] === $targetIp && $log["level"] === "WARNING") {
            $logTime = strtotime($log["timestamp"]);
            if ($logTime !== false && ($now - $logTime) <= 60) {
                $warningCount++;
            }
        }
    }

    if ($warningCount >= 3) {
        addLog(
            $logs,
            "CRITICAL",
            "Correlation-Engine",
            $targetIp,
            "اكتشاف هجوم Brute Force (MITRE T1110): تم رصد {$warningCount} محاولات دخول فاشلة متتالية — يوصى بحظر العنوان فوراً."
        );
    }
}

$action = $_GET["action"] ?? "get_logs";
$logs = readLogs($logFile);
$clientIp = getClientIP();

switch ($action) {
    case "visit":
        addLog($logs, "INFO", "Web-Server", $clientIp, "زيارة جديدة للوحة مراقبة نظام SIEM.");
        saveLogs($logFile, $logs);
        break;

    case "log_info":
        addLog($logs, "INFO", "Auth-Server", $clientIp, "تسجيل دخول ناجح للمستخدم 'student_demo'.");
        saveLogs($logFile, $logs);
        break;

    case "simulate_bruteforce":
        $attackerIp = "185.220.101.45";
        for ($i = 1; $i <= 3; $i++) {
            addLog(
                $logs,
                "WARNING",
                "Auth-Server",
                $attackerIp,
                "محاولة تسجيل دخول فاشلة رقم ({$i}) على حساب 'admin'."
            );
        }
        // تشغيل الارتباط على الخادم لتوليد تنبيه CRITICAL تلقائياً
        runCorrelation($logs, $attackerIp);
        saveLogs($logFile, $logs);
        break;

    case "clear":
        $logs = [];
        saveLogs($logFile, $logs);
        break;

    case "get_logs":
    default:
        break;
}

echo json_encode([
    "status" => "ok",
    "logs"   => $logs
], JSON_UNESCAPED_UNICODE);
