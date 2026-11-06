import express from 'express';
import cors from 'cors';
import path from 'path';
import apiRouter from './routes/api';

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logger for development
app.use((req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/health') || req.path.startsWith('/dashboard')) {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.path}`);
  }
  next();
});

// API Routes mounted on both /api and root (for flexible Vercel rewrites)
app.use('/api', apiRouter);
app.use(apiRouter);

// Serve Client Static Files in Production / Local Build
const clientDistPath = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));

// Catch-all route to serve SPA
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Endpoint not found' });
  }
  res.sendFile(path.join(clientDistPath, 'index.html'), err => {
    if (err) {
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
          <head><title>Expense Tracker & Debt Manager</title></head>
          <body style="font-family:sans-serif; text-align:center; padding:50px;">
            <h2>API Server Running</h2>
            <p>Vite development client is running on <a href="http://localhost:5173">http://localhost:5173</a></p>
          </body>
        </html>
      `);
    }
  });
});

export default app;
