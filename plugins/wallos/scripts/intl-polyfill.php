<?php
// 内置的 PHP 没编译 intl 扩展，这里补上 Wallos 用到的那几个类；将来换成带 intl 的 PHP 时自动让位。
if (!class_exists('Locale')) {
    class Locale
    {
        public static function acceptFromHttp($header)
        {
            return preg_match('/[a-z]{2,3}(?:[-_][a-z0-9]+)*/i', (string) $header, $m) ? str_replace('-', '_', $m[0]) : 'en_US';
        }
    }
}

if (!class_exists('IntlDateFormatter')) {
    class IntlDateFormatter
    {
        const FULL = 0, LONG = 1, MEDIUM = 2, SHORT = 3, NONE = -1, GREGORIAN = 1;
        private $cjk, $tz, $pattern;

        public function __construct($locale, $dateType = self::FULL, $timeType = self::FULL, $timezone = null, $calendar = null, $pattern = null)
        {
            $this->cjk = (bool) preg_match('/^(zh|ja)/i', (string) $locale);
            $this->tz = $timezone instanceof DateTimeZone ? $timezone : new DateTimeZone($timezone ?: date_default_timezone_get());
            $this->pattern = $pattern ?: ($this->cjk ? 'yyyy年M月d日' : 'MMM d, yyyy');
        }

        public function format($value)
        {
            if ($value === null || $value === false) return false;
            // 与 intl 一致：一律换算到格式化器自己的时区再显示
            $d = (new DateTime('@' . ($value instanceof DateTimeInterface ? $value->getTimestamp() : (int) $value)))->setTimezone($this->tz);
            return preg_replace_callback("/'([^']*)'|([A-Za-z])\\2*/", function ($m) use ($d) {
                if (!isset($m[2])) return $m[1];
                $n = strlen($m[0]);
                switch ($m[2]) {
                    case 'y': return $d->format($n === 2 ? 'y' : 'Y');
                    case 'M': case 'L':
                        if ($n >= 3) return $this->cjk ? $d->format('n') . '月' : $d->format($n === 3 ? 'M' : 'F');
                        return $d->format($n === 2 ? 'm' : 'n');
                    case 'd': return $d->format($n === 2 ? 'd' : 'j');
                    case 'E':
                        if ($this->cjk) return '周' . ['日', '一', '二', '三', '四', '五', '六'][(int) $d->format('w')];
                        return $d->format($n >= 4 ? 'l' : 'D');
                    case 'H': return $d->format($n === 2 ? 'H' : 'G');
                    case 'm': return $d->format('i');
                    case 's': return $d->format('s');
                    default: return $m[0];
                }
            }, $this->pattern);
        }
    }
}

if (!class_exists('NumberFormatter')) {
    class NumberFormatter
    {
        const DECIMAL = 1, CURRENCY = 2;
        const SYMBOLS = ['USD' => 'US$', 'EUR' => '€', 'GBP' => '£', 'CNY' => 'CN¥', 'JPY' => 'JP¥', 'KRW' => '₩', 'INR' => '₹',
            'BRL' => 'R$', 'CAD' => 'CA$', 'AUD' => 'A$', 'NZD' => 'NZ$', 'HKD' => 'HK$', 'TWD' => 'NT$', 'MXN' => 'MX$', 'ILS' => '₪', 'VND' => '₫', 'PHP' => '₱'];
        const LOCAL = ['zh' => ['CNY', '¥'], 'ja' => ['JPY', '¥'], 'en' => ['USD', '$']];
        const NO_CENTS = ['JPY', 'KRW', 'VND', 'ISK', 'CLP'];
        private $lang;

        public function __construct($locale, $style = self::DECIMAL, $pattern = null)
        {
            $this->lang = strtolower(substr((string) $locale, 0, 2));
        }

        public function formatCurrency($amount, $currency)
        {
            $local = self::LOCAL[$this->lang] ?? [null, null];
            $symbol = $currency === $local[0] ? $local[1] : (self::SYMBOLS[$currency] ?? $currency . ' ');
            $text = number_format(abs($amount), in_array($currency, self::NO_CENTS, true) ? 0 : 2);
            return ($amount < 0 && preg_match('/[1-9]/', $text) ? '-' : '') . $symbol . $text;
        }

        public function format($value)
        {
            return rtrim(rtrim(number_format($value, 3), '0'), '.');
        }
    }
}
