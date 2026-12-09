// Перевірка вхідних даних. Помилки кидаються як HttpError з кодом 400.
import { HttpError } from './errors.js';

export const MAX_NAME_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 2000;

// Ідентифікатор — ціле додатне число.
export function parseId(value) {
    if (typeof value !== 'string' || !/^[1-9][0-9]{0,9}$/.test(value) || Number(value) > 2147483647) {
        throw new HttpError(400, 'invalid_id', 'Ідентифікатор має бути цілим додатним числом');
    }
    return Number(value);
}

// Тіло має бути об'єктом і містити лише дозволені поля.
export function checkBody(body, allowedFields) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'invalid_body', 'Тіло запиту має бути об\'єктом із полями');
    }
    for (const field of Object.keys(body)) {
        if (!allowedFields.includes(field)) {
            throw new HttpError(400, 'invalid_body', `Невідоме поле "${field}"`);
        }
    }
}

// Назва обов'язкова: непорожній рядок до 200 символів (пробіли по краях обрізаються).
export function checkName(value) {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new HttpError(400, 'name_required', 'Назва речі обов\'язкова');
    }
    const name = value.trim();
    if (name.length > MAX_NAME_LENGTH) {
        throw new HttpError(400, 'invalid_body', `Назва довша за ${MAX_NAME_LENGTH} символів`);
    }
    return name;
}

// Опис необов'язковий: рядок до 2000 символів.
export function checkDescription(value) {
    if (value === undefined) {
        return '';
    }
    if (typeof value !== 'string') {
        throw new HttpError(400, 'invalid_body', 'Опис має бути рядком');
    }
    if (value.length > MAX_DESCRIPTION_LENGTH) {
        throw new HttpError(400, 'invalid_body', `Опис довший за ${MAX_DESCRIPTION_LENGTH} символів`);
    }
    return value;
}

// Перевіряє Content-Type запиту; інакше 415.
export function requireContentType(req, ...types) {
    if (!req.is(...types)) {
        throw new HttpError(415, 'unsupported_media_type',
            `Тіло запиту має бути у форматі: ${types.join(' або ')}`);
    }
}
