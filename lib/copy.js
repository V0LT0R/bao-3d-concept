export const langs = ['ru', 'uk', 'en']
export const ids = ['profile', 'career', 'research', 'projects', 'publications', 'certificates', 'contacts']
export const pages = [
  'about',
  'experience',
  'activity',
  'projects',
  'publications',
  'certificates',
  'contact',
]
export const contentTypes = pages.slice(3, 6)

const words = {
  menu: [
    'Профиль|Опыт|Исследования|Проекты|Статьи|Сертификаты|Контакты',
    'Профіль|Досвід|Дослідження|Проєкти|Статті|Сертифікати|Контакти',
    'Profile|Experience|Research|Projects|Articles|Certificates|Contacts',
  ],
  titles: [
    'О профессоре|Опыт и образование|Научная деятельность|Научные проекты|Все статьи|Архив документов|Контакты',
    'Про професора|Досвід та освіта|Наукова діяльність|Наукові проєкти|Усі статті|Архів документів|Контакти',
    'About the professor|Experience and education|Research and teaching|Research projects|All articles|Document archive|Contacts',
  ],
  down: ['Листайте вниз', 'Гортайте вниз', 'Scroll down'],
  top: ['В начало', 'На початок', 'Back to start'],
  next: ['Далее', 'Далі', 'Next'],
  prev: ['Назад', 'Назад', 'Previous'],
  start: ['Запустить тур', 'Почати тур', 'Start tour'],
  pause: ['Пауза', 'Пауза', 'Pause'],
  skip: ['Пропустить переход', 'Пропустити перехід', 'Skip transition'],
  theme: ['Сменить тему', 'Змінити тему', 'Switch theme'],
  login: ['Войти', 'Увійти', 'Sign in'],
  nav: ['Меню', 'Меню', 'Menu'],
  language: ['Язык', 'Мова', 'Language'],
  close: ['Закрыть', 'Закрити', 'Close'],
  all: ['Все', 'Усі', 'All'],
  newest: ['Сначала новые', 'Спочатку нові', 'Newest first'],
  oldest: ['Сначала старые', 'Спочатку давні', 'Oldest first'],
  search: ['Поиск по названию или теме', 'Пошук за назвою або темою', 'Search by title or topic'],
  searchBtn: ['Найти', 'Знайти', 'Search'],
  empty: [
    'Здесь пока нет опубликованных материалов.',
    'Тут ще немає опублікованих матеріалів.',
    'No materials have been published yet.',
  ],
  none: [
    'Ничего не найдено. Попробуйте другой запрос.',
    'Нічого не знайдено. Змініть запит.',
    'No matches. Try another search.',
  ],
  original: ['Открыть оригинал', 'Відкрити оригінал', 'Open original'],
  zoom: ['Увеличить', 'Збільшити', 'Zoom in'],
  source: ['Источник', 'Джерело', 'Source'],
  period: ['Период', 'Період', 'Period'],
  role: ['Роль', 'Роль', 'Role'],
  code: ['Номер проекта', 'Номер проєкту', 'Project ID'],
  english: ['Название на английском', 'Назва англійською', 'English title'],
  otherProjects: ['Другие проекты', 'Інші проєкти', 'Other projects'],
  otherWorks: ['Другие публикации', 'Інші публікації', 'More publications'],
  projectLink: ['Страница проекта', 'Сторінка проєкту', 'Project website'],
  expertise: ['Области экспертизы', 'Напрями експертизи', 'Areas of expertise'],
  expertiseList: [
    'Интернет вещей|Разработка и применение программного обеспечения|Аналитическое и контрольное оборудование|Информационные системы|Геоинформационные системы|Компьютерные сети и серверное оборудование',
    'Інтернет речей|Розробка і застосування програмного забезпечення|Аналітичне та контрольне обладнання|Інформаційні системи|Геоінформаційні системи|Комп’ютерні мережі та серверне обладнання',
    'Internet of Things|Software engineering and applications|Analytical and control equipment|Information systems|Geographic information systems|Computer networks and server hardware',
  ],
  layers: [
    'Контроллер|Обрабатывает измерения и готовит их к передаче по сети.|Корпус|Защищает плату и фиксирует разъёмы датчика.',
    'Контролер|Обробляє вимірювання й готує їх до передачі мережею.|Корпус|Захищає плату та фіксує роз’єми датчика.',
    'Controller|Processes measurements and prepares them for transmission over the network.|Housing|Protects the board and secures the sensor connectors.',
  ],
  authors: ['Авторские статьи', 'Авторські статті', 'Original articles'],
  bibliography: ['Библиография', 'Бібліографія', 'Bibliography'],
  city: ['Астана', 'Астана', 'Astana'],
  static: ['Без анимации', 'Без анімації', 'Disable motion'],
  motion: ['Включить анимацию', 'Увімкнути анімацію', 'Enable motion'],
  offline: ['Нет соединения', 'Немає з’єднання', 'Offline'],
}
export function ui(lang) {
  const n = langs.indexOf(lang)
  return Object.fromEntries(
    Object.entries(words).map(([key, values]) => [
      key,
      values[n].includes('|') ? values[n].split('|') : values[n],
    ]),
  )
}

