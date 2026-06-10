# VINTAGE TODO v1.0

A feature-rich, local-only To-Do web application with a **Retro CRT Terminal** aesthetic -- black background, bright green phosphor text, scanlines, and text glow.

## Tech Stack

- **Backend:** Node.js + Express
- **Storage:** Local SQLite database via `better-sqlite3`
- **Frontend:** HTML, CSS, Vanilla JavaScript
- **Font:** VT323 monospace pixel font from Google Fonts

## Features

- **CRUD Operations:** Add, view, edit, and delete tasks
- **Task Attributes:** Title, description, due date, priority (Low/Medium/High), status (Pending/In Progress/Completed)
- **Tagging/Categories:** Custom tags via a many-to-many relationship
- **Filtering & Sorting:** Filter by status, priority, tag; sort by creation date, due date, priority, or title
- **Search:** Instant text search across title and description
- **Data Portability:** Export all tasks as JSON, import them back

## Installation

### Prerequisites

- [Node.js](https://nodejs.org/) v16 or later
- npm (included with Node.js)

### Setup

1. **Navigate to the project directory:**
   `cd vintage-todo`

2. **Install dependencies:**
   `npm install`

3. **Start the server:**
   `npm start`

4. **Open the app:**
   Visit [http://localhost:3000](http://localhost:3000).

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/tasks | List tasks (?status, ?priority, ?tag, ?search, ?sort, ?order) |
| GET | /api/tasks/:id | Get a single task with its tags |
| POST | /api/tasks | Create a task |
| PUT | /api/tasks/:id | Update a task |
| DELETE | /api/tasks/:id | Delete a task |
| GET | /api/tags | List all tags |
| GET | /api/export | Export all tasks as JSON |
| POST | /api/import | Import tasks from a JSON array |

## Project Structure

```
vintage-todo/
  package.json      Dependencies and scripts
  server.js         Express server with all API routes
  database.js       SQLite database initialization
  tasks.db          Local SQLite database (auto-created)
  README.md         This file
  public/
    index.html      Frontend HTML layout
    style.css       CRT terminal theme CSS
    app.js          Frontend JavaScript
```

## License

MIT
