import { t, getLocale } from './i18n.js';

let chineseDaysLoaded = false;
let chineseDaysLoadFailed = false;
const nagerCache = {};
const twHolidayCache = {};

export async function loadChineseDays() {
    if (chineseDaysLoaded || chineseDaysLoadFailed) return;
    if (window.chineseDays) {
        chineseDaysLoaded = true;
        return;
    }
    try {
        await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/chinese-days';
            const timer = setTimeout(() => { chineseDaysLoadFailed = true; reject(new Error('timeout')); }, 10000);
            script.onload = () => { clearTimeout(timer); chineseDaysLoaded = true; resolve(); };
            script.onerror = () => { chineseDaysLoadFailed = true; reject(); };
            document.head.appendChild(script);
        });
    } catch (e) {
        console.warn(t('calendar.warnLoadFailed'), e);
    }
}

// ===== 台灣行政院人事行政總處假日 API =====
async function fetchTWHolidays(year) {
    if (twHolidayCache[year]) return twHolidayCache[year];
    try {
        // 行政院人事行政總處開放資料 API
        const apiUrl = `https://data.gov.tw/api/v2/rest/datastore/292a6364-4216-42c5-8d46-ad7bf7736c8d?sql=SELECT%20*%20FROM%20%22292a6364-4216-42c5-8d46-ad7bf7736c8d%22%20WHERE%20%22date%22%20LIKE%20%27${year}%25%27&limit=500`;
        const resp = await fetch(apiUrl);
        if (resp.ok) {
            const json = await resp.json();
            const records = json?.result?.records || [];
            twHolidayCache[year] = records;
            return records;
        }
    } catch (e) {
        console.warn('[WorldEngine-TW] 台灣假日 API 請求失敗，改用 Nager.Date', e);
    }
    // fallback: Nager.Date TW
    return null;
}

