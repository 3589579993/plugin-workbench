<?php
// 列出开了通知、快到提醒日的订阅，输出 JSON；只读，不改数据
$db = new SQLite3($argv[1], SQLITE3_OPEN_READONLY);
$db->enableExceptions(true);
$db->busyTimeout(5000);
$rows = $db->query("SELECT s.id, s.name, s.price, s.next_payment, s.auto_renew, s.notify, s.notify_days_before, s.cancellation_date,
    s.cycle, c.code, COALESCE(n.days, 1) AS days
  FROM subscriptions s
  LEFT JOIN currencies c ON c.id = s.currency_id
  LEFT JOIN (SELECT user_id, MAX(days) AS days FROM notification_settings GROUP BY user_id) n ON n.user_id = s.user_id
  WHERE s.inactive = 0");
$money = new NumberFormatter('zh_CN', NumberFormatter::CURRENCY);
$out = [];
while ($r = $rows->fetchArray(SQLITE3_ASSOC)) {
    $base = ['id' => $r['id'], 'name' => html_entity_decode($r['name'], ENT_QUOTES), 'price' => $money->formatCurrency((float) $r['price'], (string) $r['code'])];
    if ($r['notify'] && $r['next_payment']) {
        $own = $r['notify_days_before'];
        $out[] = $base + ['kind' => $r['auto_renew'] ? 'pay' : 'expire', 'date' => $r['next_payment'],
            'before' => (int) ($own === null || (int) $own < 0 ? $r['days'] : $own)];
    }
    if ($r['cancellation_date'] && (int) $r['cycle'] !== 5) {
        $out[] = $base + ['kind' => 'cancel', 'date' => $r['cancellation_date'], 'before' => 0];
    }
}
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
