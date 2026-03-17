# 📋 Minutes of Meetings App

A full-stack web application to manage meetings, attendance, tasks, and
meeting minutes. Built using Node.js, Express, and PostgreSQL (Neon DB).

------------------------------------------------------------------------

## 🚀 Features

### 🔐 Authentication

-   User signup with team support\
-   Secure login with hashed passwords (bcrypt)

### 👥 User Management

-   View all users\
-   Assign users to teams

### 📅 Meetings

-   Create meetings with title, agenda, date, and time\
-   View meeting history\
-   Get individual meeting details

### ✅ Attendance

-   Mark attendance (present members)\
-   View attendance per meeting\
-   Attendance history with counts

### 📝 Tasks

-   Assign tasks to team members\
-   Update task status (pending/completed)\
-   Delete tasks\
-   View all tasks with meeting context

### 📄 Minutes

-   Save meeting transcripts and summaries\
-   Update minutes (upsert support)\
-   Fetch minutes by meeting

### 👤 Profile

-   View user profile with team info

------------------------------------------------------------------------

## 🛠️ Tech Stack

-   **Backend:** Node.js, Express.js\
-   **Database:** PostgreSQL (Neon)\
-   **Authentication:** bcrypt\
-   **Environment Config:** dotenv\
-   **Frontend:** HTML (served via Express)\
-   **Other:** CORS, REST APIs

------------------------------------------------------------------------

## 📁 Project Structure

    ├── public/
    │   ├── clublogin.html
    │   ├── dashboard.html
    ├── server.js
    ├── dbstructure.sql
    ├── package.json
    ├── .gitignore
    └── README.md

------------------------------------------------------------------------

## ⚙️ Setup Instructions

### 1. Clone the repository

``` bash
git clone https://github.com/your-username/minutes-of-meetings-app.git
cd minutes-of-meetings-app
```

### 2. Install dependencies

``` bash
npm install
```

### 3. Create `.env` file

``` env
DATABASE_URL=your_neon_database_connection_string
PORT=3000
```

### 4. Setup Database

-   Use `dbstructure.sql` to create tables in PostgreSQL\
-   Required tables:
    -   users\
    -   teams\
    -   meetings\
    -   attendees\
    -   tasks\
    -   minutes

### 5. Run the server

``` bash
node server.js
```

### 6. Open in browser

http://localhost:3000

------------------------------------------------------------------------

## 📡 API Endpoints

### Auth

-   POST /api/signup\
-   POST /api/login

### Users

-   GET /api/users

### Meetings

-   POST /api/meetings\
-   GET /api/meetings\
-   GET /api/meetings/:id

### Attendance

-   POST /api/attendance\
-   GET /api/attendance/:meeting_id\
-   GET /api/attendance-history

### Tasks

-   POST /api/tasks\
-   GET /api/tasks\
-   PATCH /api/tasks/:id\
-   DELETE /api/tasks/:id

### Minutes

-   POST /api/minutes\
-   GET /api/minutes/:meeting_id

### Profile

-   GET /api/profile/:userId

------------------------------------------------------------------------

## ⚠️ Notes

-   Ensure PostgreSQL connection is active (Neon DB recommended)\
-   SSL is enabled for secure DB connection\
-   Passwords are securely hashed using bcrypt

------------------------------------------------------------------------

