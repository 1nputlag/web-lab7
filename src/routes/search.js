// Пошук речі за ідентифікатором (форма пошуку): GET /search?id=5&includePhoto=on
import express from 'express';
import { db } from '../db.js';
import { HttpError, methodNotAllowed } from '../errors.js';
import { parseId } from '../validation.js';

const router = express.Router();

router.route('/')
    .get(async (req, res) => {
        const id = parseId(req.query.id);
        // Увімкнений прапорець браузер надсилає як includePhoto=on, вимкнений — не надсилає взагалі.
        const includePhoto = req.query.includePhoto !== undefined;

        const row = await db.oneOrNone('SELECT * FROM items WHERE id = $1', [id]);
        if (!row) {
            throw new HttpError(404, 'not_found', `Річ з ідентифікатором ${id} не знайдено`);
        }

        const result = {
            id: row.id,
            name: row.name,
            description: row.description,
            createdAt: row.created_at,
        };
        if (includePhoto) {
            result.photoUrl = row.photo ? `${req.protocol}://${req.get('host')}/inventory/${row.id}/photo` : null;
        }
        res.json(result);
    })
    .all(methodNotAllowed('GET', 'HEAD'));

export default router;
