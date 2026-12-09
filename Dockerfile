FROM node:26-alpine

WORKDIR /usr/src/app

# Спершу лише package*.json: шар із залежностями перезбирається тільки коли вони змінюються.
# npm ci ставить і devDependencies, бо в контейнері сервер запускається через nodemon.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Директорія для фото; власник — користувач node, від імені якого працює сервер.
RUN mkdir -p /data/photos && chown node:node /data/photos
USER node

EXPOSE 8080 9229

# Запуск без nodemon (compose.yaml перевизначає команду для розробки).
CMD node main.js --host "$HOST" --port "$PORT" --dir "$PHOTO_DIR"
