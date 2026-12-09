const express = require('express');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const {
  analyzePhoto,
  generateCaption,
  approveResult,
  getAlbumResults,
  deleteResult,
} = require('../controllers/ai.controller');

const router = express.Router();

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id || ipKeyGenerator(req.ip)),
  message: {
    success: false,
    retryable: true,
    message: 'Too many AI requests. Please wait a minute before analyzing more photos.',
  },
});

router.use(requireAuth);
router.use(aiRateLimiter);

router.post('/analyze-photo', analyzePhoto);
router.post('/generate-caption', generateCaption);
router.post('/approve-result', approveResult);
router.get('/albums/:albumId/results', getAlbumResults);
router.delete('/results/:resultId', deleteResult);

module.exports = router;