async function fetchNagerHolidays(year, countryCode) {
    const key = `${year}_${countryCode}`;
    if (nagerCache[key]) return nagerCache[key];
    try {
        const resp = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`);
        if (resp.ok) {
            const data = await resp.json();
            nagerCache[key] = data;
            return data;
        }
    } catch (e) {
        console.warn(t('calendar.warnNagerFail'), e);
    }
    return [];
}

function canUseChineseDays(year) {
    return chineseDaysLoaded && year >= 2004 && year <= 2026;
}

function buildLunarText(lunar) {
    if (!lunar) return '';
    const mon = lunar.lunarMonCN || lunar.monthStr || '';
    const day = lunar.lunarDayCN || lunar.dayStr || '';
    const leap = lunar.isLeap ? '閏' : '';
    return `${leap}${mon}${day}`;
}

export async function getHolidayInfo(dateStr, countryCode) {
    await loadChineseDays();

    const locale = getLocale();
    const weekDayNames = locale.calendar?.weekDays || ['日', '一', '二', '三', '四', '五', '六'];

    const d = new Date(dateStr + 'T00:00:00');
    const year = d.getFullYear();
    const dayOfWeek = d.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    const info = {
        dateStr,
        dayOfWeek,
        weekDayName: weekDayNames[dayOfWeek],
        isWeekend,
        isHoliday: false,
        isWorkday: false,
        holidayName: '',
        holidayLocalName: '',
        isInLieu: false,
        isMakeupWork: false, // 補班日（台灣特有）
        lunarDate: '',
        dayType: isWeekend ? t('calendar.dayType.weekend') : t('calendar.dayType.workday'),
    };

    // ===== 台灣假日邏輯 =====
    if (countryCode === 'TW') {
        const records = await fetchTWHolidays(year);
        if (records) {
            // 行政院 API 格式：date=YYYYMMDD, isHoliday='1'=假日 '2'=補班日, description=說明
            const dateCompact = dateStr.replace(/-/g, '');
            const match = records.find(r => r.date === dateCompact);
            if (match) {
                if (match.isHoliday === '1') {
                    // 國定假日或例假日
                    info.isHoliday = true;
                    info.holidayName = match.description || '';
                    info.holidayLocalName = match.description || '';
                    info.dayType = t('calendar.dayType.holiday');
                } else if (match.isHoliday === '2') {
                    // 補班日（平日但須上班）
                    info.isMakeupWork = true;
                    info.isWorkday = true;
                    info.dayType = t('calendar.dayType.makeupWork') || '補班日';
                }
            } else {
                // 不在假日資料中，依星期判斷
                info.isWorkday = !isWeekend;
                info.dayType = isWeekend ? t('calendar.dayType.weekend') : t('calendar.dayType.workday');
            }
        } else {
            // fallback: 使用 Nager.Date TW
            const nagerHolidays = await fetchNagerHolidays(year, 'TW');
            const match = nagerHolidays.find(h => h.date === dateStr);
            if (match) {
                info.isHoliday = true;
                info.holidayName = match.localName || match.name;
                info.holidayLocalName = match.localName || match.name;
                info.dayType = t('calendar.dayType.holiday');
            } else {
                info.isWorkday = !isWeekend;
                info.dayType = isWeekend ? t('calendar.dayType.weekend') : t('calendar.dayType.workday');
            }
        }

        // 農曆（台灣也使用農曆）：使用 chinese-days 取得
        if (canUseChineseDays(year)) {
            try {
                const cd = window.chineseDays;
                if (typeof cd.getLunarDate === 'function') {
                    const lunar = cd.getLunarDate(dateStr);
                    const lunarText = buildLunarText(lunar);
                    if (lunarText) info.lunarDate = lunarText;
                }
            } catch (e) {
                // 忽略農曆取得失敗
            }
        }

        return info;
    }

    // ===== 中國（原始邏輯）=====
    if (countryCode === 'CN' && canUseChineseDays(year)) {
        try {
            const cd = window.chineseDays;
            info.isHoliday = cd.isHoliday(dateStr);
            info.isWorkday = cd.isWorkday(dateStr);
            if (typeof cd.isInLieu === 'function') {
                info.isInLieu = cd.isInLieu(dateStr);
            }
            if (info.isHoliday) {
                info.dayType = t('calendar.dayType.holiday');
            } else if (info.isInLieu) {
                info.dayType = t('calendar.dayType.inLieu');
            } else if (info.isWorkday) {
                info.dayType = t('calendar.dayType.workday');
            } else {
                info.dayType = t('calendar.dayType.weekend');
            }

            if (typeof cd.getDayDetail === 'function') {
                const detail = cd.getDayDetail(dateStr);
                if (detail && detail.name && info.isHoliday) {
                    const parts = String(detail.name).split(',');
                    const n1 = parts[0] || detail.name;
                    const n2 = parts[1] || parts[0] || detail.name;
                    if (!isWeekdayName(n1) && !isWeekdayName(n2)) {
                        info.holidayName = n1;
                        info.holidayLocalName = n2;
                    }
                }
            }

            if (typeof cd.getLunarDate === 'function') {
                const lunar = cd.getLunarDate(dateStr);
                const lunarText = buildLunarText(lunar);
                if (lunarText) info.lunarDate = lunarText;
            }
        } catch (e) {
            console.warn(t('calendar.warnChineseDaysFail'), e);
        }
    } else {
        // 其他國家：使用 Nager.Date
        const holidays = await fetchNagerHolidays(year, countryCode);
        const match = holidays.find(h => h.date === dateStr);
        if (match) {
            info.isHoliday = true;
            info.holidayName = match.name;
            info.holidayLocalName = match.localName;
            info.dayType = t('calendar.dayType.holiday');
        } else {
            info.isWorkday = !isWeekend;
            info.dayType = isWeekend ? t('calendar.dayType.weekend') : t('calendar.dayType.workday');
        }
    }

    return info;
}

export async function getNextHoliday(dateStr, countryCode, maxDays = 60) {
    const start = new Date(dateStr + 'T00:00:00');
    for (let i = 1; i <= maxDays; i++) {
        const next = new Date(start);
        next.setDate(next.getDate() + i);
        const ds = formatDate(next);
        const info = await getHolidayInfo(ds, countryCode);
        if (info.isHoliday && info.holidayName && !isWeekdayName(info.holidayName)) {
            return { dateStr: ds, name: info.holidayName, localName: info.holidayLocalName, daysUntil: i };
        }
    }
    return null;
}

export function checkEvents(dateStr, events) {
    const monthDay = dateStr.slice(5);
    const matched = [];
    for (const ev of events) {
        if (ev.date === monthDay) {
            matched.push(ev);
        }
    }
    return matched;
}

function formatDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
}

function isWeekdayName(text) {
    if (!text) return false;
    const s = String(text).toLowerCase();
    if (s.includes('monday') || s.includes('tuesday') || s.includes('wednesday') || s.includes('thursday') || s.includes('friday') || s.includes('saturday') || s.includes('sunday')) {
        return true;
    }
    if (/周[一二三四五六日天]/.test(text)) return true;
    if (/星期[一二三四五六日天]/.test(text)) return true;
    return false;
}
