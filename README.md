# Schedule

A daily planner for one person: hours, money, the college week, and a todo list in one place. It starts empty. You choose the activities, wallets, projects and schedule.

The interface comes in **English and Indonesian**. Switch with the button in the header, on the sign in page, or in Settings.

![The Today page with sample data](docs/today.webp)

The pictures on this page use sample data. This repository ships without any data.

## What is inside

**Habit.** A day is split into half hours. Fill it by brushing over the grid, dragging a stretch of hours, or typing "sleep 10pm-5am, class 8-10". Every activity has its own color and points, and the charts show how you sleep, study and rest over time.

![The hour grid for a month](docs/habit-month.webp)

**Planner.** Add money with one sentence, for example "lunch 25k cash". The app works out what is really free after debts are set aside, and how much is safe to spend today.

![Free money and the latest entries](docs/planner.webp)

**College.** One week you can drag around. An event without a clear time can be parked for a while, or sent back to the task list.

![The week and the parking spot](docs/college.webp)

**Todolist.** Today, upcoming, board, list and calendar, with projects, tags, priorities, repeats and search. It has its own address and can only see tasks, never money or daily notes.

Every page has a light and a dark theme, works with the keyboard, and still opens offline. From Chrome and similar browsers the app can be installed on a laptop or phone.

![On a phone, dark theme](docs/phone.webp)

## Run it

You need Node.js 22.18 or newer.

```bash
npm install
npm run setup
npm run build
npm start
```

`npm run setup` asks for a name and password, then shows a key for an authenticator app (Google Authenticator, Aegis and the like). After `npm start`, open <http://schedule.localhost:3007>. The todo list is at <http://todolist.localhost:3007>.

Your data stays in the `data/` folder on your computer, in one SQLite file. Git ignores that folder. Backup and export are on the Settings page.

## Starting from empty

1. Open Habit, then Set up, and add activities such as Sleep, Class and Meals.
2. Open Planner, then Set up, and add wallets and categories.
3. Add projects in Todolist, under List.
4. Fill in your week in College.

## AI assistant (optional)

Copy `.env.example` to `.env` and fill in `AI_KEY`. The default is Gemini. Any other service that speaks the OpenAI chat format works through `AI_URL` and `AI_MODEL`. When you ask something, a summary of the notes it needs is sent to that service. Suggestions from the AI wait for your approval before they are saved. Without a key, everything else keeps working.

## Languages

New visitors get the language of their browser: Indonesian for an Indonesian browser, English for the rest. Set `APP_LANG=en` or `APP_LANG=id` in `.env` to fix the starting language.

The source texts in `web/src` are Indonesian, and [`web/lang/en.ts`](web/lang/en.ts) holds the English for each of them. The build puts both in the page, so switching also works offline. After changing a text, run `npm run lang` to see which ones still need English. The tests check the same thing.

Quick sentences are understood in both languages, whichever one the interface uses. Amounts are shown in rupiah. To use another currency, change [`shared/money.ts`](shared/money.ts).

## Code layout

| Folder | What it holds |
| --- | --- |
| `web/` | The interface, React and plain CSS |
| `shared/` | Rules used on both sides: money, scores, dates, reading sentences |
| `server/` | A small local program that stores data and checks sign in |
| `scripts/` | Setup, translations, build compression, and import from an export |
| `tests/` | Automated tests, run with `npm test` |

The program in `server/` only accepts connections from the same computer and needs no extra packages. The reasons behind the look are in [DESIGN.md](DESIGN.md).

## License

MIT, see [LICENSE](LICENSE).
