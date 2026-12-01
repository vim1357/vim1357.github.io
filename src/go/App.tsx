import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { Reveal, Stagger } from '../components/motion'
import corgi from '../assets/go/corgi.webp'
import danya from '../assets/go/danya.webp'
import uiBg from '../assets/go/ui-bg.webp'
import uiSticker from '../assets/go/ui.svg'
import razboryBg from '../assets/go/razbory-bg.webp'
import razborySticker from '../assets/go/razbory.svg'
import preplabFace from '../assets/go/preplab-face.svg'

// Макет: Figma «Диз клуб». Страница тёмная всегда (data-theme="dark" в html).
const YEAR = 2026
const MONTH = 11 // декабрь (0-based)
const WEEKDAYS = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']

// Открытый Google-календарь «ГО (дизайн комьюнити)»: правки в нём доходят подписчикам.
const CALENDAR_ID = '6df62d46ac9cc7cb0e1f7ac05408d74ed21c7b556d4dfd41186c4be74b65c927@group.calendar.google.com'
// На iPhone и iPad подписка идёт через Apple Календарь, везде ещё через Google.
const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const SUBSCRIBE_URL = isIOS
  ? `webcal://calendar.google.com/calendar/ical/${encodeURIComponent(CALENDAR_ID)}/public/basic.ics`
  : `https://calendar.google.com/calendar/u/0?cid=${btoa(CALENDAR_ID)}`

const offset = (new Date(YEAR, MONTH, 1).getDay() + 6) % 7 // неделя с понедельника
const daysInMonth = new Date(YEAR, MONTH + 1, 0).getDate()

const SPRING = { type: 'spring', stiffness: 260, damping: 30 } as const

type Meetup = {
  /** Начало по Москве, `TBD` — ещё неизвестно. */
  time?: string
  /** Ещё не объявлено: всё серым. */
  muted?: boolean
  /** Текст в клетке по строкам, вместо короткой подписи. */
  cellText?: string[]
  title: string
  /** Подпись под заголовком на большой карточке. */
  note?: string
  /** Светлые карточка и клетка. */
  tone?: 'yellow' | 'white' | 'ui' | 'sky'
  /** Морда или знак: по центру карточки и внизу клетки. */
  mark?: string
}

const TONE = {
  yellow: 'bg-go text-black',
  white: 'bg-white text-black',
  // Цвета неба с картинок, чтобы градиент уходил в них без стыка.
  ui: 'bg-[#729ae0] text-black',
  sky: 'bg-[#4a98ea] text-black',
} as const

const TBD = 'время уточняется'

const SOON: Meetup = { title: 'Скоро анонсируем', cellText: ['Скоро', 'анонсируем'], muted: true }

const MEETUPS: Record<number, Meetup> = {
  3: {
    time: '19:00 МСК',
    cellText: ['Андрей х', 'Duo Sapiens:', 'про найм'],
    title: 'Андрей × Duo Sapiens: про найм',
    note: 'Поговорим про нанимающую сторону, текущие этапы найма, что вообще происходит на рынке и роль AI в найме',
    tone: 'yellow',
  },
  4: {
    time: '19:30 МСК',
    title: 'UI-подход',
    note: 'Разберём, как генерить UI-виджеты: пайплайн и результат (спойлер: он не очень удачный). Небольшая встреча, теория',
    tone: 'ui',
  },
  9: {
    time: '18:00 МСК',
    title: 'Виталик Унанян',
    note: 'Питч и защита решения\nКак презентовать своё решение бизнесу или команде и не утонуть в тысячах правок от них',
    tone: 'sky',
  },
  10: { time: '18:30 МСК', title: 'UI-практика', note: 'Рисуем виджеты вместе в Figma', tone: 'ui' },
  15: {
    time: TBD,
    title: 'Даня Плютенко',
    note: 'Тема: «Как участвовал в хакатоне от Figma и сделал веб-приложение». Вдвоём, в паре с дизайнером',
  },
  17: {
    time: '18:00 МСК',
    cellText: ['preplab.ru x', 'метрики для', 'дизайнеров'],
    title: 'preplab.ru x метрики для дизайнеров',
    note: 'Разберём, как дизайнеру работать с метриками на примере продукта на разных его стадиях: от идеи до первой выручки',
    tone: 'white',
    mark: preplabFace,
  },
  18: {
    time: '18:00 МСК',
    title: 'Разборы кейсов и процессов',
    note: 'Смотрим, как устроены процессы и работа внутри компании у конкретных людей, слушаем лайв-фидбэк. Если есть что сказать, задаём вопросы',
  },
  22: SOON,
  23: { time: TBD, title: 'UI-практика', note: 'Тему скоро допишем', tone: 'ui' },
  28: SOON,
}

