/* Languages: English, Russian, Kazakh. The choice is saved in this browser.
   Usage in a component:   const { t } = useLang();   ...   {t('nav.home')}
   To translate more text: add the same key to all three dictionaries below. */

const KEY = 'juniper-court-lang';
export const LANGS = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'ru', label: 'RU', name: 'Русский' },
  { code: 'kk', label: 'KZ', name: 'Қазақша' }
];

const DICT = {
  en: {
    'nav.home': 'Home',
    'nav.book': 'Book a room',
    'nav.about': 'About',
    'nav.account': 'My account',
    'nav.desk': 'Front desk',
    'nav.admin': 'Admin',
    'nav.login': 'Log in',
    'nav.signup': 'Sign up',
    'nav.logout': 'Log out',
    'nav.menu': 'Menu',
    'theme.light': 'Light',
    'theme.dark': 'Dark',
    'theme.toLight': 'Switch to light theme',
    'theme.toDark': 'Switch to dark theme',
    'lang.label': 'Language',
    'state.loading': 'Loading…',
    'state.serverDown': 'The hotel server is not responding',
    'state.tryAgain': 'Try again',
    'state.lostConnection': 'Lost connection to the server:',
    'state.retry': 'Retry',
    'footer.address': 'Juniper Court Hotel · 14 Juniper Court, Almaty',
    'footer.note': 'Prototype for the Task 9 database design. Data comes from the Django + MySQL backend.'
  },
  ru: {
    'nav.home': 'Главная',
    'nav.book': 'Забронировать номер',
    'nav.about': 'О нас',
    'nav.account': 'Личный кабинет',
    'nav.desk': 'Стойка регистрации',
    'nav.admin': 'Админ',
    'nav.login': 'Войти',
    'nav.signup': 'Регистрация',
    'nav.logout': 'Выйти',
    'nav.menu': 'Меню',
    'theme.light': 'Светлая',
    'theme.dark': 'Тёмная',
    'theme.toLight': 'Включить светлую тему',
    'theme.toDark': 'Включить тёмную тему',
    'lang.label': 'Язык',
    'state.loading': 'Загрузка…',
    'state.serverDown': 'Сервер отеля не отвечает',
    'state.tryAgain': 'Повторить',
    'state.lostConnection': 'Потеряно соединение с сервером:',
    'state.retry': 'Повторить',
    'footer.address': 'Отель Juniper Court · Алматы, Juniper Court, 14',
    'footer.note': 'Прототип базы данных к заданию 9. Данные поступают из бэкенда Django + MySQL.'
  },
  kk: {
    'nav.home': 'Басты бет',
    'nav.book': 'Бөлме брондау',
    'nav.about': 'Біз туралы',
    'nav.account': 'Жеке кабинет',
    'nav.desk': 'Ресепшн',
    'nav.admin': 'Әкімші',
    'nav.login': 'Кіру',
    'nav.signup': 'Тіркелу',
    'nav.logout': 'Шығу',
    'nav.menu': 'Мәзір',
    'theme.light': 'Жарық',
    'theme.dark': 'Қараңғы',
    'theme.toLight': 'Жарық тақырыпты қосу',
    'theme.toDark': 'Қараңғы тақырыпты қосу',
    'lang.label': 'Тіл',
    'state.loading': 'Жүктелуде…',
    'state.serverDown': 'Қонақүй сервері жауап бермейді',
    'state.tryAgain': 'Қайталау',
    'state.lostConnection': 'Сервермен байланыс үзілді:',
    'state.retry': 'Қайталау',
    'footer.address': 'Juniper Court қонақүйі · Алматы, Juniper Court, 14',
    'footer.note': '9-тапсырманың дерекқор прототипі. Деректер Django + MySQL бэкендінен келеді.'
  }
};

const listeners = new Set();

function saved() {
  try { return localStorage.getItem(KEY); } catch (e) { return null; }
}

export function currentLang() {
  const s = saved();
  if (s && DICT[s]) return s;
  const nav = (typeof navigator !== 'undefined' && navigator.language || 'en').slice(0, 2).toLowerCase();
  return DICT[nav] ? nav : 'en';
}

function apply() {
  if (typeof document !== 'undefined') document.documentElement.lang = currentLang();
  listeners.forEach((fn) => fn());
}

export function setLang(code) {
  if (!DICT[code]) return;
  try { localStorage.setItem(KEY, code); } catch (e) { /* private mode: works until reload */ }
  apply();
}

export function subscribeLang(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* Missing key in the chosen language falls back to English, then to the key itself. */
export function t(key) {
  const d = DICT[currentLang()];
  return (d && d[key]) || DICT.en[key] || key;
}

apply();
