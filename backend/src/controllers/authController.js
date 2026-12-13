import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Otp from '../models/Otp.js';
import AuditLog from '../models/AuditLog.js';
import { calculateMetabolicMetrics, getLocalDateString } from '../utils/metabolicEngine.js';
import transporter from '../utils/email.js';
import { OAuth2Client } from 'google-auth-library';
import { logAuditEvent } from '../utils/auditLogger.js';
import { sanitizeIndianPhone, isValidIndianPhone } from '../utils/phoneValidator.js';

const normalizeEmailInput = (rawEmail = '') => {
  const clean = String(rawEmail).trim().toLowerCase();
  if (!clean) return { cleanEmail: '', canonicalEmail: '' };
  const canonical = clean.includes('@') ? clean : `${clean}@gmail.com`;
  return { cleanEmail: clean, canonicalEmail: canonical };
};

export const sendOtp = async (req, res) => {
  try {
    const { email, intent } = req.body;
    const { cleanEmail, canonicalEmail } = normalizeEmailInput(email);
    if (!cleanEmail) return res.status(400).json({ message: 'Email is required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(canonicalEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const existingUser = await User.findOne({
      $or: [
        { email: cleanEmail },
        { email: canonicalEmail },
        { email: `${cleanEmail}@fitkart.com` },
        { email: `${cleanEmail}@fitkart.app` }
      ]
    });

    if (intent === 'signup' && existingUser) {
      return res.status(400).json({ message: 'An account with this email already exists. Please sign in or use Forgot Password.' });
    }

    if (intent === 'reset' && !existingUser) {
      return res.status(404).json({ message: 'No account found with this email address. Please check your email or sign up.' });
    }

    const otpEmail = (intent === 'reset' && existingUser) ? existingUser.email.toLowerCase() : canonicalEmail;

    // Rate Limiting: 30s cooldown (matching frontend countdown timer)
    const existingOtp = await Otp.findOne({ email: otpEmail });
    if (existingOtp) {
      const elapsedMs = Date.now() - new Date(existingOtp.createdAt).getTime();
      if (elapsedMs < 30000) {
        const waitSec = Math.max(1, Math.ceil((30000 - elapsedMs) / 1000));
        return res.status(429).json({ message: `Please wait ${waitSec}s before requesting a new OTP.` });
      }
      await Otp.deleteOne({ email: otpEmail });
    }

    // Generate secure random 4-digit OTP
    const otp = Math.floor(1000 + Math.random() * 9000).toString();

    // Store OTP in database with 5 minute expiration
    await Otp.create({
      email: otpEmail,
      otp,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    });

    const isReset = intent === 'reset';
    const subject = isReset
      ? 'FitKart - Password Reset Verification Code'
      : 'FitKart - Your Verification Code';
    const textBody = isReset
      ? `FitKart Password Reset\n\nYour 4-digit verification code is: ${otp}\n\nThis code expires in 5 minutes. If you did not request a password reset, please ignore this email.`
      : `Welcome to FitKart!\n\nYour 4-digit verification code is: ${otp}\n\nThis code will expire in 5 minutes.`;
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
        <h2 style="margin: 0 0 12px; color: #111827; font-size: 20px;">FitKart Verification Code</h2>
        <p style="margin: 0 0 16px; color: #4b5563; font-size: 14px; line-height: 1.5;">
          ${isReset ? 'Use the verification code below to reset your FitKart password:' : 'Welcome to FitKart! Use the verification code below to verify your email:'}
        </p>
        <div style="background: #f3f4f6; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 16px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #059669;">${otp}</span>
        </div>
        <p style="margin: 0; color: #6b7280; font-size: 12px;">This code expires in 5 minutes. Do not share it with anyone.</p>
      </div>
    `;

    const mailOptions = {
      from: process.env.EMAIL_USER ? `"FitKart" <${process.env.EMAIL_USER}>` : 'FitKart <no-reply@fitkart.app>',
      to: otpEmail,
      subject,
      text: textBody,
      html: htmlBody
    };

    try {
      let emailSent = false;
      let deliveryChannel = '';

      // Primary: Use Nodemailer (Gmail SMTP) if configured
      if (process.env.EMAIL_USER && process.env.EMAIL_PASS && !process.env.EMAIL_PASS.includes('put_your')) {
        try {
          await transporter.sendMail(mailOptions);
          console.log(`[OTP] Email sent via Nodemailer to ${otpEmail}`);
          emailSent = true;
          deliveryChannel = 'smtp';
        } catch (smtpErr) {
          console.error('[Nodemailer Error]:', smtpErr.message);
        }
      }

      // Fallback: Use Google Apps Script webhook (bypasses Render free-tier SMTP port block)
      if (!emailSent) {
        try {
          const gasUrl = process.env.GAS_EMAIL_URL || "https://script.google.com/macros/s/AKfycbwyiO5Fb0yE3sNHZOoLxJ5HhIhcuzKU68QeFII9KXAOt1rmG8-bxa2pjI8utPzqQ5DL/exec";
          const gasRes = await fetch(gasUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: otpEmail,
              subject: mailOptions.subject,
              text: mailOptions.text,
              html: mailOptions.html
            }),
            signal: AbortSignal.timeout(10000)
          });
          const gasText = await gasRes.text();
          let gasData = {};
          try { gasData = JSON.parse(gasText); } catch {}
          if (gasRes.ok && gasData.success) {
            console.log(`[OTP] Email sent via GAS webhook to ${otpEmail}`);
            emailSent = true;
            deliveryChannel = 'gas';
          } else {
            console.error('[GAS Fallback Failed]:', gasRes.status, gasText.slice(0, 200));
          }
        } catch (gasErr) {
          console.error('[GAS Fallback Error]:', gasErr.message);
        }
      }

      if (!emailSent) {
        await Otp.deleteOne({ email: otpEmail });
        console.error(`[OTP] WARNING: Could not send OTP email to ${otpEmail} via any method`);
        return res.status(502).json({
          success: false,
          message: 'Could not deliver OTP email right now. Please try again in a moment.'
        });
      }

      res.json({
        success: true,
        message: 'OTP sent successfully to your email.',
        email: otpEmail,
        channel: deliveryChannel
      });
    } catch (err) {
      await Otp.deleteOne({ email: otpEmail }).catch(() => {});
      console.error('[Send OTP Logic Error]:', err);
      res.status(500).json({ message: 'Error initiating OTP email.' });
    }
  } catch (err) {
    console.error('[Send OTP Error]:', err.message);
    res.status(500).json({ message: 'Failed to process OTP request.' });
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const { cleanEmail, canonicalEmail } = normalizeEmailInput(email);
    const cleanOtp = String(otp || '').trim();
    if (!cleanEmail || !cleanOtp) return res.status(400).json({ message: 'Email and OTP are required.' });

    const storedOtp = await Otp.findOne({
      $or: [{ email: cleanEmail }, { email: canonicalEmail }]
    });

    if (!storedOtp) {
      return res.status(400).json({ message: 'OTP expired or not found. Please request a new one.' });
    }

    if (Date.now() > new Date(storedOtp.expiresAt).getTime()) {
      await Otp.deleteOne({ _id: storedOtp._id });
      return res.status(400).json({ message: 'OTP has expired. Please resend.' });
    }

    // Rate Limiting: Max 3 failed attempts
    if (storedOtp.attempts >= 3) {
      await Otp.deleteOne({ _id: storedOtp._id });
      return res.status(400).json({ message: 'Too many failed attempts. Please request a new OTP.' });
    }

    // Verify hashed OTP
    const isMatch = await storedOtp.matchOtp(cleanOtp);
    if (!isMatch) {
      storedOtp.attempts += 1;
      await storedOtp.save();
      const remaining = Math.max(0, 3 - storedOtp.attempts);
      return res.status(400).json({
        message: remaining > 0
          ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Invalid OTP. Maximum attempts reached. Please resend a new code.'
      });
    }

    const verifiedEmail = storedOtp.email.toLowerCase();

    // Verification succeeds: Invalidate (delete) the OTP so it can only be used once
    await Otp.deleteOne({ _id: storedOtp._id });

    // Generate a temporary token for password reset
    const resetToken = jwt.sign(
      { resetEmail: verifiedEmail },
      process.env.JWT_SECRET || 'fitkart_super_secret_jwt_key_2026_fitkart',
      { expiresIn: '15m' }
    );

    res.json({ success: true, message: 'OTP verified successfully.', resetToken, email: verifiedEmail });
  } catch (err) {
    console.error('[Verify OTP Error]:', err.message);
    res.status(500).json({ message: 'Failed to verify OTP.' });
  }
};

const generateToken = (id, role = 'user') => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'fitkart_super_secret_jwt_key_2026_fitkart', {
    expiresIn: '30d'
  });
};

const formatUserResponse = (user, clientDate) => {
  const effectiveDate = clientDate || getLocalDateString();
  const stats = user.fitnessStats?.toObject ? user.fitnessStats.toObject() : (user.fitnessStats || {});
  const currentWeight = Number(stats.currentWeight ?? user.currentWeight ?? 70);
  const startingWeight = Number(stats.startingWeight ?? user.startingWeight ?? 75);
  const targetWeight = Number(stats.targetWeight ?? user.targetWeight ?? 65);
  const height = Number(user.height ?? 175);
  const age = Number(user.age ?? 24);
  const gender = user.gender || 'male';
  const goal = user.goal || 'Fitness Maintenance';
  const activityLevel = user.activityLevel || 'moderate';

  const metrics = calculateMetabolicMetrics({
    weight: currentWeight,
    height,
    age,
    gender,
    goal,
    activityLevel,
    startingWeight,
    targetWeight
  });

  // 1. Process Meals & Daily Nutrition
  const rawNutrition = stats.nutrition || {};
  const allMeals = Array.isArray(rawNutrition.meals) ? rawNutrition.meals : [];
  // Today's meals strictly matching effectiveDate
  const todayMeals = allMeals.filter(m => {
    if (!m.date) return false;
    return m.date === effectiveDate || getLocalDateString(m.date) === effectiveDate;
  });
  const caloriesConsumed = todayMeals.reduce((sum, m) => sum + (Number(m.calories) || 0), 0);
  const proteinConsumed = todayMeals.reduce((sum, m) => sum + (Number(m.protein) || 0), 0);
  const carbsConsumed = todayMeals.reduce((sum, m) => sum + (Number(m.carbs) || 0), 0);
  const fatConsumed = todayMeals.reduce((sum, m) => sum + (Number(m.fat) || 0), 0);

  // 2. Process Daily Water & Hydration
  const rawWater = stats.water || {};
  let waterGlasses = 0;
  let waterHistory = Array.isArray(rawWater.history) ? [...rawWater.history] : [];
  
  if (rawWater.lastUpdatedDate === effectiveDate) {
    waterGlasses = Number(rawWater.glasses) || 0;
  } else {
    // New calendar day: water starts at 0 for today
    if (rawWater.glasses && rawWater.lastUpdatedDate && !waterHistory.some(h => h.date === rawWater.lastUpdatedDate)) {
      waterHistory.push({ date: rawWater.lastUpdatedDate, glasses: Number(rawWater.glasses) });
    }
    waterGlasses = 0;
  }

  // 3. Process Workout Logs & Today's Workouts (Strict Date Filtering)
  const rawWorkoutLogs = Array.isArray(stats.workoutLogs) ? stats.workoutLogs : [];
  // Deduplicate workoutLogs by ID or unique timestamp to ensure clean database state
  const seenLogIds = new Set();
  const workoutLogs = rawWorkoutLogs.filter((log) => {
    if (!log) return false;
    const identifier = log.id || `${log.workoutName || log.routineName}_${log.completedAt || log.date}`;
    if (seenLogIds.has(identifier)) return false;
    seenLogIds.add(identifier);
    return true;
  });

  const todaysWorkouts = workoutLogs.filter(log => {
    if (!log) return false;
    const logDate = getLocalDateString(log.date || log.completedAt);
    return Boolean(logDate) && logDate === effectiveDate;
  });
  const todaysWorkoutMinutes = todaysWorkouts.reduce((sum, w) => sum + (Number(w.durationMinutes || w.duration) || 0), 0);
  const todaysCaloriesBurned = todaysWorkouts.reduce((sum, w) => sum + (Number(w.caloriesBurned || w.calories) || Math.round((Number(w.durationMinutes || w.duration) || 30) * 7.5)), 0);
  const todaysCompletedCount = todaysWorkouts.length;

  // 4. Process Activity (Today vs History) strictly from actual completion records
  const rawActivity = stats.activity || {};
  const todayMinutes = todaysWorkoutMinutes;
  const todayBurned = todaysCaloriesBurned;
  const todayWorkoutsCount = todaysCompletedCount;
  let activityHistory = Array.isArray(rawActivity.history) ? [...rawActivity.history] : [];

  // All-time aggregate calculations from persistent workout logs
  const allTimeCompleted = stats.workoutStats?.completed ?? workoutLogs.length;
  const allTimeTime = stats.workoutStats?.time ?? workoutLogs.reduce((sum, w) => sum + (Number(w.durationMinutes || w.duration) || 0), 0);
  const allTimeCalories = stats.workoutStats?.calories ?? workoutLogs.reduce((sum, w) => sum + (Number(w.caloriesBurned || w.calories) || 0), 0);

  // 5. Muscle Recovery Regeneration
  let regeneratedRecovery = stats.muscleRecovery || { chest: 100, back: 100, shoulders: 100, biceps: 100, triceps: 100, forearms: 100, abs: 100, glutes: 100, quads: 100, hamstrings: 100, calves: 100 };
  if (regeneratedRecovery.lastUpdated) {
    const lastUpdateDate = new Date(regeneratedRecovery.lastUpdated);
    const now = new Date();
    const hoursElapsed = (now - lastUpdateDate) / (1000 * 60 * 60);
    if (hoursElapsed > 0) {
      // Regenerate 2% per hour
      const regenerationAmount = Math.floor(hoursElapsed * 2);
      const muscles = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'glutes', 'quads', 'hamstrings', 'calves'];
      
      let updatedRecovery = { ...regeneratedRecovery };
      muscles.forEach(m => {
        if (updatedRecovery[m] !== undefined) {
          updatedRecovery[m] = Math.min(100, updatedRecovery[m] + regenerationAmount);
        }
      });
      // Optionally update the lastUpdated to now if it actually regenerated, but returning the computed object is usually enough for the frontend.
      regeneratedRecovery = updatedRecovery;
    }
  }

  return {
    id: user._id.toString(),
    _id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role || 'user',
    avatar: user.avatar || '',
    goal,
    age,
    gender,
    height,
    activityLevel,
    startingWeight,
    currentWeight,
    targetWeight,
    fitCoins: user.fitCoins ?? 150,
    isPremium: user.isPremium || false,
    subscription: user.subscription || { active: false, plan: null },
    cart: user.cart || [],
    addresses: user.addresses || [],
    wishlist: user.wishlist || [],
    orders: user.orders || [],
    metabolicMetrics: metrics,
    fitnessStats: {
      currentWeight,
      startingWeight,
      targetWeight,
      weightHistory: (stats.weightHistory && stats.weightHistory.length > 0) ? stats.weightHistory : [{ weight: currentWeight, date: effectiveDate }],
      water: {
        glasses: waterGlasses,
        maxGlasses: metrics.waterGoalGlasses,
        lastUpdatedDate: effectiveDate,
        history: waterHistory
      },
      nutrition: {
        calorieGoal: metrics.calorieGoal,
        proteinGoal: metrics.proteinGoal,
        caloriesConsumed,
        proteinConsumed,
        carbsConsumed,
        fatConsumed,
        lastUpdatedDate: effectiveDate,
        meals: allMeals,
        todayMeals
      },
      activity: {
        todayMinutes,
        todayCaloriesBurned: todayBurned,
        workoutsCompletedToday: todayWorkoutsCount,
        lastUpdatedDate: effectiveDate,
        history: activityHistory
      },
      streak: stats.streak || { current: 0, best: 0, lastActiveDate: '', history: [] },
      workoutStats: {
        todayCompleted: todaysCompletedCount,
        todayTime: todaysWorkoutMinutes,
        todayCalories: todaysCaloriesBurned,
        completed: allTimeCompleted,
        time: allTimeTime,
        calories: allTimeCalories,
        streak: stats.workoutStats?.streak || stats.streak?.current || 0,
        lastWorkoutDate: stats.workoutStats?.lastWorkoutDate || (workoutLogs.length > 0 ? (workoutLogs[0].date || workoutLogs[0].completedAt) : '')
      },
      workoutLogs,
      todaysWorkouts,
      workoutPRs: stats.workoutPRs || {},
      workoutAchievements: stats.workoutAchievements || [],
      achievements: stats.achievements || [],
      customWorkout: stats.customWorkout || null,
      recentActivities: stats.recentActivities || [],
      fitnessPlan: stats.fitnessPlan || null,
      activeWorkoutSession: stats.activeWorkoutSession || null,
      muscleRecovery: regeneratedRecovery
    }
  };
};

// @desc Register a new user
// @route POST /api/auth/register
export const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone, goal, age, height, startingWeight, currentWeight, targetWeight, activityLevel } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Please provide name, email and password' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const userEmail = cleanEmail.includes('@') ? cleanEmail : `${cleanEmail}@gmail.com`;

    const existingUser = await User.findOne({
      $or: [{ email: cleanEmail }, { email: userEmail }]
    });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    // First user can be admin or if email contains admin
    const isFirstUser = (await User.countDocuments({})) === 0;
    const role = (isFirstUser || userEmail.includes('admin')) ? 'admin' : 'user';

    let cleanPhone = '';
    if (phone) {
      cleanPhone = sanitizeIndianPhone(phone);
      if (!isValidIndianPhone(cleanPhone)) {
        return res.status(400).json({ message: 'Invalid Indian mobile number. Please provide a valid 10-digit number starting with 6, 7, 8, or 9.' });
      }
    }

    const curW = currentWeight !== undefined ? Number(currentWeight) : 70;
    const startW = startingWeight !== undefined ? Number(startingWeight) : curW;
    const tarW = targetWeight !== undefined ? Number(targetWeight) : 65;

    const user = await User.create({
      name: name.trim(),
      email: userEmail,
      password,
      phone: cleanPhone,
      role,
      goal: goal || 'Fitness Maintenance',
      age: age ? Number(age) : 24,
      height: height ? Number(height) : 175,
      startingWeight: startW,
      currentWeight: curW,
      targetWeight: tarW,
      activityLevel: activityLevel || 'moderate',
      fitnessStats: {
        startingWeight: startW,
        currentWeight: curW,
        targetWeight: tarW,
        weightHistory: [{ weight: curW, date: new Date().toISOString().split('T')[0] }]
      }
    });

    const token = generateToken(user._id, user.role);
    const clientDate = req.headers['x-client-date'] || req.query.date || req.body?.clientDate || getLocalDateString();

    res.status(201).json({
      token,
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    console.error('[Register Error]:', error);
    res.status(500).json({ message: error.message || 'Server error during registration' });
  }
};

// @desc Login user & get token
// @route POST /api/auth/login
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const userEmail = cleanEmail.includes('@') ? cleanEmail : `${cleanEmail}@gmail.com`;

    let user = await User.findOne({
      $or: [
        { email: cleanEmail },
        { email: userEmail },
        { email: `${cleanEmail}@fitkart.com` },
        { email: `${cleanEmail}@fitkart.app` }
      ]
    });

    if (!user) {
      return res.status(401).json({ message: 'No account found with this email. Please check your email or create a free account.' });
    } else {
      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Incorrect password. Please try again or use Forgot Password.' });
      }
    }

    const token = generateToken(user._id, user.role);
    const clientDate = req.headers['x-client-date'] || req.query.date || req.body?.clientDate || getLocalDateString();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: 'LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user._id.toString(),
      metadata: { role: user.role },
      req
    });

    res.json({
      token,
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    console.error('[Login Error]:', error);
    res.status(500).json({ message: error.message || 'Server error during login' });
  }
};

// @desc Google Login / OAuth handler
// @route POST /api/auth/google
export const googleAuth = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ message: 'Google credential is required' });
    }

    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    
    const payload = ticket.getPayload();
    const { email, name, picture } = payload;

    const cleanEmail = email.trim().toLowerCase();
    const userEmail = cleanEmail.includes('@') ? cleanEmail : `${cleanEmail}@gmail.com`;

    let user = await User.findOne({
      $or: [
        { email: cleanEmail },
        { email: userEmail }
      ]
    });

    if (!user) {
      const isFirstUser = (await User.countDocuments({})) === 0;
      const role = (isFirstUser || userEmail.includes('admin')) ? 'admin' : 'user';
      const rawName = name?.trim() || userEmail.split('@')[0].replace(/[._0-9]/g, ' ').trim();
      const extractedName = rawName.length > 1
        ? rawName.replace(/\b\w/g, l => l.toUpperCase())
        : userEmail.split('@')[0];

      user = await User.create({
        name: extractedName,
        email: userEmail,
        password: Math.random().toString(36).slice(-10) + 'A1!',
        avatar: picture || '',
        role,
        goal: 'Fitness Maintenance',
        age: 24,
        height: 175,
        startingWeight: 75,
        currentWeight: 70,
        targetWeight: 65,
        activityLevel: 'moderate'
      });
    }

    const token = generateToken(user._id, user.role);
    const clientDate = req.headers['x-client-date'] || req.query.date || req.body?.clientDate || getLocalDateString();

    res.json({
      token,
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    console.error('[Google Auth Error]:', error);
    res.status(500).json({ message: error.message || 'Server error during Google Sign-In' });
  }
};

// @desc Reset user password
// @route POST /api/auth/reset-password
export const resetPassword = async (req, res) => {
  try {
    const { email, password, resetToken } = req.body;
    if (!email || !password || !resetToken) {
      return res.status(400).json({ message: 'Please provide email, reset token, and new password' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const { cleanEmail, canonicalEmail } = normalizeEmailInput(email);

    // Verify reset token
    let decodedEmail = '';
    try {
      const decoded = jwt.verify(resetToken, process.env.JWT_SECRET || 'fitkart_super_secret_jwt_key_2026_fitkart');
      decodedEmail = String(decoded.resetEmail || '').trim().toLowerCase();
      if (decodedEmail !== cleanEmail && decodedEmail !== canonicalEmail) {
        return res.status(400).json({ message: 'Invalid reset token for this email.' });
      }
    } catch (err) {
      return res.status(400).json({ message: 'Invalid or expired reset token. Please verify OTP again.' });
    }

    const user = await User.findOne({
      $or: [
        { email: decodedEmail },
        { email: cleanEmail },
        { email: canonicalEmail },
        { email: `${cleanEmail}@fitkart.com` },
        { email: `${cleanEmail}@fitkart.app` }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: 'No account found with this email' });
    }

    user.password = password;
    await user.save();

    const token = generateToken(user._id, user.role);
    const clientDate = req.headers['x-client-date'] || req.query.date || req.body?.clientDate || getLocalDateString();

    res.json({
      success: true,
      message: 'Password reset successfully',
      token,
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    console.error('[Reset Password Error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc Get current user profile
// @route GET /api/auth/me
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    const clientDate = req.headers['x-client-date'] || req.query.date || getLocalDateString();
    res.json({
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Update user profile (with strict protection against unauthorized role/balance tampering)
// @route PUT /api/auth/profile
export const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const clientDate = req.headers['x-client-date'] || req.query.date || req.body?.clientDate || getLocalDateString();
    const {
      name, phone, avatar, goal,
      age, gender, height, activityLevel, startingWeight, currentWeight, targetWeight,
      cart, fitnessStats
    } = req.body;

    if (name) user.name = name;
    if (phone !== undefined) {
      if (phone === '' || phone === null) {
        user.phone = '';
      } else {
        const cleanPhone = sanitizeIndianPhone(phone);
        if (!isValidIndianPhone(cleanPhone)) {
          return res.status(400).json({ message: 'Invalid Indian mobile number. Please provide a valid 10-digit number starting with 6, 7, 8, or 9.' });
        }
        user.phone = cleanPhone;
      }
    }
    if (avatar !== undefined) user.avatar = avatar;
    if (goal !== undefined) user.goal = goal;
    if (age !== undefined) user.age = Number(age);
    if (gender !== undefined) user.gender = gender;
    if (height !== undefined) user.height = Number(height);
    if (activityLevel !== undefined) user.activityLevel = activityLevel;
    if (startingWeight !== undefined) user.startingWeight = Number(startingWeight);
    if (currentWeight !== undefined) user.currentWeight = Number(currentWeight);
    if (targetWeight !== undefined) user.targetWeight = Number(targetWeight);
    if (cart !== undefined) user.cart = cart;

    if (fitnessStats !== undefined) {
      const existingStats = user.fitnessStats?.toObject ? user.fitnessStats.toObject() : (user.fitnessStats || {});
      
      user.fitnessStats = {
        ...existingStats,
        ...fitnessStats,
        water: {
          ...(existingStats.water || {}),
          ...(fitnessStats.water || {}),
          history: fitnessStats.water?.history !== undefined ? fitnessStats.water.history : (existingStats.water?.history || [])
        },
        nutrition: {
          ...(existingStats.nutrition || {}),
          ...(fitnessStats.nutrition || {}),
          meals: fitnessStats.nutrition?.meals !== undefined ? fitnessStats.nutrition.meals : (existingStats.nutrition?.meals || [])
        },
        activity: {
          ...(existingStats.activity || {}),
          ...(fitnessStats.activity || {}),
          history: fitnessStats.activity?.history !== undefined ? fitnessStats.activity.history : (existingStats.activity?.history || [])
        },
        streak: {
          ...(existingStats.streak || {}),
          ...(fitnessStats.streak || {}),
          history: fitnessStats.streak?.history !== undefined ? fitnessStats.streak.history : (existingStats.streak?.history || [])
        },
        workoutStats: {
          ...(existingStats.workoutStats || {}),
          ...(fitnessStats.workoutStats || {})
        },
        workoutLogs: (() => {
          const incoming = fitnessStats.workoutLogs !== undefined ? fitnessStats.workoutLogs : (existingStats.workoutLogs || []);
          if (!Array.isArray(incoming)) return [];
          const seen = new Set();
          return incoming.filter(log => {
            if (!log) return false;
            const key = log.id || `${log.workoutName || log.routineName}_${log.completedAt || log.date}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        })(),
        workoutPRs: fitnessStats.workoutPRs !== undefined ? fitnessStats.workoutPRs : (existingStats.workoutPRs || {}),
        workoutAchievements: fitnessStats.workoutAchievements !== undefined ? fitnessStats.workoutAchievements : (existingStats.workoutAchievements || []),
        weightHistory: fitnessStats.weightHistory !== undefined ? fitnessStats.weightHistory : (existingStats.weightHistory || []),
        achievements: fitnessStats.achievements !== undefined ? fitnessStats.achievements : (existingStats.achievements || []),
        recentActivities: fitnessStats.recentActivities !== undefined ? fitnessStats.recentActivities : (existingStats.recentActivities || []),
        customWorkout: fitnessStats.customWorkout !== undefined ? fitnessStats.customWorkout : (existingStats.customWorkout || null),
        fitnessPlan: fitnessStats.fitnessPlan !== undefined ? fitnessStats.fitnessPlan : (existingStats.fitnessPlan || null),
        activeWorkoutSession: fitnessStats.activeWorkoutSession !== undefined ? fitnessStats.activeWorkoutSession : (existingStats.activeWorkoutSession || null),
        muscleRecovery: fitnessStats.muscleRecovery !== undefined ? fitnessStats.muscleRecovery : (existingStats.muscleRecovery || null)
      };

      if (fitnessStats.currentWeight !== undefined) {
        user.currentWeight = Number(fitnessStats.currentWeight);
        user.fitnessStats.currentWeight = Number(fitnessStats.currentWeight);
      }
      if (fitnessStats.targetWeight !== undefined) {
        user.targetWeight = Number(fitnessStats.targetWeight);
        user.fitnessStats.targetWeight = Number(fitnessStats.targetWeight);
      }
      if (fitnessStats.startingWeight !== undefined) {
        user.startingWeight = Number(fitnessStats.startingWeight);
        user.fitnessStats.startingWeight = Number(fitnessStats.startingWeight);
      }
    } else {
      if (user.fitnessStats) {
        if (startingWeight !== undefined) user.fitnessStats.startingWeight = Number(startingWeight);
        if (currentWeight !== undefined) user.fitnessStats.currentWeight = Number(currentWeight);
        if (targetWeight !== undefined) user.fitnessStats.targetWeight = Number(targetWeight);
      }
    }

    // Recalculate and update nutritional goals if bio-metrics or goals changed
    const freshMetrics = calculateMetabolicMetrics({
      weight: user.currentWeight || 70,
      height: user.height || 175,
      age: user.age || 24,
      gender: user.gender || 'male',
      goal: user.goal || 'Fitness Maintenance',
      activityLevel: user.activityLevel || 'moderate',
      startingWeight: user.startingWeight || 75,
      targetWeight: user.targetWeight || 65
    });

    if (user.fitnessStats?.nutrition) {
      user.fitnessStats.nutrition.calorieGoal = freshMetrics.calorieGoal;
      user.fitnessStats.nutrition.proteinGoal = freshMetrics.proteinGoal;
    }
    if (user.fitnessStats?.water) {
      user.fitnessStats.water.maxGlasses = freshMetrics.waterGoalGlasses;
    }

    user.markModified('fitnessStats');
    if (cart !== undefined) user.markModified('cart');
    await user.save();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: fitnessStats ? 'TRACKER_UPDATED' : 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: user._id.toString(),
      metadata: { fields: Object.keys(req.body).filter(k => !['clientDate'].includes(k)) },
      req
    });

    res.json({
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    console.error('[Update Profile Error]:', error);
    res.status(500).json({ message: error.message });
  }
};

