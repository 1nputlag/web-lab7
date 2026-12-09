-- Структура бази. Скрипт виконується лише при першому створенні бази (порожній том db-data).
CREATE TABLE items (
    -- Ідентифікатор формує лише база: ціле число, що зростає (1, 2, 3...).
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- Назва обов'язкова і не може складатися лише з пробілів.
    name        VARCHAR(200) NOT NULL CHECK (btrim(name) <> ''),
    description TEXT         NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
    -- Ім'я файлу фото в директорії --dir (NULL, якщо фото ще немає) і його тип.
    photo       VARCHAR(100) UNIQUE,
    photo_type  VARCHAR(20)  CHECK (photo_type IN ('image/jpeg', 'image/png', 'image/gif', 'image/webp')),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    -- Фото і його тип або обидва є, або обох немає.
    CHECK ((photo IS NULL) = (photo_type IS NULL))
);
