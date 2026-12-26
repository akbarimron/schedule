# Schedule, design direction

Design Read: a personal daily tool (hour tracker, money, college week, todo) for one student who opens it a dozen times a day on a phone and a laptop, in an editorial language of cream, ink and ember.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 2

## Visual language
Cream, ink, white, and one ember accent. The typeface is Outfit, which grows heavier as a title enters. One motion curve, `cubic-bezier(0.05, 0.7, 0.1, 1)`. One thick line that takes a different role on each page.

## Motif: one line, several roles
| Place | What the line becomes |
| --- | --- |
| Navigation | an ember line that slides to the active page |
| Today | your day, 24 hours from left to right |
| Habit | 24 hours filled with activity colors |
| Planner | your money, with hatching on the part that already has a purpose |
| College | the "now" line moving down the week |
| Todolist | the line that crosses out a finished task |

## Tokens
| Token | Light | Dark | Reason |
| --- | --- | --- | --- |
| canvas | #fbf9f5 | #14100c | page ground |
| ice | #f3ede3 | #1d1813 | second surface, separates without a line |
| surface | #ffffff | #231d17 | where data is read |
| mist | #e2d8c9 | #3a3128 | soft divider |
| edge | #8a7d6c | #867865 | input borders, at least 3 to 1 |
| ink | #1b1611 | #f6efe4 | titles and numbers |
| body | #554c42 | #cdbfae | text |
| hint | #6a6055 | #ab9d8c | captions |
| ember | #d23c07 | #ff6a35 | the one accent, only for the motif line, the main action, and "now" |
| board | #11694a | #4fbf93 | chalkboard green, for safe money and done |

Each page has its own ground within one family: ember for Habit, chalkboard green for Planner, ink for College, paper for Todolist. You can tell where you are without reading the title.

Charts use four colors in a fixed order, checked for color blindness in both themes:
light #d23c07, #1f7a57, #c48a12, #3a6fb0; dark #f0602c, #2fa57a, #c9922a, #5f8fd6.

## Decisions and reasons
- Sections within a page (Overview, Transactions, Debts) always sit right under the navigation and stick with it. They are in the same place everywhere and do not scroll away.
- In College, the "now" line passes behind event boxes so their titles stay readable. The event in progress gets a thick frame.
- There is no sidebar and no row of number cards. Each page opens with the one thing people look for most: the hour, the free money, or the next task.
- Navigation is large text tabs on a laptop and a bottom bar on a phone, because there are only five places to go.
- Outfit is round and its weight can be tuned finely, so titles can grow heavier as they enter. Numbers use fixed widths to keep money columns straight.
- Radius: 4 px for cells, 10 px for controls, 18 px for panels. Full circles are only for checkmarks.
- Shadows are only for layers that really float: menus, sheets, a card being dragged.
- Icons are drawn for this app with a 2.4 px line to match the motif. They appear only where the meaning is clear, the rest is text.
- Motion has a job. The motif line leads the eye to the active page, filled cells follow the direction of the brush, a finished task is crossed out and then moves down. Nothing loops forever. The "reduce motion" setting of the device is respected.
- The app icon is the S from Outfit on ember. It is a placeholder, not a logo.

## Drag, seats, popup and archive
- Everything that can be dragged uses one movement. The row lifts and follows the pointer, a dashed gap shows where it will land, other rows make room, then the row settles. Places that can receive it turn light ember. There is always another way through a menu or the keyboard.
- Picking a time looks like a seat map, because you are looking for a free spot, and that is quicker to see than to type. Taken seats use the color of their category and can still be moved. You set the minutes per seat and the opening hours.
- Tapping a task or event opens a popup next to it without covering the page. From there you can open it in full or in split screen. The default is in Settings. Split screen needs a wide screen.
- Finished tasks stay visible until you archive them. Archived ones become faded rows with a dashed line and can be opened again. Their text still passes contrast, only the decoration fades.
- Notices appear inside the open sheet, above its buttons, so Undo can always be pressed.
- A menu is never taller than the screen. The rest scrolls inside it.
- Parking exists so you are allowed to be unsure. A parked event remembers where it came from, does not count as filled time, and stays visible when you change weeks. On wide screens it sits above the task list, on small ones it is a bar above the bottom menu.
- Dashed targets only show while something is being dragged. The card in your hand shrinks over a target so its text can be read.
- A flag on an event means the task is important or high priority. Details are in the list, because the event box is too narrow for many tags.

## Two languages
- The language changes the whole page at once and reloads it, so dates, numbers and labels never mix.
- Weekday names in the College header are short in English, because "Wednesday" does not fit next to the date.
- A text gets its own sentence in each language. Word order and plurals follow the language, not the source.

## Installed as an app
- Pages open from the copy on the device first, then fetch the new version behind it. The new version takes over right away only when you have just opened the app and have not typed anything.

## Durations
Press 120 ms, open a card 240 ms, a sheet 340 ms, change page 420 ms. Leaving is always faster than entering.
