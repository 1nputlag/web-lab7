// Точка входу: читає аргументи командного рядка, налаштовує Express і запускає сервер.
import 'dotenv/config';
import fs from 'node:fs';
import { Command, InvalidArgumentError } from 'commander';
import express from 'express';
import multer from 'multer';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { HttpError, methodNotAllowed } from './src/errors.js';
import { setPhotoDir } from './src/photos.js';
import inventoryRouter from './src/routes/inventory.js';
import searchRouter from './src/routes/search.js';

// Порт має бути цілим числом 1–65535, інакше commander виведе помилку.
function parsePort(value) {
    const port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new InvalidArgumentError('порт має бути цілим числом від 1 до 65535');
    }
    return port;
}

// Усі три параметри обов'язкові: без будь-якого з них commander зупинить програму з помилкою.
const program = new Command()
    .name('inventory')
    .description('Сервіс інвентаризації')
    .requiredOption('-H, --host <address>', 'адреса, на якій слухає сервер')
    .requiredOption('-p, --port <number>', 'порт сервера', parsePort)
    .requiredOption('-d, --dir <path>', 'директорія для файлів фото')
    .showHelpAfterError();
program.parse();
const { host, port, dir } = program.opts();

// Директорію для фото створюємо, якщо її ще немає.
fs.mkdirSync(dir, { recursive: true });
setPhotoDir(dir);

const spec = YAML.parse(fs.readFileSync(new URL('./openapi.yaml', import.meta.url), 'utf8'));
const formsDir = new URL('./public/', import.meta.url).pathname;

const app = express();

// Розбір тіла: JSON і форми без файлів. Multipart (форма з файлом) розбирає multer у маршрутах.
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Веб-форми — окремі HTML-файли. Інші методи на цих шляхах — 405.
for (const form of ['RegisterForm.html', 'SearchForm.html']) {
    app.route(`/${form}`)
        .get((req, res) => res.sendFile(form, { root: formsDir }))
        .all(methodNotAllowed('GET', 'HEAD'));
}

app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));

app.use('/inventory', inventoryRouter);
app.use('/search', searchRouter);

// Невідомий шлях.
app.use((req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Ресурс не знайдено' });
});

// Єдиний обробник помилок: усі відповіді з помилкою мають вигляд { error, message }.
app.use((err, req, res, next) => {
    if (err instanceof HttpError) {
        if (err.headers) {
            res.set(err.headers);
        }
        return res.status(err.status).json({ error: err.error, message: err.message });
    }
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({ error: 'file_too_large', message: 'Фото більше за 5 МБ' });
        }
        return res.status(400).json({ error: 'invalid_body', message: `Некоректне поле форми: ${err.field ?? err.code}` });
    }
    // Зламаний JSON або форма (помилки express.json / express.urlencoded).
    if (err.status >= 400 && err.status < 500) {
        return res.status(400).json({ error: 'invalid_body', message: 'Тіло запиту не вдалося розібрати' });
    }
    console.error(err);
    res.status(500).json({ error: 'internal_error', message: 'Внутрішня помилка сервера' });
});

app.listen(port, host, () => {
    console.log(`Сервер працює: http://${host}:${port}`);
    console.log(`Документація: http://${host}:${port}/docs`);
    console.log(`Фото зберігаються в: ${dir}`);
});
