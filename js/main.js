/* =========================================================
   LETHE — Livre des Songes
   Immersive blue gothic narrative: 5 chapters + 4 interludes + hero
   Vanilla JS: Pointer Events, Canvas FX with ghost trails, Web Audio + BGM
   ========================================================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touchDevice = window.matchMedia('(pointer: coarse)').matches;
  var STAGE_W = 540, STAGE_H = 630;
  var experience = $('#experience');
  var stageScale = 1;
  function fitStage() {
    stageScale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    experience.style.setProperty('--stage-scale', String(stageScale));
  }
  fitStage();
  window.addEventListener('resize', fitStage);
  function toStagePoint(clientX, clientY) {
    var r = experience.getBoundingClientRect();
    var s = r.width / STAGE_W || 1;
    return { x: (clientX - r.left) / s, y: (clientY - r.top) / s };
  }

  var SAVE_KEY = 'lethe.save.v1';
  var savedData = null;
  try {
    savedData = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!savedData || savedData.version !== 1) savedData = null;
  } catch (e) { savedData = null; }

  function isChristmasSeason(date) {
    var month = date.getMonth();
    var day = date.getDate();
    return month === 11 && (day === 24 || day === 25);
  }
  function isBirthdaySeason(date) {
    if (date.getMonth() !== 10) return false;
    var day = date.getDate();
    var minutes = date.getHours() * 60 + date.getMinutes();
    if (day === 2) return minutes >= 21 * 60;
    if (day === 3) return true;
    if (day === 4) return minutes < 9 * 60;
    return false;
  }
  var ROOM_SCENES = {
    normal: 'assets/room_blue.webp',
    christmas: 'assets/christmas_room.webp',
    birthday: 'assets/birthday_room.webp',
    halloween: 'assets/halloween_room.webp',
    lunar_new_year: 'assets/lunar_new_year_room.webp',
    mid_autumn: 'assets/mid_autumn_room.webp',
    valentines: 'assets/valentines_room.webp',
    new_year_eve: 'assets/new_year_eve_room.webp',
    easter: 'assets/easter_room.webp',
    qixi: 'assets/qixi_room.webp',
    anniversary: 'assets/anniversary_room.webp'
  };
  var ROOM_SCENE_LABELS = {
    auto: '自动场景',
    normal: '普通房间',
    christmas: '圣诞房间',
    birthday: '生日房间',
    halloween: '万圣节房间',
    lunar_new_year: '春节房间',
    mid_autumn: '中秋节房间',
    valentines: '情人节房间',
    new_year_eve: '跨年夜房间',
    easter: '复活节房间',
    qixi: '七夕房间',
    anniversary: '周年纪念日房间'
  };
  var ROOM_SCENE_OPTIONS = ['auto'].concat(Object.keys(ROOM_SCENES));

  var LUNAR_CACHE = {};
  function radians(deg) {
    return (((deg % 360) + 360) % 360) * Math.PI / 180;
  }
  function deltaT(year) {
    var t;
    if (year < 2005) {
      t = year - 2000;
      return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t +
        0.000651814 * t * t * t * t + 0.00002373599 * t * t * t * t * t;
    }
    if (year < 2050) {
      t = year - 2000;
      return 62.92 + 0.32217 * t + 0.005589 * t * t;
    }
    return -20 + 32 * Math.pow((year - 1820) / 100, 2) - 0.5628 * (2150 - year);
  }
  function beijingDay(jdUTC) {
    return Math.floor(jdUTC + 8 / 24 - 2440587.5);
  }
  function newMoonDay(k) {
    var T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    var jde = 2451550.09765 + 29.530588853 * k + 0.0001337 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var M = radians(2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3);
    var Mp = radians(201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4);
    var F = radians(160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4);
    var Om = radians(124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3);
    var c = -0.40720 * Math.sin(Mp) + 0.17241 * E * Math.sin(M) + 0.01608 * Math.sin(2 * Mp) +
      0.01039 * Math.sin(2 * F) + 0.00739 * E * Math.sin(Mp - M) - 0.00514 * E * Math.sin(Mp + M) +
      0.00208 * E * E * Math.sin(2 * M) - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) +
      0.00056 * E * Math.sin(2 * Mp + M) - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) +
      0.00038 * E * Math.sin(M - 2 * F) - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(Om) -
      0.00007 * Math.sin(Mp + 2 * M) + 0.00004 * Math.sin(2 * Mp - 2 * F) + 0.00004 * Math.sin(3 * M) +
      0.00003 * Math.sin(Mp + M - 2 * F) + 0.00003 * Math.sin(2 * Mp + 2 * F) -
      0.00003 * Math.sin(Mp + M + 2 * F) + 0.00003 * Math.sin(Mp - M + 2 * F) -
      0.00002 * Math.sin(Mp - M - 2 * F) - 0.00002 * Math.sin(3 * Mp + M) + 0.00002 * Math.sin(4 * Mp);
    var corrected = jde + c;
    var year = Math.floor(2000 + (corrected - 2451545.0) / 365.2422);
    return beijingDay(corrected - deltaT(year) / 86400);
  }
  function solarLongitude(jde) {
    var T = (jde - 2451545.0) / 36525, T2 = T * T;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T2;
    var M = radians(357.52911 + 35999.05029 * T - 0.0001537 * T2);
    var C = (1.914602 - 0.004817 * T - 0.000014 * T2) * Math.sin(M) +
      (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
    var omega = radians(125.04 - 1934.136 * T);
    return (L0 + C - 0.00569 - 0.00478 * Math.sin(omega) + 360) % 360;
  }
  function solarTermDay(year, target, month, day) {
    var center = Date.UTC(year, month - 1, day) / 86400000 + 2440587.5;
    var lo = center - 10, hi = center + 10;
    function diff(jd) {
      return ((((solarLongitude(jd) - target + 180) % 360) + 360) % 360) - 180;
    }
    var a = lo, b = hi, prev = diff(lo);
    for (var i = 1; i <= 200; i++) {
      var x = lo + (hi - lo) * i / 200;
      var cur = diff(x);
      if (prev <= 0 && cur >= 0) { a = x - (hi - lo) / 200; b = x; break; }
      prev = cur;
    }
    for (var n = 0; n < 60; n++) {
      var mid = (a + b) / 2;
      if (diff(mid) < 0) a = mid; else b = mid;
    }
    return beijingDay((a + b) / 2 - deltaT(year) / 86400);
  }
  function lunarFestivalDay(year, target, offset, month, day) {
    var termDay = solarTermDay(year, target, month, day);
    var k = Math.round((termDay + 2440587.5 - 8 / 24 - 2451550.09765) / 29.530588853);
    while (newMoonDay(k) > termDay) k--;
    while (newMoonDay(k + 1) <= termDay) k++;
    return newMoonDay(k) + offset;
  }
  function lunarFestivals(year) {
    if (LUNAR_CACHE[year]) return LUNAR_CACHE[year];
    var cny = lunarFestivalDay(year, 330, 0, 2, 19);
    var festivals = {
      cnyStart: cny - 1,
      cnyEnd: cny + 7,
      mid: lunarFestivalDay(year, 180, 14, 9, 23),
      qixi: lunarFestivalDay(year, 150, 6, 8, 23)
    };
    LUNAR_CACHE[year] = festivals;
    return festivals;
  }
  function easterSunday(year) {
    var a = year % 19, b = Math.floor(year / 100), c = year % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return { month: month - 1, day: day };
  }
  function isEaster(date) {
    var easter = easterSunday(date.getFullYear());
    return date.getMonth() === easter.month && date.getDate() === easter.day;
  }
  function autoRoomScene(date) {
    if (isBirthdaySeason(date)) return 'birthday';
    if (isChristmasSeason(date)) return 'christmas';
    var month = date.getMonth(), day = date.getDate();
    var dayNumber = Math.floor(Date.UTC(date.getFullYear(), month, day) / 86400000);
    var lunar = lunarFestivals(date.getFullYear());
    if (dayNumber >= lunar.cnyStart && dayNumber <= lunar.cnyEnd) return 'lunar_new_year';
    if (dayNumber === lunar.mid) return 'mid_autumn';
    if (dayNumber === lunar.qixi) return 'qixi';
    if (month === 1 && day === 14) return 'valentines';
    if (month === 9 && day === 31) return 'halloween';
    if ((month === 11 && day === 31) || (month === 0 && day === 1)) return 'new_year_eve';
    if (isEaster(date)) return 'easter';
    if (month === 11 && day === 17) return 'anniversary';
    return 'normal';
  }
  var roomScenePreference = 'auto';
  var roomSceneSelect = $('#roomSceneSelect');
  var roomSceneTrigger = $('#roomSceneTrigger');
  var roomSceneValue = $('#roomSceneValue');
  var roomSceneMenu = $('#roomSceneMenu');
  var roomSceneOptions = $$('.scene-option', roomSceneMenu);
  var roomArt = $('.room-art');

  function closeSceneMenu(refocus) {
    if (roomSceneMenu.hidden) return;
    roomSceneMenu.hidden = true;
    roomSceneSelect.classList.remove('open');
    roomSceneTrigger.setAttribute('aria-expanded', 'false');
    if (refocus) roomSceneTrigger.focus();
  }
  function openSceneMenu() {
    if (!roomSceneMenu.hidden) return;
    roomSceneMenu.hidden = false;
    roomSceneSelect.classList.add('open');
    roomSceneTrigger.setAttribute('aria-expanded', 'true');
    var selected = roomSceneOptions.find(function (option) {
      return option.dataset.value === roomScenePreference;
    }) || roomSceneOptions[0];
    if (selected) selected.focus();
  }
  function setRoomScene(pref, silent) {
    if (ROOM_SCENE_OPTIONS.indexOf(pref) < 0) pref = 'auto';
    roomScenePreference = pref;
    roomArt.src = ROOM_SCENES[pref === 'auto' ? autoRoomScene(new Date()) : pref];
    roomSceneSelect.dataset.value = pref;
    roomSceneOptions.forEach(function (option) {
      var selected = option.dataset.value === pref;
      option.setAttribute('aria-selected', String(selected));
      if (selected) roomSceneValue.textContent = option.textContent;
    });
    if (!silent) toast('房间场景：' + ROOM_SCENE_LABELS[pref]);
  }
  setRoomScene(roomScenePreference, true);

  /* ---------------- pages metadata (order must match HTML data-scene) ---------------- */
  var PAGES = [
    { type: 'hero', label: '✦', aria: '回到开场' },
    { type: 'chapter', n: 1, label: 'I', aria: '第一章 La Rivière' },
    { type: 'inter', label: '·', aria: '间奏一 Le Passage' },
    { type: 'chapter', n: 2, label: 'II', aria: '第二章 Papillon de Pluie' },
    { type: 'inter', label: '·', aria: '间奏二 L’Écran' },
    { type: 'chapter', n: 3, label: 'III', aria: '第三章 Les Songes' },
    { type: 'inter', label: '·', aria: '间奏三 Les Plis' },
    { type: 'chapter', n: 4, label: 'IV', aria: '第四章 L’Abîme' },
    { type: 'inter', label: '·', aria: '间奏四 Dernière Veille' },
    { type: 'chapter', n: 5, label: 'V', aria: '第五章 La Longue Nuit' }
  ];
  PAGES.push({ type: 'inter', label: '◐', aria: '月相 Les Phases' },
    { type: 'inter', label: '·', aria: '城市夜景 Ville Nocturne' },
    { type: 'inter', label: '·', aria: '岸灯 La Lampe du Rivage' },
    { type: 'inter', label: '·', aria: '屋顶守夜人 Le Veilleur des Toits' },
    { type: 'inter', label: '·', aria: '迟到的讯息 Le Message' },
    { type: 'inter', label: '·', aria: '记忆房间 La Chambre' });
  var ROOM = 15;
  var roomStops = [
    { name: '窗户', pages: [1, 2], hit: [.18, .18, .18, .19], foot: [.24, .50] },
    { name: '蝴蝶标本', pages: [3], hit: [.455, .12, .08, .13], foot: [.455, .50] },
    { name: '旧电视', pages: [11, 4], hit: [.629, .285, .12, .16], foot: [.63, .50] },
    { name: '功能机', pages: [14], hit: [.734, .295, .052, .145], foot: [.735, .50] },
    { name: '塔罗桌', pages: [5], hit: [.436, .373, .205, .17], foot: [.445, .50] },
    { name: '水母瓶', pages: [7], hit: [.534, .108, .075, .12], foot: [.545, .50] },
    { name: '台灯', pages: [8, 12], hit: [.262, .294, .06, .13], foot: [.275, .50] },
    { name: '黑猫', pages: [13], hit: [.138, .317, .083, .09], foot: [.20, .50] },
    { name: '门', pages: [9], hit: [.919, .783, .105, .27], foot: [.831, .815] },
    { name: '月相仪', pages: [10], hit: [.077, .55, .082, .12], foot: [.185, .60], optional: true },
    { name: '床', pages: [], hit: [.876, .40, .116, .29], foot: [.79, .62], optional: true, sleep: true }
  ];
  var sequence = [0, ROOM, 1, 2, 10, 3, 11, 4, 14, 5, 6, 7, 8, 12, 13, 9];
  var roomRoute = [];
  // Contours traced against room.png, in the same order as the furniture stops.
  var roomContours = [
    'M167 69H382V117H405V287H165Z',
    'M650 57H754V145H650Z',
    'M875 222L893 205H950L930 166L938 158L966 192L1009 157L1017 165L991 203H1034L1054 222V375H873Z',
    'M1097 263L1107 251H1128V228H1138V252L1154 264V353L1145 363H1100Z',
    'M516 259L534 247H802L824 263V399L811 409H525L513 395Z',
    'M795 48H837L858 67V138L843 151H791L776 136V68Z',
    'M386 242H417L435 272L438 295L426 307H407V327L427 338V352H375V338L391 327V307H374L361 297L363 274Z',
    'M148 341L158 323L180 308L206 302L211 275L226 281L239 277L255 269L259 300L250 319L260 343L246 355H166Z',
    'M1321 951V729Q1321 651 1408 639Q1491 638 1504 730V951Z',
    'M107 498H126V507Q155 507 169 539V556L152 572L130 584V601L144 607V619H89V607L105 601V584L83 574L66 557V540Q79 512 107 507Z',
    'M1243 253L1265 235L1287 245H1407L1429 233L1450 251V598H1238V360Z'
  ];
  var roomDecor = [
    { name: '星罐', hit: [.389, .108, .062, .105], foot: [.40, .50],
      contour: 'M569 62H622L628 76V146L616 154H578L566 144V78Z',
      detail: '玻璃罐里封着一颗不会熄灭的小星，像被谁悄悄留下来的愿望。',
      thought: '「它还记得怎么发光，只是不再照亮谁了。」' },
    { name: '月亮挂饰', hit: [.646, .092, .07, .11], foot: [.63, .50],
      contour: 'M955 54H1032V76H1022V96H1038V112H1019V133H1035V150H950V133H967V112H948V96H967V76H955Z',
      detail: '月亮与星星吊饰轻轻相碰，发出几乎听不见的声响。',
      thought: '「小时候，我总以为它们在替我数夜。」' },
    { name: '墙上星画', hit: [.026, .255, .04, .15], foot: [.17, .56],
      contour: 'M8 184H54V338H8Z',
      detail: '左墙的星图框已经褪了色，玻璃上落着薄薄一层灰。',
      thought: '「画里的星，比窗外那轮月亮还要旧。」' },
    { name: '书架', hit: [.07, .76, .12, .32], foot: [.18, .74],
      contour: 'M30 606H190V930H28Z',
      detail: '书架下层塞着旧书，书脊上的字早已模糊，只剩下折角还固执地翘着。',
      thought: '「有些句子，我已经忘了是谁念给我听的。」' },
    { name: '旧书与垂藤', hit: [.825, .135, .12, .16], foot: [.78, .50],
      contour: 'M1172 70H1388V218H1350V190H1300V155H1240V160H1172Z',
      detail: '书架顶端摆着几本旧书，一盆藤蔓安静地从书旁垂下来。',
      thought: '「它长得这么慢，是不是也在等一句没说完的话？」' }
  ];
  var CHAPTER_PAGE = { 1: 1, 2: 3, 3: 5, 4: 7, 5: 9 };
  var gates = {
    1: '先把至少一颗星拖入河中',
    2: '先分别触碰桥上的两道剪影',
    3: '先触碰雨窗上的蝴蝶',
    11: '先轻触城市画面，播放星轨',
    4: '先轻触电视屏幕',
    7: '先唤醒全部四只水母',
    14: '先按亮起的键发送讯息'
  };
  var clearedGates = new Set();
  var bridgeTouches = new Set();

  var state = {
    scene: 0,
    busy: false,
    done: {},
    moonLit: false,
    butterflyClicks: 0,
    butterflyLast: -1,
    jellyAwake: 0,
    catAwake: false,
    skyFilled: false,
    skyTimer: null
  };

  var scenes = $$('.scene').sort(function (a, b) {
    return Number(a.dataset.scene) - Number(b.dataset.scene);
  });

  /* ---------------- clear Chinese instructions (one per page) ---------------- */
  var HINTS = {
    0: '',
    1: '把三颗星拖入水中，或点亮水上的倒影',
    2: '轻触桥上的两道剪影',
    3: '轻触蝴蝶，或点亮窗角的雨滴',
    4: '轻触电视屏幕，调谐信号',
    5: '左右滑动切换梦签，轻触中央的塔罗牌翻面',
    6: '轻触图卡翻面 · 移动指针观看折光',
    7: '轻触水母，或拨动中央的洋流',
    8: '轻触相片，或触碰车窗外远处的一道光',
    9: '把最后一颗星，放回地平线',
    10: '轻触左侧点亮满月，轻触右侧放大月面',
    11: '轻触画面任意处，看灯火拉出星轨',
    12: '轻触岸灯，或拨动海面的潮纹',
    13: '轻触黑猫的剪影，或点亮月牙',
    14: '按亮起的键，用联想输入写下讯息'
  };

  /* =========================================================
     AUDIO — synthesized SFX + BGM (Late Nights In Osaka, CC BY 4.0)
     ========================================================= */
  var AudioFX = (function () {
    var ac = null, master = null, on = false, drone = null, noteTimer = null;
    var scale = [587.33, 698.46, 880.0, 1046.5, 1174.66, 1318.51, 1396.91];

    function ensure() {
      if (!ac) {
        var Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return false;
        ac = new Ctor();
        master = ac.createGain();
        master.gain.value = 0.0001;
        master.connect(ac.destination);
      }
      if (ac.state === 'suspended') { ac.resume().catch(function () {}); }
      return true;
    }

    function tone(freq, dur, type, vol, when, slideTo) {
      if (!on || !ac) return;
      var t0 = ac.currentTime + (when || 0);
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.08), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.06);
    }

    function noise(dur, vol, cutoff) {
      if (!on || !ac) return;
      var len = Math.max(1, Math.floor(ac.sampleRate * dur));
      var buf = ac.createBuffer(1, len, ac.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
      var src = ac.createBufferSource();
      src.buffer = buf;
      var f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cutoff || 900;
      var g = ac.createGain();
      g.gain.value = vol || 0.06;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
    }

    function startDrone() {
      if (!ac || drone) return;
      var g = ac.createGain();
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.012, ac.currentTime + 1.8);
      var f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 280;
      f.Q.value = 0.6;
      var oscs = [73.42, 110.0, 146.83].map(function (fr, i) {
        var o = ac.createOscillator();
        o.type = 'sine';
        o.frequency.value = fr + (i - 1) * 0.35;
        o.connect(f);
        o.start();
        return o;
      });
      f.connect(g);
      g.connect(master);
      drone = { oscs: oscs, g: g };
    }

    function stopDrone() {
      if (!drone || !ac) return;
      var d = drone;
      drone = null;
      try { d.g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.4); } catch (e) {}
      d.oscs.forEach(function (o) { try { o.stop(ac.currentTime + 0.5); } catch (e) {} });
    }

    function startMusicBox() {
      if (noteTimer) { clearInterval(noteTimer); noteTimer = null; }
      if (!on) return;
      noteTimer = setInterval(function () {
        if (!on || document.hidden || !ac) return;
        var f = scale[Math.floor(Math.random() * scale.length)];
        tone(f, 2.4, 'sine', 0.018);
        tone(f * 2, 1.2, 'triangle', 0.005, 0.02);
      }, 6400);
    }

    return {
      isOn: function () { return on; },
      set: function (v) {
        on = !!v;
        if (!ensure()) return;
        var t = ac.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(on ? 0.85 : 0.0001, t, 0.12);
        if (on) { startDrone(); startMusicBox(); }
        else {
          stopDrone();
          if (noteTimer) { clearInterval(noteTimer); noteTimer = null; }
        }
      },
      chime: function () { tone(880, 1.5, 'sine', 0.06); tone(1320, 1.1, 'sine', 0.03, 0.05); },
      bell: function () { tone(660, 1.6, 'triangle', 0.055); tone(990, 1.2, 'sine', 0.033, 0.06); tone(1320, 1.6, 'sine', 0.022, 0.12); },
      tick: function () { tone(1568, 0.35, 'sine', 0.036); },
      open: function () { tone(293.66, 1.6, 'sine', 0.055); tone(440, 1.8, 'sine', 0.046, 0.08); tone(587.33, 2.0, 'sine', 0.038, 0.16); noise(1.4, 0.036, 620); },
      splash: function () { noise(0.45, 0.055, 720); tone(240, 0.35, 'sine', 0.04, 0, 130); },
      bubble: function () { tone(380 + Math.random() * 180, 0.18, 'sine', 0.038, 0, 760 + Math.random() * 300); },
      pluck: function () { tone(523.25, 1.2, 'triangle', 0.045); tone(1046.5, 0.9, 'sine', 0.022, 0.03); },
      staticNoise: function () { noise(0.26, 0.045, 1800); tone(120, 0.2, 'sawtooth', 0.014, 0, 86); }
    };
  })();

  /* BGM element control */
  var bgmEl = document.getElementById('bgm');
  var bgmFadeTimer = 0;
  var bgmLevel = 0;
  var bgmRequest = 0;
  var bgmRetry = false;
  var soundPreference = savedData && typeof savedData.sound === 'boolean' ? savedData.sound : true;
  if (!savedData) {
    try { soundPreference = sessionStorage.getItem('lethe.sound') !== 'off'; } catch (e) {}
  }
  bgmEl.volume = 0;
  function paintBgmVolume() {
    var end = bgmEl.duration - bgmEl.currentTime;
    var edge = Math.max(0, Math.min(1, bgmEl.currentTime / 1.1, Number.isFinite(end) ? end / 1.5 : 1));
    bgmEl.volume = bgmLevel * edge * edge * (3 - 2 * edge);
  }
  bgmEl.addEventListener('timeupdate', paintBgmVolume);
  function fadeBgmTo(target, ms, done) {
    if (!bgmEl) { if (done) done(); return; }
    clearInterval(bgmFadeTimer);
    var start = bgmLevel;
    var t0 = performance.now();
    bgmFadeTimer = setInterval(function () {
      var k = Math.min(1, (performance.now() - t0) / ms);
      bgmLevel = start + (target - start) * k * k * (3 - 2 * k);
      paintBgmVolume();
      if (k >= 1) {
        clearInterval(bgmFadeTimer);
        if (done) done();
      }
    }, 40);
  }
  function startBgm() {
    if (document.hidden) return;
    var request = ++bgmRequest;
    bgmRetry = false;
    clearInterval(bgmFadeTimer);
    try {
      paintBgmVolume();
      var p = bgmEl.play();
      Promise.resolve(p).then(function () {
        if (request === bgmRequest && AudioFX.isOn() && !document.hidden && !bgmEl.paused) fadeBgmTo(0.38, 2400);
      }).catch(function () {
        if (request === bgmRequest && AudioFX.isOn() && !document.hidden) {
          bgmRetry = true;
          toast('音乐未能播放，请再点一次声音按钮');
        }
      });
    } catch (e) {}
  }
  function stopBgm() {
    ++bgmRequest;
    bgmRetry = false;
    fadeBgmTo(0, 1350, function () {
      try { bgmEl.pause(); } catch (e) {}
    });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      ++bgmRequest;
      clearInterval(bgmFadeTimer);
      bgmEl.pause();
      bgmLevel = 0;
      paintBgmVolume();
    } else if (AudioFX.isOn()) {
      startBgm();
    }
  });

  /* =========================================================
     CANVAS FX: dust, ripples, rain, bubbles, sparks, shooting stars
     with a separate trail layer for ghosting / bloom
     ========================================================= */
  var FX = (function () {
    var canvas = $('#fx');
    var ctx = canvas.getContext('2d');
    var trail = document.createElement('canvas');
    var tctx = trail.getContext('2d');
    var W = 0, H = 0, DPR = 1, sprite = null;
    var dust = [], ripples = [], bubbles = [], sparks = [], shoots = [], rain = [];
    var sceneNow = 0, rainAlpha = 0, last = 0;
    var rafId = 0, trailHold = 0, trailDirty = false, frameInterval = 16;

    function makeSprite() {
      var c = document.createElement('canvas');
      c.width = c.height = 48;
      var g = c.getContext('2d');
      var grd = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      grd.addColorStop(0, 'rgba(240,248,255,1)');
      grd.addColorStop(0.22, 'rgba(175,208,255,0.92)');
      grd.addColorStop(0.55, 'rgba(84,142,255,0.34)');
      grd.addColorStop(1, 'rgba(40,90,220,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 48, 48);
      return c;
    }

    function seedDust() {
      var n = reduced ? 10 : (W < 720 ? 18 : 40);
      dust = [];
      for (var i = 0; i < n; i++) {
        dust.push({
          x: Math.random() * W, y: Math.random() * H,
          s: 0.6 + Math.random() * 1.9, sp: 5 + Math.random() * 13,
          ph: Math.random() * 6.28, drift: (Math.random() - 0.5) * 10,
          a: 0.16 + Math.random() * 0.45
        });
      }
    }

    function seedRain() {
      rain = [];
      var count = W < 720 ? 36 : 64;
      for (var i = 0; i < count; i++) {
        rain.push({
          x: Math.random() * W, y: Math.random() * H,
          len: 10 + Math.random() * 18, v: 620 + Math.random() * 420,
          a: 0.10 + Math.random() * 0.22
        });
      }
    }

    function resize() {
      W = STAGE_W;
      H = STAGE_H;
      DPR = Math.min((window.devicePixelRatio || 1) * stageScale, 2.5);
      frameInterval = (touchDevice || reduced) ? 32 : 16;
      var cw = Math.round(W * DPR), ch = Math.round(H * DPR);
      canvas.width = cw; canvas.height = ch;
      /* trail layer stays at 1x CSS resolution: cheaper to fade/composite, softer ghost */
      trail.width = Math.round(W); trail.height = Math.round(H);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      seedDust();
      seedRain();
    }

    function addRipple(x, y, o) {
      o = o || {};
      ripples.push({
        x: x, y: y, age: -(o.delay || 0), dur: o.dur || 1.8,
        max: o.max || Math.min(W * 0.24, 220), w: o.w || 1.8
      });
    }

    function bubblesAt(x, y, n) {
      n = n || 6;
      for (var i = 0; i < n; i++) {
        bubbles.push({
          x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 14,
          r: 2 + Math.random() * 6, vy: -(30 + Math.random() * 70),
          ph: Math.random() * 6.28, age: 0, life: 1.2 + Math.random() * 1.4
        });
      }
    }

    function burst(x, y, n) {
      n = Math.min(reduced ? 4 : 13, Math.ceil((n || 14) * .6));
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2;
        var sp = 9 + Math.random() * 27;
        var offset = Math.random() * 15;
        sparks.push({
          x: x + Math.cos(a) * offset, y: y + Math.sin(a) * offset,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 5, soft: true,
          age: -Math.random() * .38, life: 1.2 + Math.random() * .9, size: 1.3 + Math.random() * 2.4
        });
      }
    }

    function sparkAt(x, y) {
      sparks.push({
        x: x, y: y, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 26 - 12,
        age: 0, life: 0.4 + Math.random() * 0.5, size: 1.4 + Math.random() * 2.6
      });
    }

    function shoot() {
      var fromLeft = Math.random() < 0.5;
      var x = fromLeft ? Math.random() * W * 0.3 : W - Math.random() * W * 0.3;
      var y = Math.random() * H * 0.35;
      shoots.push({
        x: x, y: y,
        vx: (fromLeft ? 1 : -1) * (420 + Math.random() * 240),
        vy: 130 + Math.random() * 120, age: 0, life: 1.1
      });
    }

    function frame(ts) {
      if (!last) last = ts;
      var elapsed = ts - last;
      if (elapsed < frameInterval) { rafId = requestAnimationFrame(frame); return; }
      var dt = Math.min(elapsed / 1000, 0.05);
      last = ts;
      var t = ts / 1000;
      ctx.clearRect(0, 0, W, H);

      if (!document.hidden) {
        var i, p;

        /* the trail layer only runs while sparks / shooting stars are alive */
        if (shoots.length || sparks.some(function (spark) { return !spark.soft; })) trailHold = 44;
        else if (trailHold > 0) trailHold--;
        var trailOn = trailHold > 0;
        if (trailOn) {
          tctx.setTransform(1, 0, 0, 1, 0, 0);
          tctx.globalCompositeOperation = 'destination-out';
          tctx.fillStyle = 'rgba(0,0,0,' + (reduced ? 0.6 : 0.14) + ')';
          tctx.fillRect(0, 0, trail.width, trail.height);
          tctx.globalCompositeOperation = 'lighter';
          trailDirty = true;
        } else if (trailDirty) {
          tctx.setTransform(1, 0, 0, 1, 0, 0);
          tctx.clearRect(0, 0, trail.width, trail.height);
          trailDirty = false;
        }

        /* dust — crisp core on main canvas; soft echo only while trail layer is active */
        for (i = 0; i < dust.length; i++) {
          p = dust[i];
          p.y -= p.sp * dt;
          p.x += (p.drift + Math.sin(t * 0.5 + p.ph) * 6) * dt;
          if (p.y < -18) { p.y = H + 18; p.x = Math.random() * W; }
          if (p.x < -18) p.x = W + 18; else if (p.x > W + 18) p.x = -18;
          var da = p.a * (0.62 + 0.38 * Math.sin(t * 0.9 + p.ph));
          ctx.globalAlpha = da * 0.85;
          var csz = p.s * 3.4;
          ctx.drawImage(sprite, p.x - csz / 2, p.y - csz / 2, csz, csz);
          if (trailOn) {
            var sz = p.s * 7;
            tctx.globalAlpha = da;
            tctx.drawImage(sprite, p.x - sz / 2, p.y - sz / 2, sz, sz);
          }
        }
        ctx.globalAlpha = 1;

        /* rain on chapter II (page 3) */
        rainAlpha += (((sceneNow === 3) ? 1 : 0) - rainAlpha) * Math.min(1, dt * 3);
        if (rainAlpha > 0.01 && !reduced) {
          var rainSlope = 0.26;
          ctx.lineWidth = 1.1;
          ctx.strokeStyle = 'rgba(180,212,255,1)';
          for (i = 0; i < rain.length; i++) {
            var d = rain[i];
            d.y += d.v * dt;
            d.x -= d.v * rainSlope * dt;
            if (d.y > H + 20) { d.y = -20; d.x = Math.random() * (W + 160); }
            if (d.x < -30) d.x = W + 20;
            ctx.globalAlpha = d.a * rainAlpha;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + d.len * rainSlope, d.y - d.len);
            ctx.stroke();
            ctx.globalAlpha = d.a * rainAlpha * 0.35;
            ctx.beginPath();
            ctx.moveTo(d.x + 3, d.y);
            ctx.lineTo(d.x + d.len * rainSlope + 3, d.y - d.len);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }

        /* ripples */
        for (i = ripples.length - 1; i >= 0; i--) {
          var r = ripples[i];
          r.age += dt;
          if (r.age < 0) continue;
          var rp = r.age / r.dur;
          if (rp >= 1) { ripples.splice(i, 1); continue; }
          var rad = r.max * (1 - Math.pow(1 - rp, 2.2));
          var al = Math.pow(1 - rp, 1.6);
          ctx.strokeStyle = 'rgba(178,210,255,1)';
          ctx.lineWidth = r.w + 2.5;
          ctx.globalAlpha = al * 0.22;
          ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = r.w;
          ctx.globalAlpha = al * 0.85;
          ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = al * 0.34;
          ctx.beginPath(); ctx.ellipse(r.x, r.y, rad * 0.6, rad * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;

        /* bubbles */
        for (i = bubbles.length - 1; i >= 0; i--) {
          var b = bubbles[i];
          b.age += dt;
          if (b.age >= b.life) { bubbles.splice(i, 1); continue; }
          b.y += b.vy * dt;
          b.x += Math.sin(b.age * 4 + b.ph) * 14 * dt;
          var bk = b.age / b.life;
          var ba = Math.min(1, bk * 5) * Math.pow(1 - bk, 0.7);
          ctx.globalAlpha = ba * 0.28;
          var bgs = b.r * 6;
          ctx.drawImage(sprite, b.x - bgs / 2, b.y - bgs / 2, bgs, bgs);
          ctx.globalAlpha = ba * 0.8;
          ctx.strokeStyle = 'rgba(190,220,255,1)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = ba * 0.9;
          ctx.fillStyle = 'rgba(235,245,255,0.9)';
          ctx.beginPath(); ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, Math.max(0.6, b.r * 0.2), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        /* sparks + shooting stars → trail layer */
        for (i = sparks.length - 1; i >= 0; i--) {
          var s = sparks[i];
          s.age += dt;
          if (s.age < 0) continue;
          if (s.age >= s.life) { sparks.splice(i, 1); continue; }
          if (s.soft) {
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            var glow = Math.sin(Math.PI * s.age / s.life);
            var diameter = s.size * 5;
            ctx.globalAlpha = .34 * glow;
            ctx.drawImage(sprite, s.x - diameter / 2, s.y - diameter / 2, diameter, diameter);
            continue;
          }
          s.vx *= (1 - 1.8 * dt);
          s.vy = s.vy * (1 - 1.8 * dt) + 18 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          var sk = s.age / s.life;
          var sa = Math.pow(1 - sk, 1.2);
          var ssz = s.size * 5 * (1 - sk * 0.4);
          tctx.globalAlpha = sa;
          tctx.drawImage(sprite, s.x - ssz / 2, s.y - ssz / 2, ssz, ssz);
          ctx.globalAlpha = sa * 0.95;
          ctx.drawImage(sprite, s.x - ssz * 0.32, s.y - ssz * 0.32, ssz * 0.64, ssz * 0.64);
        }
        for (i = shoots.length - 1; i >= 0; i--) {
          var sh = shoots[i];
          sh.age += dt;
          if (sh.age >= sh.life) { shoots.splice(i, 1); continue; }
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          var hk = sh.age / sh.life;
          var ha = Math.sin(Math.PI * Math.min(1, hk)) * 0.9;
          var tail = 0.11;
          tctx.globalAlpha = ha * 0.9;
          tctx.lineWidth = 4;
          tctx.strokeStyle = 'rgba(120,170,255,1)';
          tctx.beginPath(); tctx.moveTo(sh.x, sh.y); tctx.lineTo(sh.x - sh.vx * tail, sh.y - sh.vy * tail); tctx.stroke();
          ctx.globalAlpha = ha * 0.35;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(120,170,255,1)';
          ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.x - sh.vx * tail, sh.y - sh.vy * tail); ctx.stroke();
          ctx.globalAlpha = ha;
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = 'rgba(235,245,255,1)';
          ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.x - sh.vx * tail, sh.y - sh.vy * tail); ctx.stroke();
          var hsz = 19;
          ctx.drawImage(sprite, sh.x - hsz / 2, sh.y - hsz / 2, hsz, hsz);
          tctx.globalAlpha = ha;
          tctx.drawImage(sprite, sh.x - hsz / 2, sh.y - hsz / 2, hsz, hsz);
        }
        ctx.globalAlpha = 1;
        tctx.globalAlpha = 1;
        tctx.globalCompositeOperation = 'source-over';

        /* composite ghost trails on top with additive bloom (upscaled from 1x layer) */
        if (trailOn) {
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.85;
          ctx.drawImage(trail, 0, 0, canvas.width, canvas.height);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    }

    sprite = makeSprite();
    resize();
    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 120);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!rafId) {
        last = 0;
        rafId = requestAnimationFrame(frame);
      }
    });
    rafId = requestAnimationFrame(frame);

    return {
      resize: resize,
      ripple: function (x, y, o) { var p = toStagePoint(x, y); addRipple(p.x, p.y, o); },
      bubblesAt: function (x, y, n) { var p = toStagePoint(x, y); bubblesAt(p.x, p.y, n); },
      burst: function (x, y, n) { var p = toStagePoint(x, y); burst(p.x, p.y, n); },
      sparkAt: function (x, y) { var p = toStagePoint(x, y); sparkAt(p.x, p.y); },
      shoot: shoot,
      setScene: function (n) { sceneNow = n; }
    };
  })();

  /* =========================================================
     MINI UI HELPERS
     ========================================================= */
  var toastEl = $('#toast');
  var toastTimer = 0;
  function toast(msg, dur) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, dur || 1900);
  }

  var quoteTimers = new WeakMap();
  function showQuote(el, text, dur) {
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    var prev = quoteTimers.get(el);
    if (prev) clearTimeout(prev);
    quoteTimers.set(el, setTimeout(function () { el.classList.remove('show'); }, dur || 4200));
  }

  /* Map image fractions to the uncropped photograph, independent of scene transitions. */
  function photoGeom(natW, natH, posX, posY) {
    var r = { left: 0, top: 0, width: STAGE_W, height: STAGE_H };
    var s = Math.min(r.width / natW, r.height / natH);
    var dw = natW * s, dh = natH * s;
    var ox = r.left - (dw - r.width) * posX;
    var oy = r.top - (dh - r.height) * posY;
    return {
      r: r, s: s, dw: dw, dh: dh, ox: ox, oy: oy,
      pt: function (fx, fy) { return { x: ox + fx * dw, y: oy + fy * dh }; }
    };
  }

  /* =========================================================
     PAGER / NAVIGATION
     ========================================================= */
  var pager = $('#pager');
  var hintEl = $('#hint');
  var arrowPrev = $('#arrowPrev');
  var arrowNext = $('#arrowNext');
  var roomReturn = $('#roomReturn');
  var pageReady = new Set();

  var pagerBtns = [];
  var sceneIndex = $('#sceneIndex');
  sequence.forEach(function (idx) {
    var pg = PAGES[idx];
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = pg.aria;
    b.dataset.go = String(idx);
    b.setAttribute('aria-label', pg.aria);
    if (pg.type === 'inter') b.className = 'inter';
    if (pg.type === 'hero') b.className = 'inter';
    b.addEventListener('click', function () {
      sceneIndex.open = false;
      sceneIndex.querySelector('summary').focus();
      var stop = roomStops.find(function (item) { return !item.optional && item.pages.includes(idx); });
      goTo(idx, stop ? stop.pages : []);
    });
    pager.appendChild(b);
    pagerBtns[idx] = b;
  });

  var utilityMenu = $('.utility-menu');
  [utilityMenu, sceneIndex].forEach(function (menu) {
    menu.addEventListener('toggle', function () {
      if (!menu.open) {
        if (menu === utilityMenu) closeSceneMenu(false);
        return;
      }
      if (menu === utilityMenu) sceneIndex.open = false;
      else utilityMenu.open = false;
    });
  });
  document.addEventListener('pointerdown', function (event) {
    if (utilityMenu.open && !utilityMenu.contains(event.target)) utilityMenu.open = false;
    if (sceneIndex.open && !sceneIndex.contains(event.target)) sceneIndex.open = false;
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var menu = utilityMenu.open ? utilityMenu : (sceneIndex.open ? sceneIndex : null);
    if (!menu) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });

  function blockingGate(target) {
    return roomRoute.includes(target) && roomRoute.indexOf(target) > roomRoute.indexOf(state.scene) &&
      gates[state.scene] && !clearedGates.has(state.scene);
  }

  function clearGate(idx) {
    if (state.scene !== idx || clearedGates.has(idx)) return;
    clearedGates.add(idx);
    updateChrome();
    saveState();
  }

  function signalPageReady() {
    if (pageReady.has(state.scene)) return;
    pageReady.add(state.scene);
    updateChrome();
  }

  function markDone(n) {
    var pageIdx = CHAPTER_PAGE[n];
    if (!pageIdx || state.done[pageIdx]) return;
    state.done[pageIdx] = true;
    if (state.scene === pageIdx) signalPageReady();
    var b = pagerBtns[pageIdx];
    if (b) b.classList.add('done');
    saveState();
    toast('已收集一段记忆 ✦');
    AudioFX.chime();
  }

  function updateChrome() {
    document.body.dataset.scene = String(state.scene);
    pagerBtns.forEach(function (b, idx) {
      b.classList.toggle('active', state.scene === idx);
      if (state.scene === idx) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    var step = roomRoute.indexOf(state.scene);
    arrowPrev.disabled = step <= 0;
    arrowNext.disabled = state.scene !== 0 && (step < 0 || step >= roomRoute.length - 1);
    arrowNext.setAttribute('aria-disabled', String(!!blockingGate(roomRoute[step + 1])));
    roomReturn.hidden = state.scene === 0 || state.scene === ROOM;
    var ready = clearedGates.has(state.scene) || pageReady.has(state.scene);
    arrowNext.classList.toggle('page-ready', ready && !arrowNext.disabled && !blockingGate(roomRoute[step + 1]));
    roomReturn.classList.toggle('page-ready', ready && arrowNext.disabled && !roomReturn.hidden);

    var h = (!clearedGates.has(state.scene) && gates[state.scene]) || HINTS[state.scene] || '';
    if (hintEl.dataset.text !== h) {
      hintEl.dataset.text = h;
      hintEl.style.opacity = '0';
      setTimeout(function () {
        hintEl.textContent = h;
        hintEl.style.opacity = '';
      }, 170);
    }
  }

  function onEnter(n) {
    if (n === ROOM) {
      hideRoomDetail();
      updateRoomGuide();
      paintCharacter(roomAction ? roomAction.frame : 0);
      resumeYuki();
    } else if (n !== 0) {
      var firstVisit = !roomVisited.has(n);
      roomVisited.add(n);
      if (firstVisit) saveState();
    }
    if (n === 1 || n === 9) {
      $$('.draggable', scenes[n]).forEach(function (star, index) {
        if (!star.classList.contains('sinking') && star.style.opacity !== '0') fadeInStar(star, index * 170);
      });
    }
    if (n === 3) layoutScene2();
    if (n === 5) layoutCards();
    if (n === 9) {
      layoutScene5();
      if (!reduced && !state.skyFilled && !s5Guide.dataset.played) {
        s5Guide.dataset.played = 'true';
        s5Guide.classList.add('playing');
      }
    }
  }

  function fadeInStar(star, delay) {
    if (reduced || !star.animate) return;
    if (star.arrival) star.arrival.cancel();
    star.arrival = star.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: delay || 0, duration: 1150, easing: 'ease-in-out', fill: 'backwards'
    });
  }

  function goTo(n, route) {
    if (document.body.classList.contains('is-loading') || state.busy || n === state.scene || !scenes[n]) return;
    if (!route && blockingGate(n)) {
      toast(gates[state.scene] + '，再继续');
      return;
    }
    if (route) roomRoute = route;
    arrowNext.classList.remove('page-ready');
    roomReturn.classList.remove('page-ready');
    var from = scenes[state.scene];
    var to = scenes[n];
    if (state.scene === 9) s5Guide.classList.remove('playing');
    if (state.scene === 11) from.classList.remove('exposing');
    if (state.scene === 3) clearFlutter();
    if (state.scene === ROOM) {
      stopRoomWalk();
      pauseYuki();
      hideRoomDetail();
      resetRoomSleep();
      clearTimeout(roomNoteTimer);
      roomNoteTimer = 0;
      roomProgressWrap.hidden = true;
      setRoomInfo(false);
    }

    state.busy = true;
    state.scene = n;

    if (!reduced && from && to && from.animate) {
      // Keep a fully opaque backing page until the incoming page has finished fading.
      from.classList.remove('active');
      from.inert = true;
      from.style.visibility = 'visible';
      from.style.opacity = '1';
      from.style.zIndex = '2';
      to.classList.add('active');
      to.style.zIndex = '3';
      var animTo = to.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: touchDevice || STAGE_W < 720 ? 280 : 360,
        easing: 'ease-out', fill: 'both'
      });
      animTo.finished.catch(function () {}).then(function () {
        from.style.visibility = from.style.opacity = from.style.zIndex = '';
        from.inert = false;
        to.style.zIndex = '';
        animTo.cancel();
        state.busy = false;
      });
    } else {
      if (from) from.classList.remove('active');
      if (to) to.classList.add('active');
      state.busy = false;
    }

    FX.setScene(n);
    updateChrome();
    onEnter(n);
  }

  function stepScene(dir) {
    if (state.scene === 0 && dir > 0) { enterFromHero(); return; }
    var position = roomRoute.indexOf(state.scene);
    if (position >= 0) goTo(roomRoute[position + dir]);
  }
  arrowPrev.addEventListener('click', function () { stepScene(-1); });
  arrowNext.addEventListener('click', function () { stepScene(1); });
  roomReturn.addEventListener('click', function () { goTo(ROOM, []); });

  /* =========================================================
     HERO (page 0)
     ========================================================= */
  var heroEnter = $('#heroEnter');
  var heroRestart = $('#heroRestart');
  var heroHint = $('.hero-hint');
  var restartArmed = 0;

  function hasSavedProgress(s) {
    if (!s) return false;
    var lists = ['done', 'clearedGates', 'visited', 'flavor', 'bridge', 'tarotSeen'];
    return lists.some(function (key) { return Array.isArray(s[key]) && s[key].length > 0; }) ||
      !!s.bedSeen || !!s.noteDropped || !!s.noteSeen || !!s.cardFlipped;
  }

  function disarmRestart() {
    clearTimeout(restartArmed);
    restartArmed = 0;
    heroRestart.textContent = '重新开始';
  }

  function updateHeroSaveUI() {
    var has = hasSavedProgress(savedData);
    heroEnter.innerHTML = has ? '继续旅程 <i>✦</i>' : '进入梦境 <i>✦</i>';
    heroRestart.hidden = !has;
    heroHint.textContent = has ? '轻触，继续上次的梦' : '轻触，开始漫游';
    if (!has) disarmRestart();
  }

  heroRestart.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!restartArmed) {
      restartArmed = setTimeout(disarmRestart, 3000);
      heroRestart.textContent = '再点一次确认重新开始';
      return;
    }
    disarmRestart();
    var prefs = {
      version: 1,
      sound: soundPreference,
      crt: document.body.classList.contains('crt')
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(prefs)); } catch (err) {}
    location.reload();
  });

  function enterFromHero() {
    if (document.body.classList.contains('is-loading') || state.busy || state.scene !== 0) return;
    if (soundPreference) {
      if (!AudioFX.isOn()) setSound(true, true);
      else if (bgmEl.paused) startBgm();
    }
    AudioFX.open();
    var r = heroEnter.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, 26);
    goTo(ROOM, []);
  }
  heroEnter.addEventListener('click', function (e) {
    e.stopPropagation();
    enterFromHero();
  });
  scenes[0].addEventListener('click', function (e) {
    if (e.target.closest('button, a')) return;
    enterFromHero();
  });

  /* =========================================================
     TOOLS: sound / CRT / room scene
     ========================================================= */
  var btnSound = $('#btnSound');
  var btnCrt = $('#btnCrt');

  function setSound(next, silent) {
    try { AudioFX.set(next); } catch (e) { /* Background music can play without synthesized effects. */ }
    soundPreference = next;
    try { sessionStorage.setItem('lethe.sound', next ? 'on' : 'off'); } catch (e) {}
    saveState();
    btnSound.classList.toggle('on', next);
    btnSound.setAttribute('aria-pressed', String(next));
    btnSound.querySelector('.tool-glyph').textContent = next ? '♫' : '♪';
    if (next) {
      startBgm();
      if (!silent) toast('声音与音乐已开启');
      AudioFX.chime();
    } else {
      stopBgm();
      if (!silent) toast('声音已关闭');
    }
  }

  btnSound.addEventListener('click', function () {
    setSound(bgmRetry || !AudioFX.isOn(), false);
  });

  btnCrt.addEventListener('click', function () {
    var on = document.body.classList.toggle('crt');
    btnCrt.classList.toggle('on', on);
    btnCrt.setAttribute('aria-pressed', String(on));
    saveState();
    toast(on ? 'CRT 滤镜已开启' : 'CRT 滤镜已关闭');
  });

  roomSceneTrigger.addEventListener('click', function () {
    if (roomSceneMenu.hidden) openSceneMenu();
    else closeSceneMenu(false);
  });
  roomSceneTrigger.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openSceneMenu();
    } else if (event.key === 'Escape' && !roomSceneMenu.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closeSceneMenu(true);
    }
  });
  roomSceneMenu.addEventListener('click', function (event) {
    var option = event.target.closest('.scene-option');
    if (!option) return;
    setRoomScene(option.dataset.value, false);
    closeSceneMenu(true);
  });
  roomSceneMenu.addEventListener('keydown', function (event) {
    var index = roomSceneOptions.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeSceneMenu(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      var step = event.key === 'ArrowDown' ? 1 : -1;
      roomSceneOptions[(index + step + roomSceneOptions.length) % roomSceneOptions.length].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      roomSceneOptions[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      roomSceneOptions[roomSceneOptions.length - 1].focus();
    } else if (event.key === 'Tab') {
      closeSceneMenu(false);
    }
  });

  /* =========================================================
     SHARED: draggable star
     ========================================================= */
  function bindStarDrag(el, scene, opts) {
    var drag = null;

    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      var r = el.getBoundingClientRect();
      drag = {
        id: e.pointerId,
        ox: e.clientX - (r.left + r.width / 2),
        oy: e.clientY - (r.top + r.height / 2),
        startLeft: el.style.left,
        startTop: el.style.top
      };
      el.classList.add('dragging');
    });

    el.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      e.preventDefault();
      var sr = scene.getBoundingClientRect();
      var s = sr.width / STAGE_W || 1;
      var sw = sr.width / s, sh = sr.height / s;
      var w = el.offsetWidth / 2;
      var h = el.offsetHeight / 2;
      var x = (e.clientX - drag.ox - sr.left) / s;
      var y = (e.clientY - drag.oy - sr.top) / s;
      x = Math.max(w * 0.4, Math.min(sw - w * 0.4, x));
      y = Math.max(h * 0.4, Math.min(sh - h * 0.4, y));
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      if (Math.random() < 0.3) FX.sparkAt(e.clientX, e.clientY);
    });

    function endDrag(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      var finished = drag;
      drag = null;
      el.classList.remove('dragging');
      if (cancelled) {
        el.style.left = finished.startLeft;
        el.style.top = finished.startTop;
        return;
      }
      var r = el.getBoundingClientRect();
      var sr = scene.getBoundingClientRect();
      var rel = {
        x: ((r.left + r.width / 2) - sr.left) / sr.width,
        y: ((r.top + r.height / 2) - sr.top) / sr.height
      };
      if (opts && opts.onDrop) opts.onDrop(rel, r.left + r.width / 2, r.top + r.height / 2, el);
    }
    el.addEventListener('pointerup', function (e) { endDrag(e, false); });
    el.addEventListener('pointercancel', function (e) { endDrag(e, true); });

    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      if (drag || !opts || !opts.onDrop) return;
      e.preventDefault();
      e.stopPropagation();
      var sr = scene.getBoundingClientRect();
      var point = opts.keyboardDrop ? opts.keyboardDrop() : {
        x: sr.left + sr.width * 0.5,
        y: sr.top + sr.height * 0.74
      };
      var rel = {
        x: (point.x - sr.left) / sr.width,
        y: (point.y - sr.top) / sr.height
      };
      opts.onDrop(rel, point.x, point.y, el);
    });
  }

  /* tap on background (ignores interactive controls) */
  function addTap(scene, handler) {
    scene.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('button, a, .card, .s3-deck')) return;
      handler(e.clientX, e.clientY);
    });
  }

  /* =========================================================
     CHAPTER I · LA RIVIÈRE (page 1)
     ========================================================= */
  var s1Moon = $('#s1Moon');
  var s1Quote = $('#s1Quote');

  s1Moon.addEventListener('click', function () {
    state.moonLit = !state.moonLit;
    s1Moon.classList.toggle('lit', state.moonLit);
    s1Moon.setAttribute('aria-pressed', String(state.moonLit));
    AudioFX.bell();
    var r = s1Moon.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, state.moonLit ? 18 : 12);
    showQuote($('#lunarQuote'), state.moonLit
      ? '「光回来了，圆满的那一面也有旧痕。」'
      : '「月光落回暗处，轮廓仍在。」', 4800);
  });

  $$('.s1-star', scenes[1]).forEach(function (star) {
    bindStarDrag(star, scenes[1], {
    onDrop: function (rel, cx, cy) {
      if (rel.y > 0.5) {
        if (star.arrival) star.arrival.cancel();
        star.classList.add('sinking');
        AudioFX.splash();
        riverRipple(cx, cy, true);
        FX.burst(cx, cy, 18);
        showQuote(s1Quote, '「星沉入河中，像一封终于拆开的信。」', 4800);
        clearGate(1);
        markDone(1);
        setTimeout(function () {
          star.style.left = '';
          star.style.top = '';
          star.classList.remove('sinking');
          fadeInStar(star);
        }, 1150);
      }
    }
    });
  });

  function riverRipple(x, y, strong) {
    var span = Math.min(STAGE_W, STAGE_H);
    var radius = Math.min(span * (strong ? 0.46 : 0.38), strong ? 370 : 310);
    FX.ripple(x, y, { max: radius, dur: 2.6 });
    FX.ripple(x, y, { max: radius * 0.68, dur: 2.1, delay: 0.18, w: 1.2 });
  }

  addTap(scenes[1], function (x, y) {
    riverRipple(x, y, false);
    AudioFX.splash();
  });

  /* =========================================================
     INTERLUDE I · LE PASSAGE (page 2)
     ========================================================= */
  var i1Moon = $('#i1Moon');

  i1Moon.addEventListener('click', function () {
    var zoomed = i1Moon.classList.toggle('zoomed');
    i1Moon.setAttribute('aria-pressed', String(zoomed));
    AudioFX.bell();
    var r = i1Moon.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, 18);
    showQuote($('#lunarQuote'), zoomed ? '「明暗之间，连寂静也有纹路。」' : '「远看时，它只是夜里的一点白。」', 4800);
  });

  /* =========================================================
     CHAPTER II · PAPILLON DE PLUIE (page 3)
     ========================================================= */
  var s2Moth = $('#s2Moth');
  var s2Photo = $('.bg img', scenes[3]);
  var s2Quote = $('#s2Quote');
  var flutterUntil = 0;
  var flutterCleanup = 0;
  var flutterLimit = touchDevice || STAGE_W < 720 ? 12 : 24;
  var S2_QUOTES = [
    '「雨敲着窗，蝶翼的蓝像从彩绘玻璃上落下来的一片。」',
    '「蝴蝶飞走了，窗上还留着一对幽蓝的翅膀。」',
    '「雨停之前，我把信封压在窗台上。」',
    '「窗后早已无人，蝴蝶仍朝着那一点光飞去。」',
    '「雨水沿着玻璃滑落，洗去了窗上最后一点烛光。」'
  ];

  function layoutScene2() {
    var w = s2Photo.naturalWidth || 1170, h = s2Photo.naturalHeight || 1170;
    var scale = Math.min(s2Photo.clientWidth / w, s2Photo.clientHeight / h);
    var left = (s2Photo.clientWidth - w * scale) / 2;
    var top = s2Photo.parentElement.offsetTop + (s2Photo.clientHeight - h * scale) / 2;
    s2Moth.style.left = (left + .22 * w * scale) + 'px';
    s2Moth.style.top = (top + .26 * h * scale) + 'px';
    s2Moth.style.width = (.56 * w * scale) + 'px';
    s2Moth.style.height = (.4 * h * scale) + 'px';
  }

  function clearFlutter() {
    clearTimeout(flutterCleanup);
    flutterUntil = 0;
    s2Moth.classList.remove('tapped');
    $$('.fly', scenes[3]).forEach(function (node) { node.remove(); });
  }

  function spawnFlutter(cx, cy, n) {
    var scene = scenes[3];
    n = Math.min(n, flutterLimit - scene.querySelectorAll('.fly').length);
    var p = toStagePoint(cx, cy);
    cx = p.x; cy = p.y;
    var swarm = document.createDocumentFragment();
    for (var i = 0; i < n; i++) {
      var img = document.createElement('img');
      img.src = 'assets/icons/butterfly.svg';
      img.className = 'fly';
      img.alt = '';
      var ang = Math.random() * Math.PI * 2;
      var dist = 120 + Math.random() * (STAGE_W * 0.42);
      img.style.setProperty('--fx', cx + 'px');
      img.style.setProperty('--fy', cy + 'px');
      img.style.setProperty('--tx', (Math.cos(ang) * dist) + 'px');
      img.style.setProperty('--ty', (Math.sin(ang) * dist - 60) + 'px');
      img.style.setProperty('--rot', (Math.random() * 360 - 180) + 'deg');
      img.style.setProperty('--sz', (16 + Math.random() * 26) + 'px');
      img.style.setProperty('--dur', (1.25 + Math.random() * .75) + 's');
      img.style.animationDelay = (Math.random() * 0.18) + 's';
      swarm.appendChild(img);
      img.addEventListener('animationend', function () { this.remove(); }, { once: true });
    }
    scene.appendChild(swarm);
    clearTimeout(flutterCleanup);
    flutterCleanup = setTimeout(clearFlutter, 2300);
  }

  s2Moth.addEventListener('click', function () {
    state.butterflyClicks++;
    clearGate(3);
    var complete = state.butterflyClicks >= 5;
    if (complete) {
      showQuote(s2Quote, '「原来遗忘不是失去，是把梦轻轻还给了夜色。」', 6200);
      markDone(2);
    }
    var now = performance.now();
    if (now < flutterUntil) return;
    flutterUntil = now + 580;
    s2Moth.classList.add('tapped');
    setTimeout(function () { s2Moth.classList.remove('tapped'); }, 560);

    var r = s2Moth.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    spawnFlutter(cx, cy, reduced ? 4 : Math.min(6 + state.butterflyClicks * 2, flutterLimit / 2));
    FX.burst(cx, cy, touchDevice ? 8 : 16);
    AudioFX.bell();

    if (!complete) {
      var idx;
      do { idx = Math.floor(Math.random() * S2_QUOTES.length); }
      while (idx === state.butterflyLast && S2_QUOTES.length > 1);
      state.butterflyLast = idx;
      showQuote(s2Quote, S2_QUOTES[idx], 4400);
    }
  });

  s2Photo.addEventListener('load', layoutScene2);

  /* Fit a shared pivot to the tangents of the light streaks in the source photo. */
  var cityTrails = $('#cityTrails');
  [
    [567, 590, 13], [606, 777, 15], [661, 820, 13], [755, 704, 12],
    [779, 644, 9], [811, 585, 12], [887, 665, 14], [854, 750, 15],
    [996, 730, 13], [1043, 852, 12], [940, 958, 15], [790, 1040, 13],
    [1015, 1110, 10], [1100, 705, 9], [904, 499, 7], [428, 775, 8]
  ].forEach(function (light, i) {
    var cx = 340, cy = 405;
    var dx = light[0] - cx, dy = light[1] - cy;
    var r = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
    function point(theta) {
      return (cx + r * Math.cos(theta)).toFixed(1) + ' ' + (cy + r * Math.sin(theta)).toFixed(1);
    }
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M' + point(angle) + ' A' + r.toFixed(1) + ' ' + r.toFixed(1) + ' 0 0 1 ' + point(angle + light[2] / 48));
    path.setAttribute('pathLength', '1');
    path.style.setProperty('--trail-delay', (i % 5 * .045).toFixed(3) + 's');
    cityTrails.appendChild(path);
  });
  var cityExposureTimer;
  $('.city-exposure-trigger').addEventListener('click', function () {
    if (state.scene !== 11) return;
    clearGate(11);
    var cityScene = scenes[11];
    cityScene.classList.remove('exposing');
    void cityTrails.getBoundingClientRect();
    cityScene.classList.add('exposing');
    clearTimeout(cityExposureTimer);
    cityExposureTimer = setTimeout(function () { cityScene.classList.remove('exposing'); }, 6400);
    showQuote($('#cityQuote'), '「曝光再长一点，夜里那些灯就连了起来。」');
    AudioFX.pluck();
  });

  /* =========================================================
     INTERLUDE II · L'ÉCRAN (page 4)
     ========================================================= */
  var i2Scene = scenes[4];
  var i2Quote = $('#i2Quote');
  var i2GlitchTimer = 0;

  function tuneScreen() {
    clearGate(4);
    i2Scene.classList.remove('transmitting');
    void i2Scene.offsetWidth;
    i2Scene.classList.add('transmitting');
    clearTimeout(i2GlitchTimer);
    i2GlitchTimer = setTimeout(function () { i2Scene.classList.remove('transmitting'); }, 760);
    AudioFX.staticNoise();
    showQuote(i2Quote, '「杂音退去，有一句话终于穿过了夜色。」', 4600);
  }

  var phone = $('.message-phone');
  var phoneKeys = $$('[data-phone-key]', phone);
  var phoneSteps = ['4', '5', '9', 'ok'];
  var phoneWords = ['I', 'LOVE', 'YOU'];
  var phoneStep = 0;
  phone.addEventListener('click', function (event) {
    var key = event.target.closest('[data-phone-key]');
    if (state.scene !== 14 || !key || key.disabled || key.dataset.phoneKey !== phoneSteps[phoneStep]) return;
    var moveFocus = document.activeElement === key;
    phoneStep++;
    var nextKey;
    phoneKeys.forEach(function (button) {
      button.disabled = button.dataset.phoneKey !== phoneSteps[phoneStep];
      if (!button.disabled) nextKey = button;
    });
    var complete = phoneStep === phoneSteps.length;
    $('#phoneDraft').textContent = phoneWords.slice(0, phoneStep).join(' ');
    $('#phoneMode').textContent = complete ? 'SMS' : phoneStep === phoneWords.length ? '确认' : 'T9';
    $('#phoneWord').textContent = complete ? '已发送' : phoneWords[phoneStep] || 'OK';
    if (complete) {
      phone.hidden = true;
      $('#phoneReceipt').hidden = false;
      HINTS[14] = '讯息已发送';
      clearGate(14);
      signalPageReady();
      AudioFX.chime();
    } else {
      AudioFX.tick();
    }
    if (moveFocus) {
      if (complete) roomReturn.focus();
      else if (nextKey) nextKey.focus();
    }
  });

  var artNotes = {
    reflection: ['#s1Quote', '风停以后，树影还在水里摇晃。'],
    waiting: ['#i1Quote', '栏杆凉了。他把那封信又折了一次。'],
    leaving: ['#i1Quote', '她指过的地方，夜色还没有合拢。'],
    glass: ['#s2Quote', '擦去一小片雾，翅脉比街灯清楚。'],
    current: ['#s4Quote', '洋流从指间经过，蓝光跟着偏了一寸。'],
    window: ['#i4Quote', '远处只有一道光，在蓝色的夜里停了一瞬。'],
    shore: ['#shoreQuote', '灯没有等谁。潮水每次回来，都经过它。'],
    tide: ['#shoreQuote', '潮水漫过灯的倒影，又把它还给了岸边。'],
    roof: ['#roofQuote', '它望着月牙，直到海上浮起另一点光。'],
    roofcat: ['#roofQuote', '它听见瓦片下的风，却没有回头。']
  };
  function activateArt(button) {
    var action = button.dataset.art;
    if (action === 'signal') { tuneScreen(); return; }
    if (state.scene === 2 && (action === 'waiting' || action === 'leaving')) {
      bridgeTouches.add(action);
      if (bridgeTouches.size === 2) clearGate(2);
    }
    var rect = button.getBoundingClientRect();
    var x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    var note = artNotes[action];
    var lit = button.classList.toggle('touched');
    button.closest('.scene').classList.toggle('echo-' + action, lit);
    if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', String(lit));
    showQuote($(note[0]), '「' + note[1] + '」');
    if (state.scene === 8 || state.scene === 12 || state.scene === 13) signalPageReady();
    if (button.hasAttribute('aria-pressed')) { AudioFX.pluck(); return; }
    FX.burst(x, y, 9);
    if (action === 'reflection') riverRipple(x, y, true);
    if (action === 'glass') FX.ripple(x, y, { max: 135 });
    AudioFX.pluck();
  }
  $$('[data-art]').forEach(function (button) {
    button.addEventListener('click', function () { activateArt(button); });
    if (button.tagName.toLowerCase() !== 'button' && button.getAttribute('role') === 'button') {
      button.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
        event.preventDefault();
        activateArt(button);
      });
    }
  });

  /* =========================================================
     CHAPTER III · LES SONGES (page 5) — cards, no timestamps
     ========================================================= */
  var CARDS = [
    { numeral: 'I', title: 'La Lune', art: 'moon', name: '月亮', q: '月升过双塔，门闩仍未落下。', back: '若你在梦里归来，月光会照见门牌。' },
    { numeral: 'II', title: 'La Pluie', art: 'rain', name: '夜雨', q: '雨穿过回廊，湿了未寄出的信。', back: '墨迹已经散去，火漆还留着纹章。' },
    { numeral: 'III', title: 'Le Miroir', art: 'mirror', name: '镜子', q: '烛火已经熄灭，镜中还留着一颗星。', back: '你在镜前停步，倒影却先转过身。' },
    { numeral: 'IV', title: 'Le Passeur', art: 'river', name: '摆渡人', q: '船从石桥下经过，渡者没有问我姓名。', back: '桨声渐远，水面收起了我的倒影。' },
    { numeral: 'V', title: 'La Neige', art: 'snow', name: '落雪', q: '雪埋住修院的石阶，钟声从高处落下。', back: '循着钟声回去，门前已无你的脚印。' },
    { numeral: 'VI', title: 'Les Cimes', art: 'mountains', name: '群峰', q: '山堡沉入暗处，一颗星还悬在峰顶。', back: '最后一扇窗暗了，星仍照着归路。' }
  ];

  var trackEl = $('#cardTrack');
  var deckWrap = $('#deckWrap');
  var dotsEl = $('#cardDots');
  var s3Quote = $('#s3Quote');
  var cardEls = [];
  var cardDots = [];
  var cardActive = Math.floor(CARDS.length / 2);
  var suppressCardClick = 0;
  var tarotSeen = new Set();

  CARDS.forEach(function (c, i) {
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.dataset.i = String(i);
    var artwork = '<img class="card-engraving" src="assets/cutouts/tarot-' + c.art + '.svg" alt="" draggable="false">';
    card.innerHTML =
      '<span class="card-inner" aria-hidden="true">' +
        '<span class="card-face card-front">' +
          '<span class="card-numeral">' + c.numeral + '</span>' +
          '<span class="card-plate">' + artwork + '</span>' +
          '<span class="card-name">' + c.title + '<small>' + c.name + '</small></span>' +
          '<span class="card-quote">' + c.q.replace(/，/g, '，<br>') + '</span>' +
        '</span>' +
        '<span class="card-face card-back">' +
          '<img class="card-emblem" src="assets/cutouts/tarot-back.svg" alt="" draggable="false">' +
          '<span class="card-back-text">' + c.back.replace(/，/g, '，<br>') + '</span>' +
          '<span class="card-back-mark">LETHE · LES SONGES</span>' +
        '</span>' +
      '</span>';
    trackEl.appendChild(card);
    cardEls.push(card);

    card.addEventListener('click', function () {
      if (performance.now() < suppressCardClick) return;
      if (i !== cardActive) {
        setActiveCard(i);
        AudioFX.tick();
        return;
      }
      var flipped = card.classList.toggle('flipped');
      card.setAttribute('aria-label', c.name + '：' + (flipped ? c.back : c.q) + '，点击翻面');
      if (flipped) tarotSeen.add(i);
      AudioFX.tick();
      markDone(3);
      saveState();
    });

    var dot = document.createElement('i');
    dotsEl.appendChild(dot);
    cardDots.push(dot);
  });

  function layoutCards() {
    var w = deckWrap.clientWidth || STAGE_W;
    var step = Math.min(w * 0.25, 250);
    if (w < 720) step = Math.min(w * 0.31, 190);
    cardEls.forEach(function (card, i) {
      var off = i - cardActive;
      var a = Math.abs(off);
      var tx = off * step;
      var rot = off * 4.5;
      var sc = off === 0 ? 1 : Math.max(0.72, 0.88 - (a - 1) * 0.06);
      var ty = off === 0 ? 0 : Math.min(28, a * 15);
      var op = a > 2 ? 0 : (off === 0 ? 1 : 0.8 - (a - 1) * 0.18);
      card.style.transform = 'translate(-50%, -50%) translate(' + tx + 'px, ' + ty + 'px) rotate(' + rot + 'deg) scale(' + sc + ')';
      card.style.opacity = String(op);
      card.style.zIndex = String(60 - a);
      card.style.pointerEvents = a > 2 ? 'none' : 'auto';
      card.tabIndex = a > 2 ? -1 : 0;
      card.setAttribute('aria-hidden', String(a > 2));
      card.classList.toggle('active', off === 0);
      if (off !== 0) card.classList.remove('flipped');
      card.setAttribute('aria-label', CARDS[i].name + '：' + (card.classList.contains('flipped') ? CARDS[i].back : CARDS[i].q) + (off === 0 ? '，点击翻面' : '，选取梦签'));
    });
    cardDots.forEach(function (d, i) { d.classList.toggle('on', i === cardActive); });
  }

  function setActiveCard(i) {
    i = Math.max(0, Math.min(CARDS.length - 1, i));
    if (i === cardActive) return;
    cardActive = i;
    layoutCards();
    showQuote(s3Quote, '「' + CARDS[i].q + '」', 2400);
    saveState();
  }

  var deckDrag = null;
  var deckMoved = false;

  deckWrap.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    deckDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    deckMoved = false;
  });

  deckWrap.addEventListener('pointermove', function (e) {
    if (!deckDrag || e.pointerId !== deckDrag.id) return;
    var dx = e.clientX - deckDrag.x;
    var dy = e.clientY - deckDrag.y;
    var s = experience.getBoundingClientRect().width / STAGE_W || 1;
    if (!deckMoved && Math.abs(dx) > 34 * s && Math.abs(dx) > Math.abs(dy)) {
      deckMoved = true;
      deckWrap.classList.add('dragging');
      try { deckWrap.setPointerCapture(e.pointerId); } catch (err) {}
      setActiveCard(cardActive + (dx < 0 ? 1 : -1));
      deckDrag.x = e.clientX;
      deckDrag.y = e.clientY;
      AudioFX.tick();
    }
  });

  function endDeckDrag(e) {
    if (!deckDrag) return;
    if (e && e.pointerId !== undefined && e.pointerId !== deckDrag.id) return;
    deckDrag = null;
    deckWrap.classList.remove('dragging');
    if (deckMoved) suppressCardClick = performance.now() + 320;
    deckMoved = false;
  }
  deckWrap.addEventListener('pointerup', endDeckDrag);
  deckWrap.addEventListener('pointercancel', endDeckDrag);

  $('#btnDraw').addEventListener('click', function () {
    var n;
    do { n = Math.floor(Math.random() * CARDS.length); }
    while (n === cardActive && CARDS.length > 1);
    setActiveCard(n);
    AudioFX.pluck();
    var r = this.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, 10);
    markDone(3);
  });

  /* =========================================================
     INTERLUDE III · TRIPTYQUE (page 6) — four image cards
     ========================================================= */
  var TRI = [
    { img: 'assets/bg/Image_1797406408626_260.webp', line: '「她用双手护住星光，像护住一支快熄的蜡烛。」' },
    { img: 'assets/bg/Image_1797406403961_668.webp', line: '「海把天空折成三折，藏进最深的一页。」' },
    { img: 'assets/bg/Image_1797406406201_125.webp', line: '「夜半的电话亭无人接听，只有潮声在应答。」' },
    { img: 'assets/bg/Image_1797406401461_221.webp', line: '「壁炉只剩余烬，窗外的灯还亮着。」' }
  ];
  var triGrid = $('#triGrid');
  var i3Quote = $('#i3Quote');

  TRI.forEach(function (t, i) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tri';
    btn.dataset.i = String(i);
    btn.setAttribute('aria-label', '翻开图卡 ' + (i + 1));
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML =
      '<span class="tri-inner">' +
        '<span class="tri-face tri-front">' +
          '<img src="' + t.img + '" alt="" draggable="false">' +
        '</span>' +
        '<span class="tri-face tri-back">' +
          '<img src="assets/cutouts/sigil.webp" alt="">' +
          '<span class="tri-line">' + t.line + '</span>' +
        '</span>' +
      '</span>';
    btn.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = btn.getBoundingClientRect();
      var tx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var ty = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      tx = Math.max(-1, Math.min(1, tx));
      ty = Math.max(-1, Math.min(1, ty));
      btn.style.setProperty('--tx', tx.toFixed(2));
      btn.style.setProperty('--ty', ty.toFixed(2));
    });
    btn.addEventListener('pointerleave', function () {
      btn.style.setProperty('--tx', '0');
      btn.style.setProperty('--ty', '0');
    });
    btn.addEventListener('pointercancel', function () {
      btn.style.setProperty('--tx', '0');
      btn.style.setProperty('--ty', '0');
    });
    btn.addEventListener('click', function () {
      var flipped = btn.classList.toggle('flipped');
      btn.setAttribute('aria-pressed', String(flipped));
      btn.setAttribute('aria-label', flipped ? '图卡 ' + (i + 1) + '：' + t.line + '，点击翻回' : '翻开图卡 ' + (i + 1));
      AudioFX.tick();
      var r = btn.getBoundingClientRect();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, 8);
      showQuote(i3Quote, t.line, 3600);
      signalPageReady();
    });
    triGrid.appendChild(btn);
  });

  /* =========================================================
     CHAPTER IV · L'ABÎME (page 7)
     ========================================================= */
  var jellies = $$('[data-jelly]');
  var s4Count = $('#s4Count');
  var s4Quote = $('#s4Quote');

  jellies.forEach(function (j) {
    j.setAttribute('aria-pressed', 'false');
    j.addEventListener('click', function () {
      var first = !j.classList.contains('awakened');
      j.classList.remove('pulse');
      void j.offsetWidth;
      j.classList.add('pulse');
      setTimeout(function () { j.classList.remove('pulse'); }, 800);

      var r = j.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height * 0.3;
      FX.bubblesAt(cx, cy, 7 + Math.floor(Math.random() * 5));
      FX.burst(cx, cy, 6);
      AudioFX.bubble();

      if (first) {
        j.classList.add('awakened');
        j.setAttribute('aria-pressed', 'true');
        state.jellyAwake++;
        s4Count.textContent = '已唤醒 ' + state.jellyAwake + ' / ' + jellies.length;
        if (state.jellyAwake >= jellies.length) {
          clearGate(7);
          showQuote(s4Quote, '「深水不语，却替人间记着每一个沉没的名字。」', 6200);
          markDone(4);
          AudioFX.chime();
        }
      }
    });
  });

  addTap(scenes[7], function (x, y) {
    FX.bubblesAt(x, y, 5);
    AudioFX.bubble();
  });

  /* =========================================================
     INTERLUDE IV · DERNIÈRE VEILLE (page 8)
     ========================================================= */
  var i4Plate = $('#i4Plate');
  var i4Quote = $('#i4Quote');
  var I4_QUOTES = [
    '「信还封着，火漆上已经落了灰。」',
    '「她没有说晚安，只把照片留在我手里。」',
    '「车窗里的倒影还在，对面的位置已经空了。」'
  ];
  var i4Idx = 0;

  i4Plate.addEventListener('click', function () {
    i4Plate.classList.remove('pulse');
    void i4Plate.offsetWidth;
    i4Plate.classList.add('pulse');
    setTimeout(function () { i4Plate.classList.remove('pulse'); }, 840);
    AudioFX.pluck();
    var r = i4Plate.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, 12);
    showQuote(i4Quote, I4_QUOTES[i4Idx % I4_QUOTES.length], 4800);
    i4Idx++;
  });

  /* =========================================================
     CHAPTER V · LA LONGUE NUIT (page 9)
     ========================================================= */
  var s5Cat = $('#s5Cat');
  var s5Halo = $('#s5Halo');
  var s5Star = $('#s5Star');
  var s5Slot = $('#s5Slot');
  var s5Guide = $('#s5Guide');
  var s5Quote = $('#s5Quote');
  var s5Stars = $('#s5Stars');
  var s5Ending = $('#s5Ending');

  s5Guide.addEventListener('animationend', function (e) {
    if (e.target === s5Guide) s5Guide.classList.remove('playing');
  });
  s5Star.addEventListener('pointerdown', function () { s5Guide.classList.remove('playing'); });

  function layoutScene5() {
    var g = photoGeom(1170, 1170, 0.5, 0.5);
    var vw = STAGE_W, vh = STAGE_H;
    var a = g.pt(0.385, 0.55), b = g.pt(0.635, 0.86);
    var x0 = Math.max(a.x, 4), x1 = Math.min(b.x, vw - 4);
    var y0 = Math.max(a.y, 4), y1 = Math.min(b.y, vh - 4);
    s5Cat.style.left = x0 + 'px';
    s5Cat.style.top = y0 + 'px';
    s5Cat.style.width = Math.max(40, x1 - x0) + 'px';
    s5Cat.style.height = Math.max(52, y1 - y0) + 'px';

    var hp = g.pt(0.513, 0.505);
    var hw = Math.min(g.dw * 0.175, vw * 0.3);
    s5Halo.style.left = (hp.x - hw / 2) + 'px';
    s5Halo.style.top = (hp.y - hw * 0.2) + 'px';
    s5Halo.style.width = hw + 'px';

    if (state.skyFilled) return;
    var sx = s5Star.offsetLeft, sy = s5Star.offsetTop;
    var tx = s5Slot.offsetLeft + s5Slot.offsetWidth / 2;
    var ty = s5Slot.offsetTop + s5Slot.offsetHeight / 2;
    var distance = Math.hypot(tx - sx, ty - sy) || 1;
    var ux = (tx - sx) / distance, uy = (ty - sy) / distance;
    var start = Math.min(s5Star.offsetWidth * .46, distance * .28);
    var end = Math.min(s5Slot.offsetWidth * .56, distance * .28);
    var x = tx - ux * end, y = ty - uy * end;
    $('.s5-guide-line', s5Guide).setAttribute('d', 'M' + (sx + ux * start) + ' ' + (sy + uy * start) + ' Q' + ((sx + x) / 2) + ' ' + ((sy + y) / 2 - 12) + ' ' + x + ' ' + y);
    $('.s5-guide-tip', s5Guide).setAttribute('d', 'M' + (x - ux * 11 - uy * 5) + ' ' + (y - uy * 11 + ux * 5) + ' L' + x + ' ' + y + ' L' + (x - ux * 11 + uy * 5) + ' ' + (y - uy * 11 - ux * 5));
  }

  s5Cat.addEventListener('click', function () {
    if (state.skyFilled) return;
    if (!state.catAwake) {
      state.catAwake = true;
      s5Halo.classList.add('show');
      AudioFX.pluck();
      var r = s5Halo.getBoundingClientRect();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, 14);
    } else {
      AudioFX.tick();
      var r2 = s5Halo.getBoundingClientRect();
      FX.sparkAt(r2.left + r2.width / 2, r2.top + r2.height / 2);
    }
    showQuote(s5Quote, '「它什么也不问，只替我记得。」', 4400);
  });

  function spawnSkyStars() {
    if (s5Stars.dataset.filled) return;
    s5Stars.dataset.filled = '1';
    for (var i = 0; i < 18; i++) {
      var img = document.createElement('img');
      img.src = 'assets/cutouts/star-rounded.svg';
      img.className = 'sky-star';
      img.alt = '';
      img.style.setProperty('--x', (6 + Math.random() * 88) + '%');
      img.style.setProperty('--y', (6 + Math.random() * 52) + '%');
      img.style.setProperty('--s', (12 + Math.random() * 30) + 'px');
      img.style.setProperty('--d', (Math.random() * 0.9).toFixed(2) + 's');
      img.style.setProperty('--op', (0.6 + Math.random() * 0.4).toFixed(2));
      s5Stars.appendChild(img);
    }
  }

  bindStarDrag(s5Star, scenes[9], {
    keyboardDrop: function () {
      var r = s5Slot.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    onDrop: function (rel, cx, cy) {
      if (state.skyFilled) return;
      var sr = s5Slot.getBoundingClientRect();
      var s = sr.width / (s5Slot.offsetWidth || 1) || stageScale;
      var sx = sr.left + sr.width / 2;
      var sy = sr.top + sr.height / 2;
      var dist = Math.hypot(cx - sx, cy - sy) / s;
      var radius = Math.max(78, (sr.width / s) * 1.1);
      if (dist <= radius) {
        state.skyFilled = true;
        s5Slot.classList.add('filled');
        if (s5Star.arrival) s5Star.arrival.cancel();
        s5Star.style.opacity = '0';
        s5Star.style.pointerEvents = 'none';
        AudioFX.bell();
        AudioFX.chime();
        spawnSkyStars();
        FX.burst(sx, sy, 30);
        FX.ripple(sx, sy, { max: 210, dur: 2.2 });
        for (var k = 0; k < 4; k++) {
          (function (delay) { setTimeout(function () { FX.shoot(); }, delay); })(300 + k * 560);
        }
        markDone(5);
        scenes[9].classList.add('ended');
        s5Star.disabled = true;
        s5Cat.disabled = true;
        s5Ending.setAttribute('aria-hidden', 'false');
        s5Ending.inert = false;
        HINTS[9] = '旅程至此，灯火未熄';
        updateChrome();
        if (state.skyTimer) clearInterval(state.skyTimer);
        state.skyTimer = setInterval(function () {
          if (state.scene === 9 && !document.hidden) FX.shoot();
        }, 2600);
      }
    }
  });

  addTap(scenes[9], function (x, y) {
    FX.ripple(x, y, { max: Math.min(STAGE_W * 0.2, 180), dur: 1.8 });
    AudioFX.splash();
  });

  $('#btnReplay').addEventListener('click', function () {
    window.location.reload();
  });

  /* =========================================================
     ROOM MOVEMENT AND GLOBAL POINTER INPUT
     ========================================================= */
  var stage = $('#stage');
  var swipe = null;

  var roomMap = $('#roomMap');
  var roomScreen = roomMap.closest('.room-screen');
  var roomCharacter = $('#roomCharacter');
  var roomSprite = $('#roomSprite');
  var roomBedSleep = $('#roomBedSleep');
  var roomFoldedNote = $('#roomFoldedNote');
  var roomDetail = $('#roomDetail');
  var roomProgressWrap = $('#roomProgressWrap');
  var roomProgress = $('#roomProgress');
  var roomInfoToggle = $('#roomInfoToggle');
  var roomInfoPopover = $('#roomInfoPopover');
  var roomInfoNext = $('#roomInfoNext');
  var roomExpressions = $('#roomExpressions');
  var roomExpressionsToggle = $('#roomExpressionsToggle');
  var roomActionList = $('#roomActions');
  var roomEmoteIcon = $('#roomEmoteIcon');
  var roomActionButtons = $$('.room-action');
  var roomVisited = new Set();
  var roomFlavorSeen = new Set();
  var roomBedSeen = false, roomSleeping = false, roomBedTimer = 0;
  var roomNoteDropped = false, roomNoteSeen = false, roomNoteTimer = 0;
  var roomX = .49, roomY = .76, roomFacing = 'front', roomFlip = 1;
  var roomTarget = null, roomFrame = 0, roomLast = 0, roomStride = 0;
  var roomAction = null, roomActionTimer = 0, roomDetailTimer = 0, roomFlavorTimer = 0;
  var roomThinking = false;
  var roomThoughtIndex = 0;
  var roomThoughts = [
    '「如果影子比我先到家，它会替我开灯吗？」',
    '「月亮每晚都换一副表情，是不是也在练习忘记？」',
    '「雨落进河里以后，会不会记得自己曾经是云？」',
    '「钟表停在三点十七分，也许它只是想把那个梦做完。」',
    '「如果梦也有重量，沉进河里的那一颗，现在漂到哪儿了？」',
    '「被遗忘的事，会不会在房间的另一面继续生活？」',
    '「星星隔着这么远还在眨眼，它们一定也有很多话没说完。」'
  ];
  var roomFrameNames = ['01_idle', '02_walk_left_leg', '03_walk_right_leg', '04_run_left_leg', '05_run_right_leg',
    '06_talking', '07_smile', '08_happy', '09_angry', '10_surprised', '11_sleeping', '12_waving'];
  var roomAnchors = {
    front: [[31.2, 38], [25.6, 38], [20.7, 38], [13.4, 38], [32.9, 37], [25.5, 37],
      [20.6, 38], [14.5, 37], [31.7, 37], [26.1, 37], [20.5, 37], [13.9, 37]],
    side_right: [[29.5, 38], [26.2, 38], [22.1, 38], [17.2, 38], [29.3, 37], [25.4, 38],
      [22.4, 38], [17.3, 38], [29.6, 38], [25.6, 38], [21.5, 38], [17.3, 38]],
    back: [[30.6, 38], [26.3, 38], [23.2, 38], [16.1, 38], [31.7, 37], [24.5, 37],
      [21.2, 37], [17.0, 37], [29.9, 37], [25.9, 37], [19.9, 37], [15.0, 37]]
  };
  var roomFrames = {};
  ['front', 'side_right', 'back'].forEach(function (direction) {
    roomFrames[direction] = roomFrameNames.map(function (frame) {
      var img = new Image();
      img.src = 'assets/pixel_character_three_directions/original_48x43/' + direction + '/' + frame + '.png';
      return img;
    });
  });
  var roomActions = {
    talking: { frame: 5, duration: 2200 },
    smile: { frame: 6, duration: 1800 },
    happy: { frame: 7, duration: 1900 },
    angry: { frame: 8, duration: 1700 },
    surprised: { frame: 9, duration: 1700 },
    sleeping: { frame: 10, duration: 3000 },
    waving: { frame: 11, duration: 1800 }
  };
  var roomEmoteIcons = {};
  roomActionButtons.forEach(function (button) {
    var icon = button.querySelector('svg');
    roomEmoteIcons[button.dataset.roomAction] = icon ? icon.innerHTML : '';
  });

  var roomFriendToggle = $('#roomFriendToggle');
  var roomYuki = $('#roomYuki');
  var roomYukiSprite = $('#roomYukiSprite');
  var roomYukiBubble = $('#roomYukiBubble');
  var roomYukiText = $('#roomYukiText');
  var roomYukiBedSleep = $('#roomYukiBedSleep');
  var yukiEnabled = false, yukiSleeping = false;
  var yukiX = .68, yukiY = .72, yukiFacing = 'front', yukiFlip = 1;
  var yukiTarget = null, yukiRaf = 0, yukiLast = 0, yukiStride = 0, yukiActionFrame = 0;
  var yukiScheduleTimer = 0, yukiActionTimer = 0, yukiSayTimer = 0, yukiSleepTimer = 0;
  var yukiAffectionIndex = 0;
  var yukiAnchors = {
    front: [[30.0, 39], [26.0, 38], [22.0, 38], [18.0, 39], [30.0, 38], [27.5, 38],
      [22.0, 38], [18.0, 38], [30.5, 39], [28.5, 39], [24.5, 39], [19.5, 39]],
    side_right: [[25.5, 39], [25.0, 39], [25.0, 39], [24.0, 38], [25.0, 38], [26.5, 39],
      [24.5, 39], [25.0, 39], [27.5, 39], [26.0, 39], [26.0, 39], [25.0, 39]],
    back: [[30.0, 39], [25.5, 39], [21.0, 39], [17.0, 38], [30.0, 38], [28.0, 38],
      [21.0, 38], [17.0, 38], [31.5, 38], [25.0, 38], [22.0, 38], [19.5, 38]]
  };
  var yukiFrames = {};
  ['front', 'side_right', 'back'].forEach(function (direction) {
    yukiFrames[direction] = roomFrameNames.map(function (frame) {
      var img = new Image();
      img.src = 'assets/pixel_character_yuki_three_directions/original_48x43/' + direction + '/' + frame + '.png';
      return img;
    });
  });
  var yukiActions = { talking: 5, smile: 6, happy: 7, angry: 8, surprised: 9, sleeping: 10, waving: 11 };
  var yukiAffection = [
    { frame: 'happy', text: '「言酱超可爱！」' },
    { frame: 'smile', text: '「摸摸头～」' },
    { frame: 'waving', text: '「YesYes」' },
    { frame: 'talking', text: '「^ ^」' },
    { frame: 'happy', text: '「最喜欢言酱了！」' }
  ];
  var yukiEmotes = [
    { frame: 'smile', text: '「Happy~」' },
    { frame: 'happy', text: '「呱唧呱唧」' },
    { frame: 'talking', text: '「言酱来一起玩FF14吗？」' },
    { frame: 'surprised', text: '「咦？」' },
    { frame: 'waving', text: '「Hello哇！」' },
    { frame: 'smile', text: '「好悠闲哇~」' }
  ];

  function updateRoomDepth() {
    if (!yukiEnabled) {
      roomCharacter.style.zIndex = '3';
      roomYuki.style.zIndex = '3';
      roomYukiBedSleep.style.zIndex = '2';
      return;
    }
    if (yukiSleeping) {
      var bedY = .62;
      roomCharacter.style.zIndex = roomY > bedY ? '4' : '3';
      roomYukiBedSleep.style.zIndex = roomY > bedY ? '3' : '4';
      roomYuki.style.zIndex = '3';
      return;
    }
    roomYukiBedSleep.style.zIndex = '2';
    if (yukiY >= roomY) {
      roomYuki.style.zIndex = '4';
      roomCharacter.style.zIndex = '3';
    } else {
      roomYuki.style.zIndex = '3';
      roomCharacter.style.zIndex = '4';
    }
  }

  function sayYuki(text, duration) {
    roomYukiText.textContent = text;
    roomYukiBubble.classList.add('show');
    clearTimeout(yukiSayTimer);
    yukiSayTimer = setTimeout(function () {
      yukiSayTimer = 0;
      roomYukiBubble.classList.remove('show');
    }, duration || 2400);
  }

  function paintYuki(frame) {
    if (!roomMapW) {
      roomMapW = roomMap.clientWidth;
      roomMapH = roomMap.clientHeight;
    }
    roomYuki.style.transform = 'translate3d(' + (yukiX * roomMapW).toFixed(1) + 'px,' +
      (yukiY * roomMapH).toFixed(1) + 'px,0) scaleX(' + yukiFlip + ')';
    roomYuki.style.setProperty('--yuki-bubble-flip', yukiFlip < 0 ? '-1' : '1');
    var anchor = yukiAnchors[yukiFacing][frame] || yukiAnchors[yukiFacing][0];
    var src = yukiFrames[yukiFacing][frame].src;
    if (roomYukiSprite.src !== src) roomYukiSprite.src = src;
    roomYukiSprite.style.transform = 'translate(' + (-anchor[0] / 48 * 100) + '%, ' + (-anchor[1] / 43 * 100) + '%)';
    updateRoomDepth();
  }

  function stopYukiWalk() {
    cancelAnimationFrame(yukiRaf);
    yukiRaf = yukiLast = yukiStride = 0;
    yukiTarget = null;
  }

  function yukiFaceToward(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy) * .7) {
      yukiFacing = 'side_right';
      yukiFlip = dx < 0 ? -1 : 1;
    } else {
      yukiFacing = dy < 0 ? 'back' : 'front';
      yukiFlip = 1;
    }
  }

  function walkYuki(now) {
    yukiRaf = 0;
    if (!yukiEnabled || yukiSleeping || state.scene !== ROOM) return;
    if (!yukiTarget) {
      paintYuki(yukiActionFrame);
      return;
    }
    var dt = Math.min(.1, (now - (yukiLast || now - 16)) / 1000);
    yukiLast = now;
    var dx = yukiTarget.x - yukiX, dy = yukiTarget.y - yukiY;
    var distance = Math.hypot(dx, dy * 2 / 3);
    var step = dt * .62;
    if (distance <= step) {
      yukiX = yukiTarget.x;
      yukiY = yukiTarget.y;
      var arrive = yukiTarget.onArrive;
      yukiTarget = null;
      yukiLast = yukiStride = 0;
      paintYuki(0);
      if (arrive) arrive();
      else scheduleYuki();
      return;
    }
    var moveX = dx / distance * step, moveY = dy / distance * step;
    yukiX = Math.max(.16, Math.min(.84, yukiX + moveX));
    yukiY = Math.max(.49, Math.min(.93, yukiY + moveY));
    if (yukiY < .61) yukiX = Math.min(yukiX, .79);
    yukiFaceToward(dx, dy);
    yukiStride += Math.hypot(moveX, moveY);
    paintYuki(reduced ? 0 : 1 + Math.floor(yukiStride / .074) % 2);
    yukiRaf = requestAnimationFrame(walkYuki);
  }

  function walkYukiTo(x, y, onArrive) {
    if (!yukiEnabled || yukiSleeping || state.scene !== ROOM || roomSleeping) {
      if (onArrive && yukiEnabled && !yukiSleeping && state.scene === ROOM) onArrive();
      return;
    }
    stopYukiWalk();
    if (reduced) {
      yukiFaceToward(x - yukiX, y - yukiY);
      yukiX = x;
      yukiY = y;
      paintYuki(0);
      if (onArrive) onArrive();
      return;
    }
    yukiTarget = { x: x, y: y, onArrive: onArrive };
    yukiRaf = requestAnimationFrame(walkYuki);
  }

  function yukiEmote(frameName, text, duration) {
    if (!yukiEnabled || yukiSleeping || state.scene !== ROOM) return;
    stopYukiWalk();
    clearTimeout(yukiActionTimer);
    yukiActionFrame = yukiActions[frameName] || 0;
    paintYuki(yukiActionFrame);
    if (text) sayYuki(text, duration || 3400);
    AudioFX.tick();
    yukiActionTimer = setTimeout(function () {
      yukiActionTimer = 0;
      yukiActionFrame = 0;
      if (yukiEnabled && !yukiSleeping && state.scene === ROOM) {
        paintYuki(0);
        scheduleYuki();
      }
    }, duration || 3400);
  }

  function yukiWander() {
    var x = .18 + Math.random() * .64;
    var y = .52 + Math.random() * .40;
    if (y < .61) x = Math.min(x, .78);
    walkYukiTo(x, y, function () {
      if (Math.random() < .5) {
        var item = yukiEmotes[Math.floor(Math.random() * yukiEmotes.length)];
        yukiEmote(item.frame, item.text, 3400);
      } else scheduleYuki();
    });
  }

  function yukiApproach() {
    var tx = roomX + (Math.random() - .5) * .18;
    var ty = roomY + .015 + Math.random() * .055;
    tx = Math.max(.16, Math.min(.84, tx));
    ty = Math.max(.49, Math.min(.93, ty));
    if (ty < .61) tx = Math.min(tx, .79);
    walkYukiTo(tx, ty, function () {
      if (!yukiEnabled || yukiSleeping || state.scene !== ROOM) return;
      yukiFaceToward(roomX - yukiX, roomY - yukiY);
      var line = yukiAffection[yukiAffectionIndex % yukiAffection.length];
      yukiAffectionIndex++;
      yukiEmote(line.frame, line.text, 4200);
    });
  }

  function yukiGoToBed() {
    if (roomSleeping || yukiSleeping) { scheduleYuki(); return; }
    sayYuki('「倒头就睡！」', 2600);
    clearTimeout(yukiActionTimer);
    yukiActionTimer = setTimeout(function () {
      yukiActionTimer = 0;
      if (!yukiEnabled || yukiSleeping || roomSleeping || state.scene !== ROOM) { scheduleYuki(); return; }
      walkYukiTo(.79, .62, function () {
        if (!yukiEnabled || roomSleeping || state.scene !== ROOM) { scheduleYuki(); return; }
        clearTimeout(yukiActionTimer);
        yukiActionTimer = 0;
        yukiActionFrame = 0;
        yukiSleeping = true;
        roomYuki.hidden = true;
        roomYukiBedSleep.hidden = false;
        roomYukiBubble.classList.remove('show');
        syncRoomSleepVisual();
        updateRoomDepth();
        AudioFX.tick();
        clearTimeout(yukiSleepTimer);
        yukiSleepTimer = setTimeout(yukiWakeFromBed, 13000 + Math.random() * 5000);
      });
    }, 2800);
  }

  function yukiWakeFromBed() {
    clearTimeout(yukiSleepTimer);
    yukiSleepTimer = 0;
    if (!yukiSleeping) return;
    yukiSleeping = false;
    roomYukiBedSleep.hidden = true;
    syncRoomSleepVisual();
    if (!yukiEnabled) { updateRoomDepth(); return; }
    roomYuki.hidden = false;
    yukiX = .79;
    yukiY = .63;
    yukiFacing = 'front';
    yukiFlip = 1;
    paintYuki(0);
    if (state.scene === ROOM) {
      sayYuki('「早哇言酱！」', 2600);
      if (!roomSleeping) scheduleYuki(3000);
    }
  }

  function scheduleYuki(delay) {
    clearTimeout(yukiScheduleTimer);
    yukiScheduleTimer = 0;
    if (!yukiEnabled || yukiSleeping || state.scene !== ROOM || roomSleeping) return;
    var wait = typeof delay === 'number' ? delay : 5000 + Math.random() * 5000;
    yukiScheduleTimer = setTimeout(function () {
      yukiScheduleTimer = 0;
      startYukiBehavior();
    }, wait);
  }

  function startYukiBehavior() {
    if (!yukiEnabled || yukiSleeping || state.scene !== ROOM) return;
    if (roomSleeping || state.busy) { scheduleYuki(900); return; }
    var roll = Math.random();
    if (roll < .32) yukiWander();
    else if (roll < .56) yukiApproach();
    else if (roll < .80) {
      var item = yukiEmotes[Math.floor(Math.random() * yukiEmotes.length)];
      yukiEmote(item.frame, item.text, 3400);
    } else if (roll < .90) {
      sayYuki('「吧唧吧唧」', 3000);
      yukiWander();
    } else yukiGoToBed();
  }

  function pauseYuki() {
    clearTimeout(yukiScheduleTimer);
    yukiScheduleTimer = 0;
    clearTimeout(yukiActionTimer);
    yukiActionTimer = 0;
    stopYukiWalk();
    roomYukiBubble.classList.remove('show');
    yukiActionFrame = 0;
    if (yukiEnabled && !yukiSleeping) paintYuki(0);
    updateRoomDepth();
  }

  function resumeYuki() {
    if (!yukiEnabled || state.scene !== ROOM) return;
    if (yukiSleeping) {
      roomYuki.hidden = true;
      roomYukiBedSleep.hidden = false;
      syncRoomSleepVisual();
      updateRoomDepth();
      return;
    }
    roomYuki.hidden = false;
    paintYuki(yukiActionFrame);
    if (!roomSleeping) scheduleYuki(2000);
  }

  function setYukiEnabled(enabled) {
    yukiEnabled = !!enabled;
    roomFriendToggle.setAttribute('aria-pressed', String(yukiEnabled));
    clearTimeout(yukiScheduleTimer);
    yukiScheduleTimer = 0;
    clearTimeout(yukiActionTimer);
    yukiActionTimer = 0;
    clearTimeout(yukiSayTimer);
    yukiSayTimer = 0;
    clearTimeout(yukiSleepTimer);
    yukiSleepTimer = 0;
    stopYukiWalk();
    roomYukiBubble.classList.remove('show');
    roomYukiText.textContent = '';
    yukiActionFrame = 0;
    yukiSleeping = false;
    roomYukiBedSleep.hidden = true;
    syncRoomSleepVisual();
    if (!yukiEnabled) {
      roomYuki.hidden = true;
      updateRoomDepth();
      return;
    }
    yukiAffectionIndex = 0;
    yukiX = .68;
    yukiY = .72;
    yukiFacing = 'front';
    yukiFlip = 1;
    roomYuki.hidden = false;
    paintYuki(0);
    if (state.scene === ROOM && !roomSleeping) {
      sayYuki('「言酱言酱！」', 2800);
      scheduleYuki(3000);
    }
  }

  roomFriendToggle.addEventListener('click', function (event) {
    event.stopPropagation();
    if (state.busy) return;
    setYukiEnabled(!yukiEnabled);
    AudioFX.tick();
  });

  function showRoomEmote(name) {
    var thinking = name === 'thinking';
    roomCharacter.classList.toggle('thinking', thinking);
    roomCharacter.classList.toggle('emoting', !!name && !thinking);
    roomEmoteIcon.innerHTML = name && !thinking && roomEmoteIcons[name]
      ? '<svg viewBox="0 0 24 24" aria-hidden="true">' + roomEmoteIcons[name] + '</svg>'
      : '';
  }

  var roomMapW = 0, roomMapH = 0;
  function paintCharacter(frame) {
    if (!roomMapW) {
      roomMapW = roomMap.clientWidth;
      roomMapH = roomMap.clientHeight;
    }
    roomCharacter.style.transform = 'translate3d(' + (roomX * roomMapW).toFixed(1) + 'px,' +
      (roomY * roomMapH).toFixed(1) + 'px,0) scaleX(' + roomFlip + ')';
    var anchor = roomAnchors[roomFacing][frame] || roomAnchors[roomFacing][0];
    var src = roomFrames[roomFacing][frame].src;
    if (roomSprite.src !== src) roomSprite.src = src;
    roomSprite.style.transform = 'translate(' + (-anchor[0] / 48 * 100) + '%, ' + (-anchor[1] / 43 * 100) + '%)';
    updateRoomDepth();
  }
  paintCharacter(0);

  function roomPendingPage(stop) {
    return stop.pages.find(function (page) { return !roomVisited.has(page) || (gates[page] && !clearedGates.has(page)); });
  }

  function updateRoomGuide() {
    var required = roomStops.filter(function (stop) { return !stop.optional; });
    var next = required.find(function (stop) { return roomPendingPage(stop) !== undefined; });
    var count = required.filter(function (stop) { return roomPendingPage(stop) === undefined; }).length;
    roomStops.forEach(function (stop) {
      var done = roomPendingPage(stop) === undefined;
      stop.button.disabled = stop.optional ? false : (!done && stop !== next);
      if (stop.sleep) stop.outline.setAttribute('class', roomBedSeen ? 'flavor seen' : 'flavor');
      else stop.outline.setAttribute('class', stop === next ? 'guided' : done ? 'visited' : '');
    });
    roomDecor.forEach(function (stop) {
      stop.button.disabled = false;
      stop.outline.setAttribute('class', roomFlavorSeen.has(stop) ? 'flavor seen' : 'flavor');
    });
    roomProgressWrap.hidden = false;
    roomProgress.textContent = count + ' / ' + required.length;
    roomInfoNext.textContent = '接下来：' + (next ? next.name : '记忆已找齐');
    updateRoomNote(count, required.length);
    var thoughts = [
      '「窗上还留着一点月光。原来夜没有走远。」',
      '「这里的一切都很安静，像有人刚刚离开。」',
      '「有些事已经记不清了。可那时的光，我还认得。」',
      '「每次回来，房间都比记忆里安静一点。」'
    ];
    $('#roomThought').textContent = next ? thoughts[roomVisited.size % thoughts.length]
      : '「原来我一直想留住的，只是这一点光。」';
  }

  function setRoomInfo(open) {
    roomInfoPopover.hidden = !open;
    roomInfoToggle.setAttribute('aria-expanded', String(open));
  }

  function hideRoomDetail() {
    clearTimeout(roomDetailTimer);
    roomDetailTimer = 0;
    roomDetail.hidden = true;
  }

  function clearRoomAction() {
    clearTimeout(roomActionTimer);
    roomActionTimer = 0;
    roomAction = null;
    roomThinking = false;
    showRoomEmote(null);
    roomActionButtons.forEach(function (button) { button.classList.remove('active'); });
  }

  function setRoomMenu(open) {
    roomActionList.hidden = !open;
    roomExpressionsToggle.setAttribute('aria-expanded', String(open));
    roomExpressions.classList.toggle('open', open);
  }

  roomInfoToggle.addEventListener('click', function (event) {
    event.stopPropagation();
    setRoomInfo(roomInfoPopover.hidden);
  });
  document.addEventListener('pointerdown', function (event) {
    if (roomInfoPopover.hidden) return;
    if (roomInfoToggle.contains(event.target) || roomInfoPopover.contains(event.target)) return;
    setRoomInfo(false);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || roomInfoPopover.hidden) return;
    setRoomInfo(false);
    roomInfoToggle.focus();
  });

  function stopRoomWalk() {
    cancelAnimationFrame(roomFrame);
    roomFrame = roomLast = roomStride = 0;
    roomTarget = null;
    roomScreen.classList.remove('walking');
    clearRoomAction();
    setRoomMenu(false);
    roomStops.concat(roomDecor).forEach(function (stop) { stop.button.classList.remove('approaching'); });
    paintCharacter(0);
  }

  function syncRoomSleepVisual() {
    roomScreen.classList.toggle('sleeping', !!(roomSleeping || yukiSleeping));
  }

  function resetRoomSleep() {
    clearTimeout(roomBedTimer);
    roomBedTimer = 0;
    roomSleeping = false;
    syncRoomSleepVisual();
    roomBedSleep.hidden = true;
    roomCharacter.hidden = false;
  }

  function wakeRoom() {
    if (!roomSleeping) return;
    resetRoomSleep();
    if (state.scene === ROOM) {
      paintCharacter(0);
      roomStops.forEach(function (stop) {
        if (stop.sleep) stop.outline.setAttribute('class', roomBedSeen ? 'flavor seen' : 'flavor');
      });
      resumeYuki();
    }
  }

  function startRoomSleep(stop) {
    if (yukiEnabled && yukiSleeping) {
      hideRoomDetail();
      roomThought.textContent = '「Yuki 正睡在床上，还是不要吵醒她吧。」';
      AudioFX.tick();
      return;
    }
    clearTimeout(roomDetailTimer);
    hideRoomDetail();
    clearRoomAction();
    setRoomMenu(false);
    pauseYuki();
    roomBedSeen = true;
    saveState();
    roomSleeping = true;
    syncRoomSleepVisual();
    roomBedSleep.hidden = false;
    roomCharacter.hidden = true;
    stop.outline.setAttribute('class', 'flavor seen active');
    roomThought.textContent = '「晚安，愿梦把没说完的话轻轻折好。」';
    AudioFX.tick();
    clearTimeout(roomBedTimer);
    roomBedTimer = setTimeout(function () {
      roomBedTimer = 0;
      if (roomSleeping) stop.outline.setAttribute('class', 'flavor seen');
    }, 1800);
  }

  function updateRoomNote(count, total) {
    if (roomNoteDropped) {
      roomFoldedNote.hidden = false;
      roomFoldedNote.classList.add('present');
      roomFoldedNote.classList.toggle('seen', roomNoteSeen);
      return;
    }
    var shouldShow = count >= Math.ceil(total / 2);
    if (!shouldShow) {
      clearTimeout(roomNoteTimer);
      roomNoteTimer = 0;
      roomFoldedNote.hidden = true;
      roomFoldedNote.classList.remove('present');
      return;
    }
    clearTimeout(roomNoteTimer);
    roomFoldedNote.hidden = true;
    roomFoldedNote.classList.remove('present');
    roomNoteTimer = setTimeout(function () {
      roomNoteTimer = 0;
      if (state.scene !== ROOM) return;
      roomNoteDropped = true;
      roomFoldedNote.hidden = false;
      roomFoldedNote.classList.add('present');
      roomFoldedNote.classList.toggle('seen', roomNoteSeen);
      saveState();
    }, 650);
  }

  function showRoomFlavor(stop) {
    clearTimeout(roomDetailTimer);
    clearTimeout(roomFlavorTimer);
    roomDetail.textContent = stop.detail;
    roomDetail.hidden = false;
    roomThought.textContent = stop.thought;
    roomFlavorSeen.add(stop);
    saveState();
    roomDecor.forEach(function (item) {
      item.outline.classList.remove('active');
      item.outline.classList.toggle('seen', roomFlavorSeen.has(item));
    });
    stop.outline.classList.add('active');
    roomFlavorTimer = setTimeout(function () { stop.outline.classList.remove('active'); }, 2800);
    roomDetailTimer = setTimeout(function () { roomDetail.hidden = true; }, 6500);
    AudioFX.tick();
  }

  function speakRoomThought() {
    if (state.scene !== ROOM || !roomThinking) return;
    roomThinking = false;
    showRoomEmote('talking');
    roomThought.textContent = roomThoughts[roomThoughtIndex % roomThoughts.length];
    roomThoughtIndex++;
    roomAction = roomActions.talking;
    roomActionButtons.forEach(function (button) {
      button.classList.toggle('active', button.dataset.roomAction === 'talking');
    });
    paintCharacter(roomAction.frame);
    AudioFX.pluck();
    clearTimeout(roomActionTimer);
    roomActionTimer = setTimeout(function () {
      clearRoomAction();
      if (state.scene === ROOM) paintCharacter(0);
    }, roomAction.duration);
  }

  function startRoomThinking() {
    if (roomThinking || state.busy || state.scene !== ROOM) return;
    if (roomSleeping) wakeRoom();
    stopRoomWalk();
    roomThinking = true;
    showRoomEmote('thinking');
    roomActionButtons.forEach(function (button) {
      button.classList.toggle('active', button.dataset.roomAction === 'thinking');
    });
    roomAction = { frame: 6, duration: 1800, thinking: true };
    paintCharacter(roomAction.frame);
    AudioFX.tick();
    roomActionTimer = setTimeout(speakRoomThought, roomAction.duration);
  }

  function triggerRoomAction(name) {
    if (state.scene !== ROOM || state.busy) return;
    if (roomSleeping) wakeRoom();
    if (name === 'thinking') { startRoomThinking(); return; }
    var spec = roomActions[name];
    if (!spec) return;
    stopRoomWalk();
    roomAction = spec;
    showRoomEmote(name);
    roomActionButtons.forEach(function (button) {
      button.classList.toggle('active', button.dataset.roomAction === name);
    });
    paintCharacter(spec.frame);
    AudioFX.tick();
    roomActionTimer = setTimeout(function () {
      clearRoomAction();
      if (state.scene === ROOM) paintCharacter(0);
    }, spec.duration);
  }

  roomExpressionsToggle.addEventListener('click', function (event) {
    event.stopPropagation();
    setRoomMenu(roomActionList.hidden);
  });
  document.addEventListener('pointerdown', function (event) {
    if (!roomActionList.hidden && !roomExpressions.contains(event.target)) setRoomMenu(false);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || roomActionList.hidden) return;
    setRoomMenu(false);
    roomExpressionsToggle.focus();
  });
  roomActionButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var restoreFocus = button.matches(':focus-visible');
      triggerRoomAction(button.dataset.roomAction);
      setRoomMenu(false);
      if (restoreFocus) roomExpressionsToggle.focus();
    });
  });

  roomFoldedNote.addEventListener('click', function (event) {
    event.stopPropagation();
    if (state.busy || state.scene !== ROOM) return;
    if (roomSleeping) wakeRoom();
    roomFoldedNote.classList.add('seen');
    roomNoteSeen = true;
    saveState();
    hideRoomDetail();
    AudioFX.tick();
    goTo(6, [6]);
  });

  function openRoomStop(stop) {
    if (stop.flavor) { showRoomFlavor(stop); return; }
    if (stop.button.disabled) return;
    if (stop.sleep) {
      if (roomSleeping) { wakeRoom(); AudioFX.tick(); }
      else startRoomSleep(stop);
      return;
    }
    if (roomSleeping) { wakeRoom(); return; }
    AudioFX.tick();
    hideRoomDetail();
    goTo(roomPendingPage(stop) ?? stop.pages[0], stop.pages);
  }

  function walkRoom(now) {
    roomFrame = 0;
    if (state.scene !== ROOM) return;
    var dt = Math.min(.1, (now - (roomLast || now - 16)) / 1000);
    roomLast = now;
    if (!roomTarget) {
      paintCharacter(roomAction ? roomAction.frame : 0);
      return;
    }
    var dx = roomTarget.x - roomX, dy = roomTarget.y - roomY;
    var distance = Math.hypot(dx, dy * 2 / 3);
    var step = dt * .62;
    if (distance <= step) {
      var stop = roomTarget.stop;
      roomX = roomTarget.x;
      roomY = roomTarget.y;
      stopRoomWalk();
      if (stop) openRoomStop(stop);
      return;
    }
    var dirX = dx, dirY = dy;
    var moveX = dx / distance * step, moveY = dy / distance * step;
    roomX = Math.max(.16, Math.min(.84, roomX + moveX));
    roomY = Math.max(.49, Math.min(.93, roomY + moveY));
    if (roomY < .61) roomX = Math.min(roomX, .79);
    if (Math.abs(dirX) > Math.abs(dirY) * .7) {
      roomFacing = 'side_right';
      roomFlip = dirX < 0 ? -1 : 1;
    } else {
      roomFacing = dirY < 0 ? 'back' : 'front';
      roomFlip = 1;
    }
    roomStride += Math.hypot(moveX, moveY);
    paintCharacter(reduced ? 0 : 1 + Math.floor(roomStride / .074) % 2);
    roomFrame = requestAnimationFrame(walkRoom);
  }

  function moveRoomTo(x, y, stop) {
    if (roomSleeping) return;
    stopRoomWalk();
    if (reduced) {
      var dx = x - roomX, dy = y - roomY;
      if (Math.abs(dx) > Math.abs(dy) * .7) {
        roomFacing = 'side_right';
        roomFlip = dx < 0 ? -1 : 1;
      } else {
        roomFacing = dy < 0 ? 'back' : 'front';
        roomFlip = 1;
      }
      roomX = x;
      roomY = y;
      paintCharacter(0);
      if (stop) openRoomStop(stop);
      return;
    }
    roomTarget = { x: x, y: y, stop: stop };
    if (stop) stop.button.classList.add('approaching');
    roomScreen.classList.add('walking');
    roomFrame = requestAnimationFrame(walkRoom);
  }

  function createRoomObject(stop, contour, flavor) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'room-object';
    button.setAttribute('aria-label', stop.name);
    button.disabled = !flavor;
    ['left', 'top', 'width', 'height'].forEach(function (property, index) { button.style[property] = stop.hit[index] * 100 + '%'; });
    button.addEventListener('click', function () {
      if (state.busy || button.disabled) return;
      if (roomSleeping) { wakeRoom(); return; }
      moveRoomTo(stop.foot[0], stop.foot[1], stop);
    });
    roomMap.appendChild(button);
    stop.button = button;
    stop.flavor = flavor;
    stop.outline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    stop.outline.setAttribute('d', contour);
    if (flavor) stop.outline.setAttribute('class', 'flavor');
    $('.room-outlines', roomMap).appendChild(stop.outline);
  }

  roomStops.forEach(function (stop, index) { createRoomObject(stop, roomContours[index], false); });
  roomDecor.forEach(function (stop) { createRoomObject(stop, stop.contour, true); });

  roomMap.addEventListener('click', function (e) {
    if (state.busy || e.target.closest('button')) return;
    var bounds = roomMap.getBoundingClientRect();
    var y = Math.max(.49, Math.min(.93, (e.clientY - bounds.top) / bounds.height));
    var x = Math.max(.16, Math.min(y < .61 ? .79 : .84, (e.clientX - bounds.left) / bounds.width));
    if (roomSleeping) wakeRoom();
    moveRoomTo(x, y);
  });

  window.addEventListener('blur', stopRoomWalk);

  stage.addEventListener('pointerdown', function (e) {
    if (roomRoute.length < 2 || !e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button:not(.city-exposure-trigger), [role="button"], .card-track, .card')) {
      swipe = null;
      return;
    }
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  });

  stage.addEventListener('pointerup', function (e) {
    if (!swipe || e.pointerId !== swipe.id) { swipe = null; return; }
    var dx = e.clientX - swipe.x;
    var dy = e.clientY - swipe.y;
    var dt = performance.now() - swipe.t;
    swipe = null;
    if (dt < 700 && Math.abs(dx) > 64 * stageScale && Math.abs(dy) < 56 * stageScale) {
      stepScene(dx < 0 ? 1 : -1);
    }
  });
  stage.addEventListener('pointercancel', function () { swipe = null; });

  var pmRaf = 0, pmX = 0, pmY = 0, lastTrail = 0;
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || reduced) return;
    pmX = e.clientX;
    pmY = e.clientY;
    if (pmRaf) return;
    pmRaf = requestAnimationFrame(function () {
      pmRaf = 0;
      var el = scenes[state.scene];
      if (!el) return;
      var er = experience.getBoundingClientRect();
      var nx = Math.max(-1, Math.min(1, ((pmX - er.left) / er.width - 0.5) * 2));
      var ny = Math.max(-1, Math.min(1, ((pmY - er.top) / er.height - 0.5) * 2));
      el.style.setProperty('--mx', nx.toFixed(3));
      el.style.setProperty('--my', ny.toFixed(3));
      var now = performance.now();
      if (state.scene !== ROOM && state.scene !== 0 && state.scene !== 4 && state.scene !== 11 && now - lastTrail > 80) {
        lastTrail = now;
        FX.sparkAt(pmX, pmY);
      }
    });
  }, { passive: true });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      layoutScene2();
      layoutScene5();
      if (deckWrap) layoutCards();
    }, 100);
  });

  function saveState() {
    if (document.body.classList.contains('is-loading')) return;
    var data = {
      version: 1,
      sound: soundPreference,
      crt: document.body.classList.contains('crt'),
      done: Object.keys(state.done).filter(function (key) { return state.done[key]; }).map(Number),
      clearedGates: Array.from(clearedGates),
      visited: Array.from(roomVisited),
      flavor: roomDecor.filter(function (stop) { return roomFlavorSeen.has(stop); })
        .map(function (stop) { return stop.name; }),
      bridge: Array.from(bridgeTouches),
      bedSeen: roomBedSeen,
      noteDropped: roomNoteDropped,
      noteSeen: roomNoteSeen,
      tarotActive: cardActive,
      tarotSeen: Array.from(tarotSeen),
      cardFlipped: !!(cardEls[cardActive] && cardEls[cardActive].classList.contains('flipped'))
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) {}
    savedData = data;
    updateHeroSaveUI();
  }

  function restoreState() {
    var s = savedData;
    if (!s) {
      updateHeroSaveUI();
      return;
    }
    if (Array.isArray(s.done)) {
      s.done.forEach(function (idx) {
        idx = Number(idx);
        if (!CHAPTER_PAGE[idx]) return;
        state.done[idx] = true;
        var b = pagerBtns[idx];
        if (b) b.classList.add('done');
      });
    }
    if (Array.isArray(s.clearedGates)) {
      s.clearedGates.forEach(function (idx) {
        idx = Number(idx);
        if (!(idx in gates)) return;
        clearedGates.add(idx);
        pageReady.add(idx);
      });
    }
    if (clearedGates.has(14)) HINTS[14] = '讯息已发送';
    if (Array.isArray(s.bridge)) s.bridge.forEach(function (name) { bridgeTouches.add(name); });
    if (Array.isArray(s.visited)) s.visited.forEach(function (n) { roomVisited.add(Number(n)); });
    if (Array.isArray(s.flavor)) {
      s.flavor.forEach(function (name) {
        var stop = roomDecor.find(function (item) { return item.name === name; });
        if (stop) roomFlavorSeen.add(stop);
      });
    }
    roomBedSeen = !!s.bedSeen;
    roomNoteDropped = !!s.noteDropped;
    roomNoteSeen = !!s.noteSeen;
    if (typeof s.tarotActive === 'number' && cardEls.length) {
      cardActive = Math.max(0, Math.min(CARDS.length - 1, s.tarotActive));
    }
    if (Array.isArray(s.tarotSeen)) s.tarotSeen.forEach(function (i) { tarotSeen.add(Number(i)); });
    if (s.cardFlipped && cardEls[cardActive]) cardEls[cardActive].classList.add('flipped');
    if (roomNoteDropped) {
      roomFoldedNote.hidden = false;
      roomFoldedNote.classList.add('present');
      roomFoldedNote.classList.toggle('seen', roomNoteSeen);
    }
    if (s.crt) {
      document.body.classList.add('crt');
      btnCrt.classList.add('on');
      btnCrt.setAttribute('aria-pressed', 'true');
    }
    updateHeroSaveUI();
  }

  /* ---------------- init ---------------- */
  restoreState();
  updateChrome();
  layoutCards();
  layoutScene2();
  layoutScene5();
  FX.setScene(0);

  var backgroundPreloads = [];
  function preloadBackgroundAssets() {
    if (document.documentElement.dataset.backgroundPreload) return;
    document.documentElement.dataset.backgroundPreload = 'loading';
    var currentRoom = roomArt.getAttribute('src');
    var sources = [];
    Object.keys(ROOM_SCENES).forEach(function (key) {
      var src = ROOM_SCENES[key];
      if (src !== currentRoom && sources.indexOf(src) < 0) sources.push(src);
    });
    ['assets/cutouts/star.webp'].forEach(function (src) {
      if (sources.indexOf(src) < 0) sources.push(src);
    });
    var next = 0, pending = 0, maxPending = 2;
    function load(src) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.decoding = 'async';
        if ('fetchPriority' in img) img.fetchPriority = 'low';
        img.onload = img.onerror = function () {
          backgroundPreloads.push(img);
          if (img.decode) img.decode().then(resolve, resolve);
          else resolve();
        };
        img.src = src;
      });
    }
    function pump() {
      while (pending < maxPending && next < sources.length) {
        pending++;
        load(sources[next++]).then(function () {
          pending--;
          pump();
        });
      }
      if (next >= sources.length && pending === 0) {
        document.documentElement.dataset.backgroundPreload = 'done';
      }
    }
    pump();
  }

  function prepareExperience() {
    var heroLoading = $('#heroLoading');
    var status = $('#preludeStatus');
    var progress = $('#preludeProgress');
    var retry = $('#preludeRetry');
    var images = new Map();
    $$('img[src]').forEach(function (img) { images.set(img.src, img); });
    // These images are referenced by CSS or inserted only during an interaction.
    ['assets/cutouts/star-rounded.svg', 'assets/icons/butterfly.svg'].forEach(function (src) {
      var img = new Image();
      img.src = src;
      if (!images.has(img.src)) images.set(img.src, img);
    });
    var jobs = Array.from(images.values(), function (img) { return img.decode(); });
    Object.values(roomFrames).forEach(function (frames) { frames.forEach(function (img) { jobs.push(img.decode()); }); });
    Object.values(yukiFrames).forEach(function (frames) { frames.forEach(function (img) { jobs.push(img.decode()); }); });
    if (document.fonts) {
      document.fonts.forEach(function (face) {
        if (/Noto Serif SC/i.test(face.family)) face.load().catch(function () {});
        else jobs.push(face.load());
      });
    }

    var audioSrc = bgmEl.dataset.src;
    // Local files cannot be fetched from a file:// page; the media element can open them directly.
    var audio = location.protocol === 'file:' ? Promise.resolve(audioSrc) : fetch(audioSrc).then(function (res) {
      if (!res.ok) throw new Error('Audio request failed: ' + res.status);
      return res.blob();
    }).then(function (blob) { return URL.createObjectURL(blob); });
    jobs.push(audio.then(function (src) {
      return new Promise(function (resolve, reject) {
        bgmEl.addEventListener('canplaythrough', resolve, { once: true });
        bgmEl.addEventListener('error', reject, { once: true });
        bgmEl.src = src;
      });
    }));

    var complete = 0;
    var finished = false;
    var timer = setTimeout(function () { fail('加载超时，请重新加载。'); }, 45000);
    function fail(message) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      heroLoading.classList.add('failed');
      status.textContent = message;
      retry.hidden = false;
      $('#experience').removeAttribute('inert');
    }
    retry.addEventListener('click', function () { location.reload(); });
    Promise.all(jobs.map(function (job) {
      return job.then(function () {
        if (finished) return;
        progress.value = Math.floor(++complete * 100 / jobs.length);
        $('#preludePercent').textContent = progress.value + '%';
      });
    })).then(function () {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      heroLoading.hidden = true;
      $('#experience').removeAttribute('inert');
      document.body.classList.remove('is-loading');
      setTimeout(preloadBackgroundAssets, 250);
    }, function () { fail('部分资源未能加载，请重试。'); });
  }

  prepareExperience();
})();
