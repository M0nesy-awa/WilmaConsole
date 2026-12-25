(function (root) {
  'use strict';

  const CHECKIN_STORAGE_KEY = 'wilmaCheckinState';
  const BANNER_STORAGE_KEY = 'wilmaCustomBanner';
  const MAX_BANNER_BYTES = 3 * 1024 * 1024; // 3 MB

  const LEVELS = [
    { tone: 'gold', fi: 'Huippuonni', en: 'Great Luck', zh: '大吉' },
    { tone: 'emerald', fi: 'Hyvä onni', en: 'Good Luck', zh: '中吉' },
    { tone: 'blue', fi: 'Myötätuuli', en: 'Tailwind', zh: '上吉' },
    { tone: 'indigo', fi: 'Tasainen päivä', en: 'Steady Day', zh: '吉' },
    { tone: 'teal', fi: 'Pieni onni', en: 'Mild Luck', zh: '小吉' }
  ];

  // Concise campus & geek pools engineered to fit cleanly in all 3 languages
  const GOOD_ITEMS = [
    { fi: 'Kertaa muistiinpanot', en: 'Review class notes', zh: '复习课堂笔记' },
    { fi: 'Palauta ajoissa', en: 'Submit tasks early', zh: '提前提交作业' },
    { fi: 'Siisti koodi & commit', en: 'Write clean code', zh: '写干净代码并提交' },
    { fi: 'Kahvitauko välissä', en: 'Take a coffee break', zh: '学累了喝杯咖啡' },
    { fi: 'Kysy opettajalta', en: 'Ask a teacher', zh: '主动向老师提问' },
    { fi: 'Lue koekappaleet', en: 'Read exam chapters', zh: '通读考试重点章节' },
    { fi: 'Harjoittele kaavoja', en: 'Practice formulas', zh: '刷几道公式计算题' },
    { fi: 'Järjestä aikataulu', en: 'Plan study schedule', zh: '整理本周学习计划' },
    { fi: 'Varmuuskopioi tiedostot', en: 'Back up your notes', zh: '顺手备份学习资料' },
    { fi: 'Opiskele kirjastossa', en: 'Study at the library', zh: '去图书馆高效自习' },
    { fi: 'Korjaa vanha bugi', en: 'Squash an old bug', zh: '修掉一个陈年 Bug' },
    { fi: 'Nuku ajoissa tänään', en: 'Sleep early tonight', zh: '今晚早点休息充电' }
  ];

  const AVOID_ITEMS = [
    { fi: 'Yövalvominen', en: 'All-night cramming', zh: '考前通宵临时抱佛脚' },
    { fi: 'Viime hetken kiire', en: 'Last-minute deadlines', zh: '卡点一小时赶 DDL' },
    { fi: 'Tallennuksen unohtaminen', en: 'Forgetting to save', zh: '忘记保存直接关页面' },
    { fi: 'Puhelin tunnilla', en: 'Doomscrolling in class', zh: '上课时分心刷手机' },
    { fi: 'Lounaan ohittaminen', en: 'Skipping school lunch', zh: '为了赶进度不吃午饭' },
    { fi: 'Myöhäinen kofeiini', en: 'Late-night caffeine', zh: '晚上喝太多咖啡' },
    { fi: 'Muokkaus ilman varmuuskopiota', en: 'Editing without backup', zh: '不备份直接大改文件' },
    { fi: 'Aamukiire kouluun', en: 'Rushing in the morning', zh: '早上踩点狂奔去教室' },
    { fi: '50+ välilehteä auki', en: '50+ messy browser tabs', zh: '浏览器开五十个标签' },
    { fi: 'Ohjeiden sivuuttaminen', en: 'Skipping instructions', zh: '不看题目要求直接写' },
    { fi: 'Tarkistuksen ohittaminen', en: 'Skipping final review', zh: '交卷前不检查细节' },
    { fi: 'Laturin unohtaminen', en: 'Forgetting your charger', zh: '出门忘带电脑充电器' }
  ];

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getLocalDateKey(date) {
    const d = date instanceof Date ? date : new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function getYesterdayDateKey(date) {
    const d = date instanceof Date ? date : new Date();
    const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return getLocalDateKey(y);
  }

  /**
   * Deterministic 32-bit FNV-1a hash of a string.
   */
  function hashDateKey(str) {
    const input = String(str || '');
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i += 1) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function pickTwoIndices(seed, length) {
    const first = seed % length;
    const step = 1 + ((seed >>> 8) % (length - 1));
    const second = (first + step) % length;
    return [first, second];
  }

  function normalizeLangCode(lang) {
    return lang === 'en' || lang === 'zh' ? lang : 'fi';
  }

  /**
   * Generate deterministic daily campus/geek fortune for a given YYYY-MM-DD key.
   */
  function getDailyFortune(dateKey, lang) {
    const code = normalizeLangCode(lang);
    const key = String(dateKey || getLocalDateKey());
    const h1 = hashDateKey(`wilma-level:${key}`);
    const h2 = hashDateKey(`wilma-good:${key}`);
    const h3 = hashDateKey(`wilma-avoid:${key}`);

    const levelObj = LEVELS[h1 % LEVELS.length];
    const [g1, g2] = pickTwoIndices(h2, GOOD_ITEMS.length);
    const [a1, a2] = pickTwoIndices(h3, AVOID_ITEMS.length);

    return {
      dateKey: key,
      level: levelObj[code],
      tone: levelObj.tone,
      good: [GOOD_ITEMS[g1][code], GOOD_ITEMS[g2][code]],
      avoid: [AVOID_ITEMS[a1][code], AVOID_ITEMS[a2][code]]
    };
  }

  /**
   * Compute next check-in state and streak from previous state and current local date.
   */
  function computeCheckInUpdate(prevState, nowDate) {
    const prev = prevState && typeof prevState === 'object' ? prevState : {};
    const today = getLocalDateKey(nowDate);
    const yesterday = getYesterdayDateKey(nowDate);

    if (prev.lastCheckInDate === today) {
      const streak = typeof prev.streak === 'number' && prev.streak > 0 ? Math.floor(prev.streak) : 1;
      return {
        state: { lastCheckInDate: today, streak },
        alreadyCheckedIn: true
      };
    }

    const streak = prev.lastCheckInDate === yesterday && typeof prev.streak === 'number' && prev.streak > 0
      ? Math.floor(prev.streak) + 1
      : 1;

    return {
      state: { lastCheckInDate: today, streak },
      alreadyCheckedIn: false
    };
  }

  /**
   * Return active display streak (0 if user has not checked in today or yesterday).
   */
  function getEffectiveStreak(checkinState, nowDate) {
    const st = checkinState && typeof checkinState === 'object' ? checkinState : {};
    const today = getLocalDateKey(nowDate);
    const yesterday = getYesterdayDateKey(nowDate);
    if (st.lastCheckInDate === today || st.lastCheckInDate === yesterday) {
      return typeof st.streak === 'number' && st.streak > 0 ? Math.floor(st.streak) : 0;
    }
    return 0;
  }

  const WEEKDAYS_SHORT = {
    fi: ['Su', 'Ma', 'Ti', 'Ke', 'To', 'Pe', 'La'],
    en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  };

  const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatDisplayDate(date, lang) {
    const d = date instanceof Date ? date : new Date();
    const code = normalizeLangCode(lang);
    const wd = WEEKDAYS_SHORT[code][d.getDay()];
    const day = d.getDate();
    const month = d.getMonth() + 1;
    const year = d.getFullYear();

    if (code === 'fi') {
      return `${day}.${month}.${year} · ${wd}`;
    }
    if (code === 'en') {
      return `${MONTHS_EN[d.getMonth()]} ${day}, ${year} · ${wd}`;
    }
    return `${year}年${month}月${day}日 · ${wd}`;
  }

  const api = {
    CHECKIN_STORAGE_KEY,
    BANNER_STORAGE_KEY,
    MAX_BANNER_BYTES,
    getLocalDateKey,
    getYesterdayDateKey,
    hashDateKey,
    getDailyFortune,
    computeCheckInUpdate,
    getEffectiveStreak,
    formatDisplayDate
  };

  root.WilmaFortune = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
