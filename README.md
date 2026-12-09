# Сервіс інвентаризації (лабораторна робота № 7)

Веб-сервіс на Express.js 5 для обліку речей: назва, опис і фото. Дані зберігаються в PostgreSQL, фото — файлами на диску. Сервер і база працюють у Docker.

## Запуск

Потрібні Git і Docker Desktop.

```bash
git clone https://github.com/1nputlag/web-lab7.git
cd web-lab7
cp .env.sample .env        # впишіть свій пароль у DB_PASSWORD
docker compose up --build
```

Після запуску:

- форма реєстрації — http://localhost:8080/RegisterForm.html
- форма пошуку — http://localhost:8080/SearchForm.html
- документація Swagger UI — http://localhost:8080/docs
- відлагоджувач Node.js — порт 9229 (Chrome → `chrome://inspect`)

Сервер приймає три обов'язкові аргументи командного рядка (у контейнері їх підставляє `compose.yaml` з `.env`):

```bash
node main.js --host 0.0.0.0 --port 8080 --dir /data/photos
```

Зупинка: `docker compose down` (дані й фото зберігаються в томах `db-data` і `photos`).

## Таблиця API

Ресурс — **річ** (`/inventory/{id}`), її **фото** — підресурс (`/inventory/{id}/photo`). `{id}` — ціле додатне число, яке формує база.

| Дія | Метод і шлях | Тіло запиту (Content-Type) | Успіх | Помилки |
|---|---|---|---|---|
| Форма реєстрації | `GET /RegisterForm.html` | — | 200 `text/html` | 405 |
| Форма пошуку | `GET /SearchForm.html` | — | 200 `text/html` | 405 |
| Зареєструвати річ | `POST /inventory` | `multipart/form-data`: `name`* (рядок до 200), `description` (рядок до 2000), `photo` (файл JPEG/PNG/GIF/WebP до 5 МБ) | 201 `application/json` Item, заголовок `Location: /inventory/{id}` | 400, 413, 415, 405 |
| Перелік речей | `GET /inventory` | — | 200 `application/json` масив Item | 405 |
| Одна річ | `GET /inventory/{id}` | — | 200 `application/json` Item | 400, 404, 405 |
| Змінити назву/опис | `PATCH /inventory/{id}` | `application/json` або `application/x-www-form-urlencoded`: `name`, `description` (хоча б одне) | 200 `application/json` Item | 400, 404, 415, 405 |
| Видалити річ | `DELETE /inventory/{id}` | — | 204 (без тіла) | 400, 404, 405 |
| Отримати фото | `GET /inventory/{id}/photo` | — | 200 `image/jpeg` / `image/png` / `image/gif` / `image/webp`, `Content-Disposition: inline` | 400, 404, 405 |
| Замінити фото | `PUT /inventory/{id}/photo` | `multipart/form-data`: `photo`* (файл) | 200 `application/json` Item | 400, 404, 413, 415, 405 |
| Пошук за id (форма пошуку) | `GET /search?id={id}&includePhoto=on` | — (поля в рядку запиту) | 200 `application/json` SearchResult | 400, 404, 405 |

\* — обов'язкове поле. Будь-яка операція може повернути 500, якщо база недоступна.

**Item** (відповідь): `id` (integer), `name` (string), `description` (string), `photoUrl` (string або `null`), `createdAt` (date-time). `id`, `photoUrl` і `createdAt` формує лише сервер.

**SearchResult**: те саме, що Item, але `photoUrl` є лише тоді, коли в запиті є `includePhoto` (браузер надсилає `includePhoto=on` для увімкненого прапорця і нічого — для вимкненого).

**Помилка** (усі коди 4xx і 5xx): `{ "error": "<код>", "message": "<опис>" }`.

| Код | `error` | Коли |
|---|---|---|
| 400 | `invalid_id` | `{id}` не є цілим додатним числом |
| 400 | `name_required` | немає назви або вона порожня |
| 400 | `invalid_photo` | файл не є зображенням JPEG/PNG/GIF/WebP (перевіряється за вмістом файлу) |
| 400 | `photo_required` | при заміні фото не передано файл |
| 400 | `invalid_body` | тіло не розібрано, невідоме поле або порожній PATCH |
| 404 | `not_found` | речі з таким `{id}` немає або невідомий шлях |
| 404 | `photo_not_found` | у речі ще немає фото |
| 405 | `method_not_allowed` | шлях існує, але метод не підтримується; заголовок `Allow` перелічує дозволені методи |
| 413 | `file_too_large` | файл більший за 5 МБ |
| 415 | `unsupported_media_type` | тіло в непідтримуваному форматі (неправильний `Content-Type`) |
| 500 | `internal_error` | внутрішня помилка, наприклад база недоступна |

## Тестування

`collection.json` — колекція Postman (42 запити, кожен код стану з таблиці). Адреса сервера — змінна колекції `baseUrl`. Перед запуском:

1. У Postman: Settings → General → Working directory — корінь цього репозиторію (звідти беруться файли з `test-files/`).
2. Створіть файл більше 5 МБ для перевірки 413: `dd if=/dev/zero of=test-files/big.jpg bs=1m count=6`.
3. Запускайте папки по порядку (Run collection). Папку «500» — лише при зупиненій базі (`docker compose stop db`).
