// Робота з файлами фото: прийом через multer, перевірка, що це зображення, збереження та видалення.
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { HttpError } from './errors.js';

export const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 МБ

let photoDir;

// Директорію задає main.js з аргументу --dir.
export function setPhotoDir(dir) {
    photoDir = path.resolve(dir);
}

export function photoPath(fileName) {
    return path.join(photoDir, fileName);
}

// multer тримає файл у пам'яті: на диск записуємо лише після перевірки, що це справді зображення.
export const uploadPhoto = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PHOTO_SIZE, files: 1 },
}).single('photo');

// Тип визначаємо за першими байтами файлу (сигнатурою), а не за тим, що повідомив клієнт.
const SIGNATURES = [
    { mime: 'image/jpeg', ext: '.jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
    { mime: 'image/png', ext: '.png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
    { mime: 'image/gif', ext: '.gif', test: (b) => ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('latin1')) },
    { mime: 'image/webp', ext: '.webp', test: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];

export function detectImage(buffer) {
    return SIGNATURES.find((s) => buffer.length >= 12 && s.test(buffer)) ?? null;
}

// Перевіряє файл і записує його на диск під випадковим ім'ям. Повертає { file, mime }.
export async function savePhoto(uploaded) {
    const type = detectImage(uploaded.buffer);
    if (!type) {
        throw new HttpError(400, 'invalid_photo', 'Фото має бути зображенням JPEG, PNG, GIF або WebP');
    }
    const file = randomUUID() + type.ext;
    await fs.writeFile(photoPath(file), uploaded.buffer);
    return { file, mime: type.mime };
}

// Видаляє файл фото; якщо його вже немає — не помилка.
export async function removePhoto(file) {
    if (!file) {
        return;
    }
    await fs.rm(photoPath(file), { force: true });
}
