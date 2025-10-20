# 🧠 Advanced Whiteboard

A **real-time collaborative whiteboard platform** with chat, screen sharing, and user cursor tracking — built using **React**, **Node.js**, **Express**, **Socket.IO**, and **MySQL (via Sequelize)**.

---

## 🚀 Features

- 🎨 **Collaborative Whiteboard** — Multiple users can draw and edit in real time.
- 💬 **Chat System** — Instant communication using WebSockets.
- 📡 **Screen Sharing Support** — Share and view live screens within a whiteboard session.
- 👥 **Multi-user Presence** — Track and display active users and their cursors.
- 🔒 **Authentication System** — User registration and JWT-based login/logout.
- ⚙️ **Backend API** — REST + WebSocket-based server built with Express and Socket.IO.
- 💾 **Database Integration** — MySQL via Sequelize ORM for persistence.

---

## 🧩 Tech Stack

### Frontend (Client)
- **React 18** — UI framework
- **Fabric.js** — Canvas-based whiteboard rendering
- **Socket.IO Client** — Real-time communication
- **Axios** — API requests
- **React Router DOM** — Navigation & routing

### Backend (Server)
- **Node.js + Express 5** — REST API & WebSocket gateway
- **Socket.IO** — Real-time data sync
- **Sequelize ORM** — Database layer
- **MySQL2** — SQL database driver
- **JWT + bcryptjs** — Authentication and security
- **dotenv + cors** — Config and cross-origin support

---

## 📁 Project Structure

```
advanced-whiteboard-master/
├── client/                   # React Frontend
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/       # UI components (Chat, Toolbar, etc.)
│   │   ├── context/          # React context (Auth, etc.)
│   │   ├── pages/            # Page-level components (Home, Whiteboard)
│   │   ├── App.jsx
│   │   └── index.js
│   ├── package.json
│   └── ...
│
├── server/                   # Node.js Backend
│   ├── models/               # Sequelize models (User, Whiteboard, ChatMessage)
│   ├── routes/               # Express routes (auth, whiteboard, etc.)
│   ├── server.js             # Main server entry
│   ├── config.js             # DB and app configuration
│   ├── .env                  # Environment variables (not committed)
│   └── package.json
│
└── README.md
```

---

## ⚙️ Setup Instructions

### 1️⃣ Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher
- [MySQL](https://www.mysql.com/downloads/)
- npm or yarn package manager

### 2️⃣ Clone the Repository
```bash
git clone https://github.com/jabbarSoomro/advanced-whiteboard.git
cd advanced-whiteboard-master
```

### 3️⃣ Configure Environment Variables
Create a `.env` file inside the **server/** directory:
```bash
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=whiteboard_db
JWT_SECRET=your_secret_key
```

### 4️⃣ Install Dependencies
#### Backend:
```bash
cd server
npm install
```

#### Frontend:
```bash
cd ../client
npm install
```

### 5️⃣ Database Setup
Run MySQL and ensure your `.env` DB credentials are valid. Then initialize Sequelize models:
```bash
npx sequelize-cli db:create
npx sequelize-cli db:migrate
```

### 6️⃣ Run the Project
#### Start Backend:
```bash
cd server
npm start
```

#### Start Frontend:
```bash
cd client
npm start
```

Both will run concurrently:
- Frontend → `http://localhost:3000`
- Backend → `http://localhost:5000`

---

## 🔌 API Overview

| Endpoint | Method | Description |
|-----------|---------|-------------|
| `/api/auth/register` | POST | Register a new user |
| `/api/auth/login` | POST | Authenticate and receive JWT |
| `/api/whiteboard/:id` | GET | Fetch whiteboard session data |
| `/api/chat/:roomId` | GET/POST | Get or send chat messages |

**Socket.IO Events**:
- `draw` — Broadcast whiteboard strokes
- `message` — Handle chat messages
- `cursor` — Sync user cursor positions
- `screen-share` — Transmit screen data between peers

---

## 🧠 Future Enhancements
- 🧩 Add file/image uploads to whiteboard
- 📱 Improve mobile responsiveness
- 🧰 Role-based access control (admin/guest)
- 🔁 Undo/Redo functionality for drawings

---

## 🤝 Contributing
1. Fork the repo
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m 'Add new feature'`)
4. Push to your branch (`git push origin feature/your-feature`)
5. Open a Pull Request

---

## 📄 License
This project is licensed under the **MIT License**. See `LICENSE` for more information.

---

## 👨‍💻 Author
Developed by Jabbar Ali Soomro — contributions welcome!