// Открываем на ближайшей встрече, а вне декабря на первой.
const initialDay = () => {
  const now = new Date()
  const today = now.getFullYear() === YEAR && now.getMonth() === MONTH ? now.getDate() : 1
  const days = Object.keys(MEETUPS).map(Number)
  return days.find((d) => d >= today) ?? days[0] ?? 1
}

/**
 * Своё наполнение карточки вместо обычной из MEETUPS. Внутри правил нет: любой JSX,
 * фото на весь фон, canvas, ASCII-анимация. Карточка сама ничего не рисует,
 * только режет по скруглению (overflow-hidden) и анимирует появление.
 *
 * Чтобы текст/блоки появлялись по очереди, оборачивай их в <Item>.
 * Пример: CONTENT[7] = <><Item>…</Item><Item>…</Item></>
 */
const CONTENT: Record<number, ReactNode> = {}

type CellArt = { node: ReactNode; darkNumber?: boolean }

/** Слой внутри клетки: позиция и размер в процентах от клетки, как в макете. */
function Layer({ src, box }: { src: string; box: [left: number, top: number, width: number, height: number] }) {
  const [left, top, width, height] = box
  return (
    <img
      src={src}
      alt=""
      className="absolute max-w-none object-cover"
      style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
    />
  )
}

// Одна на все UI-практики. Низ светлый (облака), поэтому число тёмное.
const UI_ART: CellArt = {
  darkNumber: true,
  node: (
    <>
      <Layer src={uiBg} box={[-153.75, -1.45, 272.5, 153.75]} />
      <Layer src={uiSticker} box={[21.89, 19.97, 52.9, 50]} />
    </>
  ),
}

/** Картинка на всю клетку календаря (макет: Figma «Диз клуб», node 1:5). */
const CELL_ART: Record<number, CellArt> = {
  4: UI_ART,
  10: UI_ART,
  23: UI_ART,
  9: { node: <Layer src={corgi} box={[0, 0, 100, 100]} /> },
  15: { node: <Layer src={danya} box={[-85.9, -36.5, 271.9, 271.9]} /> },
  18: {
    node: (
      <>
        <Layer src={razboryBg} box={[-17.5, -100.2, 128.75, 230]} />
        <Layer src={razborySticker} box={[11.25, 21.25, 78.2, 57.18]} />
      </>
    ),
  },
}

type CardVisual = {
  node: ReactNode
  /** С какой высоты картинка начинает растворяться в цвете карточки, %. */
  fadeFrom?: number
}

const UI_VISUAL: CardVisual = { node: UI_ART.node, fadeFrom: 62 }

/** Картинка сверху большой карточки, квадратом во всю ширину. */
const CARD_VISUAL: Record<number, CardVisual> = {
  4: UI_VISUAL,
  10: UI_VISUAL,
  23: UI_VISUAL,
  // Лицо внизу кадра, поэтому растворяем только самый край.
  9: { node: <Layer src={corgi} box={[0, 0, 100, 100]} />, fadeFrom: 75 },
  // На большой карточке фото целиком: кроп из клетки здесь мылит.
  15: { node: <Layer src={danya} box={[0, 0, 100, 100]} /> },
  18: { node: CELL_ART[18].node, fadeFrom: 70 },
}

// Контейнер смены контента: старое уходит в блюр вверх, новое поднимается снизу,
// дети (<Item>) подтягиваются по очереди.
const panel = (reduce: boolean): Variants =>
  reduce
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: 0.2 } },
        exit: { opacity: 0, transition: { duration: 0.1 } },
      }
    : {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: 0.2, staggerChildren: 0.07 } },
        exit: { opacity: 0, filter: 'blur(8px)', transition: { duration: 0.16 } },
      }

const item = (reduce: boolean): Variants =>
  reduce
    ? { hidden: { opacity: 0 }, visible: { opacity: 1 } }
    : {
        hidden: { opacity: 0, y: 18, filter: 'blur(10px)' },
        visible: { opacity: 1, y: 0, filter: 'blur(0px)', transition: SPRING },
      }

