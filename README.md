# ICE BOY – Official Online Store

Premium streetwear e-commerce for **ICE BOY – EST. 2024**. Tees, hats and caps.

```
ICEBOY WEB/
├── Frontend/        React 18 + Vite + Tailwind CSS + React Router + Axios (public storefront & admin UI)
├── Backend/         Node.js + Express REST API, JWT auth + roles, Prisma ORM, PayFast, Cloudinary, Nodemailer
├── database/        MySQL setup script + schema notes
└── documentation/   Setup & go-live guide, API reference
```

Frontend and backend are completely separate apps that talk only over REST. All secrets live in `Backend/.env`.

**Quick start:** see [documentation/SETUP.md](documentation/SETUP.md).

| | |
|---|---|
| Store | http://localhost:5173 |
| API | http://localhost:5000/api |
| Admin | http://localhost:5173/admin |
