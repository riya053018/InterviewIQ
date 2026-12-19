import { Router } from 'express';
import {
  getSettings,
  updateSettings,
  updateAccountDetails,
  updateSettingsProfile,
  getPreferences,
  updatePreferences,
  changePassword,
  downloadPersonalData,
  deleteAccount,
} from '../controllers/settingsController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticateToken);

router.get('/', getSettings);
router.put('/', updateSettings);
router.put('/account', updateAccountDetails);
router.put('/profile', updateSettingsProfile);
router.get('/preferences', getPreferences);
router.put('/preferences', updatePreferences);
router.put('/password', changePassword);
router.get('/export', downloadPersonalData);
router.delete('/account', deleteAccount);

export default router;
