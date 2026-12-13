import { verifyAuthToken } from '../utils/authToken.js';

export function optionalApiKeyAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.replace(/^Bearer\s+/i, '').trim();
  const decodedUser = verifyAuthToken(bearerToken);
  if (decodedUser) {
    req.user = decodedUser;
    return next();
  }

  const configuredKey = process.env.API_KEY?.trim();
  if (!configuredKey) {
    return next();
  }
  const providedKey = req.headers['x-api-key'] || bearerToken;

  if (providedKey !== configuredKey) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: invalid or missing credentials',
    });
  }
  return next();
}
