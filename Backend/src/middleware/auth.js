import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';

export const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });

async function resolveUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    // Always re-read the user so role changes / deletions take effect immediately.
    return await prisma.user.findUnique({
      where: { id: Number(payload.sub) },
      select: { id: true, name: true, email: true, phone: true, role: true },
    });
  } catch {
    return null;
  }
}

// Attaches req.user if a valid token is present; never blocks (used for guest checkout).
export const optionalAuth = async (req, _res, next) => {
  req.user = await resolveUser(req);
  next();
};

export const requireAuth = async (req, _res, next) => {
  req.user = await resolveUser(req);
  if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
  next();
};

// Role-based access control.
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'You do not have access to this resource.'));
  next();
};
