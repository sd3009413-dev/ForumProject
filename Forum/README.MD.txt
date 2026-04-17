# Forum (Node.js + Express + SQLite) — учебный форум
Простой форум без фронтенд‑фреймворков (HTML/CSS/JS) и бэкендом на Node.js/Express + Sequelize + SQLite.
## Запуск
### 1) Установка зависимостей
Перейдите в папку сервера и установите зависимости:
```bash
cd server
npm install
```
### 2) Создать `.env` с `JWT_SECRET`
Создайте файл `server/.env`:
```env
JWT_SECRET=your_super_secret_key
```
Опционально:
```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5000
NODE_ENV=development
JWT_EXPIRES_IN=7d
```
### 3) Запуск
```bash
cd server
npm start
```
> Примечание: если в `server/package.json` нет скрипта `start`, можно запускать так:
>
> ```bash
> node server.js
> ```
### 4) Открыть в браузере
По заданию:
- `http://localhost:5000/client/index.html`
Фактически (сервер раздаёт папку `client` статикой):
- `http://localhost:5000/index.html`
## Структура проекта
```text
Forum/
  server/                     # Node.js/Express API
    server.js                 # точка входа (middleware, статика, роуты, sync БД)
    config/
      sequelize.js            # создание Sequelize instance (SQLite)
      database.js             # модели, связи, syncDatabase/testConnection
    models/                   # Sequelize модели
      User.js
      Post.js
      Message.js
    controllers/              # бизнес-логика
      authController.js
      postController.js
      messageController.js
    routes/                   # маршруты API
      authRoutes.js
      postRoutes.js
      messageRoutes.js
      conversationRoutes.js
    middlewares/              # middleware
      auth.js                 # protect (JWT из cookie)
      upload.js               # multer: фото/видео/аудио, лимиты размеров
    uploads/                  # загруженные файлы
    database.sqlite           # SQLite база (создастся при sync)
  client/                     # статический фронтенд (без фреймворков)
    index.html                # лента постов + создание поста + лайки
    login.html                # вход
    register.html             # регистрация
    messages.html             # диалоги/чат
    css/style.css
    js/
      app.js
      login.js
      register.js
      messages.js
```
## Основные функции
### Авторизация (JWT + httpOnly cookie)
- **Регистрация**: `POST /api/auth/register`
- **Логин**: `POST /api/auth/login`
- **Логаут**: `POST /api/auth/logout`
- **Профиль**: `GET /api/auth/me` (через middleware `protect`)
Токен хранится в **httpOnly cookie** `token`. Защищённые маршруты требуют авторизации.
### Посты
- **Создать пост**: `POST /api/posts` (auth + загрузка фото `images[]` до 5)
- **Список постов**: `GET /api/posts?page=1` (пагинация, автор, сортировка по дате)
- **Один пост**: `GET /api/posts/:id`
- **Обновить**: `PUT /api/posts/:id` (только автор)
- **Удалить**: `DELETE /api/posts/:id` (только автор)
- **Лайк/анлайк**: `POST /api/posts/:id/like` (toggle)
### Сообщения
- **Отправить**: `POST /api/messages` (auth, `attachments[]` до 5)
- **Переписка**: `GET /api/messages/:userId` (auth, отмечает входящие как прочитанные)
- **Список диалогов**: `GET /api/conversations` (auth, lastMessage + unreadCount)
### Загрузка файлов
Файлы сохраняются в `server/uploads/` и доступны по URL `/uploads/...`.
- Фото: `jpg/jpeg/png/gif` до **5MB**
- Видео: `mp4/webm` до **50MB**
- Аудио: `mp3/wav` до **20MB**