export function Item({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = !!useReducedMotion()
  return (
    <motion.div className={className} variants={item(reduce)}>
      {children}
    </motion.div>
  )
}

function MeetupCard({ day, meetup }: { day: number; meetup: Meetup }) {
  const date = new Date(YEAR, MONTH, day)
  const weekday = date.toLocaleDateString('ru-RU', { weekday: 'long' })
  const month = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
  const soft = meetup.tone ? 'text-black/60' : 'text-muted'
  const visual = CARD_VISUAL[day]
  const mask = `linear-gradient(to bottom, #000 ${visual?.fadeFrom ?? 50}%, transparent)`
  const when = (
    <Item className={`text-sm leading-5 ${soft}`}>
      {weekday}, {month}
      {meetup.time && ` · ${meetup.time}`}
    </Item>
  )
  return (
    <div
      className={`relative flex h-full flex-col p-6 ${visual ? 'justify-end gap-3' : 'justify-between'} ${meetup.tone ? TONE[meetup.tone] : ''}`}
    >
      {visual && (
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 aspect-square overflow-hidden"
          style={{ maskImage: mask, WebkitMaskImage: mask }}
        >
          {visual.node}
        </div>
      )}
      {meetup.mark && (
        <Item className="absolute left-1/2 top-[14%] w-[34%] -translate-x-1/2">
          <img src={meetup.mark} alt="" className="w-full" />
        </Item>
      )}
      {!visual && when}
      <div className="relative">
        {visual && when}
        <Item className={visual ? 'mt-2' : undefined}>
          <h2
            className={`text-balance text-[28px] font-normal leading-8 tracking-[-0.04em] xl:text-[32px] xl:leading-9 ${meetup.muted ? 'text-muted' : ''}`}
          >
            {meetup.title}
          </h2>
          {meetup.note && <p className={`mt-3 whitespace-pre-line text-sm leading-5 xl:text-base ${soft}`}>{meetup.note}</p>}
        </Item>
      </div>
    </div>
  )
}

function Placeholder({ day }: { day: number }) {
  const date = new Date(YEAR, MONTH, day)
  const weekday = date.toLocaleDateString('ru-RU', { weekday: 'long' })
  const month = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
  return (
    <div className="flex h-full flex-col justify-between p-6">
      <Item className="text-sm leading-5 text-muted">{weekday}</Item>
      <Item>
        <div className="text-[72px] font-normal leading-none tracking-[-0.06em] tabular-nums opacity-20">
          {day}
        </div>
        <div className="mt-2 text-base leading-5 text-muted">{month}</div>
      </Item>
    </div>
  )
}

function Cell({
  day,
  selected,
  onSelect,
}: {
  day: number
  selected: boolean
  onSelect: (day: number) => void
}) {
  const meetup = MEETUPS[day]
  const tone = meetup?.tone
  const art = CELL_ART[day]
  return (
    <button
      type="button"
      onClick={() => onSelect(day)}
      aria-pressed={selected}
      aria-label={meetup ? `${day} декабря: ${meetup.title}` : `${day} декабря`}
      className={`group @container relative block aspect-square w-full cursor-pointer rounded-[22%] transition-[transform,background-color] duration-200 ease-out hover:-translate-y-0.5 ${
        selected
          ? 'outline-1 outline-offset-2 outline-white outline-solid'
          : 'outline-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/50 focus-visible:outline-solid'
      } ${
        tone
          ? TONE[tone]
          : meetup && !meetup.muted
            ? 'bg-widget hover:bg-line/40'
            : 'bg-surface-2 hover:bg-line/40'
      }`}
    >
      {art && <span className="absolute inset-0 overflow-hidden rounded-[inherit]">{art.node}</span>}
      {meetup?.cellText && (
        <span
          aria-hidden
          className={`absolute left-[10%] top-[10%] text-left text-[11cqw] leading-[1.2] ${meetup.muted ? 'text-muted' : ''}`}
        >
          {meetup.cellText.map((line) => (
            <span key={line} className="block whitespace-nowrap">
              {line}
            </span>
          ))}
        </span>
      )}
      {meetup?.mark && (
        <img src={meetup.mark} alt="" className="absolute bottom-[10%] left-[10%] w-[22%]" />
      )}
      <span
        className={`absolute bottom-[9%] right-[12%] text-[10px] leading-3 tabular-nums transition-colors duration-200 lg:text-xs lg:leading-4 ${
          art
            ? art.darkNumber
              ? 'text-black'
              : // Без подложки белое число на фото теряется, поэтому мягкая тень.
                'text-primary [text-shadow:0_0_3px_rgb(0_0_0),0_0_6px_rgb(0_0_0/0.7)]'
            : tone
              ? 'text-black'
              : selected
                ? 'text-primary'
                : 'text-muted group-hover:text-primary'
        }`}
      >
        {day}
      </span>
    </button>
  )
}

export default function App() {
  const [selected, setSelected] = useState(initialDay)
  const cardRef = useRef<HTMLDivElement>(null)
  const reduce = !!useReducedMotion()
  const stripRef = useRef<HTMLDivElement>(null)

  // Лента на телефоне открывается на выбранном дне.
  useEffect(() => {
    const strip = stripRef.current?.firstElementChild
    const cell = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip || !cell || strip.scrollWidth <= strip.clientWidth) return
    strip.scrollLeft += cell.getBoundingClientRect().left - strip.getBoundingClientRect().left
  }, [])

  const onSelect = (day: number) => {
    setSelected(day)
    // На планшете календарь сверху, карточка снизу: подскроллить к ней.
    // На телефоне лента низкая, карточка и так видна.
    if (window.matchMedia('(min-width: 640px) and (max-width: 1023px)').matches) {
      cardRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-primary lg:px-8">
      <main className="flex w-full max-w-[1380px] flex-col gap-8 lg:gap-12">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[32px] font-normal leading-9 tracking-[-0.04em]">
              Комьюнити «Го»
            </h1>
            <p className="mt-1 text-base leading-5 text-muted">Декабрь, 2026</p>
          </div>
          <a
            href={SUBSCRIBE_URL}
            target={isIOS ? undefined : '_blank'}
            rel="noreferrer"
            className="flex h-10 items-center rounded-full bg-go px-5 text-base leading-5 text-black outline-offset-2 transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline-1 focus-visible:outline-white focus-visible:outline-solid"
          >
            Подписаться на календарь
          </a>
        </Reveal>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,931fr)_minmax(0,424fr)] lg:gap-[1.8%]">
          <div className="flex min-w-0 flex-col gap-3 lg:gap-6">
            <Reveal delay={0.05}>
              <div className="hidden grid-cols-7 gap-1.5 sm:grid lg:gap-2.5">
                {WEEKDAYS.map((d) => (
                  <div
                    key={d}
                    className="flex h-5 items-center justify-center rounded-full bg-surface-2 text-xs leading-4 lg:h-8 lg:text-base lg:leading-5"
                  >
                    {d}
                  </div>
                ))}
              </div>
            </Reveal>

            {/* Телефон: лента на 3–4 дня в экране. От sm: сетка месяца. */}
            <div ref={stripRef}>
              <Stagger
                className="-mx-4 grid snap-x snap-mandatory scroll-px-4 auto-cols-[28%] grid-flow-col gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:snap-none sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-7 sm:gap-1.5 sm:overflow-visible sm:p-0 max-sm:[&>*]:snap-start max-sm:[&>*:has(>[data-pad])]:hidden lg:gap-2.5"
                stagger={0.015}
                y={12}
              >
                {Array.from({ length: offset }, (_, i) => (
                  <div key={`pad-${i}`} data-pad aria-hidden />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => (
                  <div key={i + 1} className="flex flex-col gap-2">
                    <div className="flex h-6 items-center justify-center rounded-full bg-surface-2 text-xs leading-4 sm:hidden">
                      {WEEKDAYS[(offset + i) % 7]}
                    </div>
                    <Cell day={i + 1} selected={selected === i + 1} onSelect={onSelect} />
                  </div>
                ))}
              </Stagger>
            </div>
          </div>

          {/* Правая карточка: на десктопе равна по высоте календарю, на мобиле идёт под ним. */}
          <Reveal delay={0.1} className="flex scroll-mt-4 flex-col">
            <div
              ref={cardRef}
              className="relative mx-auto aspect-[3/5] w-full max-w-[440px] overflow-hidden rounded-[32px] bg-surface-2 lg:mx-0 lg:aspect-auto lg:max-w-none lg:flex-1"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selected}
                  className="absolute inset-0"
                  variants={panel(reduce)}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                >
                  {CONTENT[selected] ??
                    (MEETUPS[selected] ? (
                      <MeetupCard day={selected} meetup={MEETUPS[selected]} />
                    ) : (
                      <Placeholder day={selected} />
                    ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </main>
    </div>
  )
}