const scripts = [
  [
    'Astana IT University|Научный|профиль|Доктор технических наук, профессор.\nПроректор по науке и инновациям.|О профессоре',
    'Академический путь|Опыт и|образование|От первых лекций до руководства научными проектами.|Этапы карьеры',
    'Направления исследований|Интернет|вещей|Как датчики собирают данные и передают их в информационные системы.|Все направления',
    'Избранные проекты|Пространственные|данные|Геоинформационные системы связывают рельеф, городскую среду и транспорт.|Смотреть проекты',
    'Научные работы|Карта|публикаций|Выберите точку, чтобы открыть статью.\nЛинии связывают работы по темам.|Все статьи',
    'Квалификация|Дипломы и|сертификаты|Документы об образовании, учёных степенях и профессиональных достижениях.|Открыть галерею',
    'Астана / Казахстан|Научное|сотрудничество|Astana IT University|Написать письмо',
  ],
  [
    'Astana IT University|Науковий|профіль|Доктор технічних наук, професор.\nПроректор з науки та інновацій.|Про професора',
    'Академічний шлях|Досвід та|освіта|Від перших лекцій до керівництва науковими проєктами.|Етапи кар’єри',
    'Напрями досліджень|Інтернет|речей|Як датчики збирають дані й передають їх в інформаційні системи.|Усі напрями',
    'Вибрані проєкти|Просторові|дані|Геоінформаційні системи поєднують рельєф, міське середовище та транспорт.|Переглянути проєкти',
    'Наукові праці|Карта|публікацій|Виберіть точку, щоб відкрити статтю.\nЛінії пов’язують праці за темами.|Усі статті',
    'Кваліфікація|Дипломи та|сертифікати|Документи про освіту, наукові ступені та професійні досягнення.|Відкрити галерею',
    'Астана / Казахстан|Наукова|співпраця|Astana IT University|Написати листа',
  ],
  [
    'Astana IT University|Academic|profile|Doctor of Technical Sciences, Professor.\nVice-Rector for Science and Innovation.|About the professor',
    'Academic journey|Experience &|education|From the first lectures to leading research projects.|Career timeline',
    'Research areas|Internet|of Things|How sensors collect data and transmit it to information systems.|All research areas',
    'Selected projects|Spatial|data|Geographic information systems connect terrain, urban environments and transport.|Explore projects',
    'Scientific work|Publication|map|Select a node to read a paper.\nLines connect works on the same topic.|All articles',
    'Qualifications|Degrees &|certificates|Education, academic degrees and professional achievements.|Open gallery',
    'Astana / Kazakhstan|Research|collaboration|Astana IT University|Send an email',
  ],
]
export function sceneDefaults(profile) {
  return ids.map((id, i) => ({
    id,
    type: 'scene',
    published: true,
    translations: Object.fromEntries(
      langs.map((lang, l) => {
        let [label, title, accent, summary, button] = scripts[l][i].split('|')
        if (!i && profile.names?.[lang]) [title, accent] = profile.names[lang].split(' ')
        if (i === 1 && profile.teaching?.[lang]) summary = profile.teaching[lang] + ' ' + summary
        return [
          lang,
          {
            label,
            title,
            accent,
            summary,
            button,
            target: i === 6 && profile.email ? 'mailto:' + profile.email : pages[i],
          },
        ]
      }),
    ),
  }))
}

export function localize(record, lang) {
  const t = record.translations
  const fallback = [t[lang], t.en, t.uk, t.ru].find((x) => x?.title) || {}
  return { ...record, ...fallback, ...Object.fromEntries(Object.entries(t[lang] || {}).filter(([, v]) => v)) }
}
