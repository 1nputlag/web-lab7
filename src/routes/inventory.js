// Маршрути ресурсу «річ»: /inventory, /inventory/{id} і підресурс /inventory/{id}/photo.
import express from 'express';
import { db } from '../db.js';
import { HttpError, methodNotAllowed } from '../errors.js';
import { uploadPhoto, savePhoto, removePhoto, photoPath } from '../photos.js';
import { parseId, checkBody, checkName, checkDescription, requireContentType } from '../validation.js';

const router = express.Router();

// Рядок таблиці → JSON для клієнта. Замість самого фото — посилання на нього (або null).
function toItem(row, req) {
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        photoUrl: row.photo ? `${req.protocol}://${req.get('host')}/inventory/${row.id}/photo` : null,
        createdAt: row.created_at,
    };
}

function notFound(id) {
    return new HttpError(404, 'not_found', `Річ з ідентифікатором ${id} не знайдено`);
}

// Форму з файлом браузер надсилає як multipart/form-data; інші формати тут не приймаємо.
function multipartOnly(req, res, next) {
    requireContentType(req, 'multipart/form-data');
    next();
}

// ---------- /inventory ----------

router.route('/')
    // Перелік усіх речей.
    .get(async (req, res) => {
        const rows = await db.any('SELECT * FROM items ORDER BY id');
        res.json(rows.map((row) => toItem(row, req)));
    })
    // Реєстрація нової речі (форма реєстрації): назва обов'язкова, опис і фото — ні.
    .post(multipartOnly, uploadPhoto, async (req, res) => {
        checkBody(req.body, ['name', 'description']);
        const name = checkName(req.body.name);
        const description = checkDescription(req.body.description);

        const photo = req.file ? await savePhoto(req.file) : null;
        let row;
        try {
            row = await db.one(
                'INSERT INTO items (name, description, photo, photo_type) VALUES ($1, $2, $3, $4) RETURNING *',
                [name, description, photo?.file ?? null, photo?.mime ?? null]);
        } catch (err) {
            await removePhoto(photo?.file); // запис у базу не вдався — файл не потрібен
            throw err;
        }
        res.status(201)
            .location(`/inventory/${row.id}`)
            .json(toItem(row, req));
    })
    .all(methodNotAllowed('GET', 'HEAD', 'POST'));

// ---------- /inventory/{id} ----------

router.route('/:id')
    // Одна річ.
    .get(async (req, res) => {
        const id = parseId(req.params.id);
        const row = await db.oneOrNone('SELECT * FROM items WHERE id = $1', [id]);
        if (!row) {
            throw notFound(id);
        }
        res.json(toItem(row, req));
    })
    // Зміна назви та/або опису: JSON або форма без файлів.
    .patch(async (req, res) => {
        const id = parseId(req.params.id);
        requireContentType(req, 'application/json', 'application/x-www-form-urlencoded');
        checkBody(req.body, ['name', 'description']);
        if (req.body.name === undefined && req.body.description === undefined) {
            throw new HttpError(400, 'invalid_body', 'Передайте name та/або description');
        }
        const name = req.body.name === undefined ? null : checkName(req.body.name);
        const description = req.body.description === undefined ? null : checkDescription(req.body.description);

        // COALESCE: якщо поле не передали (null), лишається старе значення.
        const row = await db.oneOrNone(
            `UPDATE items
                SET name = COALESCE($2, name), description = COALESCE($3, description)
              WHERE id = $1
          RETURNING *`,
            [id, name, description]);
        if (!row) {
            throw notFound(id);
        }
        res.json(toItem(row, req));
    })
    // Видалення речі разом із файлом фото.
    .delete(async (req, res) => {
        const id = parseId(req.params.id);
        const row = await db.oneOrNone('DELETE FROM items WHERE id = $1 RETURNING photo', [id]);
        if (!row) {
            throw notFound(id);
        }
        await removePhoto(row.photo);
        res.status(204).end();
    })
    .all(methodNotAllowed('GET', 'HEAD', 'PATCH', 'DELETE'));

// ---------- /inventory/{id}/photo ----------

router.route('/:id/photo')
    // Саме фото: Content-Type зображення і inline, щоб браузер показав його, а не завантажував.
    .get(async (req, res, next) => {
        const id = parseId(req.params.id);
        const row = await db.oneOrNone('SELECT photo, photo_type FROM items WHERE id = $1', [id]);
        if (!row) {
            throw notFound(id);
        }
        if (!row.photo) {
            throw new HttpError(404, 'photo_not_found', `У речі ${id} ще немає фото`);
        }
        res.type(row.photo_type).set('Content-Disposition', 'inline');
        res.sendFile(photoPath(row.photo), (err) => {
            if (err) {
                next(err.status === 404
                    ? new HttpError(404, 'photo_not_found', `Файл фото речі ${id} не знайдено`)
                    : err);
            }
        });
    })
    // Заміна фото: старий файл видаляється.
    .put(multipartOnly, uploadPhoto, async (req, res) => {
        const id = parseId(req.params.id);
        if (!req.file) {
            throw new HttpError(400, 'photo_required', 'Передайте файл у полі photo');
        }
        checkBody(req.body, []);
        const old = await db.oneOrNone('SELECT photo FROM items WHERE id = $1', [id]);
        if (!old) {
            throw notFound(id);
        }

        const photo = await savePhoto(req.file);
        const row = await db.oneOrNone(
            'UPDATE items SET photo = $2, photo_type = $3 WHERE id = $1 RETURNING *',
            [id, photo.file, photo.mime]);
        if (!row) {
            await removePhoto(photo.file); // річ видалили, поки ми зберігали файл
            throw notFound(id);
        }
        await removePhoto(old.photo);
        res.json(toItem(row, req));
    })
    .all(methodNotAllowed('GET', 'HEAD', 'PUT'));

export default router;
