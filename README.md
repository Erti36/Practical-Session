scr/
├── cli/                            # Команди та взаємодія з користувачем
│   ├── CommandIO.ts                # Контракт вводу/виводу команд
│   ├── Presenter.ts                # Термінальний ввід, делегування відображення
│   ├── CharactersCommands.ts
│   ├── Command.ts                  # Command для команд текстового CLI
│   └── TextCommands.ts
├── core/                           # Незалежні моделі та логіка застосунку
│   ├── characters/
│   │   ├── Character.ts
│   │   ├── CharacterDataSource.ts  # Порт доступу до конфігурацій
│   │   ├── CharacterTextPresenter.ts
│   │   ├── CombatStrategy.ts       # Strategy вибору цілі та здібності
│   │   ├── GameObserver.ts         # Observer подій битви та адаптер Display
│   │   └── Game.ts
│   ├── ports/
│   │   └── Display.ts              # Порт відображення
│   └── text/
│       ├── Header.ts
│       ├── Image.ts
│       ├── Link.ts
│       ├── Paragraph.ts
│       ├── TextDocument.ts
│       └── TextElement.ts
└── infra/                          # Адаптери зовнішніх джерел і консолі
    ├── display/ConsoleDisplay.ts
    ├── webapi/                     # HTTP-клієнт Genshin API та адаптація даних
    │   ├── GenshinApiClient.ts
    │   └── GenshinApiDataSource.ts
    └── data/
        └── DataManager.ts          # Серіалізація стану гри

tests/
├── core/
│   ├── Character.test.ts           # Тести логіки персонажів
│   ├── Game.test.ts                # Тести ігрової логіки
│   └── TextDocument.test.ts        # Тести моделі тексту
├── infra/DataManager.test.ts       # Тести інфраструктури
└── cli/
    ├── RemoteCharactersCommands.test.ts # API-команди персонажів
    └── TextCommands.test.ts        # Тести команд текстового редактора

Тести написані на Jest і запускаються командою npm test.

Запуск:
(npm i)                              # Библиотеки
ts-node scr/main.ts --text
ts-node scr/main.ts --chars
ts-node scr/main.ts --battle
ts-node scr/main.ts
npm run build
npm start
npm test                             # Jest unit test
npm test -- --coverage               # Jest unit test (coverage report)

У режимі `--chars` команди `characters` і `weapons` показують дані Genshin API, `create` створює персонажа за його ID, `equip` екіпірує зброєю, а `show <ім'я>` виводить структурований профіль. Команда `battle` пропонує вибрати учасників серед персонажів, створених у поточному сеансі. 
Режим `--battle` завантажує вибраних за ID персонажів безпосередньо з API, дозволяє вибрати для кожного зброю й запускає покроковий бій. У бою команди `turn`, `status`, `history`, `save` і `load` виконують хід, показують стан/історію та працюють зі збереженням `game-state/game.json`. Після кожного успішного ходу стан зберігається автоматично.
Каталоги персонажів і зброї завантажуються з https://genshin.jmp.blue/; локальні JSON-каталоги видалено. Збереження гри як і раніше серіалізуються окремим `DataManager`; він більше не є джерелом персонажів або предметів.

## Поведінкові шаблони

- **Command** — `TextCommands` розбирає введення й делегує його окремим об'єктам `Command`; кожна команда виконується незалежно від циклу CLI.
- **Strategy** — `Game` передає вибір цілі та здібності `CombatStrategy`. `RandomCombatStrategy` зберігає початкову випадкову поведінку, а альтернативні стратегії можна підставити без зміни логіки бою.
- **Observer** — `Game` публікує події через `GameObserver`; адаптер `DisplayGameObserver` забезпечує той самий вивід, а інші підписники можуть незалежно реагувати на події.
- **Memento** — `Game.toSnapshot()` створює від'єднаний знімок стану, а `Game.fromSnapshot()` відновлює гру. `DataManager` зберігає та читає цей знімок, не змінюючи живі об'єкти гри.
- **Mediator** — `Game` координує взаємодію персонажів під час бою; персонажі не викликають один одного напряму.

Ігровий режим і редактор залишаються в одному застосунку: `--text`, `--chars` і `--battle` обирають відповідний режим без повернення до старого поділу на окремі проєкти.

## Практична 13: консольний інтерфейс

Дизайн-документ: [docs/DESIGN.md](docs/DESIGN.md)

Режим `--chars` підтримує повний цикл теми 1: оновлення каталогу API, перегляд профілю й графіки, створення/екіпіювання персонажів та збереження роду в `game-state/characters.json`.

Режим `--battle` і команда `battle` підтримують тему 2: вибір персонажів, ручне виконання покрокових дій, перегляд історії та збереження/відновлення гри у `game-state/game.json`. Правила формул і модель бізнес-логіки описані у [docs/DESIGN.md](docs/DESIGN.md).

## Практичне заняття 16: графічний інтерфейс

Нативний графічний застосунок на Electron відкривається командою `npm run gui`. Розділ «Каталог» показує прокручуваний список персонажів із портретами, описом та здібностями з API; пошук і вибір персонажів доступні у вікні. Розділ «Битва» дозволяє почати гру з вибраними героями, виконувати ходи, переглядати журнал і зберігати/завантажувати гру з `game-state/game.json`. Гарячі клавіші: `Ctrl+1` — каталог, `Ctrl+2` — битва, `Ctrl+F` — пошук, `Ctrl+S` — зберегти. CLI-режими залишаються доступними та використовують ту саму бізнес-логіку і файл збереження.

`npm run build:desktop` компілює Electron main process. Деталі IPC-безпеки, структури вікна й обробки подій описані у [docs/DESIGN.md](docs/DESIGN.md).