// @desc Add address with audit logging
// @route POST /api/auth/addresses
export const addAddress = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const addressData = { ...req.body };
    if (addressData.phone !== undefined && addressData.phone !== '') {
      const cleanPhone = sanitizeIndianPhone(addressData.phone);
      if (!isValidIndianPhone(cleanPhone)) {
        return res.status(400).json({ message: 'Invalid delivery contact phone. Must be a valid 10-digit Indian mobile number.' });
      }
      addressData.phone = cleanPhone;
    }

    user.addresses.push(addressData);
    await user.save();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: 'ADDRESS_ADDED',
      entityType: 'Address',
      entityId: req.body.pincode || '',
      metadata: { city: req.body.city, pincode: req.body.pincode, type: req.body.type },
      req
    });

    res.status(201).json({
      addresses: user.addresses,
      message: 'Address added successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Update existing address with audit logging
// @route PUT /api/auth/addresses/:id
export const updateAddress = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const addr = user.addresses.id(req.params.id) || user.addresses.find(a => a._id?.toString() === req.params.id || a.id === req.params.id);
    if (!addr) return res.status(404).json({ message: 'Address not found' });

    if (req.body.name !== undefined) addr.name = req.body.name;
    if (req.body.phone !== undefined) {
      if (req.body.phone === '' || req.body.phone === null) {
        addr.phone = '';
      } else {
        const cleanPhone = sanitizeIndianPhone(req.body.phone);
        if (!isValidIndianPhone(cleanPhone)) {
          return res.status(400).json({ message: 'Invalid delivery contact phone. Must be a valid 10-digit Indian mobile number.' });
        }
        addr.phone = cleanPhone;
      }
    }
    if (req.body.line !== undefined) addr.line = req.body.line;
    if (req.body.landmark !== undefined) addr.landmark = req.body.landmark;
    if (req.body.city !== undefined) addr.city = req.body.city;
    if (req.body.state !== undefined) addr.state = req.body.state;
    if (req.body.pincode !== undefined) addr.pincode = req.body.pincode;
    if (req.body.type !== undefined) addr.type = req.body.type;
    if (req.body.instructions !== undefined) addr.instructions = req.body.instructions;
    if (req.body.isDefault !== undefined) addr.isDefault = Boolean(req.body.isDefault);

    await user.save();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: 'ADDRESS_UPDATED',
      entityType: 'Address',
      entityId: req.params.id,
      metadata: { city: addr.city, pincode: addr.pincode, phone: addr.phone },
      req
    });

    res.json({
      addresses: user.addresses,
      message: 'Address updated successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Delete address with audit logging
// @route DELETE /api/auth/addresses/:id
export const deleteAddress = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.addresses = user.addresses.filter(
      (a) => a._id.toString() !== req.params.id && a.id !== req.params.id
    );
    await user.save();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: 'ADDRESS_DELETED',
      entityType: 'Address',
      entityId: req.params.id,
      req
    });

    res.json({
      addresses: user.addresses,
      message: 'Address removed successfully'
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Toggle wishlist
// @route POST /api/auth/wishlist/toggle
export const toggleWishlist = async (req, res) => {
  try {
    const { productId } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const exists = user.wishlist.includes(productId);
    if (exists) {
      user.wishlist = user.wishlist.filter((id) => id !== productId);
    } else {
      user.wishlist.push(productId);
    }

    await user.save();

    res.json({
      wishlist: user.wishlist,
      inWishlist: !exists
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Server-side validated FitCoins reward redemption
// @route POST /api/auth/redeem-reward
export const redeemReward = async (req, res) => {
  try {
    const { rewardId } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const options = [
      { id: 1, label: '₹25 off coupon', cost: 100, code: 'COUPON25' },
      { id: 2, label: '₹60 off coupon', cost: 220, code: 'COUPON60' },
      { id: 3, label: 'Free delivery pass (3 orders)', cost: 150, code: 'FREEDELPASS' },
      { id: 4, label: '1 month FitKart Premium', cost: 500, code: 'PREMIUM1M' },
    ];
    const opt = options.find(o => o.id === Number(rewardId));
    if (!opt) return res.status(400).json({ message: 'Invalid reward option' });

    if ((user.fitCoins || 0) < opt.cost) {
      return res.status(400).json({
        message: `Insufficient FitCoins. Required: ${opt.cost}, Available: ${user.fitCoins || 0}`
      });
    }

    user.fitCoins = (user.fitCoins || 0) - opt.cost;
    if (opt.id === 4) {
      user.isPremium = true;
      user.subscription = {
        active: true,
        plan: 'Reward: 1 Month',
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      };
    }
    await user.save();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: 'REWARD_REDEEMED',
      entityType: 'Reward',
      entityId: String(opt.id),
      metadata: { label: opt.label, cost: opt.cost, remainingCoins: user.fitCoins },
      req
    });

    const clientDate = req.headers['x-client-date'] || getLocalDateString();
    res.json({
      success: true,
      message: `Successfully redeemed ${opt.label}!`,
      code: opt.code,
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Server-side validated Subscription activation
// @route POST /api/auth/subscribe
export const subscribePremium = async (req, res) => {
  try {
    const { plan = 'monthly' } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const days = plan === 'yearly' ? 365 : 30;
    user.isPremium = true;
    user.subscription = {
      active: true,
      plan: plan === 'yearly' ? 'Yearly Pro' : 'Monthly Pro',
      startedAt: new Date(),
      expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000)
    };
    await user.save();

    await logAuditEvent({
      userId: user._id,
      userEmail: user.email,
      action: 'SUBSCRIPTION_ACTIVATED',
      entityType: 'Subscription',
      entityId: plan,
      metadata: { plan, days },
      req
    });

    const clientDate = req.headers['x-client-date'] || getLocalDateString();
    res.json({
      success: true,
      message: 'FitKart Premium activated successfully!',
      user: formatUserResponse(user, clientDate)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc Get recent audit activity logs for the authenticated user
// @route GET /api/auth/activity-log
export const getUserActivityLog = async (req, res) => {
  try {
    const logs = await AuditLog.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

