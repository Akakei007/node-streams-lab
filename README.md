# Практическая работа №4.1 — Node.js Streams

Репозиторий: https://github.com/Akakei007/node-streams-lab

## Запуск

Требуется Node.js 18+ (рекомендуется 20/22).

```bash
npm install
npm start
```

Откройте http://localhost:3000.

## Структура

- `benchmark.js` — генерация файла 50+ МБ и сравнение буферного и потокового gzip.
- `server.js` — Express-маршруты.
- `services/fileService.js` — безопасное разрешение путей и список файлов.
- `services/streamService.js` — MIME, HTTP Range, ответы 200/206/416 и pipeline.
- `services/archiveService.js` — предварительная проверка файлов и ZIP на лету с manifest.txt.
- `media/` — тестовое медиа.
- `files/` — файлы для архивации.
- `public/index.html` — интерфейс плеера и архиватора.
- `tmp/` — временные данные benchmark; игнорируется Git.

## Проверка

В отдельном терминале выполните `node --expose-gc benchmark.js`. Для Range-проверки откройте страницу, запустите видео и перемотайте его. В DevTools → Network выберите запрос `/api/stream/...`: ожидается `206 Partial Content` и заголовок `Content-Range`. Для проверки 416 можно отправить запрос с `Range: bytes=999999999-`.

Выберите один или несколько файлов в блоке ZIP-архиватора. Внутри `bundle.zip` должен находиться `manifest.txt`.

## Тестовые файлы

В `media/` добавлен короткий тестовый MP4. Файлы в `files/` специально небольшие, подходят для коммита.
